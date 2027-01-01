import json
import logging
from typing import Any

import httpx

from app.config.settings import settings
from app.file_processing.type import CanonicalRecord
from app.file_processing.utils.constants import FIELD_ALIASES
from app.file_processing.utils.parsers import (
    extract_embedded_refs,
    normalize_header,
    normalize_ref,
    parse_amount,
    parse_iso_date,
    parse_spreadsheet_rows,
)

logger = logging.getLogger(__name__)


def _deterministic_column_mapping(headers: list[str]) -> dict[str, str]:
    norm_to_orig: dict[str, str] = {}
    for h in headers:
        norm = normalize_header(h)
        if norm and norm not in norm_to_orig:
            norm_to_orig[norm] = h

    mapping: dict[str, str] = {}
    used_headers: set[str] = set()

    # Pass 1: exact alias matches
    for canonical_field, aliases in FIELD_ALIASES.items():
        for alias in aliases:
            if alias in norm_to_orig and norm_to_orig[alias] not in used_headers:
                mapping[canonical_field] = norm_to_orig[alias]
                used_headers.add(norm_to_orig[alias])
                break

    # Pass 2: substring token fallback
    for canonical_field, aliases in FIELD_ALIASES.items():
        if canonical_field in mapping:
            continue
        for norm_h, orig_h in norm_to_orig.items():
            if orig_h in used_headers:
                continue
            if any(alias in norm_h or norm_h in alias for alias in aliases if len(alias) >= 4):
                mapping[canonical_field] = orig_h
                used_headers.add(orig_h)
                break

    return mapping


# Fallback to Groq LLM when unusual column headers leave core canonical fields unmapped
async def _llm_infer_column_mapping(
    headers: list[str],
    sample_rows: list[dict[str, Any]],
    source_role: str,
    existing_mapping: dict[str, str],
) -> dict[str, str]:
    if not settings.GROQ_API_KEY or not headers:
        return existing_mapping

    needed = [
        f
        for f in ("reference_id", "transaction_date", "gross_amount")
        if f not in existing_mapping and not (f == "gross_amount" and "credit_amount" in existing_mapping)
    ]
    if not needed:
        return existing_mapping

    prompt = (
        f"You are normalizing a financial CSV/Excel file with role '{source_role}'.\n"
        f"Headers: {json.dumps(headers)}\n"
        f"Sample rows: {json.dumps(sample_rows[:3], default=str)}\n"
        f"Map the headers to canonical fields: {list(FIELD_ALIASES.keys())}.\n"
        "Return ONLY valid JSON object mapping canonical_field -> exact_header_name."
    )
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.GROQ_API_KEY}"},
                json={
                    "model": "openai/gpt-oss-20b",
                    "messages": [{"role": "user", "content": prompt}],
                    "response_format": {"type": "json_object"},
                    "temperature": 0.0,
                    "max_tokens": 350,
                },
            )
            if resp.status_code == 200:
                content = resp.json()["choices"][0]["message"]["content"]
                inferred = json.loads(content)
                merged = dict(existing_mapping)
                for k, v in inferred.items():
                    if k in FIELD_ALIASES and isinstance(v, str) and v in headers and k not in merged:
                        merged[k] = v
                return merged
    except Exception as exc:
        logger.warning("LLM header mapping fallback skipped for %s: %s", source_role, exc)

    return existing_mapping


