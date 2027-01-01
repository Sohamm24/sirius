import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Loader2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ReportSidebar } from '../components/ReportSidebar';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import {
  downloadReconciliationExcelApi,
  subscribeReconciliationStream,
} from '../utils/api';
import { formatInrCompact, formatInrExact } from '../utils/formatters';

const PIPELINE_STAGES = [
  { key: 'downloading', label: 'Storage Fetch' },
  { key: 'normalizing', label: 'Schema Normalization' },
  { key: 'matching', label: 'Deterministic Matching' },
  { key: 'ai_reconciling', label: 'Distributed AI & Thresholds' },
  { key: 'evaluating', label: 'Strong Evals' },
] as const;

const REPORT_SHELL_CLASS =
  'min-h-screen bg-white mx-[2%] px-[10px] pt-9 pb-16 grid grid-cols-[248px_minmax(0,1fr)] gap-11 items-start max-960:grid-cols-1 max-960:gap-6 max-960:px-[6px] max-960:pt-5 max-960:pb-12';

function stageOrder(status: string): number {
  switch (status) {
    case 'queued':
      return 0;
    case 'downloading':
      return 1;
    case 'normalizing':
      return 2;
    case 'matching':
      return 3;
    case 'ai_reconciling':
      return 4;
    case 'evaluating':
      return 5;
    case 'completed':
    case 'needs_review':
      return 6;
    default:
      return 0;
  }
}

