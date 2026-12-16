import {
  ArrowRight,
  Download,
  Info,
} from 'lucide-react';
import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { ReportSidebar } from '../components/ReportSidebar';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import { formatInrCompact, formatInrExact } from '../utils/formatters';

export function ReportPage() {
  const { navigate } = useNavigationStore();
  const { runs, activeRunId } = useReconciliationStore();
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const activeRun = runs.find((run) => run.id === activeRunId) ?? runs[0];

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

  const pendingCasesCount = activeRun.reviewCases.filter(
    (item) => item.status === 'pending'
  ).length;

  const handleDemoExportClick = (exportType: string) => {
    setExportNotice(
      `${exportType} Excel export is not connected in this frontend demo (no backend export service).`
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />
      <div className="report-page-shell">
        <ReportSidebar activeTab="report" />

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
              Reconciliation report
            </h1>
            <p
              style={{
                margin: '6px 0 22px',
                fontSize: 14,
                color: '#64748b',
              }}
            >
              {activeRun.templateLabel} · Generated on{' '}
              {activeRun.generatedDateLabel}
            </p>
          </div>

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
                {formatInrCompact(activeRun.metrics.successfullyReconciledInr)}
              </div>
              <div className="metric-label" style={{ color: '#94a3b8' }}>
                Successfully reconciled
              </div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {formatInrCompact(activeRun.metrics.underInvestigationInr)}
              </div>
              <div className="metric-label">Under investigation</div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {formatInrExact(activeRun.metrics.pendingHumanApprovalInr)}
              </div>
              <div className="metric-label">Pending human approval</div>
            </div>

            <div className="report-metric-card">
              <div className="metric-value">
                {formatInrExact(activeRun.metrics.recoveredAutomatedInr)}
              </div>
              <div className="metric-label">
                Recovered through automated resolution
              </div>
            </div>
          </section>

          {exportNotice && (
            <div
              role="status"
              aria-live="polite"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                background: '#eef9fe',
                border: '1px solid #bae6fd',
                color: '#071c29',
                borderRadius: 12,
                padding: '12px 16px',
                marginBottom: 18,
                fontSize: 13,
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <Info size={16} aria-hidden="true" />
                <span>{exportNotice}</span>
              </span>
              <button
                type="button"
                onClick={() => setExportNotice(null)}
                style={{
                  background: '#ffffff',
                  border: '1px solid #bae6fd',
                  borderRadius: 8,
                  padding: '4px 10px',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#071c29',
                  cursor: 'pointer',
                }}
              >
                Dismiss
              </button>
            </div>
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
                    Cases resolved through automated reconciliation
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
                  <div className="overview-title">Human review cases</div>
                  <div className="overview-subtitle" style={{ marginTop: 2 }}>
                    Cases pending human review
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
                  onClick={() => handleDemoExportClick('Matched transactions')}
                  style={{ borderRadius: 10, padding: '8px 14px', fontSize: 13 }}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Download Excel</span>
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
                  onClick={() => handleDemoExportClick('Cases resolved by agent')}
                  style={{ borderRadius: 10, padding: '8px 14px', fontSize: 13 }}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Download Excel</span>
                </button>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
