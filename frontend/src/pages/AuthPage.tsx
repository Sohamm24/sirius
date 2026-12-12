import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { DemoBadge } from '../components/DemoBadge';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';

export function AuthPage() {
  const { navigate } = useNavigationStore();
  const {
    authMode,
    setAuthMode,
    signInDemo,
    signUpDemo,
    isSubmitting,
    authError,
    clearAuthError,
  } = useAuthStore();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotNotice, setForgotNotice] = useState<string | null>(null);

  const validate = () => {
    const errors: Record<string, string> = {};
    const emailTrimmed = email.trim();
    if (authMode === 'signup' && !fullName.trim()) {
      errors.fullName = 'Please enter your full name.';
    }
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      errors.email = 'Please enter a valid work email address.';
    }
    if (!password || password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    if (authMode === 'signup' && password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    clearAuthError();
    if (!validate()) {
      return;
    }
    const success =
      authMode === 'signin'
        ? await signInDemo(email, password)
        : await signUpDemo(fullName, email, password);

    if (success) {
      navigate('dashboard');
    }
  };

  const handleFillDemo = () => {
    clearAuthError();
    setFieldErrors({});
    if (authMode === 'signup') {
      setFullName('Soham Finance');
      setConfirmPassword('sirius-demo-2026');
    }
    setEmail('finance@sirius.demo');
    setPassword('sirius-demo-2026');
  };

  const handleForgotSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      setForgotNotice('Enter a valid email address to simulate recovery.');
      return;
    }
    setForgotNotice(
      `Demo mode: no email was sent. In production, a reset link would be sent to ${forgotEmail.trim()}.`
    );
  };

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff', padding: '24px 32px 48px' }}>
      <div style={{ maxWidth: 1120, margin: '0 auto' }}>
        <header style={{ marginBottom: 32 }}>
          <button
            type="button"
            onClick={() => navigate('landing')}
            aria-label="Back to Sirius landing page"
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
        </header>

        <main className="auth-layout-grid">
          <div className="auth-brand-card-wrapper">
            <div className="auth-brand-card-shadow" aria-hidden="true" />
            <div className="auth-brand-card">
              <div>
                <h1
                  style={{
                    margin: 0,
                    fontSize: 'clamp(28px, 3vw, 34px)',
                    fontWeight: 700,
                    lineHeight: 1.15,
                    color: '#071c29',
                  }}
                >
                  Reconcile with
                  <br />
                  confidence.
                </h1>
                <p
                  style={{
                    margin: '16px 0 0',
                    fontSize: 15,
                    lineHeight: 1.5,
                    color: '#0f293a',
                    maxWidth: 310,
                  }}
                >
                  Bring your financial data together and resolve discrepancies
                  with clarity.
                </p>
              </div>

              <div style={{ marginTop: 32, display: 'flex', justifyContent: 'center' }}>
                <img
                  src={ASSETS.signinBanner}
                  alt="Illustration of financial ledger reconciliation with rupee verification"
                  style={{ width: 220, maxWidth: '100%', height: 'auto' }}
                />
              </div>
            </div>
          </div>

          <section aria-labelledby="auth-heading" className="auth-form-panel">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <h2
                id="auth-heading"
                style={{
                  margin: 0,
                  fontSize: 28,
                  fontWeight: 700,
                  color: '#071c29',
                }}
              >
                {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h2>
              <DemoBadge label="Local demo auth" />
            </div>

            <p style={{ margin: '6px 0 24px', fontSize: 14, color: '#64748b' }}>
              {authMode === 'signin'
                ? 'Sign in to continue to your workspace.'
                : 'Set up your local demo workspace to explore Sirius.'}
            </p>

            <div
              role="tablist"
              aria-label="Authentication mode"
              style={{
                display: 'flex',
                gap: 28,
                borderBottom: '1px solid #e2e8f0',
                marginBottom: 24,
              }}
            >
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signin'}
                onClick={() => {
                  setAuthMode('signin');
                  setFieldErrors({});
                  setForgotOpen(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom:
                    authMode === 'signin'
                      ? '2px solid #6fdefe'
                      : '2px solid transparent',
                  padding: '8px 0 10px',
                  fontSize: 14,
                  fontWeight: authMode === 'signin' ? 600 : 500,
                  color: authMode === 'signin' ? '#071c29' : '#64748b',
                  cursor: 'pointer',
                  marginBottom: -1,
                }}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authMode === 'signup'}
                onClick={() => {
                  setAuthMode('signup');
                  setFieldErrors({});
                  setForgotOpen(false);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  borderBottom:
                    authMode === 'signup'
                      ? '2px solid #6fdefe'
                      : '2px solid transparent',
                  padding: '8px 0 10px',
                  fontSize: 14,
                  fontWeight: authMode === 'signup' ? 600 : 500,
                  color: authMode === 'signup' ? '#071c29' : '#64748b',
                  cursor: 'pointer',
                  marginBottom: -1,
                }}
              >
                Create account
              </button>
            </div>

            {authError && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 10,
                  background: '#fee2e2',
                  border: '1px solid #fecaca',
                  color: '#991b1b',
                  borderRadius: 10,
                  padding: '10px 12px',
                  fontSize: 13,
                  marginBottom: 16,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {authMode === 'signup' && (
                <div style={{ marginBottom: 16 }}>
                  <label
                    htmlFor="auth-fullname"
                    style={{
                      display: 'block',
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#071c29',
                      marginBottom: 6,
                    }}
                  >
                    Full name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Sharma"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    className="auth-input"
                  />
                  {fieldErrors.fullName && (
                    <p className="auth-field-error" role="alert">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>
              )}

              <div style={{ marginBottom: 16 }}>
                <label
                  htmlFor="auth-email"
                  style={{
                    display: 'block',
                    fontSize: 13,
                    fontWeight: 600,
                    color: '#071c29',
                    marginBottom: 6,
                  }}
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.email)}
                  className="auth-input"
                />
                {fieldErrors.email && (
                  <p className="auth-field-error" role="alert">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div style={{ marginBottom: authMode === 'signup' ? 16 : 22 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                  }}
                >
                  <label
                    htmlFor="auth-password"
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#071c29',
                    }}
                  >
                    Password
                  </label>
                  {authMode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setForgotOpen((prev) => !prev);
                        setForgotNotice(null);
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontSize: 13,
                        fontWeight: 500,
                        color: '#2563eb',
                        cursor: 'pointer',
                      }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  disabled={isSubmitting}
                  aria-invalid={Boolean(fieldErrors.password)}
                  className="auth-input"
                />
                {fieldErrors.password && (
                  <p className="auth-field-error" role="alert">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {authMode === 'signup' && (
                <div style={{ marginBottom: 22 }}>
                  <label
                    htmlFor="auth-confirm-password"
                    style={{
                      display: 'block',
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#071c29',
                      marginBottom: 6,
                    }}
                  >
                    Confirm password
                  </label>
                  <input
                    id="auth-confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    disabled={isSubmitting}
                    aria-invalid={Boolean(fieldErrors.confirmPassword)}
                    className="auth-input"
                  />
                  {fieldErrors.confirmPassword && (
                    <p className="auth-field-error" role="alert">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="sirius-btn-primary"
                disabled={isSubmitting}
                style={{ width: '100%', padding: '12px 20px', fontSize: 15 }}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 size={16} className="spin" aria-hidden="true" />
                    <span>
                      {authMode === 'signin'
                        ? 'Signing in...'
                        : 'Creating workspace...'}
                    </span>
                  </>
                ) : authMode === 'signin' ? (
                  'sign in'
                ) : (
                  'create account'
                )}
              </button>
            </form>

            {forgotOpen && (
              <form
                onSubmit={handleForgotSubmit}
                style={{
                  marginTop: 16,
                  padding: 14,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 12,
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 600, color: '#071c29', marginBottom: 8 }}>
                  Password recovery (demo)
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter account email"
                    className="auth-input"
                    style={{ flex: 1, minWidth: 180 }}
                  />
                  <button type="submit" className="sirius-btn-secondary">
                    Send reset
                  </button>
                </div>
                {forgotNotice && (
                  <p
                    style={{
                      margin: '8px 0 0',
                      fontSize: 12,
                      color: '#475569',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{forgotNotice}</span>
                  </p>
                )}
              </form>
            )}

            <div
              style={{
                marginTop: 18,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
                fontSize: 13,
                color: '#64748b',
              }}
            >
              <div>
                {authMode === 'signin' ? (
                  <>
                    New to Sirius?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signup');
                        setFieldErrors({});
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontWeight: 600,
                        color: '#071c29',
                        cursor: 'pointer',
                      }}
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('signin');
                        setFieldErrors({});
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        fontWeight: 600,
                        color: '#071c29',
                        cursor: 'pointer',
                      }}
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleFillDemo}
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #e2e8f0',
                  borderRadius: 9999,
                  padding: '4px 12px',
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#071c29',
                  cursor: 'pointer',
                }}
              >
                Fill demo credentials
              </button>
            </div>

            <p style={{ margin: '14px 0 0', fontSize: 12, color: '#64748b' }}>
              Demo notice: Authentication is simulated locally in your browser. No
              backend authentication server is connected.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