async def normalize_source_file(
    source_role: str,
    file_name: str,
    file_bytes: bytes,
) -> tuple[list[CanonicalRecord], dict[str, Any]]:
    """Normalize a raw CSV/Excel source file into Unified Canonical Schema records."""
    headers, rows = parse_spreadsheet_rows(file_bytes, file_name)
    mapping = _deterministic_column_mapping(headers)
    mapping = await _llm_infer_column_mapping(headers, rows, source_role, mapping)

    records: list[CanonicalRecord] = []
    skipped_rows = 0
    total_gross = 0.0
    dates: list[str] = []

    role_slug = normalize_header(source_role)
    for idx, row in enumerate(rows, start=1):
        ref_raw = row.get(mapping.get("reference_id", ""), "")
        sec_ref_raw = row.get(mapping.get("secondary_ref", ""), "")
        desc_raw = str(row.get(mapping.get("description", ""), "") or "").strip()

        primary_ref = normalize_ref(ref_raw)
        secondary_refs: list[str] = []
        sec_norm = normalize_ref(sec_ref_raw)
        if sec_norm and sec_norm != primary_ref:
            secondary_refs.append(sec_norm)
        for extracted in extract_embedded_refs(desc_raw):
            if extracted != primary_ref and extracted not in secondary_refs:
                secondary_refs.append(extracted)
        if not primary_ref and secondary_refs:
            primary_ref = secondary_refs[0]

        batch_raw = row.get(mapping.get("batch_id", ""), "")
        batch_id = normalize_ref(batch_raw) or None

        tx_date = parse_iso_date(row.get(mapping.get("transaction_date", ""), ""))
        if tx_date:
            dates.append(tx_date)

        # Normalize amounts & Cr/Dr direction
        credit_val = parse_amount(row.get(mapping.get("credit_amount", ""))) if "credit_amount" in mapping else 0.0
        debit_val = parse_amount(row.get(mapping.get("debit_amount", ""))) if "debit_amount" in mapping else 0.0
        gross_val = parse_amount(row.get(mapping.get("gross_amount", ""))) if "gross_amount" in mapping else 0.0
        fee_val = abs(parse_amount(row.get(mapping.get("fee_amount", "")))) if "fee_amount" in mapping else 0.0
        net_val = parse_amount(row.get(mapping.get("net_amount", ""))) if "net_amount" in mapping else 0.0

        direction = "credit"
        if "credit_amount" in mapping or "debit_amount" in mapping:
            if credit_val > 0:
                gross_val = credit_val
                direction = "credit"
            elif debit_val > 0:
                gross_val = debit_val
                direction = "debit"
        elif gross_val < 0:
            direction = "debit"
            gross_val = abs(gross_val)

        if gross_val == 0.0 and net_val != 0.0:
            gross_val = round(abs(net_val) + fee_val, 2)
        if net_val == 0.0 and gross_val != 0.0:
            net_val = round(gross_val - fee_val, 2)

        # Skip pure summary/empty rows with neither amount nor reference
        if gross_val == 0.0 and net_val == 0.0 and not primary_ref:
            skipped_rows += 1
            continue

        currency = str(row.get(mapping.get("currency", ""), "INR") or "INR").strip().upper()[:5] or "INR"
        counterparty = str(row.get(mapping.get("counterparty", ""), "") or "").strip()
        row_status = str(row.get(mapping.get("status", ""), "") or "").strip().lower()

        total_gross += gross_val
        records.append(
            CanonicalRecord(
                canonical_id=f"{role_slug}-{idx}",
                source_role=source_role,
                source_index=idx,
                reference_id=primary_ref or f"UNREF-{role_slug.upper()}-{idx}",
                secondary_refs=secondary_refs,
                batch_id=batch_id,
                transaction_date=tx_date,
                gross_amount=round(gross_val, 2),
                fee_amount=round(fee_val, 2),
                net_amount=round(net_val, 2),
                currency=currency,
                direction=direction,
                counterparty=counterparty,
                status=row_status,
                description=desc_raw,
                raw_payload={k: (str(v) if v is not None else "") for k, v in row.items()},
            )
        )

    summary = {
        "source_role": source_role,
        "file_name": file_name,
        "raw_row_count": len(rows),
        "normalized_row_count": len(records),
        "skipped_row_count": skipped_rows,
        "total_gross_amount": round(total_gross, 2),
        "date_range": {
            "min": min(dates) if dates else None,
            "max": max(dates) if dates else None,
        },
        "detected_headers": headers,
        "canonical_mapping": mapping,
    }
    return records, summary
