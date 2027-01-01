import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Pencil,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CaseResolutionStatus, ReviewCase } from '../../types';
import { formatInrExact } from '../../utils/formatters';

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

  const transactionDate =
    reviewCase.expectedRecord.date || reviewCase.observedRecord.date;
  const recommendationText =
    reviewCase.aiSuggestion || reviewCase.discrepancySummary;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-modal-title"
      className="fixed inset-0 bg-[#071c29]/50 backdrop-blur-[2px] flex items-center justify-center p-4 z-60"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-[20px] border border-[#e2e8f0] max-w-[720px] w-full max-h-[90vh] overflow-y-auto p-7 shadow-[0_24px_60px_rgba(7,28,41,0.22)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="case-modal-title"
              className="m-0 text-[22px] font-bold text-[#071c29] tracking-[-0.01em]"
            >
              {reviewCase.caseCode}
            </h2>
            <p className="mt-1 mb-0 text-[13px] text-[#64748b]">
              {reviewCase.source} &bull; {reviewCase.reason}
            </p>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close case review dialog"
            className="bg-[#f1f5f9] hover:bg-[#e2e8f0] border-0 rounded-[10px] w-9 h-9 inline-flex items-center justify-center cursor-pointer text-[#071c29] shrink-0"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="border-t border-[#f1f5f9] my-4" />

        <div className="grid grid-cols-[auto_1fr] gap-5 items-center mb-5 max-640:grid-cols-1">
          <div className="pr-5 border-r border-[#e2e8f0] max-640:pr-0 max-640:border-r-0">
            <div className="text-[11px] font-semibold tracking-[0.04em] text-[#64748b] uppercase">
              Unreconciled amount
            </div>
            <div className="mt-1 text-[32px] font-bold text-[#071c29] leading-[1.1] tracking-[-0.02em]">
              {formatInrExact(reviewCase.amountInr)}
            </div>
          </div>

          {recommendationText && (
            <div className="bg-[#fff7ed] border border-[#ffedd5] rounded-[12px] px-4 py-3 flex items-start gap-3">
              <Lightbulb
                size={20}
                className="text-[#d97706] shrink-0 mt-[2px]"
                aria-hidden="true"
              />
              <div>
                <div className="text-[13px] font-semibold text-[#071c29]">
                  Suggested Action
                </div>
                <div className="text-[13px] text-[#334155] mt-[2px] leading-[1.45]">
                  {recommendationText}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4 max-640:grid-cols-1">
          <div className="rounded-[14px] border-[1.5px] border-[#10b981] bg-white overflow-hidden">
            <div className="px-4 pt-[12px] pb-[4px] flex items-center gap-2">
              <CheckCircle2
                size={16}
                className="text-[#10b981] shrink-0"
                aria-hidden="true"
              />
              <span className="text-[12px] font-bold tracking-[0.03em] text-[#065f46] uppercase">
                Expected
              </span>
            </div>
            <div className="px-4 pt-2 pb-4">
              <div className="text-[24px] font-bold text-[#071c29] leading-[1.2]">
                {formatInrExact(reviewCase.expectedRecord.amountInr)}
              </div>
              <div className="text-[13px] text-[#475569] mt-1">
                {reviewCase.expectedRecord.label} &bull;{' '}
                {reviewCase.expectedRecord.referenceId}
              </div>
            </div>
          </div>

          <div className="rounded-[14px] border-[1.5px] border-[#ef4444] bg-white overflow-hidden">
            <div className="px-4 pt-[12px] pb-[4px] flex items-center gap-2">
              <AlertCircle
                size={16}
                className="text-[#ef4444] shrink-0"
                aria-hidden="true"
              />
              <span className="text-[12px] font-bold tracking-[0.03em] text-[#991b1b] uppercase">
                Observed
              </span>
            </div>
            <div className="px-4 pt-2 pb-4">
              <div className="text-[24px] font-bold text-[#071c29] leading-[1.2]">
                {formatInrExact(reviewCase.observedRecord.amountInr)}
              </div>
              <div className="text-[13px] text-[#475569] mt-1">
                {reviewCase.observedRecord.label} &bull;{' '}
                {reviewCase.observedRecord.referenceId}
              </div>
            </div>
          </div>
        </div>

        {transactionDate && (
          <div className="flex items-center gap-2 text-[13px] text-[#475569] mb-4">
            <Calendar size={15} className="text-[#64748b]" aria-hidden="true" />
            <span>Transaction Date: {transactionDate}</span>
          </div>
        )}

        <div className="mb-5">
          <label
            htmlFor="case-review-note"
            className="block text-[13px] font-semibold text-[#071c29] mb-2"
          >
            Reviewer Audit Note
          </label>
          <div className="relative flex items-center">
            <Pencil
              size={15}
              className="absolute left-3 text-[#64748b] pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="case-review-note"
              type="text"
              value={note}
              disabled={isSubmitting}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add a note for the reconciliation team..."
              className="w-full pl-9 pr-3 py-[10px] rounded-[10px] border border-[#d8e0e8] text-[13px] text-[#071c29] placeholder:text-[#94a3b8]"
            />
          </div>
        </div>

        {confirmAction ? (
          <div className="border border-[#fed7aa] bg-[#fffbeb] rounded-[12px] p-[14px] flex flex-col gap-3">
            <div className="text-[14px] font-semibold text-[#92400e]">
              Confirm decision:{' '}
              {confirmAction === 'approved'
                ? 'Approve match & resolve exception'
                : confirmAction === 'escalated'
                  ? 'Escalate for finance investigation'
                  : 'Return to pending'}
            </div>
            <div className="flex gap-[10px] flex-wrap">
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
          <div className="flex items-center justify-between gap-[10px] flex-wrap">
            <div className="flex gap-[10px] flex-wrap">
              <button
                type="button"
                className="sirius-btn-primary"
                onClick={() => setConfirmAction('approved')}
              >
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Confirm Match</span>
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
