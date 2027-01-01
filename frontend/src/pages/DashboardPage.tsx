import { AlertCircle, ArrowRight,FolderOpen, Loader2, Plus, RefreshCw} from 'lucide-react';
import { useEffect } from 'react';
import { AppHeader } from '../components/AppHeader';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import { statusBadgeClass } from '../components/StatusBadge';
import { Overview } from '../components/dashboard/Overview';

export function DashboardPage() {
  const { navigate } = useNavigationStore();
  const { accessToken, selectedTeamId } = useAuthStore();
  const {runs, setActiveRunId, resetSetupDraft, isDashboardLoading, dashboardError, clearDashboardError, loadRuns } = useReconciliationStore();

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
    <div className="min-h-screen bg-white">
      <AppHeader />

      <main className="mx-[2%] px-[10px] pt-3 pb-16">
        <div className="flex items-center justify-end gap-[10px] flex-wrap mb-6">
          <button
            type="button"
            className="sirius-btn-secondary rounded-[10px] px-[14px] py-[10px] text-[13px] font-semibold"
            disabled={isDashboardLoading || !accessToken}
            onClick={() => {
              if (accessToken) {
                void loadRuns(accessToken, selectedTeamId);
              }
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
            className="sirius-btn-primary rounded-[10px] px-[18px] py-[10px] text-[14px] font-semibold"
            onClick={handleStartNewRun}
          >
            <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
            <span>New reconciliation run</span>
          </button>
        </div>

        {dashboardError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 flex-wrap bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] rounded-[12px] px-4 py-3 mb-5 text-[14px]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle size={16} aria-hidden="true" />
              {dashboardError}
            </span>
            <button
              type="button"
              onClick={clearDashboardError}
              className="bg-white border border-[#fecaca] rounded-[8px] px-[10px] py-1 text-[12px] font-semibold text-[#991b1b] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isDashboardLoading && teamRuns.length === 0 ? (
          <div
            aria-busy="true"
            aria-label="Loading reconciliation reports"
            className="flex flex-col gap-5"
          >
            <div className="sirius-skeleton rounded-[20px] h-[224px]" />
            <div className="sirius-skeleton rounded-[14px] h-[76px]" />
            <div className="sirius-skeleton rounded-[14px] h-[76px]" />
          </div>
        ) : teamRuns.length === 0 ? (
          <div className="border border-[#d8e0e8] rounded-[16px] px-6 py-12 text-center bg-[#f8fafc]">
            <FolderOpen
              size={36}
              color="#64748b"
              className="mb-3 mx-auto"
              aria-hidden="true"
            />
            <h2 className="mt-0 mb-2 text-[18px] font-semibold text-[#071c29]">
              No reconciliation runs in this workspace yet
            </h2>
            <p className="mt-0 mb-5 text-[14px] text-[#64748b] max-w-[440px] mx-auto">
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
            <Overview
              latestRun={teamRuns[0]}
              onViewReport={(runId) => {
                setActiveRunId(runId);
                navigate('report');
              }}
            />

            <section aria-label="Recent runs" className="mt-9">
              <h2 className="mt-0 mb-[14px] text-[20px] font-bold text-[#071c29]">
                Recent runs
              </h2>

              <div className="border border-[#e2e8f0] rounded-[14px] bg-white overflow-hidden">
                {teamRuns.map((run, index) => {
                  const badgeClass = statusBadgeClass(run.status);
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
                      className={`w-full flex items-center justify-between gap-4 px-[22px] py-4 bg-white border-0 text-left cursor-pointer ${
                        index === 0 ? '' : 'border-t border-[#e2e8f0]'
                      }`}
                    >
                      <div className="flex items-center gap-[10px] flex-wrap">
                        <span className="text-[15px] font-semibold text-[#071c29]">
                          {run.templateLabel}
                        </span>
                        <span className="text-[13px] text-[#64748b]">
                          Generated on {run.generatedDateLabel}
                        </span>
                        <span
                          className={`inline-flex items-center gap-[5px] text-[12px] font-semibold px-[10px] py-[2px] rounded-full border ${badgeClass}`}
                        >
                          {isRunning && <Loader2 size={11} className="spin" aria-hidden="true" />}
                          <span>
                            {isRunning ? `${run.currentStage} (${run.progressPct}%)` : run.statusLabel}
                          </span>
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-[6px] text-[14px] font-semibold text-[#071c29] shrink-0">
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
