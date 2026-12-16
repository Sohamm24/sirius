import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  Download,
  FileCheck2,
  Loader2,
  ShieldCheck,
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
      <div style={{ minHeight: '100vh', background: '#ffffff' }}>
        <AppHeader />
        <div className="report-page-shell">
          <ReportSidebar activeTab="report" />
          <main className="report-main-content">
            <div className="sirius-skeleton" style={{ height: 32, width: 280, borderRadius: 8 }} />
            <div
              className="sirius-skeleton"
              style={{ height: 140, borderRadius: 16, marginTop: 22 }}
            />
            <div
              className="sirius-skeleton"
              style={{ height: 180, borderRadius: 16, marginTop: 22 }}
            />
          </main>
        </div>
      </div>
    );
  }

  if (!activeRun) {
    return (
      <div style={{ minHeight: '100vh', background: '#ffffff' }}>
        <AppHeader />
        <div className="report-page-shell">
          <ReportSidebar activeTab="report" />
          <main className="report-main-content">
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 700 }}>
              No reconciliation report selected
            </h1>
            <p style={{ color: '#64748b', marginTop: 8 }}>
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
  const normFiles = Object.values(activeRun.normalizationSummary || {});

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
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />
      <div className="report-page-shell">
        <ReportSidebar activeTab="report" />

        <main className="report-main-content">
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <h1
                style={{
                  margin: 0,
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#071c29',
                }}
              >
                Reconciliation report
              </h1>
              <p
                style={{
                  margin: '6px 0 22px',
                  fontSize: 14,
                  color: '#64748b',
                }}
              >
                {activeRun.runName} · {activeRun.templateLabel} · Generated on{' '}
                {activeRun.generatedDateLabel}
              </p>
            </div>

            {!isRunning && activeRun.status !== 'failed' && (
              <button
                type="button"
                className="sirius-btn-secondary"
                disabled={exportingKind !== null}
                onClick={() => void handleExportClick('full')}
                style={{ borderRadius: 10, padding: '9px 14px', fontSize: 13 }}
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
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 10,
                background: '#fee2e2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                borderRadius: 14,
                padding: '14px 18px',
                marginBottom: 22,
                fontSize: 14,
              }}
            >
              <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 700 }}>Reconciliation failed</div>
                <div style={{ marginTop: 4 }}>
                  {activeRun.errorMessage || 'An unexpected error occurred during processing.'}
                </div>
              </div>
            </div>
          )}

          {isRunning && (
            <section
              aria-label="Live reconciliation progress"
              style={{
                background: '#071c29',
                color: '#ffffff',
                borderRadius: 18,
                padding: '24px 26px',
                marginBottom: 26,
              }}
            >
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Loader2 size={20} color="#6fdefe" className="spin" aria-hidden="true" />
                  <div>
                    <div style={{ fontSize: 16, fontWeight: 700 }}>
                      {activeRun.currentStage}
                    </div>
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>
                      Background worker streaming progress · Job ID {activeRun.id.slice(0, 8)}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: '#6fdefe' }}>
                    {activeRun.progressPct}%
                  </div>
                  {activeRun.batchesTotal > 0 && (
                    <div style={{ fontSize: 12, color: '#94a3b8' }}>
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
                style={{
                  height: 8,
                  width: '100%',
                  background: 'rgba(255, 255, 255, 0.14)',
                  borderRadius: 9999,
                  overflow: 'hidden',
                  marginBottom: 18,
                }}
              >
                <div
                  style={{
                    width: `${Math.max(4, activeRun.progressPct)}%`,
                    height: '100%',
                    background: '#6fdefe',
                    transition: 'width 0.35s ease',
                  }}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                  gap: 10,
                  marginBottom: 18,
                }}
              >
                {PIPELINE_STAGES.map((stage, idx) => {
                  const stepNum = idx + 1;
                  const done = currentStageIndex > stepNum;
                  const active = currentStageIndex === stepNum;
                  return (
                    <div
                      key={stage.key}
                      style={{
                        background: active
                          ? 'rgba(111, 222, 254, 0.16)'
                          : 'rgba(255, 255, 255, 0.05)',
                        border: active
                          ? '1px solid rgba(111, 222, 254, 0.5)'
                          : '1px solid rgba(255, 255, 255, 0.08)',
                        borderRadius: 10,
                        padding: '8px 10px',
                        fontSize: 12,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: done ? '#86efac' : active ? '#6fdefe' : '#94a3b8',
                      }}
                    >
                      {done ? (
                        <CheckCircle2 size={13} aria-hidden="true" />
                      ) : active ? (
                        <Loader2 size={13} className="spin" aria-hidden="true" />
                      ) : (
                        <span
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: 9999,
                            background: '#64748b',
                            display: 'inline-block',
                          }}
                        />
                      )}
                      <span style={{ fontWeight: active ? 600 : 500 }}>{stage.label}</span>
                    </div>
                  );
                })}
              </div>

              {activeRun.stageLogs.length > 0 && (
                <div
                  style={{
                    background: 'rgba(4, 16, 25, 0.7)',
                    borderRadius: 10,
                    padding: '10px 14px',
                    maxHeight: 140,
                    overflowY: 'auto',
                    fontSize: 12,
                    color: '#cbd5e1',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {activeRun.stageLogs.slice(-6).map((log, i) => (
                    <div key={`${log.timestamp}-${i}`}>
                      <strong style={{ color: '#6fdefe' }}>[{log.stage}]</strong>{' '}
                      {log.message}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          <section
            aria-label="Reconciliation summary metrics"
            className="report-metrics-grid"
          >
            <div
              className="report-metric-card"
              style={{
                background: '#071c29',
                borderColor: '#071c29',
                color: '#ffffff',
              }}
            >
              <div className="metric-value" style={{ color: '#ffffff' }}>
                {isRunning
                  ? '...'
                  : formatInrCompact(activeRun.metrics.successfullyReconciledInr)}
              </div>
              <div className="metric-label" style={{ color: '#94a3b8' }}>
                Successfully reconciled
              </div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {isRunning
                  ? '...'
                  : formatInrCompact(activeRun.metrics.underInvestigationInr)}
              </div>
              <div className="metric-label">Under investigation</div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {isRunning
                  ? '...'
                  : formatInrExact(activeRun.metrics.pendingHumanApprovalInr)}
              </div>
              <div className="metric-label">Pending human approval</div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {isRunning
                  ? '...'
                  : formatInrExact(activeRun.metrics.recoveredAutomatedInr)}
              </div>
              <div className="metric-label">
                Recovered through automated resolution
              </div>
            </div>
          </section>

          {exportError && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                background: '#fee2e2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                borderRadius: 12,
                padding: '10px 14px',
                marginBottom: 18,
                fontSize: 13,
              }}
            >
              <span>{exportError}</span>
              <button
                type="button"
                onClick={() => setExportError(null)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #fecaca',
                  borderRadius: 8,
                  padding: '3px 9px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#991b1b',
                  cursor: 'pointer',
                }}
              >
                Dismiss
              </button>
            </div>
          )}

          {normFiles.length > 0 && (
            <section aria-label="Normalized input schemas" style={{ marginTop: 28 }}>
              <h2
                style={{
                  margin: '0 0 12px',
                  fontSize: 18,
                  fontWeight: 700,
                  color: '#071c29',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <FileCheck2 size={18} aria-hidden="true" />
                <span>Canonical schema normalization ({normFiles.length} sources)</span>
              </h2>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                  gap: 14,
                }}
              >
                {normFiles.map((file) => (
                  <div
                    key={file.source_role}
                    style={{
                      background: '#f8fafc',
                      border: '1px solid #d8e0e8',
                      borderRadius: 14,
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#071c29' }}>
                      {file.source_role}
                    </div>
                    <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                      {file.file_name}
                    </div>
                    <div
                      style={{
                        marginTop: 10,
                        fontSize: 13,
                        color: '#071c29',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>Normalized rows:</span>
                      <strong>{file.normalized_row_count}</strong>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: '#071c29',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>Mapped fields:</span>
                      <strong>{Object.keys(file.canonical_mapping || {}).length}</strong>
                    </div>
                    <div
                      style={{
                        fontSize: 13,
                        color: '#071c29',
                        display: 'flex',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span>Gross volume:</span>
                      <strong>{formatInrCompact(file.total_gross_amount)}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section aria-label="Case resolution overview" style={{ marginTop: 28 }}>
            <h2
              style={{
                margin: '0 0 12px',
                fontSize: 18,
                fontWeight: 700,
                color: '#071c29',
              }}
            >
              Case overview
            </h2>
            <div className="report-overview-card" style={{ marginTop: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '18px 22px',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <div>
                  <div className="overview-title">Cases resolved by agent</div>
                  <div className="overview-subtitle" style={{ marginTop: 2 }}>
                    Matched deterministically or auto-accepted above 90% confidence threshold
                  </div>
                </div>
                <span
                  className="status-count-badge is-green"
                  aria-label={`${activeRun.agentResolvedCount} agent-resolved cases`}
                >
                  <span>{activeRun.agentResolvedCount}</span>
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '18px 22px',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <div className="overview-title">Human exception queue</div>
                  <div className="overview-subtitle" style={{ marginTop: 2 }}>
                    Below-threshold, high-value, or critical anomaly cases pending approval
                  </div>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                  <span
                    className="status-count-badge is-red"
                    aria-label={`${pendingCasesCount} human review cases pending`}
                  >
                    <span>{pendingCasesCount}</span>
                  </span>
                  <button
                    type="button"
                    className="sirius-btn-primary"
                    disabled={isRunning}
                    onClick={() => navigate('human-review')}
                    style={{
                      borderRadius: 10,
                      padding: '9px 16px',
                      fontSize: 13,
                      fontWeight: 600,
                    }}
                  >
                    <span>Review cases</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {activeRun.evals && (
            <section aria-label="AI evaluation metrics" style={{ marginTop: 28 }}>
              <h2
                style={{
                  margin: '0 0 12px',
                  fontSize: 18,
                  fontWeight: 700,
                  color: '#071c29',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <ShieldCheck size={18} aria-hidden="true" />
                <span>AI Reconciliation Evals & Audit Scorecard</span>
              </h2>
              <div
                style={{
                  background: '#ffffff',
                  border: '1px solid #d8e0e8',
                  borderRadius: 16,
                  padding: '18px 22px',
                }}
              >
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: 14,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Overall Eval Score</div>
                    <div style={{ fontSize: 24, fontWeight: 700, color: '#071c29' }}>
                      {Math.round(activeRun.evals.overallEvalScore * 100)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Grounding</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: '#166534' }}>
                      {Math.round(activeRun.evals.groundingScore * 100)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Math Consistency</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: '#071c29' }}>
                      {Math.round(activeRun.evals.mathConsistencyScore * 100)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Policy Compliance</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: '#071c29' }}>
                      {Math.round(activeRun.evals.policyComplianceScore * 100)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>LLM Judge Agreement</div>
                    <div style={{ fontSize: 20, fontWeight: 700, color: '#071c29' }}>
                      {Math.round(activeRun.evals.judgeAgreementScore * 100)}%
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#64748b' }}>Hallucinations</div>
                    <div
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        color: activeRun.evals.hallucinationCount === 0 ? '#166534' : '#991b1b',
                      }}
                    >
                      {activeRun.evals.hallucinationCount}
                    </div>
                  </div>
                </div>

                {(() => {
                  const llmTel = (activeRun.evals.evalBreakdown?.llm_telemetry ?? {}) as {
                    batches_total?: number;
                    total_tokens?: number;
                    elapsed_ms?: number;
                    model_distribution?: Record<string, number>;
                  };
                  const distEntries = Object.entries(llmTel.model_distribution ?? {});
                  if (distEntries.length === 0) {
                    return null;
                  }
                  return (
                    <div
                      style={{
                        marginTop: 16,
                        paddingTop: 14,
                        borderTop: '1px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        fontSize: 12,
                        color: '#475569',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Cpu size={14} aria-hidden="true" />
                        <strong>Distributed LLM Load:</strong>
                        {distEntries.map(([model, count]) => `${model} (${count})`).join(' · ')}
                      </span>
                      <span>
                        {llmTel.batches_total ?? 0} batches · {llmTel.total_tokens ?? 0} tokens ·{' '}
                        {((llmTel.elapsed_ms ?? 0) / 1000).toFixed(1)}s
                      </span>
                    </div>
                  );
                })()}
              </div>
            </section>
          )}

          <section aria-label="Report exports" style={{ marginTop: 28 }}>
            <h2
              style={{
                margin: '0 0 12px',
                fontSize: 18,
                fontWeight: 700,
                color: '#071c29',
              }}
            >
              Exports
            </h2>
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #d8e0e8',
                borderRadius: 16,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '16px 22px',
                  borderBottom: '1px solid #e2e8f0',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 500, color: '#071c29' }}>
                  Matched transactions
                </span>
                <button
                  type="button"
                  className="sirius-btn-secondary"
                  disabled={isRunning || exportingKind !== null}
                  onClick={() => void handleExportClick('matched')}
                  style={{ borderRadius: 10, padding: '8px 14px', fontSize: 13 }}
                >
                  {exportingKind === 'matched' ? (
                    <Loader2 size={14} className="spin" aria-hidden="true" />
                  ) : (
                    <Download size={14} aria-hidden="true" />
                  )}
                  <span>{exportingKind === 'matched' ? 'Exporting...' : 'Download Excel'}</span>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 16,
                  padding: '16px 22px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 500, color: '#071c29' }}>
                  Cases resolved by agent
                </span>
                <button
                  type="button"
                  className="sirius-btn-secondary"
                  disabled={isRunning || exportingKind !== null}
                  onClick={() => void handleExportClick('agent_resolved')}
                  style={{ borderRadius: 10, padding: '8px 14px', fontSize: 13 }}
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
