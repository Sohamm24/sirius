import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import { ASSETS } from '../config/assets';
import { useAuthStore } from '../stores/useAuthStore';
import { useNavigationStore } from '../stores/useNavigationStore';

const PROBLEM_PILLS = [
  { label: 'unified data', curveClass: 'ml-0' },
  { label: 'automated matching', curveClass: 'ml-[14px] max-640:ml-[8px]' },
  { label: 'exception detection', curveClass: 'ml-[36px] max-640:ml-[20px]' },
  { label: 'AI powered Resolution', curveClass: 'ml-[66px] max-640:ml-[36px]' },
  { label: 'Human oversight', curveClass: 'ml-[104px] max-640:ml-[56px]' },
];

const TEAM_CARDS = [
  {
    image: ASSETS.manager,
    label: 'Finance Managers',
    borderClass: 'border-r border-b border-[#071c29]/20 max-640:border-r-0',
  },
  {
    image: ASSETS.auditors,
    label: 'External Auditors',
    borderClass: 'border-b border-[#071c29]/20',
  },
  {
    image: ASSETS.operations,
    label: 'Payment Operations',
    borderClass: 'border-r border-[#071c29]/20 max-640:border-r-0 max-640:border-b',
  },
  {
    image: ASSETS.accountsTeam,
    label: 'Accounting Teams',
    borderClass: '',
  },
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
    <div className="bg-white min-h-screen text-[#071c29]">
      <div className="mx-[2%] px-[7px] pt-4">
        <header className="flex items-end justify-between gap-4 max-640:flex-wrap max-640:items-center">
          <a
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              navigate('landing');
            }}
            aria-label="Sirius home"
            className="inline-flex items-center pb-[14px]"
          >
            <img
              src={ASSETS.logo}
              alt="Sirius"
              className="h-[35px] w-auto block"
            />
          </a>

          <div className="relative bg-[#041019] px-6 pt-3 pb-4 rounded-tl-[26px] rounded-tr-[26px] inline-flex items-center justify-center before:content-[''] before:absolute before:bottom-0 before:-left-[24px] before:w-[24px] before:h-[24px] before:[background:radial-gradient(circle_at_0_0,transparent_24px,#041019_24.5px)] before:pointer-events-none after:content-[''] after:absolute after:bottom-0 after:-right-[24px] after:w-[24px] after:h-[24px] after:[background:radial-gradient(circle_at_100%_0,transparent_24px,#041019_24.5px)] after:pointer-events-none max-640:order-3 max-640:w-full max-640:px-[14px] max-640:pt-3 max-640:pb-[14px] max-640:rounded-tl-[20px] max-640:rounded-tr-[20px] max-640:before:hidden max-640:after:hidden">
            <nav
              aria-label="Primary navigation"
              className="inline-flex items-center gap-[64px] bg-white border border-[#e2e8f0] rounded-full px-[52px] py-[9px] shadow-[0_4px_14px_rgba(7,28,41,0.14)] max-640:w-full max-640:justify-center max-640:gap-[28px] max-640:px-6 max-640:py-[9px]"
            >
              <a
                href="#how-it-works"
                className="no-underline text-[#071c29] text-[13px] font-medium hover:text-[#1d4ed8]"
              >
                how it works
              </a>
              <a
                href="#applications"
                className="no-underline text-[#071c29] text-[13px] font-medium hover:text-[#1d4ed8]"
              >
                applications
              </a>
              <a
                href="#collaborate"
                className="no-underline text-[#071c29] text-[13px] font-medium hover:text-[#1d4ed8]"
              >
                collaborate
              </a>
            </nav>
          </div>

          <div className="pb-[14px]">
            <button
              type="button"
              className="sirius-btn-primary min-w-[112px]"
              onClick={() => {
                setAuthMode('signin');
                navigate('auth');
              }}
            >
              sign in
            </button>
          </div>
        </header>

        <section className="relative overflow-hidden bg-[#041019] rounded-[24px] px-5 pt-[121px] pb-[137px] text-center text-white max-640:rounded-tl-none max-640:rounded-tr-none">
          <div
            className="absolute -top-[120px] -left-[120px] w-[380px] h-[380px] bg-[radial-gradient(circle,rgba(111,222,254,0.16),transparent_70%)] pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -bottom-[140px] -right-[100px] w-[440px] h-[440px] bg-[radial-gradient(circle,rgba(111,222,254,0.22),transparent_70%)] pointer-events-none"
            aria-hidden="true"
          />
          <img
            src={ASSETS.bank}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute -bottom-3 left-4 w-[160px] md:w-[210px] lg:w-[240px] -rotate-12 opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)] max-640:w-[110px] max-640:-bottom-2 max-640:left-1 max-640:opacity-65"
          />
          <img
            src={ASSETS.rupees}
            alt=""
            aria-hidden="true"
            className="pointer-events-none select-none absolute -top-3 right-4 w-[150px] md:w-[200px] lg:w-[230px] rotate-12 opacity-90 drop-shadow-[0_18px_28px_rgba(0,0,0,0.45)] max-640:w-[100px] max-640:-top-2 max-640:right-1 max-640:opacity-65"
          />
          <div className="relative z-[1] max-w-[920px] mx-auto">
            <h1 className="m-0 text-[clamp(38px,5.2vw,64px)] font-bold leading-[1.08] tracking-[-0.02em]">
              Reconcile every transaction.
              <br />
              Resolve every discrepancy.
              <br />
              <span className="text-[#1d4ed8]">Trust every settlement.</span>
            </h1>

            <div className="flex items-center justify-center gap-4 mt-[22px] flex-wrap">
              <button
                type="button"
                className="sirius-btn-primary min-w-[144px] px-[26px] py-3"
                onClick={() => {
                  setAuthMode('signup');
                  navigate('auth');
                }}
              >
                get started
              </button>
              <button
                type="button"
                onClick={() => setDemoModalOpen(true)}
                className="inline-flex items-center justify-center min-w-[144px] px-[26px] py-3 rounded-full bg-white/[0.04] text-white border border-white/25 text-[14px] font-medium cursor-pointer"
              >
                watch demo
              </button>
            </div>
          </div>
        </section>

        <section
          id="how-it-works"
          className="grid grid-cols-[auto_minmax(280px,380px)_1fr] gap-12 items-center py-[76px] ml-24 max-960:grid-cols-1 max-960:gap-7 max-960:py-[52px] max-960:ml-0"
        >
          <div>
            <h2 className="text-[clamp(40px,4.5vw,58px)] font-bold leading-[1.15] m-0 text-[#071c29]">
              How Sirius
              <br />
              Solves your
              <br />
              Problem
            </h2>
            <p className="mt-[18px] text-[15px] leading-[1.6] text-[#475569] max-w-[300px]">
              From fragmented financial data to accurate reconciliation and
              intelligent resolution
            </p>
            <img
              src={ASSETS.arrowBanner}
              alt=""
              aria-hidden="true"
              className="w-[110px] h-auto mt-6 block"
            />
          </div>

          <div className="flex flex-col items-start gap-4">
            {PROBLEM_PILLS.map((pill) => (
              <div
                key={pill.label}
                className={`bg-white border border-[#5e9fee] rounded-full px-[22px] py-[13px] w-[240px] max-w-full text-center text-[14px] font-medium text-[#071c29] shadow-[0_4px_16px_rgba(5,13,34,0.18)] ${pill.curveClass}`}
              >
                {pill.label}
              </div>
            ))}
          </div>

          <div className="flex justify-end mr-[calc(-2vw-8px)]">
            <img
              src={ASSETS.workingBanner}
              alt="Preview of the Sirius reconciliation dashboard"
              className="w-full max-w-[420px] -rotate-6 origin-right block"
            />
          </div>
        </section>

        <section id="applications" className="pt-12 pb-[84px]">
          <h2 className="text-[clamp(40px,4.5vw,56px)] font-bold mt-0 mb-7 text-[#071c29] text-center">
            Built for finance teams
          </h2>

          <div className="bg-[#6fdefe] rounded-[24px] grid grid-cols-2 overflow-hidden relative max-w-[820px] mx-auto max-640:grid-cols-1">
            {TEAM_CARDS.map((card) => (
              <div
                key={card.label}
                className={`flex flex-col items-center justify-center px-[18px] py-7 text-center ${card.borderClass}`}
              >
                <img
                  src={card.image}
                  alt=""
                  aria-hidden="true"
                  className="w-16 h-16 object-contain"
                />
                <span className="text-[15px] font-medium text-[#071c29] mt-[14px]">
                  {card.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <footer id="collaborate" className="bg-black px-[7px] py-16">
        <div className="max-w-[540px] mx-auto bg-white rounded-[20px] px-8 pt-8 pb-7 shadow-[0_16px_40px_rgba(0,0,0,0.35)]">
          <h2 className="m-0 text-[34px] font-bold text-[#071c29]">
            Let&apos;s collaborate.
          </h2>
          <p className="mt-2 mb-7 text-[14px] text-[#475569]">
            Interested in collaborating on this project?
          </p>

          <div className="bg-[#6fdefe] rounded-[12px] px-[18px] py-[14px] flex items-center justify-between gap-3 flex-wrap">
            <div>
              <div className="text-[11px] font-semibold text-[#071c29]">
                Email me
              </div>
              <a
                href="mailto:sohamnarvankar24@gmail.com"
                className="text-[14px] font-semibold text-[#071c29] no-underline"
              >
                sohamnarvankar24@gmail.com
              </a>
            </div>
            <button
              type="button"
              onClick={handleCopyEmail}
              aria-label="Copy email address"
              className="inline-flex items-center gap-[6px] bg-[#071c29]/10 border-0 rounded-[8px] px-[10px] py-[6px] text-[12px] font-semibold text-[#071c29] cursor-pointer"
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
          className="fixed inset-0 bg-[#071c29]/60 flex items-center justify-center p-4 z-60"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setDemoModalOpen(false);
            }
          }}
        >
          <div className="bg-white rounded-[16px] max-w-[520px] w-full p-7 border border-[#d8e0e8]">
            <div className="flex justify-between items-center mb-3">
              <h2
                id="watch-demo-title"
                className="m-0 text-[20px] font-bold text-[#071c29]"
              >
                Interactive Frontend Demo
              </h2>
              <button
                type="button"
                aria-label="Close demo preview"
                onClick={() => setDemoModalOpen(false)}
                className="bg-[#f8fafc] border border-[#e2e8f0] rounded-[8px] p-[6px] cursor-pointer inline-flex"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <p className="text-[14px] text-[#475569] leading-[1.6] mt-0 mb-[18px]">
              A recorded video walkthrough is not attached yet. You can explore
              the complete Sirius reconciliation workflow directly in this
              interactive frontend prototype using illustrative demo data:
              sign in, choose a reconciliation template, stage source files,
              inspect a report, and review flagged cases.
            </p>
            <div className="flex gap-3 flex-wrap">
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
