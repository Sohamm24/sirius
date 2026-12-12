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
      <button
        type="button"
        onClick={() => navigate('dashboard')}
        style={{
          width: '100%',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          background: '#ffffff',
          border: '1px solid #d8e0e8',
          borderRadius: 9999,
          padding: '10px 18px',
          fontSize: 14,
          fontWeight: 500,
          color: '#071c29',
          cursor: 'pointer',
          marginBottom: 20,
        }}
      >
        <ChevronLeft size={16} aria-hidden="true" />
        <span>back</span>
      </button>

      <nav className="report-sidebar-nav" aria-label="Report sections">
        <button
          type="button"
          onClick={() => navigate('report')}
          aria-current={activeTab === 'report' ? 'page' : undefined}
          className={`report-nav-item ${
            activeTab === 'report' ? 'is-active' : ''
          }`}
        >
          reconciliation report
        </button>
        <button
          type="button"
          onClick={() => navigate('human-review')}
          aria-current={activeTab === 'human-review' ? 'page' : undefined}
          className={`report-nav-item ${
            activeTab === 'human-review' ? 'is-active' : ''
          }`}
        >
          human review cases
        </button>
      </nav>
    </aside>
  );
}
