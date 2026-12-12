import { ChevronDown, LogOut, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';

export function AppHeader() {
  const { teams, selectedTeamId, selectTeam, user, signOut } = useAuthStore();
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
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 16,
        padding: '20px 32px',
        maxWidth: 1240,
        margin: '0 auto',
        width: '100%',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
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
            style={{ height: 30, width: 'auto', display: 'block' }}
          />
        </button>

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
              borderRadius: 12,
              padding: '10px 18px',
              fontSize: 14,
              fontWeight: 500,
              color: '#071c29',
              boxShadow: '0 2px 8px rgba(7, 28, 41, 0.06)',
              cursor: 'pointer',
              minWidth: 200,
              justifyContent: 'space-between',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ChevronDown size={16} aria-hidden="true" />
              <span>{activeTeam.name}</span>
            </span>
          </button>

          {menuOpen && (
            <div
              role="listbox"
              aria-label="Select team workspace"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                minWidth: 260,
                background: '#ffffff',
                border: '1px solid #d8e0e8',
                borderRadius: 12,
                boxShadow: '0 10px 28px rgba(7, 28, 41, 0.12)',
                padding: 6,
                zIndex: 40,
              }}
            >
              <div
                style={{
                  padding: '6px 10px',
                  fontSize: 11,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  color: '#64748b',
                }}
              >
                Demo workspaces
              </div>
              {teams.map((team) => {
                const isSelected = team.id === activeTeam.id;
                return (
                  <button
                    key={team.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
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
                      padding: '9px 10px',
                      borderRadius: 8,
                      border: 'none',
                      background: isSelected ? '#eef9fe' : 'transparent',
                      color: '#071c29',
                      fontSize: 13,
                      fontWeight: isSelected ? 600 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    <span>{team.name}</span>
                    <span style={{ fontSize: 11, color: '#64748b' }}>
                      {team.role}
                    </span>
                  </button>
                );
              })}

              <div
                style={{
                  borderTop: '1px solid #e2e8f0',
                  marginTop: 6,
                  paddingTop: 6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    navigate('landing');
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
                    color: '#475569',
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>View landing page</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    signOut();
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
                    cursor: 'pointer',
                  }}
                >
                  <LogOut size={14} aria-hidden="true" />
                  <span>{user ? `Sign out (${user.email})` : 'Go to sign in'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
