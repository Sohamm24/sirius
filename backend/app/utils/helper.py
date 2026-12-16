from datetime import date, datetime, timedelta, timezone
import re
from typing import Any


_REF_PATTERNS = [
    re.compile(r"\b(?:INV|INVOICE)[-_ /]?\d{2,4}[-_ /]?\w+\b", re.IGNORECASE),
    re.compile(r"\bPG[-_ ]?(?:TXN|REF|DIS|BATCH)[-_ ]?[A-Z0-9]+\b", re.IGNORECASE),
    re.compile(r"\b(?:UTR|NEFT|IMPS|RTGS|SWIFT|UPI)[-_/: ]?[A-Z0-9]{4,}\b", re.IGNORECASE),
    re.compile(r"\b(?:ORD|PO|BILL|SETTLE|BATCH)[-_ ]?[A-Z0-9-]{3,}\b", re.IGNORECASE),
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_header(header: str) -> str:
    """Normalize arbitrary spreadsheet column headers to snake_case lowercase tokens."""
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "_", str(header).strip().lower()).strip("_")
    return cleaned


def normalize_ref(value: Any) -> str:
    """Normalize a transaction/invoice/UTR reference string."""
    if value is None:
        return ""
    text = str(value).strip()
    if text.lower() in {"", "nan", "none", "null", "n/a", "na", "-"}:
        return ""
    return re.sub(r"\s+", "", text).upper()


def extract_embedded_refs(text: str) -> list[str]:
    """Extract secondary invoice/gateway/UTR references from bank narrations or notes."""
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
    """Parse monetary amounts in INR/USD formats including commas, currency symbols, and (negatives)."""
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
    """Parse common date formats and Excel serial numbers into YYYY-MM-DD."""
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


def days_between(date_a: str, date_b: str) -> int | None:
    """Return absolute number of days between two YYYY-MM-DD strings, or None if invalid."""
    if not date_a or not date_b:
        return None
    try:
        da = date.fromisoformat(date_a)
        db = date.fromisoformat(date_b)
        return abs((da - db).days)
    except ValueError:
        return None


def estimate_tokens(text: str) -> int:
    """Fast heuristic token estimator (~4 chars per token)."""
    return max(1, (len(text) + 3) // 4)
