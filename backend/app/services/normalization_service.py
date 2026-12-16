import csv
from dataclasses import asdict, dataclass, field
import io
import json
import logging
from pathlib import Path
from typing import Any

import httpx
import openpyxl
import xlrd

from app.config.settings import settings
from app.utils.helper import (
    extract_embedded_refs,
    normalize_header,
    normalize_ref,
    parse_amount,
    parse_iso_date,
)

logger = logging.getLogger(__name__)


@dataclass
class CanonicalRecord:
    canonical_id: str
    source_role: str
    source_index: int
    reference_id: str
    secondary_refs: list[str]
    batch_id: str | None
    transaction_date: str
    gross_amount: float
    fee_amount: float
    net_amount: float
    currency: str
    direction: str
    counterparty: str
    status: str
    description: str
    raw_payload: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


# Canonical field -> known header aliases across ERP, Payment Gateways, Banks, Marketplaces
FIELD_ALIASES: dict[str, list[str]] = {
    "reference_id": [
        "reference_id",
        "ref_id",
        "ref_no",
        "reference_no",
        "reference",
        "transaction_id",
        "transaction_ref",
        "txn_id",
        "pg_txn",
        "pg_txn_id",
        "pg_ref",
        "gateway_txn_id",
        "payment_id",
        "invoice_id",
        "invoice_no",
        "invoice_number",
        "inv_no",
        "inv_id",
        "order_id",
        "order_no",
        "po_number",
        "po_id",
        "utr",
        "utr_number",
        "utr_no",
        "utr_ref",
        "payout_id",
        "settlement_id",
        "voucher_no",
        "document_no",
        "id",
    ],
    "secondary_ref": [
        "invoice_ref",
        "inv_ref",
        "invoice_id",
        "order_id",
        "order_ref",
        "merchant_ref",
        "merchant_order_id",
        "gateway_ref",
        "pg_txn_id",
        "utr",
        "utr_no",
        "bank_ref",
        "linked_ref",
        "external_ref",
        "po_ref",
    ],
    "batch_id": [
        "batch_id",
        "settlement_batch_id",
        "payout_batch",
        "batch_no",
        "settlement_id",
        "payout_id",
    ],
    "transaction_date": [
        "transaction_date",
        "txn_date",
        "date",
        "posting_date",
        "value_date",
        "invoice_date",
        "settlement_date",
        "payout_date",
        "order_date",
        "created_at",
        "timestamp",
    ],
    "gross_amount": [
        "gross_amount",
        "amount",
        "amount_inr",
        "total_amount",
        "invoice_amount",
        "order_amount",
        "billed_amount",
        "transaction_amount",
        "txn_amount",
        "gross_amt",
        "value",
        "total",
    ],
    "fee_amount": [
        "fee_amount",
        "fee",
        "fees",
        "mdr",
        "mdr_fee",
        "gateway_fee",
        "commission",
        "tax_and_fees",
        "deduction",
        "charges",
    ],
    "net_amount": [
        "net_amount",
        "net_settlement",
        "settled_amount",
        "payout_amount",
        "net_amt",
        "net_payout",
        "received_amount",
    ],
    "credit_amount": [
        "credit",
        "credit_amount",
        "cr",
        "deposit",
        "deposit_amount",
        "inflow",
    ],
    "debit_amount": [
        "debit",
        "debit_amount",
        "dr",
        "withdrawal",
        "withdrawal_amount",
        "outflow",
    ],
    "currency": [
        "currency",
        "curr",
        "ccy",
    ],
    "counterparty": [
        "counterparty",
        "customer_name",
        "customer",
        "merchant",
        "vendor",
        "vendor_name",
        "supplier",
        "party_name",
        "payee",
        "payer",
    ],
    "status": [
        "status",
        "txn_status",
        "payment_status",
        "state",
        "settlement_status",
    ],
    "description": [
        "description",
        "narration",
        "particulars",
        "remarks",
        "notes",
        "memo",
        "details",
    ],
}


def parse_spreadsheet_rows(file_bytes: bytes, file_name: str) -> tuple[list[str], list[dict[str, Any]]]:
    """Parse .csv, .xlsx, or .xls bytes into (headers, list_of_row_dicts)."""
    ext = Path(file_name).suffix.lower()
    if ext == ".csv":
        return _parse_csv(file_bytes)
    if ext == ".xlsx":
        return _parse_xlsx(file_bytes)
    if ext == ".xls":
        return _parse_xls(file_bytes)
    raise ValueError(f"Unsupported spreadsheet extension: {ext}")


def _parse_csv(file_bytes: bytes) -> tuple[list[str], list[dict[str, Any]]]:
    text: str | None = None
    for encoding in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            text = file_bytes.decode(encoding)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        text = file_bytes.decode("utf-8", errors="replace")

    reader = csv.DictReader(io.StringIO(text))
    headers = [str(h).strip() for h in (reader.fieldnames or []) if h is not None and str(h).strip()]
    rows: list[dict[str, Any]] = []
    for row in reader:
        cleaned = {str(k).strip(): v for k, v in row.items() if k is not None and str(k).strip()}
        if any(str(v).strip() for v in cleaned.values() if v is not None):
            rows.append(cleaned)
    return headers, rows


def _parse_xlsx(file_bytes: bytes) -> tuple[list[str], list[dict[str, Any]]]:
    wb = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=True, read_only=True)
    ws = wb.active
    raw_rows = list(ws.iter_rows(values_only=True))
    wb.close()
    return _rows_to_dicts(raw_rows)


def _parse_xls(file_bytes: bytes) -> tuple[list[str], list[dict[str, Any]]]:
    wb = xlrd.open_workbook(file_contents=file_bytes)
    sheet = wb.sheet_by_index(0)
    raw_rows = [sheet.row_values(r) for r in range(sheet.nrows)]
    return _rows_to_dicts(raw_rows)


def _rows_to_dicts(raw_rows: list[tuple | list]) -> tuple[list[str], list[dict[str, Any]]]:
    header_idx = None
    for idx, row in enumerate(raw_rows):
        non_empty = [cell for cell in row if cell is not None and str(cell).strip() != ""]
        if len(non_empty) >= 2:
            header_idx = idx
            break
    if header_idx is None:
        return [], []

    raw_headers = raw_rows[header_idx]
    headers = [
        str(h).strip() if h is not None and str(h).strip() else f"col_{i}"
        for i, h in enumerate(raw_headers)
    ]
    rows: list[dict[str, Any]] = []
    for row in raw_rows[header_idx + 1 :]:
        row_dict: dict[str, Any] = {}
        has_data = False
        for i, header in enumerate(headers):
            val = row[i] if i < len(row) else None
            if val is not None and str(val).strip() != "":
                has_data = True
            row_dict[header] = val
        if has_data:
            rows.append(row_dict)
    return headers, rows


def _deterministic_column_mapping(headers: list[str]) -> dict[str, str]:
    """Map canonical schema fields to actual spreadsheet headers using alias + fuzzy matching."""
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


async def _llm_infer_column_mapping(
    headers: list[str],
    sample_rows: list[dict[str, Any]],
    source_role: str,
    existing_mapping: dict[str, str],
) -> dict[str, str]:
    """Fallback to Groq LLM when unusual column headers leave core canonical fields unmapped."""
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
    """
    Parse and normalize an uploaded CSV/Excel file into Sirius's Unified Canonical Transaction Schema.
    Every file (invoices, payment gateway, bank statements, etc.) exits with identical structure.
    """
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
