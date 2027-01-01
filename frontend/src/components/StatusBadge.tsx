import type { ReconciliationJobStatus } from "../types";


export function statusBadgeClass(status: ReconciliationJobStatus): string {
  switch (status) {
    case 'completed':
      return 'bg-[#dcfce7] text-[#166534] border-[#bbf7d0]';
    case 'needs_review':
      return 'bg-[#fef3c7] text-[#92400e] border-[#fde68a]';
    case 'failed':
      return 'bg-[#fee2e2] text-[#991b1b] border-[#fecaca]';
    default:
      return 'bg-[#eef9fe] text-[#075985] border-[#bae6fd]';
  }
}