import { ChevronLeft } from 'lucide-react';
import { useNavigationStore } from '../stores/useNavigationStore';

interface ReportSidebarProps {
  activeTab: 'report' | 'human-review';
}

export function ReportSidebar({ activeTab }: ReportSidebarProps) {
  const { navigate } = useNavigationStore();

  return (
    <aside aria-label="Report navigation">
      <nav
        className="fixed top-[116px] w-[248px] bg-[#071c29] rounded-[18px] px-[16px] py-[28px] min-h-[540px] flex flex-col gap-[10px] max-960:static max-960:w-auto max-960:min-h-0 max-960:flex-row max-960:p-[10px] max-960:rounded-[14px] max-960:overflow-x-auto"
        aria-label="Report sections"
      >
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center gap-[6px] bg-transparent border-0 px-[8px] pt-[4px] pb-[14px] text-[13px] font-semibold text-[#cbd5e1] cursor-pointer self-start"
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('report')}
          aria-current={activeTab === 'report' ? 'page' : undefined}
          className={`w-full text-left border-0 rounded-[10px] px-[16px] py-[11px] text-[14px] font-semibold cursor-pointer transition-[background-color,color] duration-150 ease-in-out max-960:w-auto max-960:whitespace-nowrap ${
            activeTab === 'report'
              ? 'bg-[#6fdefe] text-[#071c29]'
              : 'bg-transparent text-white hover:bg-white/[0.08]'
          }`}
        >
          Reconciliation report
        </button>
        <button
          type="button"
          onClick={() => navigate('human-review')}
          aria-current={activeTab === 'human-review' ? 'page' : undefined}
          className={`w-full text-left border-0 rounded-[10px] px-[16px] py-[11px] text-[14px] font-semibold cursor-pointer transition-[background-color,color] duration-150 ease-in-out max-960:w-auto max-960:whitespace-nowrap ${
            activeTab === 'human-review'
              ? 'bg-[#6fdefe] text-[#071c29]'
              : 'bg-transparent text-white hover:bg-white/[0.08]'
          }`}
        >
          Human review cases
        </button>
      </nav>
    </aside>
  );
}
