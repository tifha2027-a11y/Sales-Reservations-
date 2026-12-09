import { useCallback, useEffect, useState } from 'react';
import { Building2, RefreshCw } from 'lucide-react';
import type { HotelRateItem, Language } from '../types/system.ts';
import { formatSar } from '../utils/calculations.ts';

interface TaifRatesViewProps {
  referenceDate: string;
  lang: Language;
}

export function TaifRatesView({ referenceDate, lang }: TaifRatesViewProps) {
  const defaultOut = (() => {
    const d = new Date(`${referenceDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  })();

  const [chkIn, setChkIn] = useState(referenceDate);
  const [chkOut, setChkOut] = useState(defaultOut);
  const [adults, setAdults] = useState(2);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [rates, setRates] = useState<HotelRateItem[]>([]);
  const [meta, setMeta] = useState<{ nights: number; cached: boolean; fetchedAt: string } | null>(
    null
  );

  const loadRates = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          chkIn,
          chkOut,
          adults: String(adults),
          refresh: String(forceRefresh),
        });
        const res = await fetch(`/api/taif-rates?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || 'Failed to fetch rates');
        setRates(data.rates || []);
        setMeta({
          nights: data.nights || 1,
          cached: Boolean(data.cached),
          fetchedAt: data.fetchedAt || '',
        });
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'تعذر جلب أسعار الفنادق المنافسة حالياً.'
        );
      } finally {
        setLoading(false);
      }
    },
    [chkIn, chkOut, adults]
  );

  useEffect(() => {
    loadRates(false);
  }, [loadRates]);

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-600" />
            <h2 className="font-display text-2xl font-bold">
              {lang === 'ar'
                ? 'أسعار المنافسين اللحظية في الطائف'
                : 'Live Taif Hotel Competitor Rates'}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {lang === 'ar'
              ? 'مزامنة لحظية بالريال السعودي (SAR) مقارنةً بفندقنا المرجعي في الطائف'
              : 'Live SAR competitor benchmark against Our Property in Taif'}
            {meta ? ` · ${meta.nights} ${lang === 'ar' ? 'ليالٍ' : 'nights'}` : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadRates(true)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'ar' ? 'تحديث فوري' : 'Live Refresh'}</span>
        </button>
      </div>

      {/* Date & Guest Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end bg-slate-50 p-4 rounded-2xl border border-slate-200">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {lang === 'ar' ? 'تاريخ الدخول' : 'Check-In'}
          </label>
          <input
            type="date"
            value={chkIn}
            onChange={(e) => setChkIn(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {lang === 'ar' ? 'تاريخ المغادرة' : 'Check-Out'}
          </label>
          <input
            type="date"
            value={chkOut}
            onChange={(e) => setChkOut(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            {lang === 'ar' ? 'عدد البالغين' : 'Adults'}
          </label>
          <select
            value={adults}
            onChange={(e) => setAdults(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
          >
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => loadRates(false)}
          className="px-4 py-2 rounded-xl bg-[#4AB8E8] hover:bg-[#3aa9da] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'ar' ? 'عرض الأسعار' : 'Fetch Rates'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : rates.length === 0 ? (
        <div className="py-10 text-center text-sm text-slate-500">
          {lang === 'ar'
            ? 'لم تتوفر أسعار لهذه التواريخ عبر المزود اللحظي. جرّب تواريخ أخرى.'
            : 'No live OTA rates returned for the selected dates. Try another date range.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'الفندق' : 'Hotel'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'المزود' : 'Provider'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'سعر الليلة' : 'Nightly Rate'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'الضرائب والرسوم' : 'Taxes & Fees'}</th>
                <th className="py-3 px-3">{lang === 'ar' ? 'إجمالي الإقامة' : 'Total Stay'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {rates.map((item) => (
                <tr
                  key={item.hotelKey}
                  className={
                    item.isOwnHotel
                      ? 'bg-emerald-50/80 font-semibold'
                      : 'hover:bg-slate-50/70'
                  }
                >
                  <td className="py-3.5 px-3 font-mono text-xs font-bold">
                    #{item.priceRank}
                  </td>
                  <td className="py-3.5 px-3">
                    {item.hotelName}
                    {item.isOwnHotel && (
                      <span className="text-xs text-emerald-700 mx-2">
                        ({lang === 'ar' ? 'فندقنا' : 'Our Property'})
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600">{item.provider}</td>
                  <td className="py-3.5 px-3 font-bold">
                    {formatSar(item.nightlyRate, lang)}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600">
                    {formatSar(item.taxesAndFees, lang)}
                  </td>
                  <td className="py-3.5 px-3 font-bold text-slate-900">
                    {formatSar(item.totalStay, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
