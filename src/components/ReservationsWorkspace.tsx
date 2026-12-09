import { useMemo, useState } from 'react';
import { Check, LogIn, Plus, Search, Trash2, X } from 'lucide-react';
import { Reservation, ReservationStatus } from '../types/assistant';

interface ReservationsWorkspaceProps {
  reservations: Reservation[];
  selectedDate: string;
  onOpenNewReservation: () => void;
  onUpdateStatus: (id: string, status: ReservationStatus) => void;
  onDeleteReservation: (id: string) => void;
}

const STATUS_LABELS: Record<ReservationStatus, string> = {
  confirmed: 'مؤكد',
  pending: 'بانتظار التأكيد',
  checked_in: 'تم الوصول',
  cancelled: 'ملغي',
};

const STATUS_TEXT_COLOR: Record<ReservationStatus, string> = {
  confirmed: 'text-emerald-700',
  pending: 'text-amber-700',
  checked_in: 'text-sky-700',
  cancelled: 'text-rose-700',
};

export function ReservationsWorkspace({
  reservations,
  selectedDate,
  onOpenNewReservation,
  onUpdateStatus,
  onDeleteReservation,
}: ReservationsWorkspaceProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReservationStatus>('all');
  const [dateScope, setDateScope] = useState<'all' | 'selected'>('all');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reservations
      .filter((r) => {
        if (dateScope === 'selected' && r.date !== selectedDate) return false;
        if (statusFilter !== 'all' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.clientName.toLowerCase().includes(q) ||
          r.code.toLowerCase().includes(q) ||
          r.phone.includes(q) ||
          r.serviceName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [reservations, searchQuery, statusFilter, dateScope, selectedDate]);

  const totalConfirmedRevenue = useMemo(
    () =>
      filtered
        .filter((r) => r.status !== 'cancelled')
        .reduce((acc, r) => acc + r.amount, 0),
    [filtered]
  );

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            إدارة الحجوزات اليومية
          </h2>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            إجمالي المعروض: {filtered.length} حجز · القيمة النشطة:{' '}
            {totalConfirmedRevenue.toLocaleString('en-US')} ر.س
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewReservation}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4AB8E8] hover:bg-[#3aa9da] text-white text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة حجز جديد</span>
        </button>
      </div>

      {/* Controls: Search + Status Segmented Filter + Date Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث باسم العميل، رقم الجوال، أو رمز الحجز..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:bg-white transition-colors"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Date scope switch */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setDateScope('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                dateScope === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              كل التواريخ
            </button>
            <button
              type="button"
              onClick={() => setDateScope('selected')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                dateScope === 'selected'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              تاريخ {selectedDate}
            </button>
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(
              [
                ['all', 'الكل'],
                ['confirmed', 'مؤكد'],
                ['pending', 'بانتظار التأكيد'],
                ['checked_in', 'تم الوصول'],
                ['cancelled', 'ملغي'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Clean Data Table */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
          <p className="text-sm text-slate-500 mb-3">
            لا توجد حجوزات مطابقة لمعايير البحث الحالية.
          </p>
          <button
            type="button"
            onClick={onOpenNewReservation}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors cursor-pointer"
          >
            تسجيل حجز جديد
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-3">الرمز</th>
                <th className="py-3 px-3">العميل</th>
                <th className="py-3 px-3">الخدمة / الباقة</th>
                <th className="py-3 px-3">الموعد</th>
                <th className="py-3 px-3">الأشخاص</th>
                <th className="py-3 px-3">المبلغ</th>
                <th className="py-3 px-3">الحالة</th>
                <th className="py-3 px-3 text-left">إجراءات سريعة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((res) => (
                <tr
                  key={res.id}
                  className="hover:bg-slate-50/90 transition-colors"
                >
                  <td className="py-3.5 px-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {res.code}
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-medium text-slate-900">{res.clientName}</div>
                    <div className="text-xs text-slate-500 tabular-nums">{res.phone}</div>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="text-slate-800">{res.serviceName}</div>
                    {res.notes && (
                      <div className="text-xs text-slate-400 truncate max-w-[260px]">
                        {res.notes}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    <div>{res.date}</div>
                    <div className="text-slate-400">{res.time}</div>
                  </td>
                  <td className="py-3.5 px-3 tabular-nums text-slate-700">
                    {res.guestsCount}
                  </td>
                  <td className="py-3.5 px-3 font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {res.amount.toLocaleString('en-US')} ر.س
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    <span
                      className={`text-xs font-semibold ${STATUS_TEXT_COLOR[res.status]}`}
                    >
                      {STATUS_LABELS[res.status]}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="flex items-center justify-end gap-1.5">
                      {res.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(res.id, 'confirmed')}
                          title="تأكيد الحجز"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      {(res.status === 'confirmed' || res.status === 'pending') && (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(res.id, 'checked_in')}
                          title="تسجيل وصول العميل"
                          className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" />
                        </button>
                      )}
                      {res.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => onUpdateStatus(res.id, 'cancelled')}
                          title="إلغاء الحجز"
                          className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteReservation(res.id)}
                        title="حذف السجل"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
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
