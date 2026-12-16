import { Check, ChevronDown, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';

export function AppHeader() {
  const { user, teams, selectedTeamId, selectTeam, signOut } = useAuthStore();
  const { clearRuns } = useReconciliationStore();
  const { navigate } = useNavigationStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const activeTeam =
    teams.find((team) => team.id === selectedTeamId) ?? teams[0];

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 40,
        background: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        padding: '20px 10px',
        margin: '0 2%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          aria-label="Sirius home"
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
          }}
        >
          <img
            src={ASSETS.logo}
            alt="Sirius"
            style={{ height: 33, width: 'auto', display: 'block' }}
          />
        </button>

        <span
          aria-hidden="true"
          style={{ width: 1, height: 20, background: '#e2e8f0', display: 'inline-block' }}
        />
        <span style={{ fontSize: 14, color: '#64748b', fontWeight: 500 }}>
          Reconciliation workspace
        </span>
      </div>

      <div ref={menuRef} style={{ position: 'relative' }}>
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: '9px 16px',
            fontSize: 14,
            fontWeight: 500,
            color: '#071c29',
            cursor: 'pointer',
            justifyContent: 'space-between',
          }}
        >
          <span>{activeTeam.name}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Account and workspace actions"
            style={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              right: 0,
              minWidth: 230,
              background: '#ffffff',
              border: '1px solid #d8e0e8',
              borderRadius: 12,
              boxShadow: '0 10px 28px rgba(7, 28, 41, 0.12)',
              padding: 8,
              zIndex: 40,
            }}
          >
            {user && (
              <div
                style={{
                  padding: '6px 10px 10px',
                  borderBottom: '1px solid #e2e8f0',
                  marginBottom: 6,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, color: '#071c29' }}>
                  {user.name}
                </div>
                <div style={{ fontSize: 12, color: '#64748b' }}>{user.email}</div>
              </div>
            )}

            <div style={{ padding: '4px 10px', fontSize: 11, fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>
              Workspaces
            </div>
            {teams.map((team) => {
              const selected = team.id === selectedTeamId;
              return (
                <button
                  key={team.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    selectTeam(team.id);
                    setMenuOpen(false);
                  }}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 8,
                    border: 'none',
                    background: selected ? '#f1f5f9' : 'transparent',
                    color: '#071c29',
                    fontSize: 13,
                    fontWeight: selected ? 600 : 500,
                    cursor: 'pointer',
                  }}
                >
                  <span>{team.name}</span>
                  {selected && <Check size={14} color="#071c29" aria-hidden="true" />}
                </button>
              );
            })}

            <div style={{ height: 1, background: '#e2e8f0', margin: '6px 0' }} />

            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                await signOut();
                clearRuns();
                setMenuOpen(false);
                navigate('auth');
              }}
              style={{
                width: '100%',
                textAlign: 'left',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '8px 10px',
                borderRadius: 8,
                border: 'none',
                background: 'transparent',
                color: '#991b1b',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <LogOut size={14} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        )}
        </div>
    </header>
  );
}
