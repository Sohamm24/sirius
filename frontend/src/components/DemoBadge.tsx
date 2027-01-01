import { Info } from 'lucide-react';

interface DemoBadgeProps {
  label?: string;
}

export function DemoBadge({ label = 'Demo data' }: DemoBadgeProps) {
  return (
    <span className="inline-flex items-center gap-[6px] px-[10px] py-[3px] rounded-full text-[12px] font-medium bg-[#f1f5f9] text-[#334155] border border-[#e2e8f0]">
      <Info size={13} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
