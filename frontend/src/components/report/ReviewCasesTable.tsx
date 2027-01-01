import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { ReviewCase } from '../../types';
import { formatInrExact } from '../../utils/formatters';

interface ReviewCasesTableProps {
  cases: ReviewCase[];
  onSelectCase: (item: ReviewCase) => void;
}

export function ReviewCasesTable({ cases, onSelectCase }: ReviewCasesTableProps) {
  return (
    <div className="bg-white border border-[#d8e0e8] rounded-[16px] overflow-x-auto">
      <table className="w-full border-collapse min-w-[560px]">
        <thead>
          <tr>
            <th
              scope="col"
              className="text-left text-[11px] font-bold tracking-[0.04em] text-[#64748b] bg-[#f8fafc] px-5 py-[14px] border-b border-[#e2e8f0]"
            >
              CASE
            </th>
            <th
              scope="col"
              className="text-left text-[11px] font-bold tracking-[0.04em] text-[#64748b] bg-[#f8fafc] px-5 py-[14px] border-b border-[#e2e8f0]"
            >
              SOURCE
            </th>
            <th
              scope="col"
              className="text-left text-[11px] font-bold tracking-[0.04em] text-[#64748b] bg-[#f8fafc] px-5 py-[14px] border-b border-[#e2e8f0]"
            >
              REASON & CONFIDENCE
            </th>
            <th
              scope="col"
              className="text-left text-[11px] font-bold tracking-[0.04em] text-[#64748b] bg-[#f8fafc] px-5 py-[14px] border-b border-[#e2e8f0]"
            >
              ACTION
            </th>
          </tr>
        </thead>
        <tbody>
          {cases.length === 0 ? (
            <tr>
              <td
                colSpan={4}
                className="text-center p-8 text-[#64748b] text-[14px] align-middle"
              >
                No cases match the current filter.
              </td>
            </tr>
          ) : (
            cases.map((item, index) => {
              const rowBorderClass =
                index === 0 ? 'border-t-0' : 'border-t border-[#e2e8f0]';

              return (
                <tr key={item.id}>
                  <td className={`px-5 py-4 text-[14px] align-middle ${rowBorderClass}`}>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#071c29]">
                        {item.caseCode}
                      </span>
                      <span
                        className={`text-[11px] font-bold uppercase px-2 py-[2px] rounded-full ${
                          item.severity === 'critical'
                            ? 'bg-[#fee2e2] text-[#991b1b]'
                            : item.severity === 'high'
                              ? 'bg-[#ffedd5] text-[#9a3412]'
                              : 'bg-[#f1f5f9] text-[#334155]'
                        }`}
                      >
                        {item.severity}
                      </span>
                      {item.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-[2px] rounded-full bg-[#dcfce7] text-[#166534]">
                          <CheckCircle2 size={12} aria-hidden="true" />
                          Approved
                        </span>
                      )}
                      {item.status === 'escalated' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-[2px] rounded-full bg-[#fef3c7] text-[#92400e]">
                          <AlertCircle size={12} aria-hidden="true" />
                          Escalated
                        </span>
                      )}
                    </div>
                  </td>
                  <td
                    className={`px-5 py-4 text-[14px] align-middle text-[#475569] ${rowBorderClass}`}
                  >
                    {item.source}
                  </td>
                  <td
                    className={`px-5 py-4 text-[14px] align-middle text-[#475569] ${rowBorderClass}`}
                  >
                    {item.reason} ({formatInrExact(item.amountInr)})
                    {item.aiConfidence !== null && (
                      <span className="ml-2 text-[12px] text-[#64748b]">
                        · {Math.round(item.aiConfidence * 100)}% AI conf
                      </span>
                    )}
                  </td>
                  <td className={`px-5 py-4 text-[14px] align-middle ${rowBorderClass}`}>
                    <button
                      type="button"
                      onClick={() => onSelectCase(item)}
                      className="bg-white border border-[#d8e0e8] rounded-[8px] px-4 py-[6px] text-[13px] font-semibold text-[#071c29] cursor-pointer"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
