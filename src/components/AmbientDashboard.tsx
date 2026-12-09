import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Clock, PhoneCall, Plus } from 'lucide-react';
import {
  AssistantProfile,
  FollowUpTask,
  Reservation,
  SalesDeal,
  WorkspaceTab,
} from '../types/assistant';
import { formatLocalDateISO } from '../data/initialData';
import {
  BookingsSunVector,
  FollowUpHeadsetVector,
  QuickAppsGridIcon,
  SalesGrowthVector,
} from './WidgetIllustrations';

interface AmbientDashboardProps {
  profile: AssistantProfile;
  reservations: Reservation[];
  deals: SalesDeal[];
  followUps: FollowUpTask[];
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
  onNavigateTab: (tab: WorkspaceTab) => void;
  onOpenQuickTools: () => void;
  onOpenTimer: () => void;
  onOpenNewReservation: () => void;
  onToggleTask: (id: string) => void;
  onConfirmReservation: (id: string) => void;
}

const ARABIC_DAYS_SHORT = ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'];
const ARABIC_WEEKDAYS = [
  'الأحد',
  'الإثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
];
const ARABIC_MONTHS = [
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

function formatCurrency(val: number): string {
  return val.toLocaleString('en-US');
}

export function AmbientDashboard({
  profile,
  reservations,
  deals,
  followUps,
  selectedDate,
  onSelectDate,
  onNavigateTab,
  onOpenQuickTools,
  onOpenTimer,
  onOpenNewReservation,
  onToggleTask,
  onConfirmReservation,
}: AmbientDashboardProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [selectedDate]);

  const [calendarMonthDate, setCalendarMonthDate] = useState(
    () => new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), 1)
  );

  const todayISO = formatLocalDateISO(now);

  // Live metrics for the signature colored tiles
  const todayReservations = useMemo(
    () => reservations.filter((r) => r.date === todayISO && r.status !== 'cancelled'),
    [reservations, todayISO]
  );
  const confirmedTodayCount = todayReservations.filter(
    (r) => r.status === 'confirmed' || r.status === 'checked_in'
  ).length;
  const pendingTodayCount = todayReservations.filter((r) => r.status === 'pending').length;

  const pendingFollowUpsToday = useMemo(
    () => followUps.filter((t) => !t.completed && t.date <= todayISO),
    [followUps, todayISO]
  );

  const closedDealsToday = useMemo(
    () =>
      deals
        .filter((d) => d.stage === 'closed_won')
        .reduce((sum, d) => sum + d.value, 0) +
      reservations
        .filter((r) => r.status === 'confirmed' || r.status === 'checked_in')
        .reduce((sum, r) => sum + r.amount, 0),
    [deals, reservations]
  );

  const activePipelineDeals = useMemo(
    () => deals.filter((d) => d.stage !== 'closed_won'),
    [deals]
  );

  const targetProgress = Math.min(
    100,
    Math.round((closedDealsToday / Math.max(1, profile.dailyTarget)) * 100)
  );

  // Calendar grid generation
  const calendarDays = useMemo(() => {
    const year = calendarMonthDate.getFullYear();
    const month = calendarMonthDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sun
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const activitySet = new Set<string>();
    reservations.forEach((r) => {
      if (r.status !== 'cancelled') activitySet.add(r.date);
    });
    followUps.forEach((t) => {
      if (!t.completed) activitySet.add(t.date);
    });

    const cells: Array<{ day: number | null; iso: string | null; hasActivity: boolean }> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ day: null, iso: null, hasActivity: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso, hasActivity: activitySet.has(iso) });
    }
    return cells;
  }, [calendarMonthDate, reservations, followUps]);

  const hoursStr = String(now.getHours()).padStart(2, '0');
  const minsStr = String(now.getMinutes()).padStart(2, '0');

  const selectedDayBookings = useMemo(
    () => reservations.filter((r) => r.date === selectedDate && r.status !== 'cancelled'),
    [reservations, selectedDate]
  );
  const selectedDayTasks = useMemo(
    () => followUps.filter((t) => t.date === selectedDate),
    [followUps, selectedDate]
  );

  const shiftMonth = (delta: number) => {
    setCalendarMonthDate(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  return (
    <div className="space-y-8">
      {/* Main LG-inspired Bento Widget Grid (uses ltr placement for faithful visual layout, rtl inside each card) */}
      <div
        dir="ltr"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Left/Main 8-Column Cluster: 2 Rows matching the attachment */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Row 1: Clock Square + Sky Blue Wide Card + Lavender Square Card */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* 1. Dark Charcoal Stacked Digital Clock Tile */}
            <button
              type="button"
              onClick={onOpenTimer}
              dir="rtl"
              title="فتح مؤقت التركيز والوردية"
              className="sm:col-span-3 widget-tile group relative rounded-[28px] bg-[#23262B] border-[5px] border-[#1B1D21] p-5 flex flex-col items-center justify-center min-h-[168px] text-white shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              <div className="font-display font-light text-[54px] leading-[0.95] tracking-tight tabular-nums select-none">
                <div>{hoursStr}</div>
                <div className="mt-1 text-white/90">{minsStr}</div>
              </div>
              <span className="mt-2.5 text-[11px] text-white/55 group-hover:text-white/85 transition-colors flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                <span>الوردية حتى {profile.shiftEndTime}</span>
              </span>
            </button>

            {/* 2. Sky Blue Wide Tile: Today's Reservations Status */}
            <button
              type="button"
              onClick={() => onNavigateTab('reservations')}
              dir="rtl"
              className="sm:col-span-6 widget-tile rounded-[28px] bg-[#4AB8E8] px-6 pt-5 pb-3 text-white flex flex-col justify-between min-h-[168px] text-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              <div>
                <h2 className="font-display text-lg font-semibold tracking-tight">
                  حجوزات اليوم
                </h2>
                <p className="mt-1 text-sm text-white/95 font-medium tabular-nums">
                  {confirmedTodayCount} مؤكدة · {pendingTodayCount} بانتظار التأكيد
                </p>
              </div>
              <div className="flex justify-center mt-2">
                <BookingsSunVector />
              </div>
            </button>

            {/* 3. Soft Lavender Square Tile: Follow-up & Call Queue */}
            <button
              type="button"
              onClick={() => onNavigateTab('followups')}
              dir="rtl"
              className="sm:col-span-3 widget-tile rounded-[28px] bg-[#A598E2] px-4 pt-5 pb-2 text-white flex flex-col justify-between min-h-[168px] text-center shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              <div>
                <h2 className="font-display text-base font-semibold">
                  المتابعة
                </h2>
                <p className="mt-1 text-xs text-white/95 leading-relaxed tabular-nums">
                  {pendingFollowUpsToday.length} مكالمات ومهام مجدولة
                </p>
              </div>
              <div className="flex justify-center mt-1">
                <FollowUpHeadsetVector />
              </div>
            </button>
          </div>

          {/* Row 2: Crisp White Calendar Widget + Dark Charcoal Quick Apps Tile */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
            {/* 4. Crisp White Interactive Calendar Card */}
            <div
              dir="rtl"
              className="sm:col-span-9 rounded-[28px] bg-[#F5F6F8] text-[#1D2025] p-6 shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6 min-h-[192px]"
            >
              {/* Right side in RTL: Selected Date Display (Day Name + Huge Numeral + Month) */}
              <div className="flex flex-col items-center justify-center sm:min-w-[140px] sm:border-l sm:border-slate-200/80 sm:pl-6">
                <span className="text-sm font-medium text-slate-600">
                  {ARABIC_WEEKDAYS[selectedDateObj.getDay()]}
                </span>
                <span className="font-display text-[64px] leading-none font-bold tracking-tight text-[#1D2025] my-1 tabular-nums">
                  {String(selectedDateObj.getDate()).padStart(2, '0')}
                </span>
                <span className="text-sm font-medium text-slate-600">
                  {ARABIC_MONTHS[selectedDateObj.getMonth()]}
                </span>
              </div>

              {/* Left side in RTL: Interactive Arabic Month Grid */}
              <div className="flex-1 w-full">
                <div className="flex items-center justify-between mb-2 px-1">
                  <span className="text-xs font-semibold text-slate-700">
                    {ARABIC_MONTHS[calendarMonthDate.getMonth()]}{' '}
                    <span className="tabular-nums">{calendarMonthDate.getFullYear()}</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      aria-label="الشهر السابق"
                      className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-600 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      aria-label="الشهر التالي"
                      className="p-1 rounded-lg hover:bg-slate-200/70 text-slate-600 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center text-[11px] font-medium text-slate-500 mb-1">
                  {ARABIC_DAYS_SHORT.map((d) => (
                    <span key={d}>{d}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-y-1 text-center">
                  {calendarDays.map((cell, idx) => {
                    if (!cell.day || !cell.iso) {
                      return <span key={`empty-${idx}`} className="h-7" />;
                    }
                    const isSelected = cell.iso === selectedDate;
                    const isToday = cell.iso === todayISO;
                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        onClick={() => onSelectDate(cell.iso!)}
                        className={`relative mx-auto w-7 h-7 rounded-full text-xs font-medium tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#23262B] text-white font-semibold'
                            : isToday
                            ? 'bg-sky-100 text-sky-900 font-semibold'
                            : 'text-slate-700 hover:bg-slate-200/80'
                        }`}
                      >
                        {cell.day}
                        {cell.hasActivity && !isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute bottom-0.5 w-1 h-1 rounded-full bg-emerald-500"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 5. Dark Charcoal Quick Apps / Tools Tile */}
            <button
              type="button"
              onClick={onOpenQuickTools}
              dir="rtl"
              className="sm:col-span-3 widget-tile rounded-[28px] bg-[#23262B] border-[5px] border-[#1B1D21] p-4 flex flex-col items-center justify-center gap-3 min-h-[192px] text-white shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              <QuickAppsGridIcon />
              <span className="text-xs font-medium text-white/90 whitespace-nowrap">
                الأدوات السريعة
              </span>
            </button>
          </div>
        </div>

        {/* Right 4-Column Tall Anchor Card: Daily Sales & Target */}
        <button
          type="button"
          onClick={() => onNavigateTab('sales')}
          dir="rtl"
          className="lg:col-span-4 widget-tile rounded-[28px] bg-[#46BE54] p-7 text-white flex flex-col justify-between text-center shadow-lg min-h-[360px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <div className="space-y-3">
            <h2 className="font-display text-xl font-semibold tracking-tight">
              المبيعات والهدف اليومي
            </h2>
            <p className="text-sm text-white/95 leading-relaxed max-w-[260px] mx-auto">
              تابع الصفقات الجارية، حقق هدف المبيعات اليومي، وأغلق الحجوزات الجديدة في الوقت الفعلي.
            </p>

            {/* Live Sales Target Progress */}
            <div className="pt-3 max-w-[270px] mx-auto">
              <div className="flex items-center justify-between text-xs font-medium text-white/95 mb-1.5 tabular-nums">
                <span>المحقق: {formatCurrency(closedDealsToday)} ر.س</span>
                <span>{targetProgress}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-black/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-all duration-300"
                  style={{ width: `${targetProgress}%` }}
                />
              </div>
              <div className="mt-2 text-xs text-white/85 tabular-nums">
                الهدف: {formatCurrency(profile.dailyTarget)} ر.س · {activePipelineDeals.length} صفقات نشطة
              </div>
            </div>
          </div>

          <div className="flex justify-center pt-4">
            <SalesGrowthVector />
          </div>
        </button>
      </div>

      {/* Selected Day Live Agenda Preview Strip (Connected directly to White Calendar Widget) */}
      <section className="rounded-[24px] bg-white/92 backdrop-blur-md border border-white/60 p-6 shadow-md text-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              أجندة {ARABIC_WEEKDAYS[selectedDateObj.getDay()]}{' '}
              <span className="tabular-nums">
                {selectedDateObj.getDate()} {ARABIC_MONTHS[selectedDateObj.getMonth()]}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {selectedDayBookings.length} حجوزات مجدولة · {selectedDayTasks.filter((t) => !t.completed).length} مهام متابعة مفتوحة
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewReservation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>حجز جديد</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('reservations')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-medium hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              عرض كل السجلات
            </button>
          </div>
        </div>

        {selectedDayBookings.length === 0 && selectedDayTasks.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            لا توجد حجوزات أو مكالمات مجدولة لهذا التاريخ. اختر يوماً آخر من التقويم أو أضف حجزاً جديداً.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
            {/* Bookings for selected day */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500">
                حجوزات اليوم المحدد
              </div>
              {selectedDayBookings.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">لا توجد حجوزات مسجلة في هذا اليوم.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedDayBookings.slice(0, 4).map((b) => (
                    <div
                      key={b.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {b.clientName}
                        </div>
                        <div className="text-xs text-slate-500 truncate tabular-nums">
                          {b.time} · {b.serviceName} · {formatCurrency(b.amount)} ر.س
                        </div>
                      </div>
                      {b.status === 'pending' ? (
                        <button
                          type="button"
                          onClick={() => onConfirmReservation(b.id)}
                          className="shrink-0 px-2.5 py-1 rounded-lg bg-sky-50 text-sky-700 text-xs font-medium hover:bg-sky-100 transition-colors cursor-pointer"
                        >
                          تأكيد
                        </button>
                      ) : (
                        <span className="shrink-0 text-xs font-medium text-emerald-700">
                          {b.status === 'checked_in' ? 'تم الوصول' : 'مؤكد'}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Follow-up callbacks for selected day */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-slate-500">
                مكالمات ومتابعة اليوم المحدد
              </div>
              {selectedDayTasks.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">لا توجد مكالمات مجدولة في هذا اليوم.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedDayTasks.slice(0, 4).map((task) => (
                    <div
                      key={task.id}
                      className="py-2.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex items-center gap-3 min-w-0 text-right cursor-pointer group"
                      >
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                            task.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 group-hover:border-slate-500'
                          }`}
                        >
                          {task.completed && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-medium truncate ${
                              task.completed ? 'line-through text-slate-400' : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums flex items-center gap-1.5">
                            <PhoneCall className="w-3 h-3 shrink-0" />
                            <span>{task.time}</span>
                            <span>·</span>
                            <span>{task.phone}</span>
                          </div>
                        </div>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
