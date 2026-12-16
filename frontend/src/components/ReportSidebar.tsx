import { ChevronLeft } from 'lucide-react';
import { useNavigationStore } from '../stores/useNavigationStore';

interface ReportSidebarProps {
  activeTab: 'report' | 'human-review';
}

export function ReportSidebar({ activeTab }: ReportSidebarProps) {
  const { navigate } = useNavigationStore();

  return (
    <aside
      aria-label="Report navigation"
      className="report-sidebar-wrapper"
    >
      <nav className="report-sidebar-nav" aria-label="Report sections">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            background: 'transparent',
            border: 'none',
            padding: '4px 8px 14px',
            fontSize: 13,
            fontWeight: 600,
            color: '#cbd5e1',
            cursor: 'pointer',
            alignSelf: 'flex-start',
          }}
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('report')}
          aria-current={activeTab === 'report' ? 'page' : undefined}
          className={`report-nav-item ${
            activeTab === 'report' ? 'is-active' : ''
          }`}
        >
          Reconciliation report
        </button>
        <button
          type="button"
          onClick={() => navigate('human-review')}
          aria-current={activeTab === 'human-review' ? 'page' : undefined}
          className={`report-nav-item ${
            activeTab === 'human-review' ? 'is-active' : ''
          }`}
        >
          Human review cases
        </button>
      </nav>
    </aside>
  );
}
