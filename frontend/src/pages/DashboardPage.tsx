import {
  AlertCircle,
  ArrowRight,
  FolderOpen,
  Loader2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useEffect } from 'react';
import { AppHeader } from '../components/AppHeader';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import type { ReconciliationJobStatus } from '../types';
import { formatInrCompact, formatInrExact } from '../utils/formatters';

function statusBadgeStyle(status: ReconciliationJobStatus): {
  bg: string;
  color: string;
  border: string;
} {
  switch (status) {
    case 'completed':
      return { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' };
    case 'needs_review':
      return { bg: '#fef3c7', color: '#92400e', border: '#fde68a' };
    case 'failed':
      return { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' };
    default:
      return { bg: '#eef9fe', color: '#075985', border: '#bae6fd' };
  }
}

export function DashboardPage() {
  const { navigate } = useNavigationStore();
  const { accessToken, selectedTeamId } = useAuthStore();
  const {
    runs,
    setActiveRunId,
    resetSetupDraft,
    isDashboardLoading,
    dashboardError,
    clearDashboardError,
    loadRuns,
  } = useReconciliationStore();

  useEffect(() => {
    if (accessToken) {
      void loadRuns(accessToken, selectedTeamId);
    }
  }, [accessToken, selectedTeamId, loadRuns]);

  const teamRuns = runs.filter((run) => run.teamId === selectedTeamId);

  const handleStartNewRun = () => {
    resetSetupDraft();
    navigate('setup-step-1');
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />

      <main
        style={{
          margin: '0 2%',
          padding: '12px 10px 64px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 10,
            flexWrap: 'wrap',
            marginBottom: 24,
          }}
        >
          <button
            type="button"
            className="sirius-btn-secondary"
            disabled={isDashboardLoading || !accessToken}
            onClick={() => {
              if (accessToken) {
                void loadRuns(accessToken, selectedTeamId);
              }
            }}
            style={{
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <RefreshCw
              size={14}
              className={isDashboardLoading ? 'spin' : ''}
              aria-hidden="true"
            />
            <span>{isDashboardLoading ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="sirius-btn-primary"
            onClick={handleStartNewRun}
            style={{
              borderRadius: 10,
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>New reconciliation run</span>
          </button>
        </div>

        {dashboardError && (
          <div
            role="alert"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              background: '#fee2e2',
              border: '1px solid #fecaca',
              color: '#991b1b',
              borderRadius: 12,
              padding: '12px 16px',
              marginBottom: 20,
              fontSize: 14,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <AlertCircle size={16} aria-hidden="true" />
              {dashboardError}
            </span>
            <button
              type="button"
              onClick={clearDashboardError}
              style={{
                background: '#ffffff',
                border: '1px solid #fecaca',
                borderRadius: 8,
                padding: '4px 10px',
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

        {isDashboardLoading && teamRuns.length === 0 ? (
          <div
            aria-busy="true"
            aria-label="Loading reconciliation reports"
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            <div className="sirius-skeleton" style={{ borderRadius: 20, height: 224 }} />
            <div className="sirius-skeleton" style={{ borderRadius: 14, height: 76 }} />
            <div className="sirius-skeleton" style={{ borderRadius: 14, height: 76 }} />
          </div>
        ) : teamRuns.length === 0 ? (
          <div
            style={{
              border: '1px solid #d8e0e8',
              borderRadius: 16,
              padding: '48px 24px',
              textAlign: 'center',
              background: '#f8fafc',
            }}
          >
            <FolderOpen
              size={36}
              color="#64748b"
              style={{ marginBottom: 12 }}
              aria-hidden="true"
            />
            <h2
              style={{
                margin: '0 0 8px',
                fontSize: 18,
                fontWeight: 600,
                color: '#071c29',
              }}
            >
              No reconciliation runs in this workspace yet
            </h2>
            <p
              style={{
                margin: '0 0 20px',
                fontSize: 14,
                color: '#64748b',
                maxWidth: 440,
                marginInline: 'auto',
              }}
            >
              Start a new reconciliation run to upload your source CSV or Excel
              files to secure cloud storage and run automated AI reconciliation.
            </p>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={handleStartNewRun}
            >
              <Plus size={16} aria-hidden="true" />
              <span>New reconciliation run</span>
            </button>
          </div>
        ) : (
          <>
            {(() => {
              const latestRun = teamRuns[0];
              const isRunning = ![
                'completed',
                'needs_review',
                'failed',
              ].includes(latestRun.status);

              return (
                <section
                  aria-label="Latest reconciliation summary"
                  style={{
                    position: 'relative',
                    overflow: 'hidden',
                    background: '#071c29',
                    borderRadius: 20,
                    padding: '32px 36px',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 32,
                    flexWrap: 'wrap',
                  }}
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 320 200"
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transform: 'translate(-50%, -50%)',
                      width: 320,
                      height: 200,
                      pointerEvents: 'none',
                      opacity: 0.35,
                    }}
                  >
                    <g transform="rotate(-24 160 100)" fill="none" stroke="#6fdefe" strokeWidth="1">
                      <ellipse cx="160" cy="100" rx="115" ry="42" />
                      <ellipse cx="160" cy="100" rx="92" ry="32" />
                      <ellipse cx="160" cy="100" rx="68" ry="22" />
                    </g>
                    <path d="M118 28 v14 M111 35 h14" stroke="#6fdefe" strokeWidth="1.2" />
                    <circle cx="238" cy="36" r="3" fill="#6fdefe" />
                  </svg>

                  <div style={{ position: 'relative', zIndex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 20, fontWeight: 600, color: '#ffffff' }}>
                        {latestRun.templateLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          padding: '3px 10px',
                          borderRadius: 9999,
                          background: 'rgba(111, 222, 254, 0.16)',
                          color: '#6fdefe',
                          border: '1px solid rgba(111, 222, 254, 0.35)',
                        }}
                      >
                        {isRunning
                          ? `${latestRun.currentStage} · ${latestRun.progressPct}%`
                          : latestRun.statusLabel}
                      </span>
                    </div>
                    <div
                      style={{
                        marginTop: 12,
                        fontSize: 'clamp(36px, 4vw, 48px)',
                        fontWeight: 700,
                        lineHeight: 1.1,
                        letterSpacing: '-0.02em',
                      }}
                    >
                      {isRunning
                        ? `${latestRun.progressPct}%`
                        : formatInrCompact(latestRun.metrics.successfullyReconciledInr)}
                    </div>
                    <div style={{ marginTop: 6, fontSize: 14, color: '#94a3b8' }}>
                      {isRunning
                        ? `Processing ${latestRun.runName}...`
                        : 'Successfully reconciled'}
                    </div>
                    <button
                      type="button"
                      className="sirius-btn-primary"
                      onClick={() => {
                        setActiveRunId(latestRun.id);
                        navigate('report');
                      }}
                      style={{
                        marginTop: 22,
                        borderRadius: 10,
                        padding: '10px 18px',
                        fontSize: 14,
                        fontWeight: 600,
                      }}
                    >
                      {isRunning && <Loader2 size={14} className="spin" aria-hidden="true" />}
                      <span>{isRunning ? 'Watch live progress' : 'View report'}</span>
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <div
                    style={{
                      position: 'relative',
                      zIndex: 1,
                      background: 'rgba(255, 255, 255, 0.06)',
                      borderRadius: 16,
                      padding: '20px 24px',
                      minWidth: 300,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 16,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
                      <span style={{ fontSize: 13, color: '#94a3b8' }}>Under investigation</span>
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#ffffff' }}>
                        {formatInrCompact(latestRun.metrics.underInvestigationInr)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
                      <span style={{ fontSize: 13, color: '#94a3b8' }}>Pending human approval</span>
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#ffffff' }}>
                        {formatInrExact(latestRun.metrics.pendingHumanApprovalInr)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24 }}>
                      <span style={{ fontSize: 13, color: '#94a3b8', maxWidth: 160, lineHeight: 1.35 }}>
                        Recovered through automated resolution
                      </span>
                      <span style={{ fontSize: 15, fontWeight: 600, color: '#ffffff' }}>
                        {formatInrExact(latestRun.metrics.recoveredAutomatedInr)}
                      </span>
                    </div>
                  </div>
                </section>
              );
            })()}

            <section aria-label="Recent runs" style={{ marginTop: 36 }}>
              <h2
                style={{
                  margin: '0 0 14px',
                  fontSize: 20,
                  fontWeight: 700,
                  color: '#071c29',
                }}
              >
                Recent runs
              </h2>

              <div
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 14,
                  background: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                {teamRuns.map((run, index) => {
                  const badge = statusBadgeStyle(run.status);
                  const isRunning = !['completed', 'needs_review', 'failed'].includes(
                    run.status
                  );

                  return (
                    <button
                      key={run.id}
                      type="button"
                      onClick={() => {
                        setActiveRunId(run.id);
                        navigate('report');
                      }}
                      aria-label={`Open ${run.templateLabel} report generated on ${run.generatedDateLabel} (${run.id})`}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16,
                        padding: '16px 22px',
                        background: '#ffffff',
                        border: 'none',
                        borderTop: index === 0 ? 'none' : '1px solid #e2e8f0',
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 15, fontWeight: 600, color: '#071c29' }}>
                          {run.runName || run.templateLabel}
                        </span>
                        <span style={{ fontSize: 13, color: '#64748b' }}>
                          Generated on {run.generatedDateLabel}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 12,
                            fontWeight: 600,
                            padding: '2px 10px',
                            borderRadius: 9999,
                            background: badge.bg,
                            color: badge.color,
                            border: `1px solid ${badge.border}`,
                          }}
                        >
                          {isRunning && <Loader2 size={11} className="spin" aria-hidden="true" />}
                          <span>
                            {isRunning ? `${run.currentStage} (${run.progressPct}%)` : run.statusLabel}
                          </span>
                        </span>
                      </div>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: 14,
                          fontWeight: 600,
                          color: '#071c29',
                          flexShrink: 0,
                        }}
                      >
                        <span>{isRunning ? 'Live progress' : 'View report'}</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
