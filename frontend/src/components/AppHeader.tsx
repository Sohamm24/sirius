import { Check, ChevronDown } from 'lucide-react';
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
    <header className="sticky top-0 z-40 bg-white flex items-center justify-between flex-wrap gap-4 px-[10px] py-[20px] mx-[2%]">
      <div className="flex items-center gap-4 flex-wrap">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          aria-label="Sirius home"
          className="bg-transparent border-0 p-0 cursor-pointer inline-flex items-center"
        >
          <img
            src={ASSETS.logo}
            alt="Sirius"
            className="h-[33px] w-auto block"
          />
        </button>

        <span
          aria-hidden="true"
          className="w-[1px] h-[20px] bg-[#e2e8f0] inline-block"
        />
        <span className="text-[14px] text-[#64748b] font-medium">
          Reconciliation workspace
        </span>
      </div>

      <div ref={menuRef} className="relative">
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center justify-between gap-[10px] bg-white border border-[#e2e8f0] rounded-[10px] px-[16px] py-[9px] text-[14px] font-medium text-[#071c29] cursor-pointer"
        >
          <span>{activeTeam.name}</span>
          <ChevronDown size={15} aria-hidden="true" />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Account and workspace actions"
            className="absolute top-[calc(100%+8px)] right-0 min-w-[230px] bg-white border border-[#d8e0e8] rounded-[12px] shadow-[0_10px_28px_rgba(7,28,41,0.12)] p-2 z-40"
          >
            {user && (
              <div className="px-[10px] pt-[6px] pb-[10px] border-b border-[#e2e8f0] mb-[6px]">
                <div className="text-[13px] font-semibold text-[#071c29]">
                  {user.name}
                </div>
                <div className="text-[12px] text-[#64748b]">{user.email}</div>
              </div>
            )}

            <div className="px-[10px] py-[4px] text-[11px] font-semibold text-[#64748b] uppercase">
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
                  className={`w-full text-left flex items-center justify-between gap-2 px-[10px] py-[7px] rounded-[8px] border-0 text-[#071c29] text-[13px] cursor-pointer ${
                    selected
                      ? 'bg-[#f1f5f9] font-semibold'
                      : 'bg-transparent font-medium'
                  }`}
                >
                  <span>{team.name}</span>
                  {selected && <Check size={14} color="#071c29" aria-hidden="true" />}
                </button>
              );
            })}

            <div className="h-[1px] bg-[#e2e8f0] my-[6px]" />

            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                await signOut();
                clearRuns();
                setMenuOpen(false);
                navigate('auth');
              }}
              className="w-full text-left flex items-center gap-2 px-[10px] py-2 rounded-[8px] border-0 bg-transparent text-black text-[13px] font-medium cursor-pointer"
            >
              <span>Sign out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
