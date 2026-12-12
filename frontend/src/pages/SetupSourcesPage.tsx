import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  Trash2,
  Upload,
} from 'lucide-react';
import { useState, type ChangeEvent, type DragEvent } from 'react';
import { AppHeader } from '../components/AppHeader';
import { DemoBadge } from '../components/DemoBadge';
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
  const { selectedTeamId } = useAuthStore();
  const {
    selectedTemplateId,
    stagedFilesByRole,
    setStagedFile,
    removeStagedFile,
    createDemoRunFromSetup,
  } = useReconciliationStore();

  const [roleErrors, setRoleErrors] = useState<Record<string, string>>({});
  const [dragOverRole, setDragOverRole] = useState<string | null>(null);

  const template =
    RECONCILIATION_TEMPLATES.find((item) => item.id === selectedTemplateId) ??
    RECONCILIATION_TEMPLATES[0];

  const allRolesStaged = template.sourceRoles.every((role) =>
    Boolean(stagedFilesByRole[role])
  );

  const processSelectedFile = (role: string, file: File | undefined) => {
    if (!file) {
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
    setStagedFile(role, {
      role,
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'spreadsheet',
      stagedAt: new Date().toISOString(),
    });
  };

  const handleFileInput = (
    role: string,
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    processSelectedFile(role, file);
    event.target.value = '';
  };

  const handleDrop = (role: string, event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragOverRole(null);
    const file = event.dataTransfer.files?.[0];
    processSelectedFile(role, file);
  };

  const handleNext = () => {
    if (!allRolesStaged) {
      return;
    }
    const created = createDemoRunFromSetup(selectedTeamId);
    if (created) {
      navigate('report');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />

      <div
        style={{
          maxWidth: 1080,
          margin: '0 auto',
          padding: '4px 32px 64px',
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
              marginBottom: 18,
            }}
          >
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#071c29' }}>
              Upload one file for each required source role ({template.title}).
              Accepted: .csv, .xlsx, .xls
            </p>
            <DemoBadge label="Local browser staging (no backend upload)" />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {template.sourceRoles.map((role) => {
              const staged = stagedFilesByRole[role];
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
                      {staged && (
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
                          <span>Staged locally (demo)</span>
                        </span>
                      )}
                    </div>

                    {staged ? (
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
              onClick={() => navigate('setup-step-1')}
              style={{ minWidth: 110 }}
            >
              back
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
              {!allRolesStaged && (
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  Stage all {template.sourceRoles.length} source files to continue
                </span>
              )}
              <button
                type="button"
                className="sirius-btn-primary"
                disabled={!allRolesStaged}
                onClick={handleNext}
                style={{ minWidth: 110 }}
              >
                next
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
