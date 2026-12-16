import { create } from 'zustand';
import { RECONCILIATION_TEMPLATES } from '../config/templates';
import type {
  CaseResolutionStatus,
  ReconciliationRun,
  ReconciliationTemplateId,
  UploadedSourceFile,
} from '../types';
import {
  createReconciliationApi,
  fetchReconciliationByIdApi,
  fetchReconciliationsApi,
  type StreamProgressEvent,
  takeCaseActionApi,
  uploadSourceFileToBucket,
} from '../utils/api';
import { formatDayOrdinalDate } from '../utils/formatters';

interface ReconciliationState {
  runs: ReconciliationRun[];
  activeRunId: string | null;
  selectedTemplateId: ReconciliationTemplateId | null;
  stagedFilesByRole: Record<string, UploadedSourceFile | undefined>;
  uploadBatchId: string | undefined;
  uploadProgressByRole: Record<string, number>;
  uploadingRoles: Record<string, boolean>;
  isDashboardLoading: boolean;
  isReportLoading: boolean;
  isStartingRun: boolean;
  isUpdatingCase: boolean;
  dashboardError: string | null;
  setActiveRunId: (runId: string) => void;
  setSelectedTemplateId: (templateId: ReconciliationTemplateId) => void;
  removeStagedFile: (role: string) => void;
  resetSetupDraft: () => void;
  clearDashboardError: () => void;
  clearRuns: () => void;
  loadRuns: (token: string, teamId?: string) => Promise<void>;
  loadRunById: (token: string, runId: string, silent?: boolean) => Promise<ReconciliationRun | null>;
  uploadSourceFile: (token: string, role: string, file: File) => Promise<void>;
  startReconciliationRun: (
    token: string,
    userId: string,
    teamId: string,
    runName?: string
  ) => Promise<ReconciliationRun | null>;
  applyStreamEvent: (event: StreamProgressEvent) => void;
  submitCaseDecision: (
    token: string,
    runId: string,
    caseId: string,
    status: CaseResolutionStatus,
    decisionNote?: string
  ) => Promise<boolean>;
}

