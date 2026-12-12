import { useEffect } from 'react';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { HumanReviewPage } from './pages/HumanReviewPage';
import { LandingPage } from './pages/LandingPage';
import { ReportPage } from './pages/ReportPage';
import { SetupSourcesPage } from './pages/SetupSourcesPage';
import { SetupTemplatePage } from './pages/SetupTemplatePage';
import { useNavigationStore } from './stores/useNavigationStore';

function App() {
  const { route, syncFromHash } = useNavigationStore();

  useEffect(() => {
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [syncFromHash]);

  switch (route) {
    case 'auth':
      return <AuthPage />;
    case 'dashboard':
      return <DashboardPage />;
    case 'setup-step-1':
      return <SetupTemplatePage />;
    case 'setup-step-2':
      return <SetupSourcesPage />;
    case 'report':
      return <ReportPage />;
    case 'human-review':
      return <HumanReviewPage />;
    default:
      return <LandingPage />;
  }
}

export default App;
