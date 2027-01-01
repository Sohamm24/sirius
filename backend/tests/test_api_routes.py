from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
import pytest

from app.dependencies import get_current_user, get_user_supabase_client
from app.file_processing.services.storage_service import create_presigned_upload
from app.main import app
from app.user_service.type import AuthenticatedUser


class _FakeQuery:
    def __init__(self, table_name: str, store: dict):
        self.table_name = table_name
        self.store = store
        self._op = "select"
        self._filters = []
        self._payload = None

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def insert(self, payload):
        self._op = "insert"
        self._payload = payload
        return self

    def update(self, payload):
        self._op = "update"
        self._payload = payload
        return self

    def eq(self, col, val):
        self._filters.append(("eq", col, val))
        return self

    def in_(self, col, vals):
        self._filters.append(("in", col, set(vals)))
        return self

    def order(self, *_args, **_kwargs):
        return self

    def limit(self, *_args, **_kwargs):
        return self

    async def execute(self):
        rows = self.store.setdefault(self.table_name, [])
        if self._op == "insert":
            items = self._payload if isinstance(self._payload, list) else [self._payload]
            inserted = []
            for idx, item in enumerate(items):
                rec = {"id": f"{self.table_name}-{len(rows) + idx + 1}", "created_at": "2026-12-16T00:00:00Z", **item}
                rows.append(rec)
                inserted.append(rec)
            return SimpleNamespace(data=inserted)

        def matches(r):
            for kind, col, val in self._filters:
                if kind == "eq" and r.get(col) != val:
                    return False
                if kind == "in" and r.get(col) not in val:
                    return False
            return True

        matched = [r for r in rows if matches(r)]
        if self._op == "update":
            for r in matched:
                r.update(self._payload)
            return SimpleNamespace(data=matched)
        return SimpleNamespace(data=matched)


class _FakeSupabaseClient:
    def __init__(self, store: dict):
        self.store = store

    def table(self, name: str):
        return _FakeQuery(name, self.store)


def test_reconciliation_api_lifecycle_and_case_action():
    fake_store: dict = {
        "reconciliations": [],
        "review_cases": [
            {
                "id": "case-uuid-1",
                "case_code": "CASE-001",
                "reconciliation_id": "reconciliations-1",
                "user_id": "user-123",
                "source": "Invoice records",
                "reason": "Fee variance",
                "severity": "medium",
                "amount_inr": 1500.0,
                "status": "pending",
                "ai_confidence": 0.84,
                "ai_suggestion": "Verify MDR",
                "threshold_reason": "Below 90%",
                "discrepancy_summary": "Variance of ₹1,500",
                "expected_record": {"label": "Inv", "reference_id": "INV-1", "date": "2026-12-12", "amount_inr": 10000, "notes": ""},
                "observed_record": {"label": "PG", "reference_id": "PG-1", "date": "2026-12-12", "amount_inr": 8500, "notes": ""},
            }
        ],
        "reconciliation_evals": [],
    }
    fake_client = _FakeSupabaseClient(fake_store)

    app.dependency_overrides[get_current_user] = lambda: AuthenticatedUser(
        id="user-123",
        email="ops@sirius.test",
        name="Ops User",
        access_token="fake-jwt",
    )
    app.dependency_overrides[get_user_supabase_client] = lambda: fake_client

    try:
        with (
            patch("app.worker.job_manager.job_manager.enqueue", AsyncMock()),
            patch(
                "app.file_processing.router.upload_file.create_presigned_upload",
                AsyncMock(
                    return_value={
                        "bucket": "reconciliation-files",
                        "storage_path": "user-123/batch-1/invoice_records_inv.csv",
                        "signed_url": "https://example.supabase.co/storage/v1/object/upload/sign/reconciliation-files/test",
                        "token": "signed-tok",
                        "batch_id": "batch-1",
                    }
                ),
            ),
            TestClient(app) as client,
        ):
            presign = client.post(
                "/api/v1/uploads/presigned-url",
                json={
                    "role": "invoice records",
                    "file_name": "inv.csv",
                    "file_size": 1024,
                    "file_type": "text/csv",
                },
            )
            assert presign.status_code == 200
            assert presign.json()["bucket"] == "reconciliation-files"

            create_resp = client.post(
                "/api/v1/reconciliations",
                json={
                    "team_id": "team-personal",
                    "template_id": "payment",
                    "run_name": "Dec Batch",
                    "uploaded_sources": [
                        {
                            "role": "invoice records",
                            "file_name": "inv.csv",
                            "file_size": 1024,
                            "file_type": "text/csv",
                            "bucket": "reconciliation-files",
                            "storage_path": "user-123/batch-1/invoice_records_inv.csv",
                            "staged_at": "2026-12-16T00:00:00Z",
                        },
                        {
                            "role": "payment gateway transactions",
                            "file_name": "gw.csv",
                            "file_size": 1024,
                            "file_type": "text/csv",
                            "bucket": "reconciliation-files",
                            "storage_path": "user-123/batch-1/gw.csv",
                            "staged_at": "2026-12-16T00:00:00Z",
                        },
                        {
                            "role": "bank statements",
                            "file_name": "bank.csv",
                            "file_size": 1024,
                            "file_type": "text/csv",
                            "bucket": "reconciliation-files",
                            "storage_path": "user-123/batch-1/bank.csv",
                            "staged_at": "2026-12-16T00:00:00Z",
                        },
                    ],
                },
            )
            assert create_resp.status_code == 202
            job_id = create_resp.json()["job_id"]
            assert job_id == "reconciliations-1"

            list_resp = client.get("/api/v1/reconciliations?team_id=team-personal")
            assert list_resp.status_code == 200
            assert len(list_resp.json()) == 1

            fake_store["reconciliations"][0]["status"] = "needs_review"
            action_resp = client.post(
                f"/api/v1/reconciliations/{job_id}/cases/case-uuid-1/action",
                json={"status": "approved", "decision_note": "Verified MDR invoice"},
            )
            assert action_resp.status_code == 200
            body = action_resp.json()
            assert body["status"] == "completed"
            assert body["metrics"]["pending_human_approval_inr"] == 0.0
            assert body["review_cases"][0]["status"] == "approved"

            export_resp = client.get(f"/api/v1/reconciliations/{job_id}/export?kind=full")
            assert export_resp.status_code == 200
            assert "spreadsheetml.sheet" in export_resp.headers["content-type"]
            assert len(export_resp.content) > 1000
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_create_presigned_upload_passes_options_model():
    captured: dict = {}

    class _FakeBucket:
        async def create_signed_upload_url(self, path, options=None):
            captured["path"] = path
            captured["upsert"] = options.upsert if options is not None else None
            return {
                "signed_url": "https://example.supabase.co/storage/v1/object/upload/sign/reconciliation-files/" + path,
                "signedUrl": "https://example.supabase.co/storage/v1/object/upload/sign/reconciliation-files/" + path,
                "token": "tok-123",
                "path": path,
            }

    class _FakeStorageClient:
        storage = SimpleNamespace(from_=lambda _bucket: _FakeBucket())

    with patch("app.file_processing.services.storage_service.create_user_supabase_client", AsyncMock(return_value=_FakeStorageClient())):
        res = await create_presigned_upload(
            user_id="user-1",
            access_token="jwt-1",
            role="invoice records",
            file_name="invoices.csv",
            batch_id="batch-1",
        )

    assert captured["path"] == "user-1/batch-1/invoice_records_invoices.csv"
    assert captured["upsert"] == "true"
    assert res["token"] == "tok-123"

