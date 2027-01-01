import csv
import io
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import openpyxl

_REF_PATTERNS = [
    re.compile(r"\b(?:INV|INVOICE)[-_ /]?\d{2,4}[-_ /]?\w+\b", re.IGNORECASE),
    re.compile(r"\bPG[-_ ]?(?:TXN|REF|DIS|BATCH)[-_ ]?[A-Z0-9]+\b", re.IGNORECASE),
    re.compile(r"\b(?:UTR|NEFT|IMPS|RTGS|SWIFT|UPI)[-_/: ]?[A-Z0-9]{4,}\b", re.IGNORECASE),
    re.compile(r"\b(?:ORD|PO|BILL|SETTLE|BATCH)[-_ ]?[A-Z0-9-]{3,}\b", re.IGNORECASE),
]


def normalize_header(header: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", str(header).strip().lower()).strip("_")
    return cleaned


def normalize_ref(value: Any) -> str:
    if value is None:
        return ""
    text = str(value).strip()
    if text.lower() in {"", "nan", "none", "null", "n/a", "na", "-"}:
        return ""
    return re.sub(r"\s+", "", text).upper()


def extract_embedded_refs(text: str) -> list[str]:
    if not text:
        return []
    found: list[str] = []
    seen: set[str] = set()
    for pattern in _REF_PATTERNS:
        for match in pattern.findall(text):
            norm = normalize_ref(match)
            if norm and norm not in seen:
                seen.add(norm)
                found.append(norm)
    return found


def parse_amount(value: Any) -> float:
    if value is None:
        return 0.0
    if isinstance(value, (int, float)):
        if value != value:  # NaN check
            return 0.0
        return round(float(value), 2)

    raw = str(value).strip()
    if not raw or raw.lower() in {"nan", "none", "null", "n/a", "na", "-"}:
        return 0.0

    negative = False
    if raw.startswith("(") and raw.endswith(")"):
        negative = True
        raw = raw[1:-1].strip()
    if raw.lower().endswith("dr"):
        negative = True
        raw = raw[:-2].strip()
    elif raw.lower().endswith("cr"):
        raw = raw[:-2].strip()

    cleaned = re.sub(r"[₹$,\sA-Za-z]", "", raw)
    if not cleaned:
        return 0.0
    try:
        parsed = float(cleaned)
        if negative and parsed > 0:
            parsed = -parsed
        return round(parsed, 2)
    except ValueError:
        return 0.0


def parse_iso_date(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.date().isoformat()
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, (int, float)):
        if 20000 <= float(value) <= 80000:
            base = datetime(1899, 12, 30)
            return (base + timedelta(days=float(value))).date().isoformat()
        return ""

    raw = str(value).strip()
    if not raw or raw.lower() in {"nan", "none", "null", "n/a", "na", "-"}:
        return ""

    # Strip trailing time if ISO-like
    iso_candidate = raw[:10]
    for fmt in (
        "%Y-%m-%d",
        "%d/%m/%Y",
        "%d-%m-%Y",
        "%m/%d/%Y",
        "%Y/%m/%d",
        "%d %b %Y",
        "%d %B %Y",
        "%d-%b-%Y",
        "%d-%b-%y",
        "%d/%m/%y",
    ):
        target = iso_candidate if fmt == "%Y-%m-%d" and len(raw) >= 10 and raw[4] == "-" else raw
        try:
            return datetime.strptime(target, fmt).date().isoformat()
        except ValueError:
            continue

    try:
        return datetime.fromisoformat(raw.replace("Z", "+00:00")).date().isoformat()
    except ValueError:
        return ""


def parse_spreadsheet_rows(file_bytes: bytes, file_name: str) -> tuple[list[str], list[dict[str, Any]]]:
    ext = Path(file_name).suffix.lower()
    if ext == ".csv":
        return _parse_csv(file_bytes)
    if ext == ".xlsx":
        return _parse_xlsx(file_bytes)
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
