import { useMemo, useState } from 'react';
import { ArrowUpLeft, Calculator, Copy, Check, Plus, Trash2 } from 'lucide-react';
import { DealStage, SalesDeal } from '../types/assistant';

interface SalesWorkspaceProps {
  deals: SalesDeal[];
  dailyTarget: number;
  confirmedBookingsRevenue: number;
  onOpenNewDeal: () => void;
  onAdvanceStage: (id: string, nextStage: DealStage) => void;
  onDeleteDeal: (id: string) => void;
}

const STAGE_LABELS: Record<DealStage, string> = {
  inquiry: 'استفسار جديد',
  proposal: 'عرض سعر',
  negotiation: 'قيد التفاوض',
  closed_won: 'صفقة مغلقة',
};

const NEXT_STAGE: Partial<Record<DealStage, DealStage>> = {
  inquiry: 'proposal',
  proposal: 'negotiation',
  negotiation: 'closed_won',
};

export function SalesWorkspace({
  deals,
  dailyTarget,
  confirmedBookingsRevenue,
  onOpenNewDeal,
  onAdvanceStage,
  onDeleteDeal,
}: SalesWorkspaceProps) {
  const [stageFilter, setStageFilter] = useState<'all' | DealStage>('all');
  const [showCalculator, setShowCalculator] = useState(false);

  // Built-in quick quote calculator state
  const [quoteBase, setQuoteBase] = useState('5000');
  const [discountPct, setDiscountPct] = useState('10');
  const [includeVat, setIncludeVat] = useState(true);
  const [copiedQuote, setCopiedQuote] = useState(false);

  const filteredDeals = useMemo(
    () =>
      deals.filter((d) => (stageFilter === 'all' ? true : d.stage === stageFilter)),
    [deals, stageFilter]
  );

  const closedDealsTotal = useMemo(
    () =>
      deals
        .filter((d) => d.stage === 'closed_won')
        .reduce((sum, d) => sum + d.value, 0),
    [deals]
  );

  const openPipelineTotal = useMemo(
    () =>
      deals
        .filter((d) => d.stage !== 'closed_won')
        .reduce((sum, d) => sum + d.value, 0),
    [deals]
  );

  const totalAchieved = closedDealsTotal + confirmedBookingsRevenue;
  const pct = Math.min(100, Math.round((totalAchieved / Math.max(1, dailyTarget)) * 100));

  // Quote math
  const baseNum = Math.max(0, Number(quoteBase) || 0);
  const discNum = Math.min(100, Math.max(0, Number(discountPct) || 0));
  const afterDiscount = baseNum * (1 - discNum / 100);
  const vatAmount = includeVat ? afterDiscount * 0.15 : 0;
  const finalQuote = Math.round(afterDiscount + vatAmount);

  const copyQuoteText = () => {
    const summary = `عرض سعر مبدئي\nالقيمة الأساسية: ${baseNum.toLocaleString('en-US')} ر.س\nالخصم (${discNum}%): -${Math.round(baseNum - afterDiscount).toLocaleString('en-US')} ر.س\n${includeVat ? `ضريبة القيمة المضافة (15%): ${Math.round(vatAmount).toLocaleString('en-US')} ر.س\n` : ''}الإجمالي النهائي: ${finalQuote.toLocaleString('en-US')} ر.س`;
    navigator.clipboard?.writeText(summary);
    setCopiedQuote(true);
    window.setTimeout(() => setCopiedQuote(false), 2000);
  };

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      {/* Header & Target Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            مسار المبيعات والصفقات
          </h2>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            إيراد الحجوزات والصفقات المغلقة: {totalAchieved.toLocaleString('en-US')} ر.س ({pct}% من الهدف) · صفقات قيد المتابعة: {openPipelineTotal.toLocaleString('en-US')} ر.س
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowCalculator((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-4 h-4" />
            <span>حاسبة عرض السعر</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewDeal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#46BE54] hover:bg-[#3aa947] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>فرصة بيعية جديدة</span>
          </button>
        </div>
      </div>

      {/* Collapsible Quick Quote Calculator */}
      {showCalculator && (
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              المبلغ الأساسي (ر.س)
            </label>
            <input
              type="number"
              min="0"
              value={quoteBase}
              onChange={(e) => setQuoteBase(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              نسبة الخصم (%)
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={discountPct}
              onChange={(e) => setDiscountPct(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <div className="flex items-center gap-2 py-2">
            <input
              id="vat-toggle"
              type="checkbox"
              checked={includeVat}
              onChange={(e) => setIncludeVat(e.target.checked)}
              className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
            />
            <label htmlFor="vat-toggle" className="text-sm text-slate-700 cursor-pointer">
              شامل ضريبة 15%
            </label>
          </div>
          <div className="flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl px-4 py-2.5">
            <div>
              <div className="text-[11px] text-slate-500">صافي العرض</div>
              <div className="font-display text-lg font-bold text-emerald-700 tabular-nums">
                {finalQuote.toLocaleString('en-US')} ر.س
              </div>
            </div>
            <button
              type="button"
              onClick={copyQuoteText}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {copiedQuote ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedQuote ? 'تم النسخ' : 'نسخ'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage Filter */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit overflow-x-auto max-w-full">
        {(
          [
            ['all', 'جميع المراحل'],
            ['inquiry', 'استفسار جديد'],
            ['proposal', 'عرض سعر'],
            ['negotiation', 'قيد التفاوض'],
            ['closed_won', 'صفقة مغلقة'],
          ] as const
        ).map(([stageKey, label]) => (
          <button
            key={stageKey}
            type="button"
            onClick={() => setStageFilter(stageKey)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              stageFilter === stageKey
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Deals List */}
      {filteredDeals.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm text-slate-500 mb-3">لا توجد صفقات في هذه المرحلة حالياً.</p>
          <button
            type="button"
            onClick={onOpenNewDeal}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
          >
            إضافة فرصة جديدة
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {filteredDeals.map((deal) => {
            const next = NEXT_STAGE[deal.stage];
            return (
              <div
                key={deal.id}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70 px-3 rounded-xl transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-slate-900 text-base">
                      {deal.clientName}
                    </h3>
                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs text-slate-500">{deal.companyOrSource}</span>
                  </div>
                  <div className="text-sm text-slate-700">{deal.packageTitle}</div>
                  <div className="text-xs text-slate-500">
                    الإجراء التالي: {deal.nextAction}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-5 shrink-0">
                  <div className="text-left">
                    <div className="font-display text-base font-bold text-slate-900 tabular-nums">
                      {deal.value.toLocaleString('en-US')} ر.س
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {STAGE_LABELS[deal.stage]} · احتمال {deal.probability}%
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {next && (
                      <button
                        type="button"
                        onClick={() => onAdvanceStage(deal.id, next)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ArrowUpLeft className="w-3.5 h-3.5" />
                        <span>ترقية إلى {STAGE_LABELS[next]}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteDeal(deal.id)}
                      title="حذف الفرصة"
                      className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
