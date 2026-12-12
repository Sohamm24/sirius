import { create } from 'zustand';
import { DEMO_TEAMS } from '../config/demoData';
import type { AuthMode, AuthUser, TeamWorkspace } from '../types';

interface AuthState {
  user: AuthUser | null;
  authMode: AuthMode;
  teams: TeamWorkspace[];
  selectedTeamId: string;
  isSubmitting: boolean;
  authError: string | null;
  setAuthMode: (mode: AuthMode) => void;
  clearAuthError: () => void;
  selectTeam: (teamId: string) => void;
  signInDemo: (email: string, password: string) => Promise<boolean>;
  signUpDemo: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  authMode: 'signin',
  teams: DEMO_TEAMS,
  selectedTeamId: DEMO_TEAMS[0].id,
  isSubmitting: false,
  authError: null,
  setAuthMode: (authMode) => set({ authMode, authError: null }),
  clearAuthError: () => set({ authError: null }),
  selectTeam: (selectedTeamId) => set({ selectedTeamId }),
  signInDemo: async (email, password) => {
    set({ isSubmitting: true, authError: null });
    await new Promise((resolve) => setTimeout(resolve, 450));
    const trimmedEmail = email.trim().toLowerCase();
    if (trimmedEmail === 'locked@sirius.demo' || password === 'wrongpass') {
      set({
        isSubmitting: false,
        authError:
          'Incorrect demo credentials. Try any valid email with a password of at least 6 characters (other than "wrongpass").',
      });
      return false;
    }
    const displayName = trimmedEmail.split('@')[0] || 'Finance Lead';
    set({
      isSubmitting: false,
      authError: null,
      user: {
        id: 'demo-user-1',
        name: displayName,
        email: trimmedEmail,
      },
    });
    return true;
  },
  signUpDemo: async (name, email, _password) => {
    set({ isSubmitting: true, authError: null });
    await new Promise((resolve) => setTimeout(resolve, 450));
    set({
      isSubmitting: false,
      authError: null,
      user: {
        id: 'demo-user-1',
        name: name.trim(),
        email: email.trim().toLowerCase(),
      },
    });
    return true;
  },
  signOut: () => set({ user: null, authError: null }),
}));
