<p align="left">
  <img src="https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.12+" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/React-19-087EA4?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Zustand-443E38?style=for-the-badge" alt="Zustand" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Groq-F55036?style=for-the-badge" alt="Groq" />
</p>

# Sirius — AI powered reconciliation and exception resolution agent for payments data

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

