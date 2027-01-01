import { ArrowRight, Loader2 } from 'lucide-react';
import type { ReconciliationRun } from '../../types';
import { formatInrCompact, formatInrExact } from '../../utils/formatters';

interface OverviewProps {
  latestRun: ReconciliationRun;
  onViewReport: (runId: string) => void;
}

export function Overview({ latestRun, onViewReport }: OverviewProps) {
  const isRunning = !['completed', 'needs_review', 'failed'].includes(
    latestRun.status
  );

  return (
    <section
      aria-label="Latest reconciliation summary"
      className="relative overflow-hidden bg-[#071c29] rounded-[20px] px-9 py-8 text-white flex items-center justify-between gap-8 flex-wrap"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 320 200"
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[200px] pointer-events-none opacity-35"
      >
        <g transform="rotate(-24 160 100)" fill="none" stroke="#6fdefe" strokeWidth="1">
          <ellipse cx="160" cy="100" rx="115" ry="42" />
          <ellipse cx="160" cy="100" rx="92" ry="32" />
          <ellipse cx="160" cy="100" rx="68" ry="22" />
        </g>
        <path d="M118 28 v14 M111 35 h14" stroke="#6fdefe" strokeWidth="1.2" />
        <circle cx="238" cy="36" r="3" fill="#6fdefe" />
      </svg>

      <div className="relative z-[1]">
        <div className="flex items-center gap-[10px] flex-wrap">
          <span className="text-[20px] font-semibold text-white">
            {latestRun.templateLabel}
          </span>
        </div>
        <div className="mt-3 text-[clamp(36px,4vw,48px)] font-bold leading-[1.1] tracking-[-0.02em]">
          {isRunning
            ? `${latestRun.progressPct}%`
            : formatInrCompact(latestRun.metrics.successfullyReconciledInr)}
        </div>
        <div className="mt-[6px] text-[14px] text-[#94a3b8]">
          {isRunning
            ? `Processing ${latestRun.runName}...`
            : 'Successfully reconciled'}
        </div>
        <button
          type="button"
          className="sirius-btn-primary mt-[22px] rounded-[10px] px-[18px] py-[10px] text-[14px] font-semibold"
          onClick={() => onViewReport(latestRun.id)}
        >
          {isRunning && <Loader2 size={14} className="spin" aria-hidden="true" />}
          <span>{isRunning ? 'Watch live progress' : 'View report'}</span>
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </div>

      <div className="relative z-[1] bg-white/[0.06] rounded-[16px] px-6 py-5 min-w-[300px] flex flex-col gap-4">
        <div className="flex justify-between items-center gap-6">
          <span className="text-[13px] text-[#94a3b8]">Under investigation</span>
          <span className="text-[15px] font-semibold text-white">
            {formatInrCompact(latestRun.metrics.underInvestigationInr)}
          </span>
        </div>
        <div className="flex justify-between items-center gap-6">
          <span className="text-[13px] text-[#94a3b8]">Pending human approval</span>
          <span className="text-[15px] font-semibold text-white">
            {formatInrExact(latestRun.metrics.pendingHumanApprovalInr)}
          </span>
        </div>
        <div className="flex justify-between items-center gap-6">
          <span className="text-[13px] text-[#94a3b8] max-w-[160px] leading-[1.35]">
            Recovered through automated resolution
          </span>
          <span className="text-[15px] font-semibold text-white">
            {formatInrExact(latestRun.metrics.recoveredAutomatedInr)}
          </span>
        </div>
      </div>
    </section>
  );
}
