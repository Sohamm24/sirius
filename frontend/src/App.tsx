import { Loader2 } from 'lucide-react';
import { useEffect } from 'react';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HumanReviewPage } from './pages/HumanReviewPage';
import { LandingPage } from './pages/LandingPage';
import { ReportPage } from './pages/ReportPage';
import { SetupSourcesPage } from './pages/SetupSourcesPage';
import { SetupTemplatePage } from './pages/SetupTemplatePage';
import { useAuthStore } from './stores/useAuthStore';
import { useNavigationStore } from './stores/useNavigationStore';

function App() {
  const { route, syncFromHash } = useNavigationStore();
  const user = useAuthStore((state) => state.user);
  const isHydrating = useAuthStore((state) => state.isHydrating);
  const hydrateSession = useAuthStore((state) => state.hydrateSession);

  useEffect(() => {
    void hydrateSession();
  }, [hydrateSession]);

  useEffect(() => {
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [syncFromHash]);

  if (isHydrating) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-white text-[#071c29]">
        <Loader2 size={28} className="spin" aria-hidden="true" />
        <span className="text-[14px] font-medium text-[#475569]">
          Restoring your Sirius workspace...
        </span>
      </div>
    );
  }

  switch (route) {
    case 'auth':
      return user ? <DashboardPage /> : <AuthPage />;
    case 'dashboard':
      return user ? <DashboardPage /> : <AuthPage />;
    case 'setup-step-1':
      return user ? <SetupTemplatePage /> : <AuthPage />;
    case 'setup-step-2':
      return user ? <SetupSourcesPage /> : <AuthPage />;
    case 'report':
      return user ? <ReportPage /> : <AuthPage />;
    case 'human-review':
      return user ? <HumanReviewPage /> : <AuthPage />;
    default:
      return user ? <DashboardPage /> : <LandingPage />;
  }
}

export default App;
