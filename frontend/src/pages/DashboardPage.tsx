import {
  AlertCircle,
  ArrowRight,
  FolderOpen,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { DemoBadge } from '../components/DemoBadge';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import { formatInrCompact, formatInrExact } from '../utils/formatters';

export function DashboardPage() {
  const { navigate } = useNavigationStore();
  const { selectedTeamId } = useAuthStore();
  const {
    runs,
    setActiveRunId,
    resetSetupDraft,
    isDashboardLoading,
    dashboardError,
    simulateDashboardRefresh,
    clearDashboardError,
  } = useReconciliationStore();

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
          maxWidth: 1080,
          margin: '0 auto',
          padding: '12px 32px 64px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 22,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={handleStartNewRun}
              style={{
                borderRadius: 12,
                padding: '12px 22px',
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
              <span>new reconciliation run</span>
            </button>
            <DemoBadge label="Illustrative demo runs" />
          </div>

          <button
            type="button"
            className="sirius-btn-secondary"
            onClick={() => simulateDashboardRefresh(false)}
            disabled={isDashboardLoading}
            style={{ padding: '8px 14px', fontSize: 13 }}
          >
            <RefreshCw
              size={14}
              className={isDashboardLoading ? 'spin' : ''}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>

        <hr
          style={{
            border: 'none',
            borderTop: '1px solid #071c29',
            margin: '0 0 28px',
            opacity: 0.75,
          }}
        />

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

        {isDashboardLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading reconciliation reports"
            style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
          >
            {[1, 2].map((skeleton) => (
              <div
                key={skeleton}
                style={{
                  border: '1px solid #e2e8f0',
                  borderRadius: 16,
                  padding: 24,
                  background: '#f8fafc',
                  height: 148,
                }}
              />
            ))}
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
                maxWidth: 420,
                marginInline: 'auto',
              }}
            >
              Start a new reconciliation run to select a template and stage
              your source CSV or Excel files.
            </p>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={handleStartNewRun}
            >
              <Plus size={16} aria-hidden="true" />
              <span>new reconciliation run</span>
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {teamRuns.map((run) => (
              <article
                key={run.id}
                className="dashboard-run-card"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveRunId(run.id);
                    navigate('report');
                  }}
                  aria-label={`Open ${run.templateLabel} report generated on ${run.generatedDateLabel} (${run.id})`}
                  className="dashboard-run-card-button"
                >
                  <div className="dashboard-run-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: 15,
                          fontWeight: 600,
                          color: '#071c29',
                        }}
                      >
                        {run.templateLabel} report generated on{' '}
                        {run.generatedDateLabel}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 600,
                          color: '#475569',
                          background: '#f1f5f9',
                          borderRadius: 9999,
                          padding: '2px 9px',
                        }}
                      >
                        {run.id} · {run.runName}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          fontWeight: 500,
                          color: '#0f293a',
                          background: '#eef9fe',
                          border: '1px solid #bae6fd',
                          borderRadius: 9999,
                          padding: '2px 9px',
                        }}
                      >
                        {run.statusLabel}
                      </span>
                    </div>
                    <ArrowRight size={18} color="#071c29" aria-hidden="true" />
                  </div>

                  <div className="dashboard-run-metrics">
                    <div>
                      <div className="metric-value">
                        {formatInrCompact(run.metrics.successfullyReconciledInr)}
                      </div>
                      <div className="metric-label">Successfully reconciled</div>
                    </div>
                    <div>
                      <div className="metric-value">
                        {formatInrCompact(run.metrics.underInvestigationInr)}
                      </div>
                      <div className="metric-label">Under investigation</div>
                    </div>
                    <div>
                      <div className="metric-value">
                        {formatInrExact(run.metrics.pendingHumanApprovalInr)}
                      </div>
                      <div className="metric-label">Pending human approval</div>
                    </div>
                    <div>
                      <div className="metric-value">
                        {formatInrExact(run.metrics.recoveredAutomatedInr)}
                      </div>
                      <div className="metric-label">
                        Recovered through automated resolution
                      </div>
                    </div>
                  </div>
                </button>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
