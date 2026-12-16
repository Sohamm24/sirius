import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CaseResolutionStatus, ReviewCase } from '../types';
import { formatInrExact } from '../utils/formatters';

interface CaseReviewModalProps {
  reviewCase: ReviewCase | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSaveDecision: (
    caseId: string,
    caseCode: string,
    status: CaseResolutionStatus,
    note: string
  ) => Promise<boolean>;
}

export function CaseReviewModal({
  reviewCase,
  isSubmitting,
  onClose,
  onSaveDecision,
}: CaseReviewModalProps) {
  const [note, setNote] = useState(reviewCase?.decisionNote ?? '');
  const [confirmAction, setConfirmAction] =
    useState<CaseResolutionStatus | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    }
    if (reviewCase) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [reviewCase, isSubmitting, onClose]);

  if (!reviewCase) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-modal-title"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(7, 28, 41, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 60,
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div
        style={{
          background: '#ffffff',
          borderRadius: 16,
          border: '1px solid #d8e0e8',
          maxWidth: 680,
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 28,
          boxShadow: '0 20px 50px rgba(7, 28, 41, 0.2)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 16,
            marginBottom: 16,
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2
                id="case-modal-title"
                style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#071c29' }}
              >
                {reviewCase.caseCode}
              </h2>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  padding: '3px 9px',
                  borderRadius: 9999,
                  background:
                    reviewCase.severity === 'critical'
                      ? '#fee2e2'
                      : reviewCase.severity === 'high'
                        ? '#ffedd5'
                        : '#f1f5f9',
                  color:
                    reviewCase.severity === 'critical'
                      ? '#991b1b'
                      : reviewCase.severity === 'high'
                        ? '#9a3412'
                        : '#334155',
                }}
              >
                {reviewCase.severity} severity
              </span>
              {reviewCase.aiConfidence !== null && (
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    padding: '3px 9px',
                    borderRadius: 9999,
                    background: '#f1f5f9',
                    color: '#334155',
                  }}
                >
                  AI Confidence: {Math.round(reviewCase.aiConfidence * 100)}%
                </span>
              )}
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#475569' }}>
              Source: <strong>{reviewCase.source}</strong> · Reason:{' '}
              <strong>{reviewCase.reason}</strong> · Discrepancy:{' '}
              <strong>{formatInrExact(reviewCase.amountInr)}</strong>
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close case review dialog"
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 8,
              padding: 8,
              cursor: 'pointer',
              color: '#071c29',
              display: 'inline-flex',
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div
          style={{
            background: '#eef9fe',
            border: '1px solid #bae6fd',
            borderRadius: 12,
            padding: 14,
            marginBottom: 14,
            fontSize: 14,
            color: '#071c29',
          }}
        >
          {reviewCase.discrepancySummary}
        </div>

        {reviewCase.thresholdReason && (
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: 12,
              padding: '10px 14px',
              marginBottom: 18,
              fontSize: 13,
              color: '#92400e',
            }}
          >
            <ShieldAlert size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>Threshold Gate:</strong> {reviewCase.thresholdReason}
              {reviewCase.aiSuggestion && (
                <div style={{ marginTop: 4, color: '#78350f' }}>
                  <strong>Suggested action:</strong> {reviewCase.aiSuggestion}
                </div>
              )}
            </div>
          </div>
        )}

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
            gap: 14,
            marginBottom: 20,
          }}
        >
          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 14,
              background: '#f8fafc',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
              EXPECTED ({reviewCase.expectedRecord.label})
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#071c29' }}>
              {formatInrExact(reviewCase.expectedRecord.amountInr)}
            </div>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
              Ref: {reviewCase.expectedRecord.referenceId}
            </div>
            <div style={{ fontSize: 13, color: '#475569' }}>
              Date: {reviewCase.expectedRecord.date}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
              {reviewCase.expectedRecord.notes}
            </div>
          </div>

          <div
            style={{
              border: '1px solid #e2e8f0',
              borderRadius: 12,
              padding: 14,
              background: '#f8fafc',
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
              OBSERVED ({reviewCase.observedRecord.label})
            </div>
            <div style={{ fontSize: 15, fontWeight: 600, color: '#071c29' }}>
              {formatInrExact(reviewCase.observedRecord.amountInr)}
            </div>
            <div style={{ fontSize: 13, color: '#475569', marginTop: 4 }}>
              Ref: {reviewCase.observedRecord.referenceId}
            </div>
            <div style={{ fontSize: 13, color: '#475569' }}>
              Date: {reviewCase.observedRecord.date}
            </div>
            <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
              {reviewCase.observedRecord.notes}
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label
            htmlFor="case-review-note"
            style={{
              display: 'block',
              fontSize: 13,
              fontWeight: 600,
              color: '#071c29',
              marginBottom: 6,
            }}
          >
            Reviewer audit note
          </label>
          <input
            id="case-review-note"
            type="text"
            value={note}
            disabled={isSubmitting}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add context for the reconciliation audit log..."
            style={{
              width: '100%',
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #d8e0e8',
              fontSize: 14,
              color: '#071c29',
            }}
          />
        </div>

        {confirmAction ? (
          <div
            style={{
              border: '1px solid #fed7aa',
              background: '#fffbeb',
              borderRadius: 12,
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 600, color: '#92400e' }}>
              Confirm decision:{' '}
              {confirmAction === 'approved'
                ? 'Approve match & resolve exception'
                : confirmAction === 'escalated'
                  ? 'Escalate for finance investigation'
                  : 'Return to pending'}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="sirius-btn-primary"
                disabled={isSubmitting}
                onClick={async () => {
                  const ok = await onSaveDecision(
                    reviewCase.id,
                    reviewCase.caseCode,
                    confirmAction,
                    note
                  );
                  if (ok) {
                    onClose();
                  }
                }}
              >
                {isSubmitting && <Loader2 size={14} className="spin" aria-hidden="true" />}
                <span>{isSubmitting ? 'Saving...' : 'Confirm decision'}</span>
              </button>
              <button
                type="button"
                className="sirius-btn-secondary"
                disabled={isSubmitting}
                onClick={() => setConfirmAction(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="sirius-btn-primary"
                onClick={() => setConfirmAction('approved')}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Approve match</span>
              </button>
              <button
                type="button"
                className="sirius-btn-secondary"
                onClick={() => setConfirmAction('escalated')}
              >
                <AlertTriangle size={16} aria-hidden="true" />
                <span>Escalate</span>
              </button>
            </div>
            {reviewCase.status !== 'pending' && (
              <button
                type="button"
                className="sirius-btn-secondary"
                onClick={() => setConfirmAction('pending')}
              >
                Reset to pending
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
