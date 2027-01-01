import { CheckCircle2 } from 'lucide-react';

interface ReviewStatusBannerProps {
  message: string;
  onDismiss: () => void;
}

export function ReviewStatusBanner({
  message,
  onDismiss,
}: ReviewStatusBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 bg-[#dcfce7] border border-[#bbf7d0] text-[#166534] rounded-[12px] px-4 py-[10px] mb-[18px] text-[13px] font-medium"
    >
      <span className="inline-flex items-center gap-2">
        <CheckCircle2 size={15} aria-hidden="true" />
        <span>{message}</span>
      </span>
      <button
        type="button"
        onClick={onDismiss}
        className="bg-white border border-[#bbf7d0] rounded-[8px] px-[9px] py-[3px] text-[12px] font-semibold text-[#166534] cursor-pointer"
      >
        Dismiss
      </button>
    </div>
  );
}
