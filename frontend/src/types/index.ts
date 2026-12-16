export type AppRoute =
  | 'landing'
  | 'auth'
  | 'dashboard'
  | 'setup-step-1'
  | 'setup-step-2'
  | 'report'
  | 'human-review';

export type AuthMode = 'signin' | 'signup';

export type ReconciliationTemplateId =
  | 'payment'
  | 'bank'
  | 'vendor'
  | 'marketplace';

export interface ReconciliationTemplate {
  id: ReconciliationTemplateId;
  title: string;
  sourceRoles: string[];
  description: string;
}

export interface UploadedSourceFile {
  role: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  stagedAt: string;
  bucket: string;
  storagePath: string;
  batchId?: string;
}

export type CaseResolutionStatus = 'pending' | 'approved' | 'escalated';

export type CaseSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface CaseEvidenceRecord {
  label: string;
  referenceId: string;
  date: string;
  amountInr: number;
  notes: string;
}

export interface ReviewCase {
  id: string;
  caseCode: string;
  reconciliationId: string;
  source: string;
  reason: string;
  severity: CaseSeverity;
  amountInr: number;
  status: CaseResolutionStatus;
  aiConfidence: number | null;
  aiSuggestion: string | null;
  thresholdReason: string | null;
  discrepancySummary: string;
  expectedRecord: CaseEvidenceRecord;
  observedRecord: CaseEvidenceRecord;
  decisionNote?: string | null;
  decidedAt?: string | null;
}

export interface ReconciliationRunMetrics {
  successfullyReconciledInr: number;
  underInvestigationInr: number;
  pendingHumanApprovalInr: number;
  recoveredAutomatedInr: number;
}

export interface StageLogEntry {
  timestamp: string;
  stage: string;
  message: string;
  progressPct: number;
}

export interface FileNormalizationSummary {
  source_role: string;
  file_name: string;
  raw_row_count: number;
  normalized_row_count: number;
  skipped_row_count: number;
  total_gross_amount: number;
  date_range: {
    min: string | null;
    max: string | null;
  };
  detected_headers: string[];
  canonical_mapping: Record<string, string>;
}

export interface ReconciliationEvals {
  id?: string | null;
  reconciliationId: string;
  overallEvalScore: number;
  groundingScore: number;
  mathConsistencyScore: number;
  policyComplianceScore: number;
  judgeAgreementScore: number;
  autoAcceptRate: number;
  hallucinationCount: number;
  totalEvaluatedCases: number;
  evalBreakdown: Record<string, unknown>;
  createdAt?: string | null;
}

export type ReconciliationJobStatus =
  | 'queued'
  | 'downloading'
  | 'normalizing'
  | 'matching'
  | 'ai_reconciling'
  | 'evaluating'
  | 'completed'
  | 'needs_review'
  | 'failed';

export interface ReconciliationRun {
  id: string;
  userId: string;
  teamId: string;
  templateId: ReconciliationTemplateId;
  templateLabel: string;
  runName: string;
  generatedDateLabel: string;
  generatedIsoDate: string;
  status: ReconciliationJobStatus;
  statusLabel: string;
  currentStage: string;
  progressPct: number;
  totalTransactions: number;
  processedTransactions: number;
  batchesTotal: number;
  batchesCompleted: number;
  stageLogs: StageLogEntry[];
  uploadedSources: UploadedSourceFile[];
  normalizationSummary: Record<string, FileNormalizationSummary>;
  metrics: ReconciliationRunMetrics;
  agentResolvedCount: number;
  reviewCases: ReviewCase[];
  evals: ReconciliationEvals | null;
  errorMessage?: string | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface TeamWorkspace {
  id: string;
  name: string;
  role: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
}