export function ReportPage() {
  const { navigate } = useNavigationStore();
  const { accessToken } = useAuthStore();
  const {
    runs,
    activeRunId,
    isReportLoading,
    loadRunById,
    applyStreamEvent,
  } = useReconciliationStore();
  const [exportingKind, setExportingKind] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const activeRun = runs.find((run) => run.id === activeRunId) ?? runs[0];
  const runId = activeRun?.id;
  const runStatus = activeRun?.status;

  useEffect(() => {
    if (!accessToken || !runId) {
      return;
    }
    void loadRunById(accessToken, runId, true);
  }, [accessToken, runId, loadRunById]);

  useEffect(() => {
    if (!accessToken || !runId || !runStatus) {
      return;
    }
    const isTerminal =
      runStatus === 'completed' ||
      runStatus === 'needs_review' ||
      runStatus === 'failed';
    if (isTerminal) {
      return;
    }

    let pollInterval: number | undefined;

    const startPollingFallback = () => {
      if (pollInterval !== undefined) {
        return;
      }
      pollInterval = window.setInterval(() => {
        void loadRunById(accessToken, runId, true);
      }, 1500);
    };

    const unsubscribe = subscribeReconciliationStream(
      accessToken,
      runId,
      (event) => {
        applyStreamEvent(event);
        if (
          event.status === 'completed' ||
          event.status === 'needs_review' ||
          event.status === 'failed'
        ) {
          void loadRunById(accessToken, runId, true);
        }
      },
      () => {
        startPollingFallback();
      }
    );

    // Also do a light safety poll every 4s in case SSE misses final commit
    const safetyInterval = window.setInterval(() => {
      void loadRunById(accessToken, runId, true);
    }, 4000);

    return () => {
      unsubscribe();
      if (pollInterval !== undefined) {
        window.clearInterval(pollInterval);
      }
      window.clearInterval(safetyInterval);
    };
  }, [accessToken, runId, runStatus, applyStreamEvent, loadRunById]);

  if (isReportLoading && !activeRun) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <div className={REPORT_SHELL_CLASS}>
          <ReportSidebar activeTab="report" />
          <main>
            <div className="sirius-skeleton h-8 w-[280px] rounded-[8px]" />
            <div className="sirius-skeleton h-[140px] rounded-[16px] mt-[22px]" />
            <div className="sirius-skeleton h-[180px] rounded-[16px] mt-[22px]" />
          </main>
        </div>
      </div>
    );
  }

  if (!activeRun) {
    return (
      <div className="min-h-screen bg-white">
        <AppHeader />
        <div className={REPORT_SHELL_CLASS}>
          <ReportSidebar activeTab="report" />
          <main>
            <h1 className="m-0 text-[26px] font-bold">
              No reconciliation report selected
            </h1>
            <p className="text-[#64748b] mt-2">
              Return to the dashboard to select or create a reconciliation run.
            </p>
          </main>
        </div>
      </div>
    );
  }

  const isRunning = !['completed', 'needs_review', 'failed'].includes(
    activeRun.status
  );
  const currentStageIndex = stageOrder(activeRun.status);
  const pendingCasesCount = activeRun.reviewCases.filter(
    (item) => item.status === 'pending'
  ).length;

  const handleExportClick = async (kind: 'matched' | 'agent_resolved' | 'full') => {
    if (!accessToken || exportingKind) {
      return;
    }
    setExportingKind(kind);
    setExportError(null);
    try {
      await downloadReconciliationExcelApi(accessToken, activeRun.id, kind);
    } catch (error) {
      setExportError(
        error instanceof Error ? error.message : 'Unable to export Excel file.'
      );
    } finally {
      setExportingKind(null);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <AppHeader />
      <div className={REPORT_SHELL_CLASS}>
        <ReportSidebar activeTab="report" />

        <main>
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <h1 className="m-0 text-[28px] font-bold text-[#071c29]">
                Reconciliation report
              </h1>
              <p className="mt-[6px] mb-[22px] text-[14px] text-[#64748b]">
                {activeRun.templateLabel} · Generated on{' '}
                {activeRun.generatedDateLabel}
              </p>
            </div>

            {!isRunning && activeRun.status !== 'failed' && (
              <button
                type="button"
                className="sirius-btn-secondary rounded-[10px] px-[14px] py-[9px] text-[13px]"
                disabled={exportingKind !== null}
                onClick={() => void handleExportClick('full')}
              >
                {exportingKind === 'full' ? (
                  <Loader2 size={14} className="spin" aria-hidden="true" />
                ) : (
                  <Download size={14} aria-hidden="true" />
                )}
                <span>
                  {exportingKind === 'full' ? 'Generating...' : 'Full Audit Workbook (.xlsx)'}
                </span>
              </button>
            )}
          </div>

          {activeRun.status === 'failed' && (
            <div
              role="alert"
              className="flex items-start gap-[10px] bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] rounded-[14px] px-[18px] py-[14px] mb-[22px] text-[14px]"
            >
              <AlertCircle size={18} className="shrink-0 mt-[2px]" aria-hidden="true" />
              <div>
                <div className="font-bold">Reconciliation failed</div>
                <div className="mt-1">
                  {activeRun.errorMessage || 'An unexpected error occurred during processing.'}
                </div>
              </div>
            </div>
          )}

          {isRunning && (
            <section
              aria-label="Live reconciliation progress"
              className="bg-[#071c29] text-white rounded-[18px] px-[26px] py-6 mb-[26px]"
            >
              <div className="flex items-center justify-between gap-3 flex-wrap mb-[14px]">
                <div className="flex items-center gap-[10px]">
                  <Loader2 size={20} color="#6fdefe" className="spin" aria-hidden="true" />
                  <div>
                    <div className="text-[16px] font-bold">
                      {activeRun.currentStage}
                    </div>
                    <div className="text-[12px] text-[#94a3b8]">
                      Background worker streaming progress · Job ID {activeRun.id.slice(0, 8)}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[22px] font-bold text-[#6fdefe]">
                    {activeRun.progressPct}%
                  </div>
                  {activeRun.batchesTotal > 0 && (
                    <div className="text-[12px] text-[#94a3b8]">
                      LLM Batches: {activeRun.batchesCompleted}/{activeRun.batchesTotal}
                    </div>
                  )}
                </div>
              </div>

              <div
                role="progressbar"
                aria-valuenow={activeRun.progressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full bg-white/14 rounded-full overflow-hidden mb-[18px]"
              >
                <div
                  className="h-full bg-[#6fdefe] transition-[width] duration-350 ease-in-out"
                  style={{ width: `${Math.max(4, activeRun.progressPct)}%` }}
                />
              </div>

              <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-[10px] mb-[18px]">
                {PIPELINE_STAGES.map((stage, idx) => {
                  const stepNum = idx + 1;
                  const done = currentStageIndex > stepNum;
                  const active = currentStageIndex === stepNum;
                  return (
                    <div
                      key={stage.key}
                      className={`rounded-[10px] px-[10px] py-2 text-[12px] flex items-center gap-[6px] ${
                        active
                          ? 'bg-[#6fdefe]/16 border border-[#6fdefe]/50'
                          : 'bg-white/5 border border-white/8'
                      } ${
                        done
                          ? 'text-[#86efac]'
                          : active
                            ? 'text-[#6fdefe]'
                            : 'text-[#94a3b8]'
                      }`}
                    >
                      {done ? (
                        <CheckCircle2 size={13} aria-hidden="true" />
                      ) : active ? (
                        <Loader2 size={13} className="spin" aria-hidden="true" />
                      ) : (
                        <span className="w-[6px] h-[6px] rounded-full bg-[#64748b] inline-block" />
                      )}
                      <span className={active ? 'font-semibold' : 'font-medium'}>
                        {stage.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {activeRun.stageLogs.length > 0 && (
                <div className="bg-[#041019]/70 rounded-[10px] px-[14px] py-[10px] max-h-[140px] overflow-y-auto text-[12px] text-[#cbd5e1] flex flex-col gap-1">
                  {activeRun.stageLogs.slice(-6).map((log, i) => (
                    <div key={`${log.timestamp}-${i}`}>
                      <strong className="text-[#6fdefe]">[{log.stage}]</strong>{' '}
                      {log.message}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section
            aria-label="Reconciliation summary metrics"
            className="grid grid-cols-4 gap-4 mb-[22px] max-960:grid-cols-2 max-640:grid-cols-1"
          >
            <div className="bg-[#071c29] border border-[#071c29] text-white rounded-[14px] px-[18px] pt-[18px] pb-5">
              <div className="text-[22px] font-bold text-white leading-[1.2]">
                {isRunning
                  ? '...'
                  : formatInrCompact(activeRun.metrics.successfullyReconciledInr)}
              </div>
              <div className="mt-[6px] text-[12px] text-[#94a3b8] leading-[1.4]">
                Successfully reconciled
              </div>
            </div>

            <div className="bg-white border border-[#d8e0e8] rounded-[14px] px-[18px] pt-[18px] pb-5">
              <div className="text-[22px] font-bold text-[#071c29] leading-[1.2]">
                {isRunning
                  ? '...'
                  : formatInrCompact(activeRun.metrics.underInvestigationInr)}
              </div>
              <div className="mt-[6px] text-[12px] text-[#64748b] leading-[1.4]">
                Under investigation
              </div>
            </div>

            <div className="bg-white border border-[#d8e0e8] rounded-[14px] px-[18px] pt-[18px] pb-5">
              <div className="text-[22px] font-bold text-[#071c29] leading-[1.2]">
                {isRunning
                  ? '...'
                  : formatInrExact(activeRun.metrics.pendingHumanApprovalInr)}
              </div>
              <div className="mt-[6px] text-[12px] text-[#64748b] leading-[1.4]">
                Pending human approval
              </div>
            </div>

            <div className="bg-white border border-[#d8e0e8] rounded-[14px] px-[18px] pt-[18px] pb-5">
              <div className="text-[22px] font-bold text-[#071c29] leading-[1.2]">
                {isRunning
                  ? '...'
                  : formatInrExact(activeRun.metrics.recoveredAutomatedInr)}
              </div>
              <div className="mt-[6px] text-[12px] text-[#64748b] leading-[1.4]">
                Recovered through automated resolution
              </div>
            </div>
          </section>

          {exportError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] rounded-[12px] px-[14px] py-[10px] mb-[18px] text-[13px]"
            >
              <span>{exportError}</span>
              <button
                type="button"
                onClick={() => setExportError(null)}
                className="bg-white border border-[#fecaca] rounded-[8px] px-[9px] py-[3px] text-[12px] font-semibold text-[#991b1b] cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          <section aria-label="Case resolution overview" className="mt-7">
            <h2 className="mt-0 mb-3 text-[18px] font-bold text-[#071c29]">
              Case overview
            </h2>
            <div className="mt-0 bg-white border border-[#d8e0e8] rounded-[16px] overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-[22px] py-[18px] border-b border-[#e2e8f0]">
                <div>
                  <div className="text-[14px] font-semibold text-[#071c29]">
                    Cases resolved by agent
                  </div>
                  <div className="text-[14px] text-[#64748b] mt-[2px]">
                    Matched deterministically or auto-accepted above 90% confidence threshold
                  </div>
                </div>
                <span
                  className="inline-flex items-center gap-[5px] px-3 py-1 rounded-full text-[13px] font-bold bg-[#dcfce7] text-[#166534] border border-[#bbf7d0]"
                  aria-label={`${activeRun.agentResolvedCount} agent-resolved cases`}
                >
                  <span>{activeRun.agentResolvedCount}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-4 px-[22px] py-[18px] flex-wrap">
                <div>
                  <div className="text-[14px] font-semibold text-[#071c29]">
                    Human exception queue
                  </div>
                  <div className="text-[14px] text-[#64748b] mt-[2px]">
                    Below-threshold, high-value, or critical anomaly cases pending approval
                  </div>
                </div>
                <div className="inline-flex items-center gap-3">
                  <button
                    type="button"
                    className="sirius-btn-primary rounded-[10px] px-4 py-[9px] text-[13px] font-semibold"
                    disabled={isRunning}
                    onClick={() => navigate('human-review')}
                  >
                    <span>Review cases</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                  <span
                    className="inline-flex items-center gap-[5px] px-3 py-1 rounded-full text-[13px] font-bold bg-[#fee2e2] text-[#991b1b] border border-[#fecaca]"
                    aria-label={`${pendingCasesCount} human review cases pending`}
                  >
                    <span>{pendingCasesCount}</span>
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section aria-label="Report exports" className="mt-7">
            <h2 className="mt-0 mb-3 text-[18px] font-bold text-[#071c29]">
              Exports
            </h2>
            <div className="bg-white border border-[#d8e0e8] rounded-[16px] overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-[22px] py-4 border-b border-[#e2e8f0] flex-wrap">
                <span className="text-[14px] font-medium text-[#071c29]">
                  Matched transactions
                </span>
                <button
                  type="button"
                  className="sirius-btn-secondary rounded-[10px] px-[14px] py-2 text-[13px]"
                  disabled={isRunning || exportingKind !== null}
                  onClick={() => void handleExportClick('matched')}
                >
                  {exportingKind === 'matched' ? (
                    <Loader2 size={14} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  <span>{exportingKind === 'matched' ? 'Exporting...' : 'Download Excel'}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 px-[22px] py-4 flex-wrap">
                <span className="text-[14px] font-medium text-[#071c29]">
                  Cases resolved by agent
                </span>
                <button
                  type="button"
                  className="sirius-btn-secondary rounded-[10px] px-[14px] py-2 text-[13px]"
                  disabled={isRunning || exportingKind !== null}
                  onClick={() => void handleExportClick('agent_resolved')}
                >
                  {exportingKind === 'agent_resolved' ? (
                    <Loader2 size={14} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  <span>
                    {exportingKind === 'agent_resolved' ? 'Exporting...' : 'Download Excel'}
                  </span>
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
