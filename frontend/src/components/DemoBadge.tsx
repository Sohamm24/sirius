import { Info } from 'lucide-react';

interface DemoBadgeProps {
  label?: string;
}

export function DemoBadge({ label = 'Demo data' }: DemoBadgeProps) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: '3px 10px',
        borderRadius: 9999,
        fontSize: 12,
        fontWeight: 500,
        backgroundColor: '#f1f5f9',
        color: '#334155',
        border: '1px solid #e2e8f0',
      }}
    >
      <Info size={13} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
