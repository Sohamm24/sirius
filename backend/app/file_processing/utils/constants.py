ALLOWED_EXTENSIONS = {".csv", ".xlsx", ".xls"}

# Canonical field -> known header aliases across ERP, Payment Gateways, Banks, Marketplaces
FIELD_ALIASES: dict[str, list[str]] = {
    "reference_id": [
        "reference_id", "ref_id", "ref_no", "reference_no", "reference",
        "transaction_id", "transaction_ref", "txn_id", "pg_txn", "pg_txn_id",
        "pg_ref", "gateway_txn_id", "payment_id", "invoice_id", "invoice_no",
        "invoice_number", "inv_no", "inv_id", "order_id", "order_no",
        "po_number", "po_id", "utr", "utr_number", "utr_no",
        "utr_ref", "payout_id", "settlement_id", "voucher_no", "document_no",
        "id",
    ],
    "secondary_ref": [
        "invoice_ref", "inv_ref", "invoice_id", "order_id", "order_ref",
        "merchant_ref", "merchant_order_id", "gateway_ref", "pg_txn_id", "utr",
        "utr_no", "bank_ref", "linked_ref", "external_ref", "po_ref",
    ],
    "batch_id": [
        "batch_id", "settlement_batch_id", "payout_batch", "batch_no", "settlement_id",
        "payout_id",
    ],
    "transaction_date": [
        "transaction_date", "txn_date", "date", "posting_date", "value_date",
        "invoice_date", "settlement_date", "payout_date", "order_date", "created_at",
        "timestamp",
    ],
    "gross_amount": [
        "gross_amount", "amount", "amount_inr", "total_amount", "invoice_amount",
        "order_amount", "billed_amount", "transaction_amount", "txn_amount", "gross_amt",
        "value", "total",
    ],
    "fee_amount": [
        "fee_amount", "fee", "fees", "mdr", "mdr_fee",
        "gateway_fee", "commission", "tax_and_fees", "deduction", "charges",
    ],
    "net_amount": [
        "net_amount", "net_settlement", "settled_amount", "payout_amount", "net_amt",
        "net_payout", "received_amount",
    ],
    "credit_amount": [
        "credit", "credit_amount", "cr", "deposit", "deposit_amount",
        "inflow",
    ],
    "debit_amount": [
        "debit", "debit_amount", "dr", "withdrawal", "withdrawal_amount",
        "outflow",
    ],
    "currency": ["currency", "curr", "ccy"],
    "counterparty": [
        "counterparty", "customer_name", "customer", "merchant", "vendor",
        "vendor_name", "supplier", "party_name", "payee", "payer",
    ],
    "status": ["status", "txn_status", "payment_status", "state", "settlement_status"],
    "description": [
        "description", "narration", "particulars", "remarks", "notes",
        "memo", "details",
    ],
}
