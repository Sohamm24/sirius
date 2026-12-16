import io
from typing import Any

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


def _style_header_row(ws: openpyxl.worksheet.worksheet.Worksheet, headers: list[str]) -> None:
    ws.append(headers)
    header_fill = PatternFill(start_color="071C29", end_color="071C29", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")
    ws.freeze_panes = "A2"


def _autofit_columns(ws: openpyxl.worksheet.worksheet.Worksheet) -> None:
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        for cell in col:
            val_str = str(cell.value or "")
            if len(val_str) > max_len:
                max_len = len(val_str)
        ws.column_dimensions[col_letter].width = min(max(max_len + 4, 14), 52)


def _write_matched_sheet(ws: openpyxl.worksheet.worksheet.Worksheet, run: dict[str, Any]) -> None:
    _style_header_row(
        ws,
        [
            "Match Type",
            "Primary Reference",
            "Primary Source",
            "Amount (INR)",
            "Date",
            "Counterparty",
            "Partner Details",
            "Confidence",
        ],
    )
    for item in run.get("matched_records") or []:
        partners_text = "; ".join(
            f"{role}: {p.get('reference_id')} (₹{p.get('amount_inr', 0):,.2f})"
            for role, p in (item.get("partners") or {}).items()
        )
        ws.append(
            [
                item.get("match_type", ""),
                item.get("primary_ref", ""),
                item.get("primary_role", ""),
                float(item.get("amount_inr", 0.0)),
                item.get("date", ""),
                item.get("counterparty", ""),
                partners_text,
                float(item.get("confidence", 1.0)),
            ]
        )
    _autofit_columns(ws)


def _write_agent_resolved_sheet(ws: openpyxl.worksheet.worksheet.Worksheet, run: dict[str, Any]) -> None:
    _style_header_row(
        ws,
        [
            "Cluster ID",
            "Source",
            "Primary Ref",
            "Matched Ref",
            "Resolution Reason",
            "Confidence",
            "Expected (INR)",
            "Observed (INR)",
            "Variance (INR)",
            "Model Used",
            "AI Audit Summary",
        ],
    )
    for item in run.get("agent_resolved_cases") or []:
        ws.append(
            [
                item.get("cluster_id", ""),
                item.get("source", ""),
                item.get("primary_ref", ""),
                item.get("matched_ref", ""),
                item.get("reason", ""),
                float(item.get("confidence", 0.0)),
                float(item.get("expected_amount_inr", 0.0)),
                float(item.get("observed_amount_inr", 0.0)),
                float(item.get("variance_inr", 0.0)),
                item.get("model_used", ""),
                item.get("summary", ""),
            ]
        )
    _autofit_columns(ws)


def _write_exception_queue_sheet(
    ws: openpyxl.worksheet.worksheet.Worksheet,
    review_cases: list[dict[str, Any]],
) -> None:
    _style_header_row(
        ws,
        [
            "Case Code",
            "Severity",
            "Status",
            "Source",
            "Reason",
            "Discrepancy (INR)",
            "AI Confidence",
            "Expected Ref",
            "Expected Amount",
            "Observed Ref",
            "Observed Amount",
            "Threshold Gate Reason",
            "Summary",
            "Reviewer Note",
        ],
    )
    for c in review_cases:
        exp = c.get("expected_record") or {}
        obs = c.get("observed_record") or {}
        ws.append(
            [
                c.get("case_code", ""),
                c.get("severity", ""),
                c.get("status", ""),
                c.get("source", ""),
                c.get("reason", ""),
                float(c.get("amount_inr", 0.0)),
                float(c.get("ai_confidence") or 0.0),
                exp.get("reference_id", ""),
                float(exp.get("amount_inr", 0.0)),
                obs.get("reference_id", ""),
                float(obs.get("amount_inr", 0.0)),
                c.get("threshold_reason", ""),
                c.get("discrepancy_summary", ""),
                c.get("decision_note", "") or "",
            ]
        )
    _autofit_columns(ws)


def generate_reconciliation_excel(
    run: dict[str, Any],
    review_cases: list[dict[str, Any]],
    eval_row: dict[str, Any] | None,
    kind: str = "full",
) -> tuple[bytes, str]:
    """Generate a real styled .xlsx workbook for download."""
    wb = openpyxl.Workbook()
    ws = wb.active

    run_name_slug = str(run.get("template_id", "reconciliation")).replace(" ", "_")
    run_id_short = str(run.get("id", "run"))[:8]

    if kind == "matched":
        ws.title = "Matched Transactions"
        _write_matched_sheet(ws, run)
        filename = f"sirius_matched_{run_name_slug}_{run_id_short}.xlsx"
    elif kind == "agent_resolved":
        ws.title = "Agent Resolved Cases"
        _write_agent_resolved_sheet(ws, run)
        filename = f"sirius_agent_resolved_{run_name_slug}_{run_id_short}.xlsx"
    else:
        ws.title = "Summary & Evals"
        _style_header_row(ws, ["Metric", "Value"])
        metrics = run.get("metrics") or {}
        summary_rows = [
            ("Run ID", run.get("id", "")),
            ("Run Name", run.get("run_name", "")),
            ("Template", run.get("template_label", "")),
            ("Status", run.get("status", "")),
            ("Successfully Reconciled (INR)", float(metrics.get("successfully_reconciled_inr", 0.0))),
            ("Under Investigation (INR)", float(metrics.get("under_investigation_inr", 0.0))),
            ("Pending Human Approval (INR)", float(metrics.get("pending_human_approval_inr", 0.0))),
            ("Recovered Automated (INR)", float(metrics.get("recovered_automated_inr", 0.0))),
            ("Agent Resolved Count", int(run.get("agent_resolved_count", 0))),
            ("Exception Queue Cases", len(review_cases)),
        ]
        if eval_row:
            summary_rows.extend(
                [
                    ("AI Overall Eval Score", float(eval_row.get("overall_eval_score", 0.0))),
                    ("Grounding Score", float(eval_row.get("grounding_score", 0.0))),
                    ("Math Consistency Score", float(eval_row.get("math_consistency_score", 0.0))),
                    ("Policy Compliance Score", float(eval_row.get("policy_compliance_score", 0.0))),
                    ("Judge Agreement Score", float(eval_row.get("judge_agreement_score", 0.0))),
                    ("Hallucination Count", int(eval_row.get("hallucination_count", 0))),
                ]
            )
        for row in summary_rows:
            ws.append(list(row))
        _autofit_columns(ws)

        ws_matched = wb.create_sheet("Matched Transactions")
        _write_matched_sheet(ws_matched, run)

        ws_agent = wb.create_sheet("Agent Resolved Cases")
        _write_agent_resolved_sheet(ws_agent, run)

        ws_exc = wb.create_sheet("Exception Queue")
        _write_exception_queue_sheet(ws_exc, review_cases)

        filename = f"sirius_audit_report_{run_name_slug}_{run_id_short}.xlsx"

    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return buf.getvalue(), filename
