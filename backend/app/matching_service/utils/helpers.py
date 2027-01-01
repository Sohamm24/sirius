from datetime import date

from app.file_processing.type import CanonicalRecord
from app.file_processing.utils.parsers import normalize_ref


def days_between(date_a: str, date_b: str) -> int | None:
    if not date_a or not date_b:
        return None
    try:
        da = date.fromisoformat(date_a)
        db = date.fromisoformat(date_b)
        return abs((da - db).days)
    except ValueError:
        return None


def all_refs(rec: CanonicalRecord) -> set[str]:
    refs = {normalize_ref(rec.reference_id)}
    refs.update(normalize_ref(r) for r in rec.secondary_refs)
    if rec.batch_id:
        refs.add(normalize_ref(rec.batch_id))
    refs.discard("")
    return refs
