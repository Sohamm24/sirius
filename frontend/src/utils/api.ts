import type {
  CaseResolutionStatus,
  CaseSeverity,
  FileNormalizationSummary,
  ReconciliationEvals,
  ReconciliationJobStatus,
  ReconciliationRun,
  ReconciliationTemplateId,
  ReviewCase,
  StageLogEntry,
  UploadedSourceFile,
} from '../types';
import { formatDayOrdinalDate } from './formatters';

export type { CaseResolutionStatus };

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ||
  'http://localhost:8000';

interface ApiErrorBody {
  detail?: string;
}

async function parseError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body.detail) {
      return body.detail;
    }
  } catch {
    // Ignore parse error
  }
  return `${fallback} (${response.status})`;
}

function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
  };
}

interface RawEvidence {
  label?: string;
  reference_id?: string;
  date?: string;
  amount_inr?: number;
  notes?: string;
}

interface RawReviewCase {
  id: string;
  case_code: string;
  reconciliation_id: string;
  source: string;
  reason: string;
  severity?: string;
  amount_inr: number;
  status: CaseResolutionStatus;
  ai_confidence?: number | null;
  ai_suggestion?: string | null;
  threshold_reason?: string | null;
  discrepancy_summary: string;
  expected_record: RawEvidence;
  observed_record: RawEvidence;
  decision_note?: string | null;
  decided_at?: string | null;
}

interface RawEval {
  id?: string | null;
  reconciliation_id: string;
  overall_eval_score: number;
  grounding_score: number;
  math_consistency_score: number;
  policy_compliance_score: number;
  judge_agreement_score: number;
  auto_accept_rate: number;
  hallucination_count: number;
  total_evaluated_cases: number;
  eval_breakdown: Record<string, unknown>;
  created_at?: string | null;
}

interface RawStageLog {
  timestamp: string;
  stage: string;
  message: string;
  progress_pct: number;
}

interface RawUploadedSource {
  role: string;
  file_name: string;
  file_size: number;
  file_type: string;
  staged_at: string;
  bucket?: string;
  storage_path?: string;
}

interface RawReconciliationRun {
  id: string;
  user_id: string;
  team_id: string;
  template_id: ReconciliationTemplateId;
  template_label: string;
  run_name: string;
  status: ReconciliationJobStatus;
  current_stage: string;
  progress_pct: number;
  total_transactions: number;
  processed_transactions: number;
  batches_total: number;
  batches_completed: number;
  stage_logs: RawStageLog[];
  uploaded_sources: RawUploadedSource[];
  normalization_summary: Record<string, FileNormalizationSummary>;
  metrics: {
    successfully_reconciled_inr?: number;
    under_investigation_inr?: number;
    pending_human_approval_inr?: number;
    recovered_automated_inr?: number;
  };
  agent_resolved_count: number;
  review_cases: RawReviewCase[];
  evals?: RawEval | null;
  error_message?: string | null;
  created_at: string;
  completed_at?: string | null;
}

function mapStatusLabel(status: ReconciliationJobStatus, pendingCases: number): string {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'downloading':
      return 'Fetching from storage';
    case 'normalizing':
      return 'Normalizing schemas';
    case 'matching':
      return 'Matching records';
    case 'ai_reconciling':
      return 'AI reconciling batches';
    case 'evaluating':
      return 'Running AI evals';
    case 'needs_review':
      return pendingCases > 0 ? `Needs human review (${pendingCases})` : 'Completed';
    case 'completed':
      return 'Completed';
    case 'failed':
      return 'Failed';
    default:
      return status;
  }
}

