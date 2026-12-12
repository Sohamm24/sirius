import { create } from 'zustand';
import type { AppRoute } from '../types';

const ROUTE_TO_HASH: Record<AppRoute, string> = {
  landing: '#/',
  auth: '#/auth',
  dashboard: '#/dashboard',
  'setup-step-1': '#/setup/template',
  'setup-step-2': '#/setup/sources',
  report: '#/report',
  'human-review': '#/human-review',
};

function parseRouteFromHash(hash: string): AppRoute {
  const normalized = hash.replace(/^#/, '') || '/';
  switch (normalized) {
    case '/auth':
      return 'auth';
    case '/dashboard':
      return 'dashboard';
    case '/setup/template':
      return 'setup-step-1';
    case '/setup/sources':
      return 'setup-step-2';
    case '/report':
      return 'report';
    case '/human-review':
      return 'human-review';
    default:
      return 'landing';
  }
}

interface NavigationState {
  route: AppRoute;
  navigate: (route: AppRoute) => void;
  syncFromHash: () => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  route:
    typeof window !== 'undefined'
      ? parseRouteFromHash(window.location.hash)
      : 'landing',
  navigate: (route) => {
    if (typeof window !== 'undefined') {
      const targetHash = ROUTE_TO_HASH[route];
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    set({ route });
  },
  syncFromHash: () => {
    if (typeof window !== 'undefined') {
      set({ route: parseRouteFromHash(window.location.hash) });
    }
  },
}));
