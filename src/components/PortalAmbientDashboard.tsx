import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  BellPlus,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderCheck,
  Plus,
  ShieldAlert,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppDatabase,
  CalendarTask,
  DepartmentPortal,
  Language,
  Opportunity,
  PortalView,
} from '../types/system.ts';
import { formatSar, getFollowUpPriority } from '../utils/calculations.ts';
import {
  BookingsSunVector,
  FollowUpHeadsetVector,
  QuickAppsGridIcon,
  SalesGrowthVector,
} from './WidgetIllustrations.tsx';

interface PortalAmbientDashboardProps {
  db: AppDatabase;
  portal: DepartmentPortal;
  lang: Language;
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onNavigateView: (view: PortalView) => void;
  onOpenQuickTools: () => void;
  onOpenTimer: () => void;
  onAcceptTransfer: (oppId: string, agentName: string) => void;
  onClosePmFolio: (pmId: string) => void;
  onDismissAlert: (alertId: string) => void;
  onCreateCalendarTask: (payload: Partial<CalendarTask>) => Promise<void>;
  onToggleCalendarTask: (taskId: string, completed: boolean) => Promise<void>;
  onDismissCalendarTask: (taskId: string) => Promise<void>;
  onDeleteCalendarTask: (taskId: string) => Promise<void>;
}

const AR_DAYS_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
const EN_DAYS_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const AR_WEEKDAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const EN_WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const AR_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];
const EN_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function getRiyadhTimeParts(date: Date): { hh: string; mm: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hh = parts.find((p) => p.type === 'hour')?.value || '12';
    const mm = parts.find((p) => p.type === 'minute')?.value || '00';
    return { hh, mm };
  } catch {
    return {
      hh: String(date.getHours()).padStart(2, '0'),
      mm: String(date.getMinutes()).padStart(2, '0'),
    };
  }
}

