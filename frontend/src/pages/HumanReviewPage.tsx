import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { CaseReviewModal } from '../components/CaseReviewModal';
import { ReportSidebar } from '../components/ReportSidebar';
import { useAuthStore } from '../stores/useAuthStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import type { CaseResolutionStatus, ReviewCase } from '../types';
import { formatInrExact } from '../utils/formatters';

const PAGE_SIZE = 8;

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
      <div style={{ minHeight: '100vh', background: '#ffffff' }}>
        <AppHeader />
        <div className="report-page-shell">
          <ReportSidebar activeTab="human-review" />
          <main className="report-main-content">
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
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

  const totalPages = Math.max(1, Math.ceil(filteredCases.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const visibleCases = filteredCases.slice(startIndex, startIndex + PAGE_SIZE);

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
      setStatusNotice(
        `${caseCode} saved (${
          status === 'approved'
            ? 'Approved match'
            : status === 'escalated'
              ? 'Escalated'
              : 'Returned to pending'
        }).`
      );
    }
    return ok;
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />
      <div className="report-page-shell">
        <ReportSidebar activeTab="human-review" />

        <main className="report-main-content">
          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 28,
                fontWeight: 700,
                color: '#071c29',
              }}
            >
              Human review cases
            </h1>
            <p style={{ margin: '6px 0 22px', fontSize: 14, color: '#64748b' }}>
              Critical anomalies and below-threshold AI matches routed to the exception queue.
            </p>
          </div>

          <section
            aria-label="Pending human approval summary"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
              marginBottom: 28,
            }}
          >
            <div
              style={{
                background: '#eef9fe',
                border: '1px solid #d8e0e8',
                borderRadius: 14,
                padding: '18px 20px',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#071c29' }}>
                Cases pending review
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: 32,
                  fontWeight: 700,
                  color: '#071c29',
                  lineHeight: 1.1,
                }}
              >
                {pendingCases.length}
              </div>
              <div style={{ marginTop: 6, fontSize: 13, color: '#64748b' }}>
                Cases that need a decision
              </div>
            </div>

            <div
              style={{
                background: '#ffffff',
                border: '1px solid #d8e0e8',
                borderRadius: 14,
                padding: '18px 20px',
              }}
            >
              <div style={{ fontSize: 13, fontWeight: 600, color: '#071c29' }}>
                Amount pending approval
              </div>
              <div
                style={{
                  marginTop: 8,
                  fontSize: 32,
                  fontWeight: 700,
                  color: '#071c29',
                  lineHeight: 1.1,
                }}
              >
                {formatInrExact(activeRun.metrics.pendingHumanApprovalInr)}
              </div>
              <div style={{ marginTop: 6, fontSize: 13, color: '#64748b' }}>
                Total value awaiting human approval
              </div>
            </div>
          </section>

          {statusNotice && (
            <div
              role="status"
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                background: '#dcfce7',
                border: '1px solid #bbf7d0',
                color: '#166534',
                borderRadius: 12,
                padding: '10px 16px',
                marginBottom: 18,
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>{statusNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusNotice(null)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #bbf7d0',
                  borderRadius: 8,
                  padding: '3px 9px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#166534',
                  cursor: 'pointer',
                }}
              >
                Dismiss
              </button>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <h2
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 600,
                color: '#071c29',
              }}
            >
              transactions marked for review
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: '#64748b' }}>
                {filteredCases.length === 0
                  ? 'Showing 0 cases'
                  : `Showing ${startIndex + 1}–${Math.min(
                      startIndex + PAGE_SIZE,
                      filteredCases.length
                    )} of ${filteredCases.length} cases`}
              </span>

              <div
                role="group"
                aria-label="Filter cases"
                style={{ display: 'inline-flex', gap: 6 }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 9999,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: '1px solid #d8e0e8',
                    background: statusFilter === 'all' ? '#071c29' : '#ffffff',
                    color: statusFilter === 'all' ? '#ffffff' : '#071c29',
                  }}
                >
                  All ({activeRun.reviewCases.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('pending');
                    setCurrentPage(1);
                  }}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 9999,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: '1px solid #d8e0e8',
                    background: statusFilter === 'pending' ? '#071c29' : '#ffffff',
                    color: statusFilter === 'pending' ? '#ffffff' : '#071c29',
                  }}
                >
                  Pending ({pendingCases.length})
                </button>
              </div>
            </div>
          </div>

          <div className="review-table-container">
            <table className="review-table">
              <thead>
                <tr>
                  <th scope="col">CASE</th>
                  <th scope="col">SOURCE</th>
                  <th scope="col">REASON & CONFIDENCE</th>
                  <th scope="col">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {visibleCases.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      style={{
                        textAlign: 'center',
                        padding: 32,
                        color: '#64748b',
                      }}
                    >
                      No cases match the current filter.
                    </td>
                  </tr>
                ) : (
                  visibleCases.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 600, color: '#071c29' }}>
                            {item.caseCode}
                          </span>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              padding: '2px 8px',
                              borderRadius: 9999,
                              background:
                                item.severity === 'critical'
                                  ? '#fee2e2'
                                  : item.severity === 'high'
                                    ? '#ffedd5'
                                    : '#f1f5f9',
                              color:
                                item.severity === 'critical'
                                  ? '#991b1b'
                                  : item.severity === 'high'
                                    ? '#9a3412'
                                    : '#334155',
                            }}
                          >
                            {item.severity}
                          </span>
                          {item.status === 'approved' && (
                            <span className="case-status-pill is-approved">
                              <CheckCircle2 size={12} aria-hidden="true" />
                              Approved
                            </span>
                          )}
                          {item.status === 'escalated' && (
                            <span className="case-status-pill is-escalated">
                              <AlertCircle size={12} aria-hidden="true" />
                              Escalated
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ color: '#475569' }}>{item.source}</td>
                      <td style={{ color: '#475569' }}>
                        {item.reason} ({formatInrExact(item.amountInr)})
                        {item.aiConfidence !== null && (
                          <span style={{ marginLeft: 8, fontSize: 12, color: '#64748b' }}>
                            · {Math.round(item.aiConfidence * 100)}% AI conf
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => setSelectedCase(item)}
                          style={{
                            background: '#ffffff',
                            border: '1px solid #d8e0e8',
                            borderRadius: 8,
                            padding: '6px 16px',
                            fontSize: 13,
                            fontWeight: 600,
                            color: '#071c29',
                            cursor: 'pointer',
                          }}
                        >
                          Review
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Review cases pagination"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                marginTop: 18,
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: 13, color: '#64748b' }}>
                Page {safePage} of {totalPages}
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="sirius-btn-secondary"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  style={{ padding: '7px 14px', fontSize: 13 }}
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  className="sirius-btn-secondary"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  style={{ padding: '7px 14px', fontSize: 13 }}
                >
                  <span>Next</span>
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </nav>
          )}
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
