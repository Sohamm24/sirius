<p align="center">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Groq-F55036?style=flat" alt="Groq" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Agentic-7C3AED?style=flat" alt="Agentic" />
  <img src="https://img.shields.io/badge/Guardrails-0EA5E9?style=flat" alt="Guardrails" />
</p>

<h1 align="center">Sirius — AI powered reconciliation and exception resolution agent for payments data</h1>

## Why Sirius

### The problem

Every online payment passes through three systems: the company's orders, the payment gateway, and the bank. Each keeps its own record, and these records rarely agree. Gateways deduct fees, settle in batches, and pay out days later.

Finance teams often reconcile in spreadsheets, matching thousands of rows by hand. This is slow, tedious, and error-prone.

### What goes wrong without it

- **Missing payments:** A customer paid, but the money never reached the bank, and nobody notices.
- **Duplicate payments:** The same payment is recorded or settled twice.
- **Amount mismatches:** Fees, refunds, and chargebacks make the received amount differ from the order amount.
- **Timing gaps:** Settlements arrive T+1 or T+2, so records look unmatched even when nothing is wrong.
- **Delayed month-end closing:** Unresolved differences pile up and slow down audits.
- **Revenue leakage and fraud:** Unexplained gaps can hide lost money or suspicious activity.

---

## How Sirius Works

![Sirius System Architecture](media/system%20working.png)

1. **Ingest & Normalize:** Sirius pulls transaction, settlement, and payout records from payment gateways, bank feeds, and internal ledgers into a unified schema.
2. **Automated Matching Engine:** Records are matched across 1:1, 1:N (batch settlements), and N:1 relationships using configurable tolerances for gateway fees, T+N settlement windows, and reference variations.
3. **Exception Detection & Triage:** Unmatched records, duplicate postings, amount variances, and date/reference mismatches are automatically categorized by root cause and severity.
4. **Side-by-Side Investigation:** Analysts can inspect field-level differences between external source records and internal ledger entries, link candidate matches manually, or flag exceptions for resolution.

---

