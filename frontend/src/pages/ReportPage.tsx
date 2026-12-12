import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  Info,
} from 'lucide-react';
import { useState } from 'react';
import { DemoBadge } from '../components/DemoBadge';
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
    <div className="report-page-shell">
      <ReportSidebar activeTab="report" />

      <main className="report-main-content">
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 12,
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
              reconciliation report
            </h1>
            <p
              style={{
                margin: '6px 0 0',
                fontSize: 14,
                color: '#64748b',
              }}
            >
              {activeRun.templateLabel} · generated on{' '}
              {activeRun.generatedDateLabel} · {activeRun.id}
            </p>
          </div>
          <DemoBadge label="Illustrative demo data" />
        </div>

        <hr
          style={{
            border: 'none',
            borderTop: '1px solid #e2e8f0',
            margin: '20px 0 24px',
          }}
        />

        <section
          aria-label="Reconciliation summary metrics"
          className="report-metrics-grid"
        >
          <div className="report-metric-card">
            <div className="metric-value">
              {formatInrCompact(activeRun.metrics.successfullyReconciledInr)}
            </div>
            <div className="metric-label">Successfully reconciled</div>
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

        <section
          aria-label="Report exports"
          style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          <div className="report-export-card">
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 15,
                  fontWeight: 600,
                  color: '#071c29',
                }}
              >
                matched transactions
              </h2>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#64748b' }}>
                Download the matched transactions as an Excel file.
              </p>
            </div>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={() => handleDemoExportClick('Matched transactions')}
              style={{ borderRadius: 12, minWidth: 168 }}
            >
              <Download size={15} aria-hidden="true" />
              <span>download excel</span>
            </button>
          </div>

          <div className="report-export-card">
            <div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 15,
                  fontWeight: 600,
                  color: '#071c29',
                }}
              >
                agent-resolved cases
              </h2>
              <p style={{ margin: '6px 0 0', fontSize: 14, color: '#64748b' }}>
                Download the agent-resolved cases as an Excel file.
              </p>
            </div>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={() => handleDemoExportClick('Agent-resolved cases')}
              style={{ borderRadius: 12, minWidth: 168 }}
            >
              <Download size={15} aria-hidden="true" />
              <span>download excel</span>
            </button>
          </div>
        </section>

        <section
          aria-label="Case resolution overview"
          className="report-overview-card"
        >
          <div className="report-overview-row">
            <span className="overview-title">agent-resolved cases</span>
            <span className="overview-subtitle">
              Automated resolutions completed (demo)
            </span>
            <div className="overview-trailing">
              <span
                className="status-count-badge is-green"
                aria-label={`${activeRun.agentResolvedCount} agent-resolved cases`}
              >
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>{activeRun.agentResolvedCount}</span>
              </span>
            </div>
          </div>

          <div className="report-overview-row is-clickable">
            <button
              type="button"
              onClick={() => navigate('human-review')}
              className="overview-row-button"
              aria-label={`Open human review cases (${pendingCasesCount} pending)`}
            >
              <span className="overview-title">human review cases</span>
              <span className="overview-subtitle">
                Cases that need your attention
              </span>
              <div className="overview-trailing">
                <span
                  className="status-count-badge is-red"
                  aria-label={`${pendingCasesCount} human review cases pending`}
                >
                  <AlertCircle size={13} aria-hidden="true" />
                  <span>{pendingCasesCount}</span>
                </span>
                <ArrowRight size={17} color="#071c29" aria-hidden="true" />
              </div>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