export function mapRawRun(raw: RawReconciliationRun): ReconciliationRun {
  const createdDate = new Date(raw.created_at);
  const safeDate = Number.isNaN(createdDate.getTime()) ? new Date() : createdDate;
  const reviewCases: ReviewCase[] = (raw.review_cases ?? []).map((c) => ({
    id: c.id,
    caseCode: c.case_code,
    reconciliationId: c.reconciliation_id,
    source: c.source,
    reason: c.reason,
    severity: (c.severity as CaseSeverity) || 'medium',
    amountInr: Number(c.amount_inr ?? 0),
    status: c.status,
    aiConfidence: c.ai_confidence ?? null,
    aiSuggestion: c.ai_suggestion ?? null,
    thresholdReason: c.threshold_reason ?? null,
    discrepancySummary: c.discrepancy_summary,
    expectedRecord: {
      label: c.expected_record?.label || 'Expected',
      referenceId: c.expected_record?.reference_id || 'N/A',
      date: c.expected_record?.date || 'N/A',
      amountInr: Number(c.expected_record?.amount_inr ?? 0),
      notes: c.expected_record?.notes || '',
    },
    observedRecord: {
      label: c.observed_record?.label || 'Observed',
      referenceId: c.observed_record?.reference_id || 'Unmatched',
      date: c.observed_record?.date || 'N/A',
      amountInr: Number(c.observed_record?.amount_inr ?? 0),
      notes: c.observed_record?.notes || '',
    },
    decisionNote: c.decision_note ?? null,
    decidedAt: c.decided_at ?? null,
  }));

  const pendingCount = reviewCases.filter((c) => c.status === 'pending').length;

  const evals: ReconciliationEvals | null = raw.evals
    ? {
        id: raw.evals.id ?? null,
        reconciliationId: raw.evals.reconciliation_id,
        overallEvalScore: Number(raw.evals.overall_eval_score ?? 0),
        groundingScore: Number(raw.evals.grounding_score ?? 0),
        mathConsistencyScore: Number(raw.evals.math_consistency_score ?? 0),
        policyComplianceScore: Number(raw.evals.policy_compliance_score ?? 0),
        judgeAgreementScore: Number(raw.evals.judge_agreement_score ?? 0),
        autoAcceptRate: Number(raw.evals.auto_accept_rate ?? 0),
        hallucinationCount: Number(raw.evals.hallucination_count ?? 0),
        totalEvaluatedCases: Number(raw.evals.total_evaluated_cases ?? 0),
        evalBreakdown: raw.evals.eval_breakdown ?? {},
        createdAt: raw.evals.created_at ?? null,
      }
    : null;

  const stageLogs: StageLogEntry[] = (raw.stage_logs ?? []).map((log) => ({
    timestamp: log.timestamp,
    stage: log.stage,
    message: log.message,
    progressPct: Number(log.progress_pct ?? 0),
  }));

  const uploadedSources: UploadedSourceFile[] = (raw.uploaded_sources ?? []).map((src) => ({
    role: src.role,
    fileName: src.file_name,
    fileSize: Number(src.file_size ?? 0),
    fileType: src.file_type,
    stagedAt: src.staged_at,
    bucket: src.bucket || 'reconciliation-files',
    storagePath: src.storage_path || '',
  }));

  return {
    id: raw.id,
    userId: raw.user_id,
    teamId: raw.team_id,
    templateId: raw.template_id,
    templateLabel: raw.template_label,
    runName: raw.run_name,
    generatedDateLabel: formatDayOrdinalDate(safeDate),
    generatedIsoDate: safeDate.toISOString().slice(0, 10),
    status: raw.status,
    statusLabel: mapStatusLabel(raw.status, pendingCount),
    currentStage: raw.current_stage,
    progressPct: Number(raw.progress_pct ?? 0),
    totalTransactions: Number(raw.total_transactions ?? 0),
    processedTransactions: Number(raw.processed_transactions ?? 0),
    batchesTotal: Number(raw.batches_total ?? 0),
    batchesCompleted: Number(raw.batches_completed ?? 0),
    stageLogs,
    uploadedSources,
    normalizationSummary: raw.normalization_summary ?? {},
    metrics: {
      successfullyReconciledInr: Number(raw.metrics?.successfully_reconciled_inr ?? 0),
      underInvestigationInr: Number(raw.metrics?.under_investigation_inr ?? 0),
      pendingHumanApprovalInr: Number(raw.metrics?.pending_human_approval_inr ?? 0),
      recoveredAutomatedInr: Number(raw.metrics?.recovered_automated_inr ?? 0),
    },
    agentResolvedCount: Number(raw.agent_resolved_count ?? 0),
    reviewCases,
    evals,
    errorMessage: raw.error_message ?? null,
    createdAt: raw.created_at,
    completedAt: raw.completed_at ?? null,
  };
}

interface PresignedUploadApiResponse {
  bucket: string;
  storage_path: string;
  signed_url: string;
  token: string;
  batch_id: string;
  role: string;
  file_name: string;
}

function uploadViaXhrPut(
  signedUrl: string,
  file: File,
  onProgress: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl, true);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Storage upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error('Network error uploading to storage bucket'));

    const formData = new FormData();
    formData.append('cacheControl', '3600');
    formData.append('file', file);
    xhr.send(formData);
  });
}

export async function uploadSourceFileToBucket(
  token: string,
  role: string,
  file: File,
  batchId: string | undefined,
  onProgress: (pct: number) => void
): Promise<UploadedSourceFile> {
  onProgress(5);
  const presignResp = await fetch(`${API_BASE_URL}/api/v1/uploads/presigned-url`, {
    method: 'POST',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      role,
      file_name: file.name,
      file_size: file.size,
      file_type: file.type || 'application/octet-stream',
      batch_id: batchId ?? null,
    }),
  });

  if (!presignResp.ok) {
    throw new Error(await parseError(presignResp, 'Failed to prepare file upload'));
  }

  const presigned = (await presignResp.json()) as PresignedUploadApiResponse;

  try {
    await uploadViaXhrPut(presigned.signed_url, file, onProgress);
    return {
      role,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'application/octet-stream',
      stagedAt: new Date().toISOString(),
      bucket: presigned.bucket,
      storagePath: presigned.storage_path,
      batchId: presigned.batch_id,
    };
  } catch {
    // Fallback to authenticated backend direct upload proxy into Supabase bucket
    const form = new FormData();
    form.append('role', role);
    form.append('batch_id', presigned.batch_id);
    form.append('file', file);

    const directResp = await fetch(`${API_BASE_URL}/api/v1/uploads/direct`, {
      method: 'POST',
      headers: authHeaders(token),
      body: form,
    });
    if (!directResp.ok) {
      throw new Error(await parseError(directResp, 'Failed to upload file to storage'));
    }
    const directData = (await directResp.json()) as {
      bucket: string;
      storage_path: string;
      batch_id: string;
    };
    onProgress(100);
    return {
      role,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'application/octet-stream',
      stagedAt: new Date().toISOString(),
      bucket: directData.bucket,
      storagePath: directData.storage_path,
      batchId: directData.batch_id,
    };
  }
}

