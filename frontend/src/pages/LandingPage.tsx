import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';

const PROBLEM_PILLS = [
  'unified data',
  'automated matching',
  'exception detection',
  'AI powered Resolution',
  'Human oversight',
];

const TEAM_CARDS = [
  { image: ASSETS.manager, label: 'Finance Managers' },
  { image: ASSETS.auditors, label: 'External Auditors' },
  { image: ASSETS.operations, label: 'Payment Operations' },
  { image: ASSETS.accountsTeam, label: 'Accounting Teams' },
];

export function LandingPage() {
  const { navigate } = useNavigationStore();
  const { setAuthMode } = useAuthStore();
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText('sohamnarvankar24@gmail.com');
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      setCopiedEmail(false);
    }
  };

  return (
    <div style={{ background: '#ffffff', minHeight: '100vh', color: '#071c29' }}>
      <div style={{ margin: '0 2%', padding: '16px 7px 0' }}>
        <header className="landing-header">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              navigate('landing');
            }}
            aria-label="Sirius home"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              paddingBottom: 14,
            }}
          >
            <img
              src={ASSETS.logo}
              alt="Sirius"
              style={{ height: 35, width: 'auto', display: 'block' }}
            />
          </a>

          <div className="landing-nav-notch">
            <nav
              aria-label="Primary navigation"
              className="landing-pill-nav"
            >
              <a href="#how-it-works">how it works</a>
              <a href="#applications">applications</a>
              <a href="#collaborate">collaborate</a>
            </nav>
          </div>

          <div style={{ paddingBottom: 14 }}>
            <button
              type="button"
              className="sirius-btn-primary"
              onClick={() => {
                setAuthMode('signin');
                navigate('auth');
              }}
              style={{ minWidth: 112 }}
            >
              sign in
            </button>
          </div>
        </header>

        <section className="landing-hero">
          <div className="landing-hero-glow-left" aria-hidden="true" />
          <div className="landing-hero-glow-right" aria-hidden="true" />
          <div style={{ position: 'relative', zIndex: 1, maxWidth: 920, margin: '0 auto' }}>
            <h1 className="landing-hero-title">
              Reconcile every transaction.
              <br />
              Resolve every discrepancy.
              <br />
              <span style={{ color: '#1d4ed8' }}>Trust every settlement.</span>
            </h1>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
                marginTop: 22,
                flexWrap: 'wrap',
              }}
            >
              <button
                type="button"
                className="sirius-btn-primary"
                onClick={() => {
                  setAuthMode('signup');
                  navigate('auth');
                }}
                style={{ minWidth: 144, padding: '12px 26px' }}
              >
                get started
              </button>
              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minWidth: 144,
                  padding: '12px 26px',
                  borderRadius: 9999,
                  background: 'rgba(255, 255, 255, 0.04)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.25)',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                watch demo
              </button>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="landing-problem-section"
        >
          <div className="landing-problem-left">
            <h2
              style={{
                fontSize: 'clamp(40px, 4.5vw, 58px)',
                fontWeight: 700,
                lineHeight: 1.15,
                margin: 0,
                color: '#071c29',
              }}
            >
              How Sirius
              <br />
              Solves your
              <br />
              Problem
            </h2>
            <p
              style={{
                marginTop: 18,
                fontSize: 15,
                lineHeight: 1.6,
                color: '#475569',
                maxWidth: 300,
              }}
            >
              From fragmented financial data to accurate reconciliation and
              intelligent resolution
            </p>
            <img
              src={ASSETS.arrowBanner}
              alt=""
              aria-hidden="true"
              style={{
                width: 110,
                height: 'auto',
                marginTop: 24,
                display: 'block',
              }}
            />
          </div>

          <div className="landing-problem-pills">
            {PROBLEM_PILLS.map((label, index) => (
              <div
                key={label}
                className={`landing-solution-pill pill-curve-${index}`}
              >
                {label}
              </div>
            ))}
          </div>

          <div className="landing-problem-preview">
            <img
              src={ASSETS.workingBanner}
              alt="Preview of the Sirius reconciliation dashboard"
              style={{
                width: '100%',
                maxWidth: 420,
                transform: 'rotate(-6deg)',
                transformOrigin: 'right center',
                display: 'block',
              }}
            />
          </div>
        </section>

        <section
          id="applications"
          style={{ padding: '48px 0 84px' }}
        >
          <h2
            style={{
              fontSize: 'clamp(40px, 4.5vw, 56px)',
              fontWeight: 700,
              margin: '0 0 28px',
              color: '#071c29',
              textAlign: 'center',
            }}
          >
            Built for finance teams
          </h2>

          <div className="landing-teams-panel">
            {TEAM_CARDS.map((card, index) => (
              <div
                key={card.label}
                className={`landing-team-cell cell-${index}`}
              >
                <img
                  src={card.image}
                  alt=""
                  aria-hidden="true"
                  style={{ width: 64, height: 64, objectFit: 'contain' }}
                />
                <span
                  style={{
                    fontSize: 15,
                    fontWeight: 500,
                    color: '#071c29',
                    marginTop: 14,
                  }}
                >
                  {card.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer
        id="collaborate"
        style={{
          background: '#000000',
          padding: '64px 7px',
        }}
      >
        <div
          style={{
            maxWidth: 540,
            margin: '0 auto',
            background: '#ffffff',
            borderRadius: 20,
            padding: '32px 32px 28px',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.35)',
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: 34,
              fontWeight: 700,
              color: '#071c29',
            }}
          >
            Let&apos;s collaborate.
          </h2>
          <p
            style={{
              margin: '8px 0 28px',
              fontSize: 14,
              color: '#475569',
            }}
          >
            Interested in collaborating on this project?
          </p>

          <div
            style={{
              background: '#6fdefe',
              borderRadius: 12,
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: '#071c29' }}>
                Email me
              </div>
              <a
                href="mailto:sohamnarvankar24@gmail.com"
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: '#071c29',
                  textDecoration: 'none',
                }}
              >
                sohamnarvankar24@gmail.com
              </a>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label="Copy email address"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: 'rgba(7, 28, 41, 0.1)',
                border: 'none',
                borderRadius: 8,
                padding: '6px 10px',
                fontSize: 12,
                fontWeight: 600,
                color: '#071c29',
                cursor: 'pointer',
              }}
            >
              {copiedEmail ? (
                <>
                  <Check size={14} aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy size={14} aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </footer>

      {demoModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="watch-demo-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(7, 28, 41, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 60,
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDemoModalOpen(false);
            }
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: 16,
              maxWidth: 520,
              width: '100%',
              padding: 28,
              border: '1px solid #d8e0e8',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 12,
              }}
            >
              <h2
                id="watch-demo-title"
                style={{ margin: 0, fontSize: 20, fontWeight: 700, color: '#071c29' }}
              >
                Interactive Frontend Demo
              </h2>
              <button
                type="button"
                aria-label="Close demo preview"
                onClick={() => setDemoModalOpen(false)}
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: 8,
                  padding: 6,
                  cursor: 'pointer',
                  display: 'inline-flex',
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <p style={{ fontSize: 14, color: '#475569', lineHeight: 1.6, margin: '0 0 18px' }}>
              A recorded video walkthrough is not attached yet. You can explore
              the complete Sirius reconciliation workflow directly in this
              interactive frontend prototype using illustrative demo data:
              sign in, choose a reconciliation template, stage source files,
              inspect a report, and review flagged cases.
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="sirius-btn-primary"
                onClick={() => {
                  setDemoModalOpen(false);
                  setAuthMode('signin');
                  navigate('auth');
                }}
              >
                Open interactive demo
              </button>
              <button
                type="button"
                className="sirius-btn-secondary"
                onClick={() => setDemoModalOpen(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
