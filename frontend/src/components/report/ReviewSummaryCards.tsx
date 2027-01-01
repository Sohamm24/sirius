import { formatInrExact } from '../../utils/formatters';

interface ReviewSummaryCardsProps {
  pendingCount: number;
  pendingAmountInr: number;
}

export function ReviewSummaryCards({
  pendingCount,
  pendingAmountInr,
}: ReviewSummaryCardsProps) {
  return (
    <section
      aria-label="Pending human approval summary"
      className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4 mb-7"
    >
      <div className="bg-[#eef9fe] border border-[#d8e0e8] rounded-[14px] px-5 py-[18px]">
        <div className="text-[13px] font-semibold text-[#071c29]">
          Cases pending review
        </div>
        <div className="mt-2 text-[32px] font-bold text-[#071c29] leading-[1.1]">
          {pendingCount}
        </div>
        <div className="mt-[6px] text-[13px] text-[#64748b]">
          Cases that need a decision
        </div>
      </div>

      <div className="bg-white border border-[#d8e0e8] rounded-[14px] px-5 py-[18px]">
        <div className="text-[13px] font-semibold text-[#071c29]">
          Amount pending approval
        </div>
        <div className="mt-2 text-[32px] font-bold text-[#071c29] leading-[1.1]">
          {formatInrExact(pendingAmountInr)}
        </div>
        <div className="mt-[6px] text-[13px] text-[#64748b]">
          Total value awaiting human approval
        </div>
      </div>
    </section>
  );
}
