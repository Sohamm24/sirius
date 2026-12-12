import { ArrowLeft, Check } from 'lucide-react';
import { AppHeader } from '../components/AppHeader';
import { RECONCILIATION_TEMPLATES } from '../config/templates';
import { useNavigationStore } from '../stores/useNavigationStore';
import { useReconciliationStore } from '../stores/useReconciliationStore';

export function SetupTemplatePage() {
  const { navigate } = useNavigationStore();
  const { selectedTemplateId, setSelectedTemplateId } =
    useReconciliationStore();

  return (
    <div style={{ minHeight: '100vh', background: '#ffffff' }}>
      <AppHeader />

      <div
        style={{
          maxWidth: 1080,
          margin: '0 auto',
          padding: '4px 32px 64px',
          display: 'grid',
          gridTemplateColumns: 'auto 1fr',
          gap: 24,
          alignItems: 'start',
        }}
        className="setup-outer-grid"
      >
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          aria-label="Back to dashboard"
          style={{
            background: 'none',
            border: '1px solid transparent',
            borderRadius: 9999,
            padding: 8,
            marginTop: 18,
            cursor: 'pointer',
            color: '#071c29',
            display: 'inline-flex',
          }}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>

        <main className="setup-card-container">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              marginBottom: 14,
            }}
          >
            <h1
              style={{
                margin: 0,
                fontSize: 26,
                fontWeight: 600,
                color: '#071c29',
              }}
            >
              setup reconciliation
            </h1>
            <span style={{ fontSize: 13, fontWeight: 500, color: '#64748b' }}>
              Step 1 of 2
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={50}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Setup progress: Step 1 of 2"
            style={{
              height: 4,
              width: '100%',
              background: '#e2e8f0',
              borderRadius: 9999,
              overflow: 'hidden',
              marginBottom: 22,
            }}
          >
            <div
              style={{
                width: '50%',
                height: '100%',
                background: '#6fdefe',
              }}
            />
          </div>

          <p
            id="template-group-label"
            style={{
              margin: '0 0 18px',
              fontSize: 14,
              fontWeight: 600,
              color: '#071c29',
            }}
          >
            choose reconciliation template
          </p>

          <div
            role="radiogroup"
            aria-labelledby="template-group-label"
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            {RECONCILIATION_TEMPLATES.map((template) => {
              const isSelected = selectedTemplateId === template.id;
              return (
                <button
                  key={template.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedTemplateId(template.id)}
                  style={{
                    width: '100%',
                    textAlign: 'left',
                    background: isSelected ? '#f8fdff' : '#ffffff',
                    border: isSelected
                      ? '2px solid #071c29'
                      : '1px solid #d8e0e8',
                    borderRadius: 16,
                    padding: isSelected ? '17px 21px' : '18px 22px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    transition: 'border-color 0.15s ease, background-color 0.15s ease',
                  }}
                >
                  <div>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 600,
                        color: '#071c29',
                        marginBottom: 10,
                      }}
                    >
                      {template.title}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {template.sourceRoles.map((role) => (
                        <span
                          key={role}
                          style={{
                            display: 'inline-block',
                            background: '#071c29',
                            color: '#ffffff',
                            borderRadius: 9999,
                            padding: '4px 12px',
                            fontSize: 12,
                            fontWeight: 500,
                          }}
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 9999,
                      border: isSelected
                        ? '2px solid #071c29'
                        : '2px solid #cbd5e1',
                      background: isSelected ? '#071c29' : '#ffffff',
                      color: '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginTop: 28,
            }}
          >
            <button
              type="button"
              className="sirius-btn-secondary"
              onClick={() => navigate('dashboard')}
              style={{ minWidth: 110 }}
            >
              back
            </button>
            <button
              type="button"
              className="sirius-btn-primary"
              disabled={!selectedTemplateId}
              onClick={() => navigate('setup-step-2')}
              style={{ minWidth: 110 }}
            >
              next
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
