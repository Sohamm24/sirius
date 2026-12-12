import type { ReconciliationTemplate } from '../types';

export const RECONCILIATION_TEMPLATES: ReconciliationTemplate[] = [
  {
    id: 'payment',
    title: 'payment reconciliation',
    sourceRoles: [
      'invoice records',
      'payment gateway transactions',
      'bank statements',
    ],
    description: 'Match customer invoices, gateway settlements, and bank deposits.',
  },
  {
    id: 'bank',
    title: 'bank reconciliation',
    sourceRoles: ['internal cash ledger', 'bank statements'],
    description: 'Reconcile internal cash ledger entries against bank statements.',
  },
  {
    id: 'vendor',
    title: 'vendor reconciliation',
    sourceRoles: [
      'purchase orders',
      'supplier invoices',
      'accounts payable ledger',
    ],
    description: 'Verify supplier invoices against purchase orders and AP ledgers.',
  },
  {
    id: 'marketplace',
    title: 'marketplace reconciliation',
    sourceRoles: [
      'marketplace orders',
      'seller payout records',
      'bank statements',
    ],
    description: 'Track marketplace order proceeds through seller payouts to bank.',
  },
];

export const ACCEPTED_FILE_EXTENSIONS = ['.csv', '.xlsx', '.xls'] as const;

export const ACCEPTED_FILE_INPUT =
  '.csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
