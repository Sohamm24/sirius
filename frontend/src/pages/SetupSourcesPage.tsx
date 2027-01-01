import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CloudUpload,
  FileSpreadsheet,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type ChangeEvent, type DragEvent } from 'react';
import { AppHeader } from '../components/AppHeader';
import {
  ACCEPTED_FILE_INPUT,
  RECONCILIATION_TEMPLATES,
} from '../config/templates';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';
import {
  formatFileSize,
  validateSpreadsheetFile,
} from '../utils/formatters';

export function SetupSourcesPage() {
  const { navigate } = useNavigationStore();
  const { user, accessToken, selectedTeamId } = useAuthStore();
  const {
    selectedTemplateId,
    stagedFilesByRole,
    uploadProgressByRole,
    uploadingRoles,
    isStartingRun,
    dashboardError,
    uploadSourceFile,
    removeStagedFile,
    startReconciliationRun,
  } = useReconciliationStore();

  const [roleErrors, setRoleErrors] = useState<Record<string, string>>({});
  const [dragOverRole, setDragOverRole] = useState<string | null>(null);
  const [runName, setRunName] = useState('');

  const template =
    RECONCILIATION_TEMPLATES.find((item) => item.id === selectedTemplateId) ??
    RECONCILIATION_TEMPLATES[0];

  const anyUploading = Object.values(uploadingRoles).some(Boolean);
  const allRolesStaged = template.sourceRoles.every((role) =>
    Boolean(stagedFilesByRole[role])
  );

  const processSelectedFile = async (role: string, file: File | undefined) => {
    if (!file || !accessToken) {
      return;
    }
    const validationError = validateSpreadsheetFile(file);
    if (validationError) {
      setRoleErrors((prev) => ({ ...prev, [role]: validationError }));
      return;
    }
    setRoleErrors((prev) => {
      const next = { ...prev };
      delete next[role];
      return next;
    });

    try {
      await uploadSourceFile(accessToken, role, file);
    } catch (error) {
      setRoleErrors((prev) => ({
        ...prev,
        [role]:
          error instanceof Error
            ? error.message
            : 'Unable to upload file to storage bucket.',
      }));
    }
  };

  const handleFileInput = (
    role: string,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    void processSelectedFile(role, file);
    event.target.value = '';
  };

  const handleDrop = (role: string, event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragOverRole(null);
    const file = event.dataTransfer.files?.[0];
    void processSelectedFile(role, file);
  };

  const handleStartReconciliation = async () => {
    if (!allRolesStaged || !accessToken || !user || anyUploading || isStartingRun) {
      return;
    }
    const created = await startReconciliationRun(
      accessToken,
      user.id,
      selectedTeamId,
      runName.trim() || undefined
    );
    if (created) {
      navigate('report');
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <AppHeader />

      <div className="mx-[2%] px-[10px] pt-1 pb-16 grid grid-cols-[auto_1fr] gap-6 items-start max-640:grid-cols-1 max-640:px-[5px] max-640:pt-1 max-640:pb-12">
        <button
          type="button"
          onClick={() => navigate('setup-step-1')}
          aria-label="Back to template selection"
          className="bg-transparent border border-transparent rounded-full p-2 mt-[18px] cursor-pointer text-[#071c29] inline-flex"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>

        <main className="bg-[#fdfdfd] border border-[#f1f5f9] rounded-[20px] px-9 py-8 w-full shadow-[0_4px_20px_rgba(7,28,41,0.03)] max-640:px-[18px] max-640:py-[22px]">
          <div className="flex items-baseline justify-between gap-3 flex-wrap mb-[14px]">
            <h1 className="m-0 text-[26px] font-semibold text-[#071c29]">
              connect your data sources
            </h1>
            <span className="text-[13px] font-medium text-[#64748b]">
              Step 2 of 2
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={100}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Setup progress: Step 2 of 2"
            className="h-1 w-full bg-[#e2e8f0] rounded-full overflow-hidden mb-5"
          >
            <div className="w-full h-full bg-[#6fdefe]" />
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
            <p className="m-0 text-[14px] font-semibold text-[#071c29]">
              Upload one file for each required source role ({template.title}).
              Accepted: .csv, .xlsx, .xls
            </p>
            <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-medium bg-[#eef9fe] text-[#075985] border border-[#bae6fd]">
              <CloudUpload size={13} aria-hidden="true" />
              <span>Encrypted cloud bucket upload</span>
            </span>
          </div>

          <div className="mb-[18px]">
            <label
              htmlFor="run-name-input"
              className="block text-[13px] font-semibold text-[#071c29] mb-[6px]"
            >
              Run label (optional)
            </label>
            <input
              id="run-name-input"
              type="text"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              placeholder={`e.g., ${template.title} - Dec Batch`}
              className="w-full px-3 py-[10px] rounded-[10px] border border-[#d8e0e8] text-[14px] text-[#071c29] bg-white"
            />
          </div>

          {dashboardError && (
            <div
              role="alert"
              className="flex items-center gap-2 bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] rounded-[10px] px-[14px] py-[10px] text-[13px] mb-4"
            >
              <AlertCircle size={15} aria-hidden="true" />
              <span>{dashboardError}</span>
            </div>
          )}

          <div className="flex flex-col gap-4">
            {template.sourceRoles.map((role) => {
              const staged = stagedFilesByRole[role];
              const isUploading = Boolean(uploadingRoles[role]);
              const progress = uploadProgressByRole[role] ?? 0;
              const error = roleErrors[role];
              const inputId = `upload-${role.replace(/\s+/g, '-')}`;
              const isDragOver = dragOverRole === role;

              return (
                <div key={role}>
                  <div
                    className={`rounded-[14px] px-5 py-4 min-h-[108px] flex flex-col justify-between ${
                      isDragOver ? 'bg-[#dfe3e8]' : 'bg-[#e5e7eb]'
                    } ${
                      error
                        ? 'border border-[#ef4444]'
                        : isDragOver
                          ? 'border-2 border-dashed border-[#071c29]'
                          : 'border border-[#d1d5db]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-[10px] flex-wrap">
                      <span className="text-[14px] font-semibold text-[#071c29]">
                        {role}
                      </span>
                      {isUploading ? (
                        <span className="inline-flex items-center gap-[6px] text-[12px] font-semibold text-[#075985] bg-[#e0f2fe] px-[10px] py-[2px] rounded-full">
                          <Loader2 size={13} className="spin" aria-hidden="true" />
                          <span>Uploading to bucket ({progress}%)</span>
                        </span>
                      ) : staged ? (
                        <span className="inline-flex items-center gap-[5px] text-[12px] font-semibold text-[#166534] bg-[#dcfce7] px-[10px] py-[2px] rounded-full">
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Stored in Supabase</span>
                        </span>
                      ) : null}
                    </div>

                    {isUploading ? (
                      <div className="mt-4">
                        <div className="h-[6px] w-full bg-[#cbd5e1] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#071c29] transition-[width] duration-180 ease-in-out"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    ) : staged ? (
                      <div className="flex items-center justify-between gap-3 flex-wrap mt-[14px] bg-white rounded-[10px] px-[14px] py-[10px] border border-[#d8e0e8]">
                        <div className="flex items-center gap-[10px]">
                          <FileSpreadsheet size={18} color="#071c29" aria-hidden="true" />
                          <div>
                            <div className="text-[13px] font-semibold text-[#071c29]">
                              {staged.fileName}
                            </div>
                            <div className="text-[12px] text-[#64748b]">
                              {formatFileSize(staged.fileSize)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={inputId}
                            className="text-[12px] font-semibold text-[#071c29] bg-[#f1f5f9] border border-[#cbd5e1] rounded-[8px] px-[10px] py-[6px] cursor-pointer"
                          >
                            Replace
                          </label>
                          <button
                            type="button"
                            onClick={() => removeStagedFile(role)}
                            aria-label={`Remove ${staged.fileName} from ${role}`}
                            className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#991b1b] bg-[#fee2e2] border border-[#fecaca] rounded-[8px] px-[10px] py-[6px] cursor-pointer"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label
                        htmlFor={inputId}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverRole(role);
                        }}
                        onDragLeave={() => setDragOverRole(null)}
                        onDrop={(e) => handleDrop(role, e)}
                        className="flex items-center justify-center gap-2 px-3 pt-[18px] pb-[10px] text-[#475569] text-[14px] font-medium cursor-pointer"
                      >
                        <Upload size={17} aria-hidden="true" />
                        <span>upload excel/csv file</span>
                      </label>
                    )}

                    <input
                      id={inputId}
                      type="file"
                      accept={ACCEPTED_FILE_INPUT}
                      disabled={isUploading || isStartingRun}
                      onChange={(e) => handleFileInput(role, e)}
                      className="sr-only"
                    />
                  </div>

                  {error && (
                    <p
                      role="alert"
                      className="flex items-center gap-[6px] mt-[6px] mb-0 text-[12px] font-medium text-[#991b1b]"
                    >
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{error}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap mt-7">
            <button
              type="button"
              className="sirius-btn-secondary min-w-[110px]"
              disabled={isStartingRun}
              onClick={() => navigate('setup-step-1')}
            >
              back
            </button>

            <div className="flex items-center gap-[14px] flex-wrap">
              {!allRolesStaged && (
                <span className="text-[12px] text-[#64748b]">
                  Upload all {template.sourceRoles.length} source files to continue
                </span>
              )}
              <button
                type="button"
                className="sirius-btn-primary min-w-[170px]"
                disabled={!allRolesStaged || anyUploading || isStartingRun}
                onClick={handleStartReconciliation}
              >
                {isStartingRun ? (
                  <>
                    <Loader2 size={15} className="spin" aria-hidden="true" />
                    <span>Starting job...</span>
                  </>
                ) : (
                  <span>Start reconciliation</span>
                )}
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
