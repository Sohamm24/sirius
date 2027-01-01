import { formatCasesRangeLabel } from '../../utils/reviewHelpers';

interface ReviewCasesToolbarProps {
  statusFilter: 'all' | 'pending';
  totalCount: number;
  pendingCount: number;
  filteredCount: number;
  startIndex: number;
  pageSize: number;
  onFilterChange: (filter: 'all' | 'pending') => void;
}

export function ReviewCasesToolbar({
  statusFilter,
  totalCount,
  pendingCount,
  filteredCount,
  startIndex,
  pageSize,
  onFilterChange,
}: ReviewCasesToolbarProps) {
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap mb-[14px]">
      <h2 className="m-0 text-[18px] font-semibold text-[#071c29]">
        transactions marked for review
      </h2>

      <div className="flex items-center gap-[10px] flex-wrap">
        <span className="text-[13px] text-[#64748b]">
          {formatCasesRangeLabel(startIndex, pageSize, filteredCount)}
        </span>

        <div
          role="group"
          aria-label="Filter cases"
          className="inline-flex gap-[6px]"
        >
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={`px-[11px] py-[5px] rounded-full text-[12px] font-semibold cursor-pointer border border-[#d8e0e8] ${
              statusFilter === 'all'
                ? 'bg-[#071c29] text-white'
                : 'bg-white text-[#071c29]'
            }`}
          >
            All ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => onFilterChange('pending')}
            className={`px-[11px] py-[5px] rounded-full text-[12px] font-semibold cursor-pointer border border-[#d8e0e8] ${
              statusFilter === 'pending'
                ? 'bg-[#071c29] text-white'
                : 'bg-white text-[#071c29]'
            }`}
          >
            Pending ({pendingCount})
          </button>
        </div>
      </div>
    </div>
  );
}
