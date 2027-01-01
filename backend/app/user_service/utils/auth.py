from datetime import datetime, timezone


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def extract_user_name(user_metadata: dict | None, email: str) -> str:
    if user_metadata and isinstance(user_metadata.get("full_name"), str):
        stripped = user_metadata["full_name"].strip()
        if stripped:
            return stripped
    return email.split("@")[0] if "@" in email else "User"
