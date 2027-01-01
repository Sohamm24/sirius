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
    <div className="min-h-screen bg-white">
      <AppHeader />

      <div className="mx-[2%] px-[10px] pt-1 pb-16 grid grid-cols-[auto_1fr] gap-6 items-start max-640:grid-cols-1 max-640:px-[5px] max-640:pt-1 max-640:pb-12">
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          aria-label="Back to dashboard"
          className="bg-transparent border border-transparent rounded-full p-2 mt-[18px] cursor-pointer text-[#071c29] inline-flex"
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </button>

        <main className="bg-[#fdfdfd] border border-[#f1f5f9] rounded-[20px] px-9 py-8 w-full shadow-[0_4px_20px_rgba(7,28,41,0.03)] max-640:px-[18px] max-640:py-[22px]">
          <div className="flex items-baseline justify-between gap-3 flex-wrap mb-[14px]">
            <h1 className="m-0 text-[26px] font-semibold text-[#071c29]">
              setup reconciliation
            </h1>
            <span className="text-[13px] font-medium text-[#64748b]">
              Step 1 of 2
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuenow={50}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Setup progress: Step 1 of 2"
            className="h-1 w-full bg-[#e2e8f0] rounded-full overflow-hidden mb-[22px]"
          >
            <div className="w-1/2 h-full bg-[#6fdefe]" />
          </div>

          <p
            id="template-group-label"
            className="mt-0 mb-[18px] text-[14px] font-semibold text-[#071c29]"
          >
            choose reconciliation template
          </p>

          <div
            role="radiogroup"
            aria-labelledby="template-group-label"
            className="flex flex-col gap-[14px]"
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
                  className={`w-full text-left rounded-[16px] cursor-pointer flex items-center justify-between gap-4 transition-[border-color,background-color] duration-150 ease-in-out ${
                    isSelected
                      ? 'bg-[#f8fdff] border-2 border-[#071c29] px-[21px] py-[17px]'
                      : 'bg-white border border-[#d8e0e8] px-[22px] py-[18px]'
                  }`}
                >
                  <div>
                    <div className="text-[15px] font-semibold text-[#071c29] mb-[10px]">
                      {template.title}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {template.sourceRoles.map((role) => (
                        <span
                          key={role}
                          className="inline-block bg-[#071c29] text-white rounded-full px-3 py-1 text-[12px] font-medium"
                        >
                          {role}
                        </span>
                      ))}
                    </div>
                  </div>

                  <span
                    aria-hidden="true"
                    className={`w-[22px] h-[22px] rounded-full border-2 text-white inline-flex items-center justify-center shrink-0 ${
                      isSelected
                        ? 'border-[#071c29] bg-[#071c29]'
                        : 'border-[#cbd5e1] bg-white'
                    }`}
                  >
                    {isSelected && <Check size={13} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-3 mt-7">
            <button
              type="button"
              className="sirius-btn-secondary min-w-[110px]"
              onClick={() => navigate('dashboard')}
            >
              back
            </button>
            <button
              type="button"
              className="sirius-btn-primary min-w-[110px]"
              disabled={!selectedTemplateId}
              onClick={() => navigate('setup-step-2')}
            >
              next
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
