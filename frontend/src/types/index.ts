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
}

export type CaseResolutionStatus =
  | 'pending'
  | 'approved_demo'
  | 'escalated_demo';

export interface CaseEvidenceRecord {
  label: string;
  referenceId: string;
  date: string;
  amountInr: number;
  notes: string;
}

export interface ReviewCase {
  id: string;
  source: string;
  reason: string;
  amountInr: number;
  status: CaseResolutionStatus;
  discrepancySummary: string;
  expectedRecord: CaseEvidenceRecord;
  observedRecord: CaseEvidenceRecord;
  decisionNote?: string;
}

export interface ReconciliationRunMetrics {
  successfullyReconciledInr: number;
  underInvestigationInr: number;
  pendingHumanApprovalInr: number;
  recoveredAutomatedInr: number;
}

export interface ReconciliationRun {
  id: string;
  teamId: string;
  templateId: ReconciliationTemplateId;
  templateLabel: string;
  runName: string;
  generatedDateLabel: string;
  generatedIsoDate: string;
  statusLabel: string;
  isDemo: boolean;
  uploadedSources: UploadedSourceFile[];
  metrics: ReconciliationRunMetrics;
  agentResolvedCount: number;
  reviewCases: ReviewCase[];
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
