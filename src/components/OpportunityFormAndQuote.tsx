import { useMemo, useState } from 'react';
import { Calculator, CheckCircle2, Plus } from 'lucide-react';
import type {
  Language,
  Opportunity,
  OpportunityCategory,
  OpportunityStatus,
  SystemSettings,
} from '../types/system.ts';
import {
  calculateOpportunityFinancials,
  formatSar,
} from '../utils/calculations.ts';

interface OpportunityFormAndQuoteProps {
  settings: SystemSettings;
  lang: Language;
  defaultDepartment: 'Reservations' | 'Sales';
  defaultCategory?: OpportunityCategory;
  onCreateOpportunity: (payload: Partial<Opportunity>) => Promise<void>;
}

export function OpportunityFormAndQuote({
  settings,
  lang,
  defaultDepartment,
  defaultCategory = 'Rooms',
  onCreateOpportunity,
}: OpportunityFormAndQuoteProps) {
  const refDate = settings.referenceDate;
  const nextDay = useMemo(() => {
    const d = new Date(`${refDate}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 2);
    return d.toISOString().slice(0, 10);
  }, [refDate]);

  // Mode toggle: Registered Opportunity vs Quick Quote Calculator
  const [mode, setMode] = useState<'opportunity' | 'quick_quote'>('opportunity');

  // Form State
  const [category, setCategory] = useState<OpportunityCategory>(defaultCategory);
  const [status, setStatus] = useState<OpportunityStatus>('Quoted');
  const [clientName, setClientName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [source, setSource] = useState(settings.bookingSources[0] || 'Direct');
  const [assignedAgent, setAssignedAgent] = useState(
    defaultDepartment === 'Sales'
      ? settings.salesStaff[0] || ''
      : settings.reservationsStaff[0] || ''
  );
  const [arrivalDate, setArrivalDate] = useState(refDate);
  const [departureDate, setDepartureDate] = useState(nextDay);
  const [roomsCount, setRoomsCount] = useState(1);
  const [roomTypeOrHall, setRoomTypeOrHall] = useState(
    defaultCategory === 'Meetings & Events'
      ? settings.meetingHalls[0] || ''
      : settings.roomTypes[0] || ''
  );
  const [packageName, setPackageName] = useState(settings.packages[0] || '');
  const [baseRatePerNight, setBaseRatePerNight] = useState(
    defaultCategory === 'Meetings & Events' ? 6500 : 950
  );
  const [mealsAmount, setMealsAmount] = useState(0);
  const [extrasAmount, setExtrasAmount] = useState(0);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [applyMuni, setApplyMuni] = useState(
    defaultCategory === 'Meetings & Events'
      ? settings.applyMunicipalityOnMeetings
      : true
  );
  const [payOnArrival, setPayOnArrival] = useState(false);
  const [operaConfirmationNo, setOperaConfirmationNo] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(refDate);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  const handleCategoryChange = (nextCat: OpportunityCategory) => {
    setCategory(nextCat);
    if (nextCat === 'Meetings & Events') {
      setRoomTypeOrHall(settings.meetingHalls[0] || '');
      setApplyMuni(settings.applyMunicipalityOnMeetings);
      if (baseRatePerNight < 2000) setBaseRatePerNight(6500);
    } else {
      setRoomTypeOrHall(settings.roomTypes[0] || '');
      setApplyMuni(true);
    }
  };

  const fin = useMemo(
    () =>
      calculateOpportunityFinancials(
        {
          category,
          arrivalDate,
          departureDate,
          roomsCount,
          baseRatePerNight,
          mealsAmount,
          extrasAmount,
          discountAmount,
          applyMunicipalityTax: applyMuni,
        },
        settings
      ),
    [
      category,
      arrivalDate,
      departureDate,
      roomsCount,
      baseRatePerNight,
      mealsAmount,
      extrasAmount,
      discountAmount,
      applyMuni,
      settings,
    ]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      await onCreateOpportunity({
        category,
        status,
        clientName,
        companyName,
        phone,
        email,
        source,
        assignedAgent,
        department: defaultDepartment,
        arrivalDate,
        departureDate,
        roomsCount,
        roomTypeOrHall,
        packageName,
        baseRatePerNight,
        mealsAmount,
        extrasAmount,
        discountAmount,
        applyMunicipalityTax: applyMuni,
        payOnArrival,
        operaConfirmationNo,
        nextFollowUpDate,
        notes,
      });
      setFeedback({
        type: 'ok',
        msg:
          lang === 'ar'
            ? 'تم حفظ الفرصة وتحديث السجل بنجاح.'
            : 'Opportunity saved successfully.',
      });
      setClientName('');
      setCompanyName('');
      setPhone('');
      setEmail('');
      setOperaConfirmationNo('');
      setNotes('');
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'تعذر حفظ الفرصة.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const staffList =
    defaultDepartment === 'Sales'
      ? settings.salesStaff
      : [...settings.reservationsStaff, ...settings.salesStaff];

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl font-bold">
            {defaultCategory === 'Meetings & Events'
              ? lang === 'ar'
                ? 'تسجيل قاعة أو اجتماع مباشر'
                : 'Direct Meeting & Hall Registration'
              : lang === 'ar'
              ? 'إدخال فرصة حجز وحاسبة التسعير الفورية'
              : 'New Opportunity & Quick Quote'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {lang === 'ar'
              ? `حساب تلقائي لليالي الغرف والضريبة (${settings.vatRate}% VAT) ورسوم البلدية (${settings.municipalityRate}%) ومتوسط السعر اليومي (ADR).`
              : `Automatic Room Nights, ${settings.vatRate}% VAT, ${settings.municipalityRate}% Municipality fee, and ADR calculations.`}
          </p>
        </div>

        {/* Mode Switch */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setMode('opportunity')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'opportunity'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {lang === 'ar' ? 'تسجيل فرصة كاملة' : 'Full Opportunity'}
          </button>
          <button
            type="button"
            onClick={() => setMode('quick_quote')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              mode === 'quick_quote'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'الحاسبة السريعة' : 'Quick Quote'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-sm font-medium flex items-center gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.msg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left/Main Form Fields */}
        <div className="lg:col-span-8 space-y-5">
          {/* Category & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'فئة الفرصة' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as OpportunityCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="Rooms">{lang === 'ar' ? 'غرف (Rooms)' : 'Rooms'}</option>
                <option value="Suites">{lang === 'ar' ? 'أجنحة (Suites)' : 'Suites'}</option>
                <option value="Meetings & Events">
                  {lang === 'ar' ? 'قاعات واجتماعات (Meetings & Events)' : 'Meetings & Events'}
                </option>
                <option value="Packages / Groups">
                  {lang === 'ar' ? 'باقات ومجموعات (Packages / Groups)' : 'Packages / Groups'}
                </option>
              </select>
            </div>

            {mode === 'opportunity' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'الحالة' : 'Status'}
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OpportunityStatus)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  {(Object.keys(settings.statusLabels) as OpportunityStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {settings.statusLabels[st][lang]}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Client details (only required in opportunity mode) */}
          {mode === 'opportunity' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'اسم العميل / الضيف *' : 'Client Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={lang === 'ar' ? 'الاسم الكامل' : 'Full guest name'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'الشركة / الجهة' : 'Company'}
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={lang === 'ar' ? 'ضيف فردي أو جهة' : 'Company / Individual'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'الجوال' : 'Phone'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>
          )}

          {/* Dates & Units */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'تاريخ الوصول' : 'Arrival'}
              </label>
              <input
                type="date"
                value={arrivalDate}
                onChange={(e) => setArrivalDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'تاريخ المغادرة' : 'Departure'}
              </label>
              <input
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {category === 'Meetings & Events'
                  ? lang === 'ar'
                    ? 'عدد القاعات'
                    : 'Halls'
                  : lang === 'ar'
                  ? 'عدد الغرف'
                  : 'Rooms'}
              </label>
              <input
                type="number"
                min="1"
                value={roomsCount}
                onChange={(e) => setRoomsCount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'السعر الأساسي / ليلة' : 'Rate / Night'}
              </label>
              <input
                type="number"
                min="0"
                value={baseRatePerNight}
                onChange={(e) => setBaseRatePerNight(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          {/* Room/Hall, Package, Meals, Extras, Discount */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {category === 'Meetings & Events'
                  ? lang === 'ar'
                    ? 'القاعة'
                    : 'Meeting Hall'
                  : lang === 'ar'
                  ? 'نوع الغرفة / الجناح'
                  : 'Room Type'}
              </label>
              <select
                value={roomTypeOrHall}
                onChange={(e) => setRoomTypeOrHall(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {(category === 'Meetings & Events'
                  ? settings.meetingHalls
                  : settings.roomTypes
                ).map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'الباقة / خطة السعر' : 'Package / Rate Plan'}
              </label>
              <select
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                {settings.packages.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'الوجبات والضيافة (ر.س)' : 'Meals (SAR)'}
              </label>
              <input
                type="number"
                min="0"
                value={mealsAmount}
                onChange={(e) => setMealsAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'إضافات أخرى (ر.س)' : 'Extras (SAR)'}
              </label>
              <input
                type="number"
                min="0"
                value={extrasAmount}
                onChange={(e) => setExtrasAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {lang === 'ar' ? 'الخصم (ر.س)' : 'Discount (SAR)'}
              </label>
              <input
                type="number"
                min="0"
                value={discountAmount}
                onChange={(e) => setDiscountAmount(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                id="muni-checkbox"
                type="checkbox"
                checked={applyMuni}
                onChange={(e) => setApplyMuni(e.target.checked)}
                className="w-4 h-4 accent-sky-600 cursor-pointer"
              />
              <label htmlFor="muni-checkbox" className="text-xs font-medium text-slate-700 cursor-pointer">
                {lang === 'ar'
                  ? `تطبيق رسوم البلدية (${settings.municipalityRate}%)`
                  : `Apply Municipality Fee (${settings.municipalityRate}%)`}
              </label>
            </div>
          </div>

          {mode === 'opportunity' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'الموظف المسؤول' : 'Assigned Agent'}
                </label>
                <select
                  value={assignedAgent}
                  onChange={(e) => setAssignedAgent(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {staffList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'مصدر الحجز' : 'Source'}
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {settings.bookingSources.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'رقم تأكيد OPERA' : 'OPERA Conf #'}
                </label>
                <input
                  type="text"
                  value={operaConfirmationNo}
                  onChange={(e) => setOperaConfirmationNo(e.target.value)}
                  placeholder="4829XXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">
                  {lang === 'ar' ? 'تاريخ المتابعة القادم' : 'Next Follow-Up'}
                </label>
                <input
                  type="date"
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs tabular-nums"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-2">
                <input
                  id="pay-on-arrival"
                  type="checkbox"
                  checked={payOnArrival}
                  onChange={(e) => setPayOnArrival(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
                <label htmlFor="pay-on-arrival" className="text-xs text-slate-700 cursor-pointer">
                  {lang === 'ar'
                    ? 'الدفع عند الوصول (يُسمح بـ Awaiting Arrival دون رقم OPERA مسبق)'
                    : 'Pay on Arrival (allows Awaiting Arrival without OPERA #)'}
                </label>
              </div>
              <div className="sm:col-span-2">
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={lang === 'ar' ? 'ملاحظات إضافية...' : 'Notes...'}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right Live Financial Summary Box */}
        <aside className="lg:col-span-4 rounded-2xl bg-[#23262B] text-white p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <h3 className="font-display text-lg font-semibold border-b border-white/10 pb-3">
              {lang === 'ar' ? 'الملخص المالي التلقائي' : 'Live Financial Summary'}
            </h3>

            <div className="space-y-2.5 text-sm tabular-nums">
              <div className="flex justify-between text-white/75">
                <span>{lang === 'ar' ? 'الليالي / الأيام' : 'Nights / Days'}</span>
                <span>{fin.nights}</span>
              </div>
              <div className="flex justify-between text-white/75">
                <span>{lang === 'ar' ? 'إجمالي ليالي الغرف' : 'Room Nights'}</span>
                <span>{fin.roomNights}</span>
              </div>
              <div className="flex justify-between text-white/75">
                <span>{lang === 'ar' ? 'القيمة قبل الضريبة' : 'Subtotal'}</span>
                <span>{formatSar(fin.subtotalBeforeTax, lang)}</span>
              </div>
              <div className="flex justify-between text-white/75">
                <span>
                  {lang === 'ar'
                    ? `رسوم البلدية (${settings.municipalityRate}%)`
                    : `Municipality (${settings.municipalityRate}%)`}
                </span>
                <span>{formatSar(fin.municipalityAmount, lang)}</span>
              </div>
              <div className="flex justify-between text-white/75">
                <span>
                  {lang === 'ar'
                    ? `ضريبة القيمة المضافة (${settings.vatRate}%)`
                    : `VAT (${settings.vatRate}%)`}
                </span>
                <span>{formatSar(fin.vatAmount, lang)}</span>
              </div>
              <div className="pt-3 border-t border-white/15 flex justify-between items-baseline">
                <span className="font-semibold">
                  {lang === 'ar' ? 'الإجمالي النهائي' : 'Grand Total'}
                </span>
                <span className="font-display text-2xl font-bold text-[#13D185]">
                  {formatSar(fin.totalAmount, lang)}
                </span>
              </div>
              <div className="flex justify-between text-xs text-white/60">
                <span>{lang === 'ar' ? 'متوسط السعر اليومي (ADR)' : 'ADR'}</span>
                <span>{formatSar(fin.adr, lang)}</span>
              </div>
            </div>
          </div>

          {mode === 'quick_quote' ? (
            <button
              type="button"
              onClick={() => setMode('opportunity')}
              className="w-full py-3 rounded-xl bg-[#4AB8E8] hover:bg-[#3aa9da] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {lang === 'ar'
                ? 'تحويل هذه التسعيرة إلى فرصة مسجلة'
                : 'Convert Quote to Opportunity'}
            </button>
          ) : (
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#46BE54] hover:bg-[#3aa947] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {submitting
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : lang === 'ar'
                  ? 'حفظ الفرصة في السجل'
                  : 'Save Opportunity'}
              </span>
            </button>
          )}
        </aside>
      </form>
    </div>
  );
}
