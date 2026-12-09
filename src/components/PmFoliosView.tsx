import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, Wallet } from 'lucide-react';
import type { Language, PmFolio, PmFolioStatus } from '../types/system.ts';
import { formatSar } from '../utils/calculations.ts';

interface PmFoliosViewProps {
  folios: PmFolio[];
  referenceDate: string;
  lang: Language;
  defaultDepartment: 'Reservations' | 'Sales';
  onCreateFolio: (payload: Partial<PmFolio>) => Promise<void>;
  onUpdateFolio: (id: string, patch: Partial<PmFolio>) => Promise<void>;
  onDeleteFolio: (id: string) => Promise<void>;
}

export function PmFoliosView({
  folios,
  referenceDate,
  lang,
  defaultDepartment,
  onCreateFolio,
  onUpdateFolio,
  onDeleteFolio,
}: PmFoliosViewProps) {
  const [deptFilter, setDeptFilter] = useState<'all' | 'Reservations' | 'Sales'>('all');
  const [showAdd, setShowAdd] = useState(false);

  const [pmNumber, setPmNumber] = useState('PM-');
  const [accountName, setAccountName] = useState('');
  const [department, setDepartment] = useState<'Reservations' | 'Sales'>(defaultDepartment);
  const [amount, setAmount] = useState(5000);
  const [dueDate, setDueDate] = useState(referenceDate);
  const [notes, setNotes] = useState('');

  const filtered = useMemo(
    () =>
      folios.filter((f) =>
        deptFilter === 'all' ? true : f.department === deptFilter
      ),
    [folios, deptFilter]
  );

  const openTotal = useMemo(
    () =>
      filtered
        .filter((f) => f.status === 'Open')
        .reduce((s, f) => s + f.amount, 0),
    [filtered]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pmNumber.trim() || !accountName.trim()) return;
    await onCreateFolio({
      pmNumber: pmNumber.trim(),
      accountName: accountName.trim(),
      department,
      amount: Number(amount) || 0,
      status: 'Open',
      dueDate,
      notes,
    });
    setPmNumber('PM-');
    setAccountName('');
    setNotes('');
    setShowAdd(false);
  };

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-slate-700" />
            <h2 className="font-display text-2xl font-bold">
              {lang === 'ar' ? 'المحافظ الإلكترونية (Opera PM Folios)' : 'Opera PM Folios'}
            </h2>
          </div>
          <p className="text-sm text-slate-500 mt-1 tabular-nums">
            {lang === 'ar'
              ? `إجمالي المحافظ المفتوحة: ${formatSar(openTotal, lang)}`
              : `Open PM Folios Total: ${formatSar(openTotal, lang)}`}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {(
              [
                ['all', lang === 'ar' ? 'الكل' : 'All'],
                ['Reservations', lang === 'ar' ? 'الحجوزات' : 'Reservations'],
                ['Sales', lang === 'ar' ? 'المبيعات' : 'Sales'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDeptFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  deptFilter === k
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'ar' ? 'إضافة محفظة PM' : 'New PM Folio'}</span>
          </button>
        </div>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl bg-slate-50 border border-slate-200 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              PM #
            </label>
            <input
              type="text"
              required
              value={pmNumber}
              onChange={(e) => setPmNumber(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'اسم الحساب / الشركة' : 'Account / Company'}
            </label>
            <input
              type="text"
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'القسم' : 'Department'}
            </label>
            <select
              value={department}
              onChange={(e) =>
                setDepartment(e.target.value as 'Reservations' | 'Sales')
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            >
              <option value="Reservations">Reservations</option>
              <option value="Sales">Sales</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'المبلغ (ر.س)' : 'Amount (SAR)'}
            </label>
            <input
              type="number"
              min="0"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'تاريخ الاستحقاق' : 'Due Date'}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs tabular-nums"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={lang === 'ar' ? 'ملاحظات المتابعة...' : 'Notes...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 cursor-pointer"
          >
            {lang === 'ar' ? 'حفظ' : 'Save'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-3 px-3">PM #</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'الحساب / الشركة' : 'Account'}</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'القسم' : 'Department'}</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'المبلغ' : 'Amount'}</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'الاستحقاق' : 'Due Date'}</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-3">{lang === 'ar' ? 'إجراءات' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((pm) => {
              const isOverdue = pm.status === 'Open' && pm.dueDate < referenceDate;
              const isDueToday = pm.status === 'Open' && pm.dueDate === referenceDate;
              return (
                <tr key={pm.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-3 font-mono text-xs font-bold text-slate-800">
                    {pm.pmNumber}
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="font-semibold text-slate-900">{pm.accountName}</div>
                    {pm.notes && (
                      <div className="text-xs text-slate-400">{pm.notes}</div>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-xs text-slate-600">
                    {pm.department}
                  </td>
                  <td className="py-3.5 px-3 font-bold tabular-nums">
                    {formatSar(pm.amount, lang)}
                  </td>
                  <td className="py-3.5 px-3 text-xs tabular-nums">
                    <span
                      className={
                        isOverdue
                          ? 'text-rose-700 font-bold'
                          : isDueToday
                          ? 'text-amber-700 font-bold'
                          : 'text-slate-600'
                      }
                    >
                      {pm.dueDate}
                      {isOverdue
                        ? lang === 'ar'
                          ? ' (متأخر)'
                          : ' (Overdue)'
                        : isDueToday
                        ? lang === 'ar'
                          ? ' (اليوم)'
                          : ' (Today)'
                        : ''}
                    </span>
                  </td>
                  <td className="py-3.5 px-3">
                    <select
                      value={pm.status}
                      onChange={(e) =>
                        onUpdateFolio(pm.id, {
                          status: e.target.value as PmFolioStatus,
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                    >
                      <option value="Open">{lang === 'ar' ? 'مفتوحة' : 'Open'}</option>
                      <option value="Paid">{lang === 'ar' ? 'مدفوعة' : 'Paid'}</option>
                      <option value="Closed">{lang === 'ar' ? 'مغلقة' : 'Closed'}</option>
                    </select>
                  </td>
                  <td className="py-3.5 px-3">
                    <div className="flex items-center gap-1.5">
                      {pm.status !== 'Closed' && (
                        <button
                          type="button"
                          onClick={() => onUpdateFolio(pm.id, { status: 'Closed' })}
                          title="إغلاق سريع"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteFolio(pm.id)}
                        title="حذف"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
