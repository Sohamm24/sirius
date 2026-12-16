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
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />

      <div
        style={{
          margin: '0 2%',
          padding: '4px 10px 64px',
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: 24,
          alignItems: 'start',
        }}
        className="setup-outer-grid"
      >
        <button
          type="button"
          onClick={() => navigate('setup-step-1')}
          aria-label="Back to template selection"
          style={{
            background: 'none',
            border: '1px solid transparent',
            borderRadius: 9999,
            padding: 8,
            marginTop: 18,
            cursor: 'pointer',
            color: '#071c29',
            display: 'inline-flex',
          }}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>

        <main className="setup-card-container">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: 26,
                fontWeight: 600,
                color: '#071c29',
              }}
            >
              connect your data sources
            </h1>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#64748b' }}>
              Step 2 of 2
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={100}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Setup progress: Step 2 of 2"
            style={{
              height: 4,
              width: '100%',
              background: '#e2e8f0',
              borderRadius: 9999,
              overflow: 'hidden',
              marginBottom: 20,
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                background: '#6fdefe',
              }}
            />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 16,
            }}
          >
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#071c29' }}>
              Upload one file for each required source role ({template.title}).
              Accepted: .csv, .xlsx, .xls
            </p>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '3px 10px',
                borderRadius: 9999,
                fontSize: 12,
                fontWeight: 500,
                backgroundColor: '#eef9fe',
                color: '#075985',
                border: '1px solid #bae6fd',
              }}
            >
              <CloudUpload size={13} aria-hidden="true" />
              <span>Encrypted cloud bucket upload</span>
            </span>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label
              htmlFor="run-name-input"
              style={{
                display: 'block',
                fontSize: 13,
                fontWeight: 600,
                color: '#071c29',
                marginBottom: 6,
              }}
            >
              Run label (optional)
            </label>
            <input
              id="run-name-input"
              type="text"
              value={runName}
              onChange={(e) => setRunName(e.target.value)}
              placeholder={`e.g., ${template.title} - Dec Batch`}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: 10,
                border: '1px solid #d8e0e8',
                fontSize: 14,
                color: '#071c29',
                background: '#ffffff',
              }}
            />
          </div>

          {dashboardError && (
            <div
              role="alert"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: '#fee2e2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                borderRadius: 10,
                padding: '10px 14px',
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              <AlertCircle size={15} aria-hidden="true" />
              <span>{dashboardError}</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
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
                    style={{
                      background: isDragOver ? '#dfe3e8' : '#e5e7eb',
                      border: error
                        ? '1px solid #ef4444'
                        : isDragOver
                          ? '2px dashed #071c29'
                          : '1px solid #d1d5db',
                      borderRadius: 14,
                      padding: '16px 20px',
                      minHeight: 108,
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: 14,
                          fontWeight: 600,
                          color: '#071c29',
                        }}
                      >
                        {role}
                      </span>
                      {isUploading ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            color: '#075985',
                            background: '#e0f2fe',
                            padding: '2px 10px',
                            borderRadius: 9999,
                          }}
                        >
                          <Loader2 size={13} className="spin" aria-hidden="true" />
                          <span>Uploading to bucket ({progress}%)</span>
                        </span>
                      ) : staged ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: 12,
                            fontWeight: 600,
                            color: '#166534',
                            background: '#dcfce7',
                            padding: '2px 10px',
                            borderRadius: 9999,
                          }}
                        >
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Stored in Supabase</span>
                        </span>
                      ) : null}
                    </div>

                    {isUploading ? (
                      <div style={{ marginTop: 16 }}>
                        <div
                          style={{
                            height: 6,
                            width: '100%',
                            background: '#cbd5e1',
                            borderRadius: 9999,
                            overflow: 'hidden',
                          }}
                        >
                          <div
                            style={{
                              width: `${progress}%`,
                              height: '100%',
                              background: '#071c29',
                              transition: 'width 0.18s ease',
                            }}
                          />
                        </div>
                      </div>
                    ) : staged ? (
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 12,
                          flexWrap: 'wrap',
                          marginTop: 14,
                          background: '#ffffff',
                          borderRadius: 10,
                          padding: '10px 14px',
                          border: '1px solid #d8e0e8',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <FileSpreadsheet size={18} color="#071c29" aria-hidden="true" />
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: '#071c29' }}>
                              {staged.fileName}
                            </div>
                            <div style={{ fontSize: 12, color: '#64748b' }}>
                              {formatFileSize(staged.fileSize)}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <label
                            htmlFor={inputId}
                            style={{
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#071c29',
                              background: '#f1f5f9',
                              border: '1px solid #cbd5e1',
                              borderRadius: 8,
                              padding: '6px 10px',
                              cursor: 'pointer',
                            }}
                          >
                            Replace
                          </label>
                          <button
                            type="button"
                            onClick={() => removeStagedFile(role)}
                            aria-label={`Remove ${staged.fileName} from ${role}`}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              fontSize: 12,
                              fontWeight: 600,
                              color: '#991b1b',
                              background: '#fee2e2',
                              border: '1px solid #fecaca',
                              borderRadius: 8,
                              padding: '6px 10px',
                              cursor: 'pointer',
                            }}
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
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          padding: '18px 12px 10px',
                          color: '#475569',
                          fontSize: 14,
                          fontWeight: 500,
                          cursor: 'pointer',
                        }}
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
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        margin: '6px 0 0',
                        fontSize: 12,
                        fontWeight: 500,
                        color: '#991b1b',
                      }}
                    >
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{error}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginTop: 28,
            }}
          >
            <button
              type="button"
              className="sirius-btn-secondary"
              disabled={isStartingRun}
              onClick={() => navigate('setup-step-1')}
              style={{ minWidth: 110 }}
            >
              back
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              {!allRolesStaged && (
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Upload all {template.sourceRoles.length} source files to continue
                </span>
              )}
              <button
                type="button"
                className="sirius-btn-primary"
                disabled={!allRolesStaged || anyUploading || isStartingRun}
                onClick={handleStartReconciliation}
                style={{ minWidth: 170 }}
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
