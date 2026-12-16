import { create } from 'zustand';
import { DEMO_TEAMS } from '../config/demoData';
import type { AuthMode, AuthUser, TeamWorkspace } from '../types';
import { API_BASE_URL } from '../utils/api';

const STORAGE_KEY = 'sirius_auth_session_v1';

interface StoredSession {
  user: AuthUser;
  accessToken: string;
  selectedTeamId?: string;
}

function loadStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed?.user?.id && parsed?.accessToken) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function persistSession(session: StoredSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage write errors
  }
}

interface AuthApiResponse {
  user: AuthUser;
  access_token: string | null;
  refresh_token: string | null;
  requires_email_confirmation: boolean;
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  authMode: AuthMode;
  teams: TeamWorkspace[];
  selectedTeamId: string;
  isHydrating: boolean;
  isSubmitting: boolean;
  authError: string | null;
  authNotice: string | null;
  setAuthMode: (mode: AuthMode) => void;
  clearAuthError: () => void;
  selectTeam: (teamId: string) => void;
  hydrateSession: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (name: string, email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
}

async function postAuth(path: string, body: Record<string, string>): Promise<AuthApiResponse> {
  const response = await fetch(`${API_BASE_URL}/api/v1/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = 'Authentication failed. Please try again.';
    try {
      const data = (await response.json()) as { detail?: string };
      if (data.detail) {
        message = data.detail;
      }
    } catch {
      // Ignore JSON parse errors
    }
    throw new Error(message);
  }

  return (await response.json()) as AuthApiResponse;
}

const initialSession = typeof window !== 'undefined' ? loadStoredSession() : null;

export const useAuthStore = create<AuthState>((set, get) => ({
  user: initialSession?.user ?? null,
  accessToken: initialSession?.accessToken ?? null,
  authMode: 'signin',
  teams: DEMO_TEAMS,
  selectedTeamId: initialSession?.selectedTeamId ?? DEMO_TEAMS[0].id,
  isHydrating: Boolean(initialSession?.accessToken),
  isSubmitting: false,
  authError: null,
  authNotice: null,
  setAuthMode: (authMode) => set({ authMode, authError: null, authNotice: null }),
  clearAuthError: () => set({ authError: null, authNotice: null }),
  selectTeam: (selectedTeamId) => {
    const { user, accessToken } = get();
    if (user && accessToken) {
      persistSession({ user, accessToken, selectedTeamId });
    }
    set({ selectedTeamId });
  },
  hydrateSession: async () => {
    const { accessToken, selectedTeamId } = get();
    if (!accessToken) {
      set({ isHydrating: false });
      return;
    }
    set({ isHydrating: true });
    try {
      const resp = await fetch(`${API_BASE_URL}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        persistSession(null);
        set({ user: null, accessToken: null, isHydrating: false });
        return;
      }
      const user = (await resp.json()) as AuthUser;
      persistSession({ user, accessToken, selectedTeamId });
      set({ user, isHydrating: false });
    } catch {
      // Keep stored session on transient network errors, just finish hydration
      set({ isHydrating: false });
    }
  },
  signIn: async (email, password) => {
    set({ isSubmitting: true, authError: null, authNotice: null });
    try {
      const data = await postAuth('signin', {
        email: email.trim().toLowerCase(),
        password,
      });
      if (data.access_token) {
        persistSession({
          user: data.user,
          accessToken: data.access_token,
          selectedTeamId: get().selectedTeamId,
        });
      }
      set({
        isSubmitting: false,
        authError: null,
        user: data.user,
        accessToken: data.access_token,
      });
      return true;
    } catch (error) {
      set({
        isSubmitting: false,
        authError: error instanceof Error ? error.message : 'Unable to sign in.',
      });
      return false;
    }
  },
  signUp: async (name, email, password) => {
    set({ isSubmitting: true, authError: null, authNotice: null });
    try {
      const data = await postAuth('register', {
        full_name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      if (data.requires_email_confirmation) {
        set({
          isSubmitting: false,
          authError: null,
          authNotice:
            'Account created! Please check your email to confirm your address before signing in.',
        });
        return false;
      }
      if (data.access_token) {
        persistSession({
          user: data.user,
          accessToken: data.access_token,
          selectedTeamId: get().selectedTeamId,
        });
      }
      set({
        isSubmitting: false,
        authError: null,
        user: data.user,
        accessToken: data.access_token,
      });
      return true;
    } catch (error) {
      set({
        isSubmitting: false,
        authError: error instanceof Error ? error.message : 'Unable to register.',
      });
      return false;
    }
  },
  signOut: async () => {
    try {
      await fetch(`${API_BASE_URL}/api/v1/auth/signout`, { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    persistSession(null);
    set({ user: null, accessToken: null, authError: null, authNotice: null });
  },
}));