export async function fetchReconciliationsApi(
  token: string,
  teamId?: string
): Promise<ReconciliationRun[]> {
  const qs = teamId ? `?team_id=${encodeURIComponent(teamId)}` : '';
  const resp = await fetch(`${API_BASE_URL}/api/v1/reconciliations${qs}`, {
    headers: authHeaders(token),
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Unable to load reconciliation runs'));
  }
  const rows = (await resp.json()) as RawReconciliationRun[];
  return rows.map(mapRawRun);
}

export async function fetchReconciliationByIdApi(
  token: string,
  reconciliationId: string
): Promise<ReconciliationRun> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/reconciliations/${reconciliationId}`, {
    headers: authHeaders(token),
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Unable to load reconciliation report'));
  }
  return mapRawRun((await resp.json()) as RawReconciliationRun);
}

export async function createReconciliationApi(
  token: string,
  payload: {
    teamId: string;
    templateId: ReconciliationTemplateId;
    runName?: string;
    uploadedSources: UploadedSourceFile[];
  }
): Promise<{ jobId: string; reconciliationId: string }> {
  const resp = await fetch(`${API_BASE_URL}/api/v1/reconciliations`, {
    method: 'POST',
    headers: {
      ...authHeaders(token),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      team_id: payload.teamId,
      template_id: payload.templateId,
      run_name: payload.runName ?? null,
      uploaded_sources: payload.uploadedSources.map((s) => ({
        role: s.role,
        file_name: s.fileName,
        file_size: s.fileSize,
        file_type: s.fileType,
        bucket: s.bucket,
        storage_path: s.storagePath,
        staged_at: s.stagedAt,
      })),
    }),
  });
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Unable to start reconciliation job'));
  }
  const data = (await resp.json()) as { job_id: string; reconciliation_id: string };
  return {
    jobId: data.job_id,
    reconciliationId: data.reconciliation_id,
  };
}

export async function takeCaseActionApi(
  token: string,
  reconciliationId: string,
  caseId: string,
  status: CaseResolutionStatus,
  decisionNote?: string
): Promise<ReconciliationRun> {
  const resp = await fetch(
    `${API_BASE_URL}/api/v1/reconciliations/${reconciliationId}/cases/${caseId}/action`,
    {
      method: 'POST',
      headers: {
        ...authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status,
        decision_note: decisionNote ?? null,
      }),
    }
  );
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Unable to update review case decision'));
  }
  return mapRawRun((await resp.json()) as RawReconciliationRun);
}

export async function downloadReconciliationExcelApi(
  token: string,
  reconciliationId: string,
  kind: 'matched' | 'agent_resolved' | 'full'
): Promise<void> {
  const resp = await fetch(
    `${API_BASE_URL}/api/v1/reconciliations/${reconciliationId}/export?kind=${kind}`,
    {
      headers: authHeaders(token),
    }
  );
  if (!resp.ok) {
    throw new Error(await parseError(resp, 'Failed to download Excel report'));
  }
  const blob = await resp.blob();
  const disposition = resp.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : `sirius_${kind}_${reconciliationId.slice(0, 8)}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface StreamProgressEvent {
  type: string;
  reconciliation_id: string;
  status: ReconciliationJobStatus;
  current_stage: string;
  progress_pct: number;
  processed_transactions: number;
  total_transactions: number;
  batches_completed: number;
  batches_total: number;
  stage_logs: RawStageLog[];
}

export function subscribeReconciliationStream(
  token: string,
  reconciliationId: string,
  onEvent: (event: StreamProgressEvent) => void,
  onError: () => void
): () => void {
  const url = `${API_BASE_URL}/api/v1/reconciliations/${reconciliationId}/stream?token=${encodeURIComponent(token)}`;
  const es = new EventSource(url);

  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data) as StreamProgressEvent;
      onEvent(parsed);
      if (
        parsed.status === 'completed' ||
        parsed.status === 'needs_review' ||
        parsed.status === 'failed'
      ) {
        es.close();
      }
    } catch {
      // Ignore malformed heartbeat
    }
  };

  es.onerror = () => {
    es.close();
    onError();
  };

  return () => {
    es.close();
  };
}
