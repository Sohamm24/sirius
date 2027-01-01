import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';

export function AuthPage() {
  const { navigate } = useNavigationStore();
  const {
    authMode,
    setAuthMode,
    signIn,
    signUp,
    isSubmitting,
    authError,
    authNotice,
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
        ? await signIn(email, password)
        : await signUp(fullName, email, password);

    if (success) {
      navigate('dashboard');
    }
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

  const inputClass =
    'w-full px-[14px] py-[11px] border border-[#d8e0e8] rounded-[10px] text-[14px] text-[#071c29] bg-white transition-[border-color] duration-150 ease-in-out focus:border-[#071c29]';
  const errorClass = 'mt-[6px] mb-0 text-[12px] text-[#991b1b] font-medium';

  return (
    <div className="min-h-screen bg-white px-[10px] pt-[24px] pb-[48px]">
      <div className="mx-[2%]">
        <header className="mb-8">
          <button
            type="button"
            onClick={() => navigate('landing')}
            aria-label="Back to Sirius landing page"
            className="bg-transparent border-0 p-0 cursor-pointer inline-flex items-center"
          >
            <img
              src={ASSETS.logo}
              alt="Sirius"
              className="h-[33px] w-auto block"
            />
          </button>
        </header>

        <main className="grid grid-cols-[minmax(300px,440px)_minmax(300px,460px)] gap-16 items-start justify-center pt-3 max-960:grid-cols-1 max-960:gap-9 max-960:max-w-[480px] max-960:mx-auto">
          <div className="relative pr-[14px] pb-[14px] max-960:order-2">
            <div
              className="absolute inset-0 top-[14px] left-[14px] bg-[#071c29] rounded-[20px]"
              aria-hidden="true"
            />
            <div className="relative bg-[linear-gradient(145deg,#8ae5ff_0%,#38cbf8_100%)] rounded-[20px] px-9 py-10 min-h-[460px] flex flex-col justify-between max-960:min-h-0">
              <div>
                <h1 className="m-0 text-[clamp(28px,3vw,34px)] font-bold leading-[1.15] text-[#071c29]">
                  Reconcile with
                  <br />
                  confidence.
                </h1>
                <p className="mt-4 mb-0 text-[15px] leading-[1.5] text-[#0f293a] max-w-[310px]">
                  Bring your financial data together and resolve discrepancies
                  with clarity.
                </p>
              </div>

              <div className="mt-8 flex justify-center">
                <img
                  src={ASSETS.signinBanner}
                  alt="Illustration of financial ledger reconciliation with rupee verification"
                  className="w-[220px] max-w-full h-auto"
                />
              </div>
            </div>
          </div>

          <section aria-labelledby="auth-heading">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2
                id="auth-heading"
                className="m-0 text-[28px] font-bold text-[#071c29]"
              >
                {authMode === 'signin' ? 'Welcome back' : 'Create your account'}
              </h2>
            </div>

            <p className="mt-[6px] mb-6 text-[14px] text-[#64748b]">
              {authMode === 'signin'
                ? 'Sign in to continue to your workspace.'
                : 'Create your account to start automated reconciliations.'}
            </p>

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="flex gap-7 border-b border-[#e2e8f0] mb-6"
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
                className={`bg-transparent border-0 border-b-2 pt-2 pb-[10px] text-[14px] cursor-pointer -mb-[1px] ${
                  authMode === 'signin'
                    ? 'border-[#6fdefe] font-semibold text-[#071c29]'
                    : 'border-transparent font-medium text-[#64748b]'
                }`}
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
                className={`bg-transparent border-0 border-b-2 pt-2 pb-[10px] text-[14px] cursor-pointer -mb-[1px] ${
                  authMode === 'signup'
                    ? 'border-[#6fdefe] font-semibold text-[#071c29]'
                    : 'border-transparent font-medium text-[#64748b]'
                }`}
              >
                Create account
              </button>
            </div>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-[10px] bg-[#fee2e2] border border-[#fecaca] text-[#991b1b] rounded-[10px] px-3 py-[10px] text-[13px] mb-4"
              >
                <AlertCircle size={16} className="shrink-0 mt-[2px]" aria-hidden="true" />
                <span>{authError}</span>
              </div>
            )}

            {authNotice && (
              <div
                role="status"
                className="flex items-start gap-[10px] bg-[#dcfce7] border border-[#bbf7d0] text-[#166534] rounded-[10px] px-3 py-[10px] text-[13px] mb-4"
              >
                <CheckCircle2 size={16} className="shrink-0 mt-[2px]" aria-hidden="true" />
                <span>{authNotice}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {authMode === 'signup' && (
                <div className="mb-4">
                  <label
                    htmlFor="auth-fullname"
                    className="block text-[13px] font-semibold text-[#071c29] mb-[6px]"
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
                    className={inputClass}
                  />
                  {fieldErrors.fullName && (
                    <p className={errorClass} role="alert">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>
              )}

              <div className="mb-4">
                <label
                  htmlFor="auth-email"
                  className="block text-[13px] font-semibold text-[#071c29] mb-[6px]"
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
                  className={inputClass}
                />
                {fieldErrors.email && (
                  <p className={errorClass} role="alert">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div className={authMode === 'signup' ? 'mb-4' : 'mb-[22px]'}>
                <div className="flex items-center justify-between mb-[6px]">
                  <label
                    htmlFor="auth-password"
                    className="text-[13px] font-semibold text-[#071c29]"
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
                      className="bg-transparent border-0 p-0 text-[13px] font-medium text-[#2563eb] cursor-pointer"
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
                  className={inputClass}
                />
                {fieldErrors.password && (
                  <p className={errorClass} role="alert">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              {authMode === 'signup' && (
                <div className="mb-[22px]">
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-[13px] font-semibold text-[#071c29] mb-[6px]"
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
                    className={inputClass}
                  />
                  {fieldErrors.confirmPassword && (
                    <p className={errorClass} role="alert">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                className="sirius-btn-primary w-full px-5 py-3 text-[15px]"
                disabled={isSubmitting}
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
                className="mt-4 p-[14px] bg-[#f8fafc] border border-[#e2e8f0] rounded-[12px]"
              >
                <div className="text-[13px] font-semibold text-[#071c29] mb-2">
                  Password recovery (demo)
                </div>
                <div className="flex gap-2 flex-wrap">
                  <input
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="Enter account email"
                    className={`${inputClass} flex-1 min-w-[180px]`}
                  />
                  <button type="submit" className="sirius-btn-secondary">
                    Send reset
                  </button>
                </div>
                {forgotNotice && (
                  <p className="mt-2 mb-0 text-[12px] text-[#475569] flex items-center gap-[6px]">
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>{forgotNotice}</span>
                  </p>
                )}
              </form>
            )}

            <div className="mt-[18px] flex items-center justify-between gap-[10px] flex-wrap text-[13px] text-[#64748b]">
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
                      className="bg-transparent border-0 p-0 font-semibold text-[#071c29] cursor-pointer"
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
                      className="bg-transparent border-0 p-0 font-semibold text-[#071c29] cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