export const useReconciliationStore = create<ReconciliationState>((set, get) => ({
  runs: [],
  activeRunId: null,
  selectedTemplateId: 'payment',
  stagedFilesByRole: {},
  uploadBatchId: undefined,
  uploadProgressByRole: {},
  uploadingRoles: {},
  isDashboardLoading: false,
  isReportLoading: false,
  isStartingRun: false,
  isUpdatingCase: false,
  dashboardError: null,

  setActiveRunId: (activeRunId) => set({ activeRunId }),

  setSelectedTemplateId: (selectedTemplateId) =>
    set((state) => {
      if (state.selectedTemplateId === selectedTemplateId) {
        return state;
      }
      return {
        selectedTemplateId,
        stagedFilesByRole: {},
        uploadBatchId: undefined,
        uploadProgressByRole: {},
      };
    }),

  removeStagedFile: (role) =>
    set((state) => {
      const next = { ...state.stagedFilesByRole };
      delete next[role];
      const nextProg = { ...state.uploadProgressByRole };
      delete nextProg[role];
      return { stagedFilesByRole: next, uploadProgressByRole: nextProg };
    }),

  resetSetupDraft: () =>
    set({
      selectedTemplateId: 'payment',
      stagedFilesByRole: {},
      uploadBatchId: undefined,
      uploadProgressByRole: {},
      uploadingRoles: {},
    }),

  clearDashboardError: () => set({ dashboardError: null }),

  clearRuns: () => set({ runs: [], activeRunId: null, dashboardError: null }),

  loadRuns: async (token, teamId) => {
    set({ isDashboardLoading: true, dashboardError: null });
    try {
      const runs = await fetchReconciliationsApi(token, teamId);
      set((state) => ({
        runs,
        activeRunId:
          state.activeRunId && runs.some((r) => r.id === state.activeRunId)
            ? state.activeRunId
            : (runs[0]?.id ?? null),
        isDashboardLoading: false,
        dashboardError: null,
      }));
    } catch (error) {
      set({
        isDashboardLoading: false,
        dashboardError:
          error instanceof Error ? error.message : 'Unable to load reconciliation runs.',
      });
    }
  },

  loadRunById: async (token, runId, silent = false) => {
    if (!silent) {
      set({ isReportLoading: true });
    }
    try {
      const fetched = await fetchReconciliationByIdApi(token, runId);
      set((state) => {
        const exists = state.runs.some((r) => r.id === fetched.id);
        return {
          runs: exists
            ? state.runs.map((r) => (r.id === fetched.id ? fetched : r))
            : [fetched, ...state.runs],
          activeRunId: fetched.id,
          isReportLoading: false,
        };
      });
      return fetched;
    } catch (error) {
      set({
        isReportLoading: false,
        dashboardError:
          error instanceof Error ? error.message : 'Unable to fetch reconciliation details.',
      });
      return null;
    }
  },

  uploadSourceFile: async (token, role, file) => {
    set((state) => ({
      uploadingRoles: { ...state.uploadingRoles, [role]: true },
      uploadProgressByRole: { ...state.uploadProgressByRole, [role]: 2 },
    }));

    try {
      const uploaded = await uploadSourceFileToBucket(
        token,
        role,
        file,
        get().uploadBatchId,
        (pct) => {
          set((state) => ({
            uploadProgressByRole: { ...state.uploadProgressByRole, [role]: pct },
          }));
        }
      );

      set((state) => ({
        uploadBatchId: state.uploadBatchId ?? uploaded.batchId,
        stagedFilesByRole: {
          ...state.stagedFilesByRole,
          [role]: uploaded,
        },
        uploadingRoles: { ...state.uploadingRoles, [role]: false },
        uploadProgressByRole: { ...state.uploadProgressByRole, [role]: 100 },
      }));
    } catch (error) {
      set((state) => ({
        uploadingRoles: { ...state.uploadingRoles, [role]: false },
      }));
      throw error;
    }
  },

  startReconciliationRun: async (token, userId, teamId, runName) => {
    const { selectedTemplateId, stagedFilesByRole } = get();
    const template = RECONCILIATION_TEMPLATES.find((t) => t.id === selectedTemplateId);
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

    set({ isStartingRun: true, dashboardError: null });
    try {
      const { reconciliationId } = await createReconciliationApi(token, {
        teamId,
        templateId: template.id,
        runName,
        uploadedSources,
      });

      const now = new Date();
      const optimisticRun: ReconciliationRun = {
        id: reconciliationId,
        userId,
        teamId,
        templateId: template.id,
        templateLabel: template.title,
        runName: runName || `${template.title} (${uploadedSources[0].fileName})`,
        generatedDateLabel: formatDayOrdinalDate(now),
        generatedIsoDate: now.toISOString().slice(0, 10),
        status: 'queued',
        statusLabel: 'Queued',
        currentStage: 'Queued',
        progressPct: 0,
        totalTransactions: 0,
        processedTransactions: 0,
        batchesTotal: 0,
        batchesCompleted: 0,
        stageLogs: [
          {
            timestamp: now.toISOString(),
            stage: 'Queued',
            message: 'Reconciliation job created and queued for background processing.',
            progressPct: 0,
          },
        ],
        uploadedSources,
        normalizationSummary: {},
        metrics: {
          successfullyReconciledInr: 0,
          underInvestigationInr: 0,
          pendingHumanApprovalInr: 0,
          recoveredAutomatedInr: 0,
        },
        agentResolvedCount: 0,
        reviewCases: [],
        evals: null,
        createdAt: now.toISOString(),
      };

      set((state) => ({
        runs: [optimisticRun, ...state.runs],
        activeRunId: optimisticRun.id,
        stagedFilesByRole: {},
        uploadBatchId: undefined,
        uploadProgressByRole: {},
        isStartingRun: false,
      }));

      return optimisticRun;
    } catch (error) {
      set({
        isStartingRun: false,
        dashboardError:
          error instanceof Error ? error.message : 'Failed to start reconciliation job.',
      });
      return null;
    }
  },

  applyStreamEvent: (event) =>
    set((state) => ({
      runs: state.runs.map((run) => {
        if (run.id !== event.reconciliation_id) {
          return run;
        }
        return {
          ...run,
          status: event.status,
          statusLabel: event.current_stage,
          currentStage: event.current_stage,
          progressPct: event.progress_pct,
          processedTransactions: event.processed_transactions,
          totalTransactions: event.total_transactions,
          batchesCompleted: event.batches_completed,
          batchesTotal: event.batches_total,
          stageLogs: (event.stage_logs ?? []).map((log) => ({
            timestamp: log.timestamp,
            stage: log.stage,
            message: log.message,
            progressPct: log.progress_pct,
          })),
        };
      }),
    })),

  submitCaseDecision: async (token, runId, caseId, status, decisionNote) => {
    set({ isUpdatingCase: true });
    try {
      const updatedRun = await takeCaseActionApi(token, runId, caseId, status, decisionNote);
      set((state) => ({
        runs: state.runs.map((r) => (r.id === updatedRun.id ? updatedRun : r)),
        isUpdatingCase: false,
      }));
      return true;
    } catch (error) {
      set({
        isUpdatingCase: false,
        dashboardError:
          error instanceof Error ? error.message : 'Unable to save case decision.',
      });
      return false;
    }
  },
}));
