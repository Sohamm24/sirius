import { create } from 'zustand';
import { INITIAL_DEMO_RUNS } from '../config/demoData';
import { RECONCILIATION_TEMPLATES } from '../config/templates';
import type {
  CaseResolutionStatus,
  ReconciliationRun,
  ReconciliationTemplateId,
  UploadedSourceFile,
} from '../types';
import { formatDayOrdinalDate } from '../utils/formatters';

interface ReconciliationState {
  runs: ReconciliationRun[];
  activeRunId: string;
  selectedTemplateId: ReconciliationTemplateId | null;
  stagedFilesByRole: Record<string, UploadedSourceFile | undefined>;
  isDashboardLoading: boolean;
  dashboardError: string | null;
  setActiveRunId: (runId: string) => void;
  setSelectedTemplateId: (templateId: ReconciliationTemplateId) => void;
  setStagedFile: (role: string, file: UploadedSourceFile) => void;
  removeStagedFile: (role: string) => void;
  resetSetupDraft: () => void;
  createDemoRunFromSetup: (teamId: string) => ReconciliationRun | null;
  updateCaseDecisionDemo: (
    runId: string,
    caseId: string,
    status: CaseResolutionStatus,
    decisionNote?: string
  ) => void;
  simulateDashboardRefresh: (shouldFail?: boolean) => Promise<void>;
  clearDashboardError: () => void;
}

export const useReconciliationStore = create<ReconciliationState>((set, get) => ({
  runs: INITIAL_DEMO_RUNS,
  activeRunId: INITIAL_DEMO_RUNS[0].id,
  selectedTemplateId: 'payment',
  stagedFilesByRole: {},
  isDashboardLoading: false,
  dashboardError: null,
  setActiveRunId: (activeRunId) => set({ activeRunId }),
  setSelectedTemplateId: (selectedTemplateId) =>
    set((state) => {
      if (state.selectedTemplateId === selectedTemplateId) {
        return state;
      }
      return { selectedTemplateId };
    }),
  setStagedFile: (role, file) =>
    set((state) => ({
      stagedFilesByRole: {
        ...state.stagedFilesByRole,
        [role]: file,
      },
    })),
  removeStagedFile: (role) =>
    set((state) => {
      const next = { ...state.stagedFilesByRole };
      delete next[role];
      return { stagedFilesByRole: next };
    }),
  resetSetupDraft: () =>
    set({
      selectedTemplateId: 'payment',
      stagedFilesByRole: {},
    }),
  createDemoRunFromSetup: (teamId) => {
    const { selectedTemplateId, stagedFilesByRole, runs } = get();
    const template = RECONCILIATION_TEMPLATES.find(
      (t) => t.id === selectedTemplateId
    );
    if (!template) {
      return null;
    }
    const uploadedSources: UploadedSourceFile[] = [];
    for (const role of template.sourceRoles) {
      const staged = stagedFilesByRole[role];
      if (!staged) {
        return null;
      }
      uploadedSources.push(staged);
    }

    const now = new Date();
    const newId = `RUN-${105 + runs.length}`;
    const sampleCases = INITIAL_DEMO_RUNS[0].reviewCases
      .slice(0, 3)
      .map((c, index) => ({
        ...c,
        id: `CASE-${500 + runs.length * 10 + index + 1}`,
        source: template.sourceRoles[index % template.sourceRoles.length],
        status: 'pending' as const,
      }));
    const pendingTotal = sampleCases.reduce((sum, c) => sum + c.amountInr, 0);

    const newRun: ReconciliationRun = {
      id: newId,
      teamId,
      templateId: template.id,
      templateLabel: template.title,
      runName: `Staged Demo Run (${uploadedSources[0].fileName})`,
      generatedDateLabel: formatDayOrdinalDate(now),
      generatedIsoDate: now.toISOString().slice(0, 10),
      statusLabel: 'Demo preview (not reconciled by backend)',
      isDemo: true,
      uploadedSources,
      metrics: {
        successfullyReconciledInr: 1250000,
        underInvestigationInr: 75000,
        pendingHumanApprovalInr: pendingTotal,
        recoveredAutomatedInr: 9500,
      },
      agentResolvedCount: 14,
      reviewCases: sampleCases,
    };

    set((state) => ({
      runs: [newRun, ...state.runs],
      activeRunId: newRun.id,
      stagedFilesByRole: {},
    }));

    return newRun;
  },
  updateCaseDecisionDemo: (runId, caseId, status, decisionNote) =>
    set((state) => ({
      runs: state.runs.map((run) => {
        if (run.id !== runId) {
          return run;
        }
        const updatedCases = run.reviewCases.map((item) =>
          item.id === caseId ? { ...item, status, decisionNote } : item
        );
        const pendingAmount = updatedCases
          .filter((item) => item.status === 'pending')
          .reduce((sum, item) => sum + item.amountInr, 0);
        return {
          ...run,
          reviewCases: updatedCases,
          metrics: {
            ...run.metrics,
            pendingHumanApprovalInr: pendingAmount,
          },
        };
      }),
    })),
  simulateDashboardRefresh: async (shouldFail = false) => {
    set({ isDashboardLoading: true, dashboardError: null });
    await new Promise((resolve) => setTimeout(resolve, 400));
    if (shouldFail) {
      set({
        isDashboardLoading: false,
        dashboardError:
          'Unable to reach reconciliation service (simulated offline state). Your local demo runs remain available below.',
      });
      return;
    }
    set({ isDashboardLoading: false, dashboardError: null });
  },
  clearDashboardError: () => set({ dashboardError: null }),
}));
