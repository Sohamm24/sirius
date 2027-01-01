import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CaseReviewModal } from '../components/report/CaseReviewModal';
import { ReviewCasesTable } from '../components/report/ReviewCasesTable';
import { ReviewCasesToolbar } from '../components/report/ReviewCasesToolbar';
import { ReviewPagination } from '../components/report/ReviewPagination';
import { ReviewStatusBanner } from '../components/report/ReviewStatusBanner';
import { ReviewSummaryCards } from '../components/report/ReviewSummaryCards';
import { ReportSidebar } from '../components/ReportSidebar';
import { useAuthStore } from '../stores/useAuthStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import type { CaseResolutionStatus, ReviewCase } from '../types';
import {
  formatCaseDecisionNotice,
  paginateItems,
} from '../utils/reviewHelpers';

const PAGE_SIZE = 8;

const REPORT_SHELL_CLASS =
  'min-h-screen bg-white mx-[2%] px-[10px] pt-9 pb-16 grid grid-cols-[248px_minmax(0,1fr)] gap-11 items-start max-960:grid-cols-1 max-960:gap-6 max-960:px-[6px] max-960:pt-5 max-960:pb-12';

export function HumanReviewPage() {
  const { accessToken } = useAuthStore();
  const {
    runs,
    activeRunId,
    isUpdatingCase,
    loadRunById,
    submitCaseDecision,
  } = useReconciliationStore();
  const [selectedCase, setSelectedCase] = useState<ReviewCase | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending'>('all');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const activeRun = runs.find((run) => run.id === activeRunId) ?? runs[0];

  useEffect(() => {
    if (accessToken && activeRun?.id) {
      void loadRunById(accessToken, activeRun.id, true);
    }
  }, [accessToken, activeRun?.id, loadRunById]);

  if (!activeRun) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <div className={REPORT_SHELL_CLASS}>
          <ReportSidebar activeTab="human-review" />
          <main>
            <h1 className="m-0 text-[26px] font-bold">
              No reconciliation report selected
            </h1>
          </main>
        </div>
      </div>
    );
  }

  const pendingCases = activeRun.reviewCases.filter(
    (item) => item.status === 'pending'
  );
  const filteredCases =
    statusFilter === 'pending' ? pendingCases : activeRun.reviewCases;

  const {
    totalPages,
    safePage,
    startIndex,
    visibleItems: visibleCases,
  } = paginateItems(filteredCases, currentPage, PAGE_SIZE);

  const handleSaveDecision = async (
    caseId: string,
    caseCode: string,
    status: CaseResolutionStatus,
    note: string
  ): Promise<boolean> => {
    if (!accessToken) {
      return false;
    }
    const ok = await submitCaseDecision(
      accessToken,
      activeRun.id,
      caseId,
      status,
      note
    );
    if (ok) {
      setStatusNotice(formatCaseDecisionNotice(caseCode, status));
    }
    return ok;
  };

  return (
    <div className="min-h-screen bg-white">
      <AppHeader />
      <div className={REPORT_SHELL_CLASS}>
        <ReportSidebar activeTab="human-review" />

        <main>
          <div>
            <h1 className="m-0 text-[28px] font-bold text-[#071c29]">
              Human review cases
            </h1>
            <p className="mt-[6px] mb-[22px] text-[14px] text-[#64748b]">
              Critical anomalies and below-threshold AI matches routed to the exception queue.
            </p>
          </div>

          <ReviewSummaryCards
            pendingCount={pendingCases.length}
            pendingAmountInr={activeRun.metrics.pendingHumanApprovalInr}
          />

          {statusNotice && (
            <ReviewStatusBanner
              message={statusNotice}
              onDismiss={() => setStatusNotice(null)}
            />
          )}

          <ReviewCasesToolbar
            statusFilter={statusFilter}
            totalCount={activeRun.reviewCases.length}
            pendingCount={pendingCases.length}
            filteredCount={filteredCases.length}
            startIndex={startIndex}
            pageSize={PAGE_SIZE}
            onFilterChange={(filter) => {
              setStatusFilter(filter);
              setCurrentPage(1);
            }}
          />

          <ReviewCasesTable
            cases={visibleCases}
            onSelectCase={setSelectedCase}
          />

          <ReviewPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
          />
        </main>

        <CaseReviewModal
          key={selectedCase?.id ?? 'closed'}
          reviewCase={selectedCase}
          isSubmitting={isUpdatingCase}
          onClose={() => setSelectedCase(null)}
          onSaveDecision={handleSaveDecision}
        />
      </div>
    </div>
  );
}