export function PortalAmbientDashboard({
  db,
  portal,
  lang,
  selectedDate,
  onSelectDate,
  onNavigateView,
  onOpenQuickTools,
  onOpenTimer,
  onAcceptTransfer,
  onClosePmFolio,
  onDismissAlert,
  onCreateCalendarTask,
  onToggleCalendarTask,
  onDismissCalendarTask,
  onDeleteCalendarTask,
}: PortalAmbientDashboardProps) {
  const [now, setNow] = useState(() => new Date());
  const [acceptAgent, setAcceptAgent] = useState(
    db.settings.salesStaff[0] || 'خالد المنصور'
  );

  // Calendar Task / Alert / Supervisor Alert Modal state
  const allStaff = useMemo(
    () =>
      Array.from(
        new Set([...db.settings.reservationsStaff, ...db.settings.salesStaff])
      ),
    [db.settings.reservationsStaff, db.settings.salesStaff]
  );
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskKind, setTaskKind] = useState<CalendarTask['kind']>('task');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(selectedDate);
  const [taskTime, setTaskTime] = useState('10:00');
  const [taskAssignedTo, setTaskAssignedTo] = useState(allStaff[0] || '');
  const [taskCreatedBy, setTaskCreatedBy] = useState('مشرف القسم');
  const [taskPriority, setTaskPriority] = useState<'normal' | 'urgent'>('normal');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskError, setTaskError] = useState('');

  const openTaskCreator = (kind: CalendarTask['kind']) => {
    setTaskKind(kind);
    setTaskTitle('');
    setTaskDate(selectedDate);
    setTaskTime('10:00');
    setTaskAssignedTo(allStaff[0] || '');
    setTaskCreatedBy(
      kind === 'supervisor_alert'
        ? lang === 'ar'
          ? 'مشرف القسم'
          : 'Department Supervisor'
        : lang === 'ar'
        ? 'الموظف'
        : 'Staff'
    );
    setTaskPriority(kind === 'supervisor_alert' ? 'urgent' : 'normal');
    setTaskNotes('');
    setTaskError('');
    setShowTaskModal(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) {
      setTaskError(lang === 'ar' ? 'يرجى كتابة عنوان المهمة أو التنبيه.' : 'Title required.');
      return;
    }
    setTaskSaving(true);
    setTaskError('');
    try {
      await onCreateCalendarTask({
        title: taskTitle.trim(),
        date: taskDate,
        time: taskTime || undefined,
        kind: taskKind,
        assignedTo: taskAssignedTo || allStaff[0] || 'Staff',
        createdBy: taskCreatedBy.trim() || 'Supervisor',
        priority: taskPriority,
        notes: taskNotes.trim(),
      });
      onSelectDate(taskDate);
      setShowTaskModal(false);
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Error');
    } finally {
      setTaskSaving(false);
    }
  };

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const refDate = db.settings.referenceDate;
  const activeOpps = useMemo(
    () => db.opportunities.filter((o) => !o.deleted),
    [db.opportunities]
  );

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y || 2026, (m || 12) - 1, d || 8);
  }, [selectedDate]);

  const [calendarMonthDate, setCalendarMonthDate] = useState(
    () => new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), 1)
  );

  useEffect(() => {
    setCalendarMonthDate(
      new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), 1)
    );
  }, [selectedDateObj]);

  // Metrics
  const confirmedAndAwaiting = useMemo(
    () =>
      activeOpps.filter(
        (o) => o.status === 'Confirmed' || o.status === 'Awaiting Arrival'
      ),
    [activeOpps]
  );
  const confirmedRevenue = useMemo(
    () => confirmedAndAwaiting.reduce((s, o) => s + o.totalAmount, 0),
    [confirmedAndAwaiting]
  );

  const pendingTransfers = useMemo(
    () =>
      activeOpps.filter(
        (o) => o.status === 'Sent to Sales' && !o.transferInfo?.salesAccepted
      ),
    [activeOpps]
  );

  const overdueList = useMemo(
    () => activeOpps.filter((o) => getFollowUpPriority(o, refDate) === 'Overdue'),
    [activeOpps, refDate]
  );
  const dueTodayList = useMemo(
    () => activeOpps.filter((o) => getFollowUpPriority(o, refDate) === 'Due Today'),
    [activeOpps, refDate]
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
  const duePmFolios = useMemo(
    () => db.pmFolios.filter((p) => p.status === 'Open' && p.dueDate <= refDate),
    [db.pmFolios, refDate]
  );

  const dailyTarget = Math.max(1, db.settings.hotelProfile.dailyTarget || 45000);
  const targetPct = Math.min(100, Math.round((confirmedRevenue / dailyTarget) * 100));

  const calendarDays = useMemo(() => {
    const year = calendarMonthDate.getFullYear();
    const month = calendarMonthDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const activitySet = new Set<string>();
    const alertTaskDateSet = new Set<string>();
    activeOpps.forEach((o) => {
      if (o.status !== 'Cancelled' && o.status !== 'Lost') {
        activitySet.add(o.arrivalDate);
        if (o.nextFollowUpDate) activitySet.add(o.nextFollowUpDate);
      }
    });
    db.pmFolios.forEach((p) => {
      if (p.status === 'Open') activitySet.add(p.dueDate);
    });
    (db.calendarTasks || []).forEach((t) => {
      if (!t.completed) {
        activitySet.add(t.date);
        if (t.kind === 'supervisor_alert' || t.kind === 'alert') {
          alertTaskDateSet.add(t.date);
        }
      }
    });

    const cells: Array<{
      day: number | null;
      iso: string | null;
      hasActivity: boolean;
      hasPriorityTask: boolean;
    }> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ day: null, iso: null, hasActivity: false, hasPriorityTask: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({
        day: d,
        iso,
        hasActivity: activitySet.has(iso),
        hasPriorityTask: alertTaskDateSet.has(iso),
      });
    }
    return cells;
  }, [calendarMonthDate, activeOpps, db.pmFolios, db.calendarTasks]);

  const { hh, mm } = getRiyadhTimeParts(now);

  const selectedDayOpps = useMemo(
    () =>
      activeOpps.filter(
        (o) =>
          (o.arrivalDate === selectedDate || o.nextFollowUpDate === selectedDate) &&
          o.status !== 'Cancelled'
      ),
    [activeOpps, selectedDate]
  );

  const selectedDayPms = useMemo(
    () => db.pmFolios.filter((p) => p.dueDate === selectedDate && p.status === 'Open'),
    [db.pmFolios, selectedDate]
  );

  const selectedDayTasks = useMemo(
    () => (db.calendarTasks || []).filter((t) => t.date === selectedDate),
    [db.calendarTasks, selectedDate]
  );

  const shiftMonth = (delta: number) => {
    setCalendarMonthDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  // Unified Alerts list (filter out dismissed)
  const smartAlerts = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'overdue' | 'due_today' | 'arrival' | 'pm' | 'transfer' | 'calendar_task';
      title: string;
      subtitle: string;
      targetView: PortalView;
      pmId?: string;
      taskId?: string;
      isSupervisor?: boolean;
    }> = [];

    (db.calendarTasks || [])
      .filter(
        (t) =>
          !t.completed &&
          !t.dismissed &&
          (t.date <= refDate || t.kind === 'supervisor_alert')
      )
      .forEach((t) => {
        items.push({
          id: `ct-${t.id}`,
          kind: 'calendar_task',
          isSupervisor: t.kind === 'supervisor_alert',
          title:
            t.kind === 'supervisor_alert'
              ? lang === 'ar'
                ? `تنبيه مشرف ← ${t.assignedTo}: ${t.title}`
                : `Supervisor Alert → ${t.assignedTo}: ${t.title}`
              : lang === 'ar'
              ? `مهمة/تنبيه (${t.assignedTo}): ${t.title}`
              : `Task/Alert (${t.assignedTo}): ${t.title}`,
          subtitle: `${t.date}${t.time ? ` · ${t.time}` : ''} · ${
            t.priority === 'urgent' ? (lang === 'ar' ? 'عاجل' : 'Urgent') : lang === 'ar' ? 'عادي' : 'Normal'
          }`,
          targetView: 'followups',
          taskId: t.id,
        });
      });

    overdueList.forEach((o) => {
      const aid = `overdue-${o.id}`;
      if (!db.dismissedAlertIds.includes(aid)) {
        items.push({
          id: aid,
          kind: 'overdue',
          title:
            lang === 'ar'
              ? `متابعة متأخرة: ${o.clientName} (${o.id})`
              : `Overdue Follow-Up: ${o.clientName} (${o.id})`,
          subtitle: `${o.nextFollowUpDate} · ${formatSar(o.totalAmount, lang)}`,
          targetView: 'followups',
        });
      }
    });

    duePmFolios.forEach((pm) => {
      const aid = `pm-${pm.id}`;
      if (!db.dismissedAlertIds.includes(aid)) {
        items.push({
          id: aid,
          kind: 'pm',
          title:
            lang === 'ar'
              ? `محفظة مستحقة للإغلاق: ${pm.pmNumber} · ${pm.accountName}`
              : `PM Folio Due: ${pm.pmNumber} · ${pm.accountName}`,
          subtitle: `${pm.dueDate} · ${formatSar(pm.amount, lang)}`,
          targetView: 'pm_folios',
          pmId: pm.id,
        });
      }
    });

    arrivalsToday.forEach((o) => {
      const aid = `arr-${o.id}`;
      if (!db.dismissedAlertIds.includes(aid)) {
        items.push({
          id: aid,
          kind: 'arrival',
          title:
            lang === 'ar'
              ? `وصول اليوم: ${o.clientName} (${o.id})`
              : `Arriving Today: ${o.clientName} (${o.id})`,
          subtitle: `${o.roomTypeOrHall} · OPERA: ${o.operaConfirmationNo || (lang === 'ar' ? 'دفع عند الوصول' : 'Pay on Arrival')}`,
          targetView: 'opportunities',
        });
      }
    });

    return items.slice(0, 7);
  }, [db.calendarTasks, overdueList, duePmFolios, arrivalsToday, db.dismissedAlertIds, refDate, lang]);

  return (
    <div className="space-y-7">
      {/* Preserved LG-Inspired Colored Bento Grid */}
      <div dir="ltr" className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* 8-Col 2-Row Cluster */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* 1. Dark Charcoal Stacked Clock Tile (Asia/Riyadh) */}
            <button
              type="button"
              onClick={onOpenTimer}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:col-span-3 widget-tile group relative rounded-[28px] bg-[#23262B] border-[5px] border-[#1B1D21] p-5 flex flex-col items-center justify-center min-h-[168px] text-white shadow-lg cursor-pointer"
            >
              <div className="font-display font-light text-[52px] leading-[0.95] tracking-tight tabular-nums select-none">
                <div>{hh}</div>
                <div className="mt-1 text-white/90">{mm}</div>
              </div>
              <span className="mt-2.5 text-[11px] text-white/60 group-hover:text-white/90 transition-colors flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                <span>{lang === 'ar' ? 'توقيت الرياض' : 'Riyadh Time'}</span>
              </span>
            </button>

            {/* 2. Sky Blue Wide Tile: Reservations or Sales Transfers */}
            <button
              type="button"
              onClick={() =>
                onNavigateView(
                  portal === 'sales' ? 'direct_meeting' : 'opportunities'
                )
              }
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:col-span-6 widget-tile rounded-[28px] bg-[#4AB8E8] px-6 pt-5 pb-3 text-white flex flex-col justify-between min-h-[168px] text-center shadow-lg cursor-pointer"
            >
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight">
                  {portal === 'sales'
                    ? lang === 'ar'
                      ? 'الطلبات المحولة والقاعات'
                      : 'Sales Transfers & Halls'
                    : lang === 'ar'
                    ? 'حجوزات اليوم والفرص المؤكدة'
                    : "Today's Bookings & Confirmed"}
                </h2>
                <p className="mt-1 text-sm text-white/95 font-medium tabular-nums">
                  {portal === 'sales'
                    ? lang === 'ar'
                      ? `${pendingTransfers.length} بانتظار الاستلام · ${activeOpps.filter((o) => o.category === 'Meetings & Events').length} قاعات`
                      : `${pendingTransfers.length} awaiting accept · ${activeOpps.filter((o) => o.category === 'Meetings & Events').length} events`
                    : lang === 'ar'
                    ? `${confirmedAndAwaiting.length} مؤكدة وبانتظار الوصول · ${arrivalsToday.length} وصول اليوم`
                    : `${confirmedAndAwaiting.length} confirmed/awaiting · ${arrivalsToday.length} arrivals today`}
                </p>
              </div>
              <div className="flex justify-center mt-2">
                <BookingsSunVector />
              </div>
            </button>

            {/* 3. Soft Lavender Square Tile: Follow-Up & Alerts */}
            <button
              type="button"
              onClick={() => onNavigateView('followups')}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:col-span-3 widget-tile rounded-[28px] bg-[#A598E2] px-4 pt-5 pb-2 text-white flex flex-col justify-between min-h-[168px] text-center shadow-lg cursor-pointer"
            >
              <div>
                <h2 className="font-display text-base font-semibold">
                  {lang === 'ar' ? 'المتابعة والتنبيهات' : 'Follow-Ups'}
                </h2>
                <p className="mt-1 text-xs text-white/95 leading-relaxed tabular-nums">
                  {lang === 'ar'
                    ? `${overdueList.length} متأخرة · ${dueTodayList.length} مستحقة اليوم`
                    : `${overdueList.length} overdue · ${dueTodayList.length} due today`}
                </p>
              </div>
              <div className="flex justify-center mt-1">
                <FollowUpHeadsetVector />
              </div>
            </button>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* 4. Crisp White Interactive Calendar Card */}
            <div
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:col-span-9 rounded-[28px] bg-[#F5F6F8] text-[#1D2025] p-6 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6 min-h-[192px]"
            >
              <div
                className={`flex flex-col items-center justify-center sm:min-w-[140px] ${
                  lang === 'ar'
                    ? 'sm:border-l sm:border-slate-200/80 sm:pl-6'
                    : 'sm:border-r sm:border-slate-200/80 sm:pr-6'
                }`}
              >
                <span className="text-sm font-medium text-slate-600">
                  {(lang === 'ar' ? AR_WEEKDAYS : EN_WEEKDAYS)[selectedDateObj.getDay()]}
                </span>
                <span className="font-display text-[62px] leading-none font-bold tracking-tight text-[#1D2025] my-1 tabular-nums">
                  {String(selectedDateObj.getDate()).padStart(2, '0')}
                </span>
                <span className="text-sm font-medium text-slate-600">
                  {(lang === 'ar' ? AR_MONTHS : EN_MONTHS)[selectedDateObj.getMonth()]}
                </span>
              </div>

              <div className="flex-1 w-full">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-semibold text-slate-700">
                    {(lang === 'ar' ? AR_MONTHS : EN_MONTHS)[calendarMonthDate.getMonth()]}{' '}
                    <span className="tabular-nums">{calendarMonthDate.getFullYear()}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="Previous Month"
                      className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-600 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="Next Month"
                      className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-600 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] font-medium text-slate-500 mb-1">
                  {(lang === 'ar' ? AR_DAYS_SHORT : EN_DAYS_SHORT).map((d, i) => (
                    <span key={`${d}-${i}`}>{d}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {calendarDays.map((cell, idx) => {
                    if (!cell.day || !cell.iso) {
                      return <span key={`e-${idx}`} className="h-7" />;
                    }
                    const isSelected = cell.iso === selectedDate;
                    const isRef = cell.iso === refDate;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => onSelectDate(cell.iso!)}
                        className={`relative mx-auto w-7 h-7 rounded-full text-xs font-medium tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#23262B] text-white font-semibold'
                            : isRef
                            ? 'bg-sky-100 text-sky-900 font-semibold'
                            : 'text-slate-700 hover:bg-slate-200/80'
                        }`}
                      >
                        {cell.day}
                        {cell.hasActivity && !isSelected && (
                          <span
                            aria-hidden="true"
                            className={`absolute bottom-0.5 w-1.5 h-1.5 rounded-full ${
                              cell.hasPriorityTask ? 'bg-amber-500' : 'bg-emerald-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5. Dark Charcoal + Mint Apps Tile */}
            <button
              type="button"
              onClick={onOpenQuickTools}
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="sm:col-span-3 widget-tile rounded-[28px] bg-[#23262B] border-[5px] border-[#1B1D21] p-4 flex flex-col items-center justify-center gap-3 min-h-[192px] text-white shadow-lg cursor-pointer"
            >
              <QuickAppsGridIcon />
              <span className="text-xs font-medium text-white/90 whitespace-nowrap">
                {lang === 'ar' ? 'الأدوات السريعة' : 'Quick Tools'}
              </span>
            </button>
          </div>
        </div>

        {/* Tall Vibrant Emerald Anchor Card */}
        <button
          type="button"
          onClick={() =>
            onNavigateView(portal === 'sales' ? 'taif_rates' : 'comprehensive')
          }
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="lg:col-span-4 widget-tile rounded-[28px] bg-[#46BE54] p-7 text-white flex flex-col justify-between text-center shadow-lg min-h-[360px] cursor-pointer"
        >
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              {portal === 'sales'
                ? lang === 'ar'
                  ? 'المبيعات وأسعار الطائف'
                  : 'Sales & Taif Competitor Rates'
                : lang === 'ar'
                ? 'المبيعات وتقارير OPERA'
                : 'Sales & OPERA Revenue'}
            </h2>
            <p className="text-sm text-white/95 leading-relaxed max-w-[270px] mx-auto tabular-nums">
              {lang === 'ar'
                ? `إيراد Matrix: ${formatSar(db.matrixReport.totalRevenue, lang)} (${db.matrixReport.totalNights} ليلة) · ADR: ${formatSar(db.matrixReport.adr, lang)}`
                : `Matrix Revenue: ${formatSar(db.matrixReport.totalRevenue, lang)} (${db.matrixReport.totalNights} nights) · ADR: ${formatSar(db.matrixReport.adr, lang)}`}
            </p>

            <div className="pt-2 max-w-[270px] mx-auto">
              <div className="flex items-center justify-between text-xs font-medium text-white/95 mb-1.5 tabular-nums">
                <span>
                  {lang === 'ar' ? 'المؤكد:' : 'Confirmed:'}{' '}
                  {formatSar(confirmedRevenue, lang)}
                </span>
                <span>{targetPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${targetPct}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-white/85 tabular-nums">
                {lang === 'ar'
                  ? `الهدف اليومي: ${formatSar(dailyTarget, lang)} · Upselling: ${formatSar(db.journalReport.upsellingTotal, lang)}`
                  : `Daily Target: ${formatSar(dailyTarget, lang)} · Upselling: ${formatSar(db.journalReport.upsellingTotal, lang)}`}
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-4">
            <SalesGrowthVector />
          </div>
        </button>
      </div>

      {/* Pending Sales Transfers Section (Shown prominently in Sales & Executive Portals) */}
      {(portal === 'sales' || portal === 'executive') && pendingTransfers.length > 0 && (
        <section className="rounded-[24px] bg-white/95 backdrop-blur-md border border-white/70 p-6 shadow-md text-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="w-5 h-5 text-sky-600" />
              <h3 className="font-display text-base font-bold">
                {lang === 'ar'
                  ? `طلبات محوّلة من الحجوزات بانتظار تأكيد الاستلام (${pendingTransfers.length})`
                  : `Transferred from Reservations Awaiting Sales Acceptance (${pendingTransfers.length})`}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500">
                {lang === 'ar' ? 'موظف الاستلام:' : 'Accepting Agent:'}
              </span>
              <select
                value={acceptAgent}
                onChange={(e) => setAcceptAgent(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50"
              >
                {db.settings.salesStaff.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {pendingTransfers.map((opp) => (
              <div
                key={opp.id}
                className="py-3 flex flex-wrap items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-semibold text-sm text-slate-900">
                    {opp.id} · {opp.clientName} ({opp.companyName})
                  </div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {opp.roomTypeOrHall} · {opp.arrivalDate} → {opp.departureDate} ·{' '}
                    {formatSar(opp.totalAmount, lang)}
                  </div>
                  {opp.transferInfo && (
                    <div className="text-xs text-sky-700">
                      {lang === 'ar' ? 'مرسل بواسطة:' : 'Sent by:'}{' '}
                      {opp.transferInfo.sentBy} — {opp.transferInfo.notes}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onAcceptTransfer(opp.id, acceptAgent)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تأكيد الاستلام' : 'Accept Transfer'}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Selected Day Live Agenda & Unified Smart Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Selected Date Agenda */}
        <section className="lg:col-span-7 rounded-[24px] bg-white/93 backdrop-blur-md border border-white/60 p-6 shadow-md text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
            <div>
              <h3 className="font-display text-base font-semibold">
                {lang === 'ar' ? 'أجندة التاريخ المحدد:' : 'Selected Date Agenda:'}{' '}
                <span className="tabular-nums">{selectedDate}</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {lang === 'ar'
                  ? `${selectedDayTasks.length} مهام وتنبيهات · ${selectedDayOpps.length} فرص · ${selectedDayPms.length} محافظ PM`
                  : `${selectedDayTasks.length} tasks/alerts · ${selectedDayOpps.length} opps · ${selectedDayPms.length} PM folios`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => openTaskCreator('task')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <BellPlus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'مهمة / تنبيه' : 'Add Task/Alert'}</span>
              </button>
              <button
                type="button"
                onClick={() => openTaskCreator('supervisor_alert')}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تنبيه مشرف لموظف' : 'Supervisor Alert'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigateView(portal === 'sales' ? 'direct_meeting' : 'new_opportunity')
                }
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'فرصة جديدة' : 'Opportunity'}</span>
              </button>
            </div>
          </div>

          {selectedDayTasks.length === 0 &&
          selectedDayOpps.length === 0 &&
          selectedDayPms.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              {lang === 'ar'
                ? 'لا توجد مهام أو تنبيهات أو فرص مجدولة في هذا التاريخ. اختر أي تاريخ وأضف مهمة أو تنبيه مشرف.'
                : 'No tasks, alerts, or opportunities scheduled for this date.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100 mt-2">
              {selectedDayTasks.map((task) => (
                <div
                  key={task.id}
                  className="py-3 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleCalendarTask(task.id, !task.completed)}
                      aria-label="Toggle task completion"
                      className="mt-0.5 text-slate-600 hover:text-emerald-600 cursor-pointer shrink-0"
                    >
                      {task.completed ? (
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <Square className="w-4 h-4" />
                      )}
                    </button>
                    <div className="min-w-0 space-y-0.5">
                      <div
                        className={`text-sm font-semibold ${
                          task.completed
                            ? 'line-through text-slate-400'
                            : task.kind === 'supervisor_alert'
                            ? 'text-amber-900'
                            : 'text-slate-900'
                        }`}
                      >
                        {task.title}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {task.kind === 'supervisor_alert'
                          ? lang === 'ar'
                            ? `تنبيه مشرف ← ${task.assignedTo} (من ${task.createdBy})`
                            : `Supervisor Alert → ${task.assignedTo} (by ${task.createdBy})`
                          : task.kind === 'alert'
                          ? lang === 'ar'
                            ? `تنبيه مجدول ← ${task.assignedTo}`
                            : `Scheduled Alert → ${task.assignedTo}`
                          : lang === 'ar'
                          ? `مهمة ← ${task.assignedTo}`
                          : `Task → ${task.assignedTo}`}
                        {task.time ? ` · ${task.time}` : ''}
                        {task.priority === 'urgent'
                          ? lang === 'ar'
                            ? ' · عاجل'
                            : ' · Urgent'
                          : ''}
                      </div>
                      {task.notes && (
                        <div className="text-xs text-slate-500">{task.notes}</div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCalendarTask(task.id)}
                    aria-label="Delete task"
                    className="shrink-0 p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {selectedDayOpps.map((o: Opportunity) => (
                <div
                  key={o.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 truncate">
                      {o.id} · {o.clientName}
                    </div>
                    <div className="text-xs text-slate-500 truncate tabular-nums">
                      {o.roomTypeOrHall} · {formatSar(o.totalAmount, lang)} ·{' '}
                      {db.settings.statusLabels[o.status]?.[lang] || o.status}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateView('opportunities')}
                    className="shrink-0 text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'فتح السجل' : 'View'}
                  </button>
                </div>
              ))}
              {selectedDayPms.map((pm) => (
                <div
                  key={pm.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-amber-800 truncate">
                      {pm.pmNumber} · {pm.accountName}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {formatSar(pm.amount, lang)} · {pm.department}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onClosePmFolio(pm.id)}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium hover:bg-emerald-100 cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق سريع' : 'Quick Close'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Smart Alerts Panel */}
        <section className="lg:col-span-5 rounded-[24px] bg-white/93 backdrop-blur-md border border-white/60 p-6 shadow-md text-slate-900">
          <div className="flex items-center justify-between pb-4 border-b border-slate-200/80">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="font-display text-base font-semibold">
                {lang === 'ar' ? 'التنبيهات الذكية وتوجيهات المشرف' : 'Smart Alerts & Tasks'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigateView('followups')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              {lang === 'ar' ? 'إدارة الكل' : 'Manage All'}
            </button>
          </div>

          {smartAlerts.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <FolderCheck className="w-6 h-6 text-emerald-600" />
              <span>
                {lang === 'ar'
                  ? 'لا توجد تنبيهات عاجلة غير معالجة حالياً.'
                  : 'All caught up — no pending alerts.'}
              </span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 mt-2">
              {smartAlerts.map((alert) => (
                <div key={alert.id} className="py-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateView(alert.targetView)}
                      className={`text-start text-xs font-semibold hover:text-sky-700 cursor-pointer ${
                        alert.isSupervisor ? 'text-amber-800' : 'text-slate-900'
                      }`}
                    >
                      {alert.title}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        alert.taskId
                          ? onDismissCalendarTask(alert.taskId)
                          : onDismissAlert(alert.id)
                      }
                      className="text-[11px] text-slate-400 hover:text-slate-700 shrink-0 cursor-pointer"
                    >
                      {lang === 'ar' ? 'تجاهل' : 'Dismiss'}
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{alert.subtitle}</span>
                    {alert.pmId && (
                      <button
                        type="button"
                        onClick={() => onClosePmFolio(alert.pmId!)}
                        className="text-emerald-700 font-medium hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'إغلاق المحفظة' : 'Close PM'}
                      </button>
                    )}
                    {alert.taskId && (
                      <button
                        type="button"
                        onClick={() => onToggleCalendarTask(alert.taskId!, true)}
                        className="text-emerald-700 font-medium hover:underline cursor-pointer"
                      >
                        {lang === 'ar' ? 'إنجاز ✓' : 'Complete ✓'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Add Date-Based Task / Alert / Supervisor Alert Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[26px] bg-white p-6 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold">
                {taskKind === 'supervisor_alert'
                  ? lang === 'ar'
                    ? 'إرسال تنبيه مشرف لموظف في تاريخ محدد'
                    : 'Supervisor Alert for Employee'
                  : lang === 'ar'
                  ? 'إضافة مهمة أو تنبيه على التقويم'
                  : 'Add Calendar Task / Alert'}
              </h3>
              <button
                type="button"
                onClick={() => setShowTaskModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['task', lang === 'ar' ? 'مهمة بتاريخ' : 'Date Task'],
                    ['alert', lang === 'ar' ? 'تنبيه بتاريخ' : 'Date Alert'],
                    ['supervisor_alert', lang === 'ar' ? 'تنبيه مشرف لموظف' : 'Supervisor Alert'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTaskKind(k)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                      taskKind === k
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'العنوان / التوجيه' : 'Title / Directive'}
                </label>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder={
                    taskKind === 'supervisor_alert'
                      ? lang === 'ar'
                        ? 'مثال: متابعة عاجلة لتعميد حجز الشركة قبل الساعة 4'
                        : 'e.g. Urgent follow-up on corporate approval'
                      : lang === 'ar'
                      ? 'مثال: تأكيد ترتيبات الوصول والضيافة'
                      : 'e.g. Confirm arrival VIP setup'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'التاريخ المستهدف' : 'Target Date'}
                  </label>
                  <input
                    type="date"
                    required
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'الوقت (اختياري)' : 'Time (Optional)'}
                  </label>
                  <input
                    type="time"
                    value={taskTime}
                    onChange={(e) => setTaskTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'الموظف المعني' : 'Assigned Employee'}
                  </label>
                  <select
                    value={taskAssignedTo}
                    onChange={(e) => setTaskAssignedTo(e.target.value)}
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
                    {lang === 'ar' ? 'الأولوية' : 'Priority'}
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) =>
                      setTaskPriority(e.target.value as 'normal' | 'urgent')
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="normal">{lang === 'ar' ? 'عادي' : 'Normal'}</option>
                    <option value="urgent">{lang === 'ar' ? 'عاجل' : 'Urgent'}</option>
                  </select>
                </div>
              </div>

              {taskKind === 'supervisor_alert' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {lang === 'ar' ? 'اسم المشرف المرسل' : 'Supervisor Name'}
                  </label>
                  <input
                    type="text"
                    value={taskCreatedBy}
                    onChange={(e) => setTaskCreatedBy(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'ملاحظات إضافية' : 'Notes'}
                </label>
                <textarea
                  rows={2}
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              {taskError && <p className="text-xs text-rose-600">{taskError}</p>}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowTaskModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={taskSaving}
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {taskSaving
                    ? '...'
                    : lang === 'ar'
                    ? 'حفظ وجدولة في التقويم'
                    : 'Save to Calendar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
