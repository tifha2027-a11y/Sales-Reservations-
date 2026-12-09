import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CheckSquare,
  MessageSquarePlus,
  PhoneCall,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppDatabase,
  CalendarTask,
  FollowUpChannel,
  FollowUpPriority,
  Language,
  Opportunity,
  OpportunityStatus,
} from '../types/system.ts';
import { formatSar, getFollowUpPriority } from '../utils/calculations.ts';

interface FollowUpsAndAlertsProps {
  db: AppDatabase;
  lang: Language;
  onAddFollowUp: (
    oppId: string,
    payload: {
      channel: FollowUpChannel;
      outcome: string;
      notes: string;
      nextAction: string;
      nextFollowUpDate?: string;
      newStatus?: OpportunityStatus;
      operaConfirmationNo?: string;
      agentName: string;
    }
  ) => Promise<void>;
  onDismissAlert: (alertId: string) => Promise<void>;
  onClosePmFolio: (pmId: string) => Promise<void>;
  onCreateCalendarTask: (payload: Partial<CalendarTask>) => Promise<void>;
  onToggleCalendarTask: (taskId: string, completed: boolean) => Promise<void>;
  onDeleteCalendarTask: (taskId: string) => Promise<void>;
}

const PRIORITY_STYLE: Record<FollowUpPriority, string> = {
  Overdue: 'text-rose-700',
  'Due Today': 'text-amber-700',
  Upcoming: 'text-sky-700',
  Completed: 'text-emerald-700',
};

