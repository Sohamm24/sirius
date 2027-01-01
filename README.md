<p align="center">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Groq-F55036?style=flat" alt="Groq" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?style=flat&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Agentic-7C3AED?style=flat" alt="Agentic" />
  <img src="https://img.shields.io/badge/Guardrails-0EA5E9?style=flat" alt="Guardrails" />
</p>

<p align="center">
  <img src="media/white-logo.png" alt="Sirius Logo" />
</p>

<h1 align="center">AI powered reconciliation and exception resolution agent for payments data</h1>

## Why Sirius

### The problem

Every online payment passes through three systems: the company's orders, the payment gateway, and the bank. Each keeps its own record and these records rarely agree. Gateways deduct fees, settle in batches and pay out days later.

Finance teams often reconcile in spreadsheets, matching thousands of rows by hand. This is slow, tedious and error prone.

### What goes wrong without it

- **Missing payments:** A customer paid, but the money never reached the bank, and nobody notices.
- **Duplicate payments:** The same payment is recorded or settled twice.
- **Amount mismatches:** Fees, refunds, and chargebacks make the received amount differ from the order amount.
- **Timing gaps:** Settlements arrive T+1 or T+2, so records look unmatched even when nothing is wrong.
- **Delayed month-end closing:** Unresolved differences pile up and slow down audits.
- **Revenue leakage and fraud:** Unexplained gaps can hide lost money or suspicious activity.

---

## How Sirius Works

![Sirius System Architecture](media/Architecture.png)

1. **Ingest & Normalize:** Sirius pulls transaction, settlement, and payout records from payment gateways, bank feeds, and internal ledgers into a unified schema.
2. **Automated Matching Engine:** Records are matched across 1:1, 1:N (batch settlements), and N:1 relationships using configurable tolerances for gateway fees, T+N settlement windows, and reference variations.
3. **Exception Detection & Triage:** Unmatched records, duplicate postings, amount variances, and date/reference mismatches are automatically categorized by root cause and severity.
4. **Side-by-Side Investigation:** Analysts can inspect field-level differences between external source records and internal ledger entries, link candidate matches manually, or flag exceptions for resolution.

---

# Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, TypeScript | UI components and application logic |
| **Frontend Build & Tooling** | Vite, Tailwind CSS v4, Oxlint | Dev server, bundling, styling, and linting |
| **Frontend State & Icons** | Zustand, Lucide React | Client state management and iconography |
| **Backend** | Python 3.12+, `uv`, FastAPI, Uvicorn | Async REST API, SSE streaming, and in-process background workers |
| **Backend Utilities** | Pydantic Settings, HTTPX, `openpyxl`, `xlrd` | Configuration, async HTTP calls, and Excel/spreadsheet parsing |
| **Backend Testing** | `pytest`, `pytest-asyncio` | Unit and API route testing |
| **Database, Auth & Storage** | Supabase (PostgreSQL 17, Auth, Storage) | Relational persistence, user authentication, and file storage |
| **AI & LLM Inference** | Groq API (`openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, `openai/gpt-oss-20b`) | Distributed reconciliation reasoning, header normalization fallback, and evaluation |

---

# Local Development Guide

### Prerequisites
- Python 3.12+ and [uv](https://docs.astral.sh/uv/)
- Node.js and npm
- [Supabase CLI](https://supabase.com/docs/guides/cli) (for local database/storage) or a hosted Supabase project
- A Groq API key

### 1. Clone the Repository

```bash
git clone <repository-url>
cd sirius
```

### 2. Database & Storage (Supabase)

If running Supabase locally (configured in `supabase/config.jsonc` with API on port `54321` and Postgres on port `54322`):

```bash
supabase start
supabase db reset
```

If using a hosted Supabase project, apply the SQL migrations in `supabase/migrations/` and ensure the `reconciliation-files` storage bucket exists.

### 3. Backend Setup

Install dependencies from `backend/pyproject.toml`:

```bash
cd backend
uv sync
```

Create a `backend/.env` file:

```env
SUPABASE_URL=your_supabase_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_BUCKET_NAME=reconciliation-files
GROQ_API_KEY=your_groq_api_key
CORS_ORIGIN=["http://localhost:5173","http://127.0.0.1:5173"]
```

Start the FastAPI server:

```bash
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Run the backend test suite:

```bash
uv run pytest
```

### 4. Frontend Setup

Install dependencies from `frontend/package.json`:

```bash
cd frontend
npm install
```

Optionally create a `frontend/.env` file (defaults to `http://localhost:8000` if omitted):

```env
VITE_API_BASE_URL=http://localhost:8000
```

Start the Vite development server (available at `http://localhost:5173`):

```bash
npm run dev
```

Other available frontend scripts:
- `npm run build` — Run TypeScript type-checking and build for production
- `npm run lint` — Run `oxlint`
- `npm run preview` — Preview the production build locally