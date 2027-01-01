import type { CaseResolutionStatus } from '../types';

export function formatCaseDecisionNotice(
  caseCode: string,
  status: CaseResolutionStatus
): string {
  const label =
    status === 'approved'
      ? 'Approved match'
      : status === 'escalated'
        ? 'Escalated'
        : 'Returned to pending';
  return `${caseCode} saved (${label}).`;
}

export function formatCasesRangeLabel(
  startIndex: number,
  pageSize: number,
  totalCount: number
): string {
  if (totalCount === 0) {
    return 'Showing 0 cases';
  }
  const end = Math.min(startIndex + pageSize, totalCount);
  return `Showing ${startIndex + 1}–${end} of ${totalCount} cases`;
}

export function paginateItems<T>(
  items: T[],
  currentPage: number,
  pageSize: number
): {
  totalPages: number;
  safePage: number;
  startIndex: number;
  visibleItems: T[];
} {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const visibleItems = items.slice(startIndex, startIndex + pageSize);

  return { totalPages, safePage, startIndex, visibleItems };
}