export function FollowUpsAndAlerts({
  db,
  lang,
  onAddFollowUp,
  onDismissAlert,
  onClosePmFolio,
  onCreateCalendarTask,
  onToggleCalendarTask,
  onDeleteCalendarTask,
}: FollowUpsAndAlertsProps) {
  const refDate = db.settings.referenceDate;
  const [priorityFilter, setPriorityFilter] = useState<'all' | FollowUpPriority>('all');
  const [activeOpp, setActiveOpp] = useState<Opportunity | null>(null);
  const [staffFilter, setStaffFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | CalendarTask['kind']>('all');
  const [showSupModal, setShowSupModal] = useState(false);
  const [supTitle, setSupTitle] = useState('');
  const [supDate, setSupDate] = useState(refDate);
  const [supAgent, setSupAgent] = useState(db.settings.reservationsStaff[0] || '');
  const [supSender, setSupSender] = useState('مشرف القسم');
  const [supPriority, setSupPriority] = useState<'normal' | 'urgent'>('urgent');
  const [supNotes, setSupNotes] = useState('');

  const allStaff = useMemo(
    () => Array.from(new Set([...db.settings.reservationsStaff, ...db.settings.salesStaff])),
    [db.settings.reservationsStaff, db.settings.salesStaff]
  );

  const filteredTasks = useMemo(() => {
    return (db.calendarTasks || [])
      .filter((t) => (staffFilter === 'all' ? true : t.assignedTo === staffFilter))
      .filter((t) => (kindFilter === 'all' ? true : t.kind === kindFilter))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [db.calendarTasks, staffFilter, kindFilter]);

  const [channel, setChannel] = useState<FollowUpChannel>('Phone');
  const [outcome, setOutcome] = useState('');
  const [notes, setNotes] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState(refDate);
  const [newStatus, setNewStatus] = useState<'' | OpportunityStatus>('');
  const [operaNo, setOperaNo] = useState('');
  const [formErr, setFormErr] = useState('');

  const activeOpps = useMemo(
    () => db.opportunities.filter((o) => !o.deleted),
    [db.opportunities]
  );

  const categorized = useMemo(() => {
    return activeOpps
      .map((o) => ({ opp: o, priority: getFollowUpPriority(o, refDate) }))
      .filter((item) =>
        priorityFilter === 'all' ? true : item.priority === priorityFilter
      )
      .sort((a, b) => {
        const rank: Record<FollowUpPriority, number> = {
          Overdue: 0,
          'Due Today': 1,
          Upcoming: 2,
          Completed: 3,
        };
        return rank[a.priority] - rank[b.priority];
      });
  }, [activeOpps, refDate, priorityFilter]);

  const duePmFolios = useMemo(
    () => db.pmFolios.filter((p) => p.status === 'Open' && p.dueDate <= refDate),
    [db.pmFolios, refDate]
  );

  const arrivalsToday = useMemo(
    () =>
      activeOpps.filter(
        (o) =>
          o.arrivalDate === refDate &&
          o.status !== 'Cancelled' &&
          o.status !== 'Lost'
      ),
    [activeOpps, refDate]
  );

  const handleOpenFollowUp = (opp: Opportunity) => {
    setActiveOpp(opp);
    setChannel('Phone');
    setOutcome('');
    setNotes('');
    setNextAction('');
    setNextFollowUpDate(opp.nextFollowUpDate || refDate);
    setNewStatus('');
    setOperaNo(opp.operaConfirmationNo || '');
    setFormErr('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeOpp) return;
    setFormErr('');
    try {
      await onAddFollowUp(activeOpp.id, {
        channel,
        outcome: outcome || (lang === 'ar' ? 'تم التواصل' : 'Contacted'),
        notes,
        nextAction,
        nextFollowUpDate,
        newStatus: newStatus || undefined,
        operaConfirmationNo: operaNo || undefined,
        agentName: activeOpp.assignedAgent,
      });
      setActiveOpp(null);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Error');
    }
  };

  const priorityLabel = (p: FollowUpPriority) => {
    const map: Record<FollowUpPriority, { ar: string; en: string }> = {
      Overdue: { ar: 'متأخر', en: 'Overdue' },
      'Due Today': { ar: 'مستحق اليوم', en: 'Due Today' },
      Upcoming: { ar: 'قادم', en: 'Upcoming' },
      Completed: { ar: 'مكتمل', en: 'Completed' },
    };
    return map[p][lang];
  };

  return (
    <div className="space-y-6">
      {/* Unified Smart Alerts Overview */}
      <section className="rounded-[24px] bg-white/95 backdrop-blur-md border border-white/70 p-6 shadow-lg text-slate-900 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <Bell className="w-5 h-5 text-amber-600" />
            <h2 className="font-display text-lg font-bold">
              {lang === 'ar'
                ? 'لوحة التنبيهات الموحدة'
                : 'Unified Smart Alerts Panel'}
            </h2>
          </div>
          <span className="text-xs text-slate-500 tabular-nums">
            {lang === 'ar' ? 'التاريخ المرجعي:' : 'Ref Date:'} {refDate}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
            <div className="text-xs font-semibold text-rose-700">
              {lang === 'ar' ? 'متأخرات ومستحقات اليوم' : 'Overdue & Due Today'}
            </div>
            <div className="text-2xl font-display font-bold tabular-nums">
              {
                categorized.filter(
                  (c) => c.priority === 'Overdue' || c.priority === 'Due Today'
                ).length
              }
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
            <div className="text-xs font-semibold text-sky-700">
              {lang === 'ar' ? 'حجوزات الوصول اليوم' : "Today's Arrivals"}
            </div>
            <div className="text-2xl font-display font-bold tabular-nums">
              {arrivalsToday.length}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-2">
            <div className="text-xs font-semibold text-amber-700">
              {lang === 'ar' ? 'محافظ PM مستحقة/متأخرة' : 'Due / Overdue PM Folios'}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-display font-bold tabular-nums">
                {duePmFolios.length}
              </span>
              {duePmFolios[0] && (
                <button
                  type="button"
                  onClick={() => onClosePmFolio(duePmFolios[0].id)}
                  className="text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
                >
                  {lang === 'ar'
                    ? `إغلاق ${duePmFolios[0].pmNumber}`
                    : `Close ${duePmFolios[0].pmNumber}`}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Date-Based Calendar Tasks & Supervisor Employee Alerts */}
      <section className="rounded-[24px] bg-white/95 backdrop-blur-md border border-white/70 p-6 shadow-lg text-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-amber-600" />
            <h2 className="font-display text-lg font-bold">
              {lang === 'ar'
                ? 'مهام التقويم وتنبيهات المشرفين للموظفين'
                : 'Calendar Tasks & Supervisor Employee Alerts'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50"
            >
              <option value="all">{lang === 'ar' ? 'جميع الموظفين' : 'All Staff'}</option>
              {allStaff.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={kindFilter}
              onChange={(e) =>
                setKindFilter(e.target.value as 'all' | CalendarTask['kind'])
              }
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50"
            >
              <option value="all">{lang === 'ar' ? 'كل الأنواع' : 'All Types'}</option>
              <option value="supervisor_alert">
                {lang === 'ar' ? 'تنبيه مشرف' : 'Supervisor Alert'}
              </option>
              <option value="alert">{lang === 'ar' ? 'تنبيه مجدول' : 'Date Alert'}</option>
              <option value="task">{lang === 'ar' ? 'مهمة يومية' : 'Date Task'}</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSupTitle('');
                setSupDate(refDate);
                setSupAgent(allStaff[0] || '');
                setSupNotes('');
                setShowSupModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? '+ تنبيه مشرف لموظف' : '+ Supervisor Alert'}</span>
            </button>
          </div>
        </div>

        {filteredTasks.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            {lang === 'ar'
              ? 'لا توجد مهام أو تنبيهات مطابقة للتصفية الحالية.'
              : 'No matching calendar tasks or supervisor alerts.'}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredTasks.map((t) => (
              <div
                key={t.id}
                className="py-3 flex flex-wrap items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleCalendarTask(t.id, !t.completed)}
                    className="mt-0.5 text-slate-600 hover:text-emerald-600 cursor-pointer shrink-0"
                  >
                    {t.completed ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                  <div className="space-y-0.5 min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        t.completed
                          ? 'line-through text-slate-400'
                          : t.kind === 'supervisor_alert'
                          ? 'text-amber-900'
                          : 'text-slate-900'
                      }`}
                    >
                      {t.title}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {t.date}
                      {t.time ? ` ${t.time}` : ''} ·{' '}
                      <span className="font-semibold text-slate-700">{t.assignedTo}</span> ·{' '}
                      {t.kind === 'supervisor_alert'
                        ? lang === 'ar'
                          ? `تنبيه مشرف (${t.createdBy})`
                          : `Supervisor Alert (${t.createdBy})`
                        : t.kind === 'alert'
                        ? lang === 'ar'
                          ? 'تنبيه بتاريخ'
                          : 'Scheduled Alert'
                        : lang === 'ar'
                        ? 'مهمة'
                        : 'Task'}
                      {t.priority === 'urgent' ? (lang === 'ar' ? ' · عاجل' : ' · Urgent') : ''}
                    </div>
                    {t.notes && <div className="text-xs text-slate-500">{t.notes}</div>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCalendarTask(t.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Opportunities Follow-Up List */}
      <section className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="font-display text-2xl font-bold">
              {lang === 'ar'
                ? 'نظام المتابعة وتوثيق القنوات'
                : 'Follow-Up & Channel Log'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'تصنيف تلقائي للأولوية مقارنة بالتاريخ المرجعي مع سجل التواصل وتحديث الحالة.'
                : 'Automatic priority classification with multi-channel communication logs.'}
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                ['all', lang === 'ar' ? 'الكل' : 'All'],
                ['Overdue', lang === 'ar' ? 'متأخر' : 'Overdue'],
                ['Due Today', lang === 'ar' ? 'مستحق اليوم' : 'Due Today'],
                ['Upcoming', lang === 'ar' ? 'قادم' : 'Upcoming'],
                ['Completed', lang === 'ar' ? 'مكتمل' : 'Completed'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPriorityFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  priorityFilter === k
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {categorized.map(({ opp, priority }) => (
            <div
              key={opp.id}
              className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-xs font-bold text-slate-500">
                    {opp.id}
                  </span>
                  <span className="font-semibold text-slate-900">{opp.clientName}</span>
                  <span className="text-slate-300">·</span>
                  <span className={`text-xs font-bold ${PRIORITY_STYLE[priority]}`}>
                    {priorityLabel(priority)}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {opp.nextFollowUpDate}
                  </span>
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  {opp.roomTypeOrHall} · {formatSar(opp.totalAmount, lang)} ·{' '}
                  {db.settings.statusLabels[opp.status][lang]} ·{' '}
                  <span className="inline-flex items-center gap-1">
                    <PhoneCall className="w-3 h-3" /> {opp.phone || '-'}
                  </span>
                </div>
                {opp.followUps[0] && (
                  <div className="text-xs text-slate-400">
                    {lang === 'ar' ? 'آخر متابعة:' : 'Last Log:'} {opp.followUps[0].channel} —{' '}
                    {opp.followUps[0].outcome} ({opp.followUps[0].date})
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenFollowUp(opp)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A598E2] hover:bg-[#9384d8] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تسجيل متابعة' : 'Log Follow-Up'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDismissAlert(`overdue-${opp.id}`)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-500 hover:bg-slate-50 cursor-pointer"
                >
                  {lang === 'ar' ? 'تجاهل التنبيه' : 'Dismiss'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Log Follow-Up Modal */}
      {activeOpp && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-base">
                {lang === 'ar'
                  ? `تسجيل متابعة — ${activeOpp.clientName} (${activeOpp.id})`
                  : `Log Follow-Up — ${activeOpp.clientName} (${activeOpp.id})`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveOpp(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'قناة التواصل' : 'Channel'}
                  </label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as FollowUpChannel)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="Phone">{lang === 'ar' ? 'هاتف' : 'Phone'}</option>
                    <option value="WhatsApp">{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</option>
                    <option value="Email">{lang === 'ar' ? 'بريد إلكتروني' : 'Email'}</option>
                    <option value="Visit/Meeting">
                      {lang === 'ar' ? 'زيارة / اجتماع' : 'Visit/Meeting'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'تاريخ المتابعة القادم' : 'Next Follow-Up Date'}
                  </label>
                  <input
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'نتيجة التواصل' : 'Outcome'}
                </label>
                <input
                  type="text"
                  required
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'مثال: العميل وافق على العرض وطلب الفاتورة'
                      : 'e.g. Client approved quote'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'الإجراء التالي' : 'Next Action'}
                </label>
                <input
                  type="text"
                  value={nextAction}
                  onChange={(e) => setNextAction(e.target.value)}
                  placeholder={
                    lang === 'ar' ? 'إرسال رابط السداد...' : 'Send payment link...'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'تحديث الحالة (اختياري)' : 'Update Status (Optional)'}
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as '' | OpportunityStatus)
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="">
                      {lang === 'ar' ? '-- إبقاء الحالة الحالية --' : '-- Keep Current --'}
                    </option>
                    {(Object.keys(db.settings.statusLabels) as OpportunityStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {db.settings.statusLabels[st][lang]}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    OPERA Confirmation #
                  </label>
                  <input
                    type="text"
                    value={operaNo}
                    onChange={(e) => setOperaNo(e.target.value)}
                    placeholder="4829XXXX"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'ملاحظات' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {formErr && <p className="text-xs text-rose-600">{formErr}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveOpp(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'حفظ المتابعة' : 'Save Log'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Quick Supervisor Alert Modal */}
      {showSupModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4 text-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-base">
                {lang === 'ar' ? 'إضافة تنبيه مشرف لموظف' : 'Send Supervisor Alert'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSupModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!supTitle.trim()) return;
                await onCreateCalendarTask({
                  title: supTitle.trim(),
                  date: supDate,
                  kind: 'supervisor_alert',
                  assignedTo: supAgent,
                  createdBy: supSender.trim() || 'مشرف القسم',
                  priority: supPriority,
                  notes: supNotes.trim(),
                });
                setShowSupModal(false);
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'نص التنبيه' : 'Alert Message'}
                </label>
                <input
                  type="text"
                  required
                  value={supTitle}
                  onChange={(e) => setSupTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'الموظف' : 'Employee'}
                  </label>
                  <select
                    value={supAgent}
                    onChange={(e) => setSupAgent(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    {allStaff.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'التاريخ' : 'Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={supDate}
                    onChange={(e) => setSupDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'المرسل (المشرف)' : 'Supervisor'}
                  </label>
                  <input
                    type="text"
                    value={supSender}
                    onChange={(e) => setSupSender(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'الأولوية' : 'Priority'}
                  </label>
                  <select
                    value={supPriority}
                    onChange={(e) =>
                      setSupPriority(e.target.value as 'normal' | 'urgent')
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="urgent">{lang === 'ar' ? 'عاجل' : 'Urgent'}</option>
                    <option value="normal">{lang === 'ar' ? 'عادي' : 'Normal'}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'ملاحظات' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSupModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'إرسال وجدولة' : 'Send Alert'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
