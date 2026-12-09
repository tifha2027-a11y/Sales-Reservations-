import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Download,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Language,
  Opportunity,
  OpportunityCategory,
  OpportunityStatus,
  SystemSettings,
} from '../types/system.ts';
import { formatSar } from '../utils/calculations.ts';
import { downloadExcelFile } from '../api/client.ts';

interface OpportunitiesRegistryProps {
  opportunities: Opportunity[];
  settings: SystemSettings;
  lang: Language;
  portalDepartment: 'Reservations' | 'Sales';
  onUpdateOpportunity: (id: string, patch: Partial<Opportunity>) => Promise<void>;
  onTransferToSales: (
    id: string,
    payload: { sentBy: string; fromDepartment: 'Reservations' | 'Sales'; notes: string }
  ) => Promise<void>;
  onAcceptTransfer: (id: string, acceptedBy: string) => Promise<void>;
}

export function OpportunitiesRegistry({
  opportunities,
  settings,
  lang,
  portalDepartment,
  onUpdateOpportunity,
  onTransferToSales,
  onAcceptTransfer,
}: OpportunitiesRegistryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OpportunityStatus>('all');
  const [agentFilter, setAgentFilter] = useState('all');
  const [sourceFilter, setSourceFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | OpportunityCategory>('all');
  const [transferredOnly, setTransferredOnly] = useState(false);
  const [showDeleted, setShowDeleted] = useState(false);

  // Modals for OPERA confirmation & Transfer to Sales
  const [operaModal, setOperaModal] = useState<{
    opp: Opportunity;
    targetStatus: OpportunityStatus;
  } | null>(null);
  const [operaInput, setOperaInput] = useState('');
  const [operaError, setOperaError] = useState('');

  const [transferModal, setTransferModal] = useState<Opportunity | null>(null);
  const [sentBy, setSentBy] = useState(settings.reservationsStaff[0] || '');
  const [transferNotes, setTransferNotes] = useState('');

  const allAgents = useMemo(
    () => Array.from(new Set([...settings.reservationsStaff, ...settings.salesStaff])),
    [settings]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (Boolean(o.deleted) !== showDeleted) return false;
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (agentFilter !== 'all' && o.assignedAgent !== agentFilter) return false;
      if (sourceFilter !== 'all' && o.source !== sourceFilter) return false;
      if (categoryFilter !== 'all' && o.category !== categoryFilter) return false;
      if (transferredOnly && o.status !== 'Sent to Sales' && !o.transferInfo) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.clientName.toLowerCase().includes(q) ||
        o.companyName.toLowerCase().includes(q) ||
        o.phone.includes(q) ||
        o.operaConfirmationNo.toLowerCase().includes(q)
      );
    });
  }, [
    opportunities,
    showDeleted,
    statusFilter,
    agentFilter,
    sourceFilter,
    categoryFilter,
    transferredOnly,
    searchQuery,
  ]);

  const handleStatusChange = async (opp: Opportunity, nextStatus: OpportunityStatus) => {
    if (nextStatus === 'Sent to Sales') {
      setTransferModal(opp);
      setSentBy(opp.assignedAgent || settings.reservationsStaff[0] || '');
      setTransferNotes('');
      return;
    }

    const needsOpera =
      nextStatus === 'Confirmed' ||
      (nextStatus === 'Awaiting Arrival' && !opp.payOnArrival);

    if (needsOpera && !opp.operaConfirmationNo.trim()) {
      setOperaInput('');
      setOperaError('');
      setOperaModal({ opp, targetStatus: nextStatus });
      return;
    }

    await onUpdateOpportunity(opp.id, { status: nextStatus });
  };

  const handleConfirmOperaModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!operaModal) return;
    if (!operaInput.trim()) {
      setOperaError(
        lang === 'ar'
          ? 'يرجى إدخال رقم تأكيد OPERA صالح.'
          : 'A valid OPERA confirmation number is required.'
      );
      return;
    }
    try {
      await onUpdateOpportunity(operaModal.opp.id, {
        status: operaModal.targetStatus,
        operaConfirmationNo: operaInput.trim(),
      });
      setOperaModal(null);
    } catch (err) {
      setOperaError(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleConfirmTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModal) return;
    await onTransferToSales(transferModal.id, {
      sentBy,
      fromDepartment: portalDepartment,
      notes: transferNotes,
    });
    setTransferModal(null);
  };

  const totalFilteredValue = useMemo(
    () => filtered.reduce((s, o) => s + o.totalAmount, 0),
    [filtered]
  );

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <h2 className="font-display text-2xl font-bold">
            {lang === 'ar' ? 'سجل الفرص والحجوزات' : 'Opportunities Lifecycle Log'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 tabular-nums">
            {filtered.length} {lang === 'ar' ? 'فرصة مطابقة' : 'matching records'} ·{' '}
            {formatSar(totalFilteredValue, lang)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDeleted((d) => !d)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
              showDeleted
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {showDeleted
              ? lang === 'ar'
                ? 'عرض السجلات النشطة'
                : 'Show Active'
              : lang === 'ar'
              ? 'المحذوفات / الاستعادة'
              : 'Deleted / Restore'}
          </button>

          <button
            type="button"
            onClick={() =>
              downloadExcelFile(
                '/api/export/opportunities',
                `Commercial_Ops_Opportunities_${settings.referenceDate}.xlsx`,
                { opportunities: filtered }
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'تصدير Excel المطابق' : 'Export Filtered Excel'}</span>
          </button>
        </div>
      </div>

      {/* Filters Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'بحث برقم ICT أو العميل أو الجوال أو OPERA...'
                : 'Search ICT ID, guest, phone, OPERA #...'
            }
            className="w-full pr-10 pl-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OpportunityStatus)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
        >
          <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
          {(Object.keys(settings.statusLabels) as OpportunityStatus[]).map((st) => (
            <option key={st} value={st}>
              {settings.statusLabels[st][lang]}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'all' | OpportunityCategory)
          }
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
        >
          <option value="all">{lang === 'ar' ? 'كل الفئات' : 'All Categories'}</option>
          <option value="Rooms">Rooms</option>
          <option value="Suites">Suites</option>
          <option value="Meetings & Events">Meetings & Events</option>
          <option value="Packages / Groups">Packages / Groups</option>
        </select>

        <select
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
        >
          <option value="all">{lang === 'ar' ? 'كل الموظفين' : 'All Agents'}</option>
          {allAgents.map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs"
          >
            <option value="all">{lang === 'ar' ? 'كل المصادر' : 'All Sources'}</option>
            {settings.bookingSources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setTransferredOnly((v) => !v)}
            title="الفرص المحولة للمبيعات فقط"
            className={`px-2.5 py-2 rounded-xl border text-xs cursor-pointer ${
              transferredOnly
                ? 'bg-sky-600 text-white border-sky-600'
                : 'bg-slate-50 text-slate-600 border-slate-200'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-right border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
              <th className="py-3 px-2.5">ID</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'العميل والجهة' : 'Client'}</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'الفئة والغرفة' : 'Category'}</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'الإقامة' : 'Stay'}</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'الإجمالي / ADR' : 'Total / ADR'}</th>
              <th className="py-3 px-2.5">OPERA #</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'الحالة' : 'Status'}</th>
              <th className="py-3 px-2.5">{lang === 'ar' ? 'إجراء' : 'Actions'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((opp) => (
              <tr key={opp.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-3 px-2.5 font-mono text-xs font-semibold text-slate-700 whitespace-nowrap">
                  {opp.id}
                </td>
                <td className="py-3 px-2.5">
                  <div className="font-semibold text-slate-900">{opp.clientName}</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {opp.companyName} · {opp.assignedAgent}
                  </div>
                </td>
                <td className="py-3 px-2.5">
                  <div className="text-slate-800">{opp.roomTypeOrHall}</div>
                  <div className="text-xs text-slate-500">
                    {opp.category} · {opp.packageName}
                  </div>
                </td>
                <td className="py-3 px-2.5 text-xs tabular-nums whitespace-nowrap text-slate-600">
                  <div>
                    {opp.arrivalDate} → {opp.departureDate}
                  </div>
                  <div className="text-slate-400">
                    {opp.nights}L · {opp.roomNights} RN
                  </div>
                </td>
                <td className="py-3 px-2.5 tabular-nums whitespace-nowrap">
                  <div className="font-bold text-slate-900">
                    {formatSar(opp.totalAmount, lang)}
                  </div>
                  <div className="text-xs text-slate-500">
                    ADR: {formatSar(opp.adr, lang)}
                  </div>
                </td>
                <td className="py-3 px-2.5 font-mono text-xs tabular-nums text-slate-700">
                  {opp.operaConfirmationNo || '-'}
                </td>
                <td className="py-3 px-2.5">
                  <select
                    value={opp.status}
                    onChange={(e) =>
                      handleStatusChange(opp, e.target.value as OpportunityStatus)
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                  >
                    {(Object.keys(settings.statusLabels) as OpportunityStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {settings.statusLabels[st][lang]}
                        </option>
                      )
                    )}
                  </select>
                  {opp.status === 'Sent to Sales' && opp.transferInfo && (
                    <div className="text-[11px] mt-1 text-sky-700">
                      {opp.transferInfo.salesAccepted
                        ? `✓ ${opp.transferInfo.acceptedBy}`
                        : lang === 'ar'
                        ? 'بانتظار استلام المبيعات'
                        : 'Awaiting Sales Accept'}
                    </div>
                  )}
                </td>
                <td className="py-3 px-2.5">
                  <div className="flex items-center gap-1">
                    {opp.status === 'Sent to Sales' &&
                      !opp.transferInfo?.salesAccepted && (
                        <button
                          type="button"
                          onClick={() =>
                            onAcceptTransfer(
                              opp.id,
                              settings.salesStaff[0] || 'خالد المنصور'
                            )
                          }
                          title="تأكيد استلام المبيعات"
                          className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                    {opp.deleted ? (
                      <button
                        type="button"
                        onClick={() => onUpdateOpportunity(opp.id, { deleted: false })}
                        title="استعادة"
                        className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onUpdateOpportunity(opp.id, { deleted: true })}
                        title="حذف"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* OPERA Confirmation Number Validation Modal */}
      {operaModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-base">
                {lang === 'ar'
                  ? `رقم تأكيد OPERA مطلوب (${operaModal.opp.id})`
                  : `OPERA Confirmation Required (${operaModal.opp.id})`}
              </h3>
              <button
                type="button"
                onClick={() => setOperaModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmOperaModal} className="space-y-4">
              <p className="text-xs text-slate-600">
                {lang === 'ar'
                  ? `التحويل إلى ${operaModal.targetStatus} يتطلب رقم تأكيد OPERA صالح.`
                  : `Transitioning to ${operaModal.targetStatus} requires a valid OPERA confirmation number.`}
              </p>
              <input
                type="text"
                required
                value={operaInput}
                onChange={(e) => setOperaInput(e.target.value)}
                placeholder="4829XXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
              />
              {operaError && <p className="text-xs text-rose-600">{operaError}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOperaModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'تأكيد وحفظ' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer to Sales Modal */}
      {transferModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-bold text-base">
                {lang === 'ar'
                  ? `تحويل الفرصة إلى المبيعات (${transferModal.id})`
                  : `Transfer to Sales (${transferModal.id})`}
              </h3>
              <button
                type="button"
                onClick={() => setTransferModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmTransfer} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'اسم الموظف المرسل' : 'Sending Staff Name'}
                </label>
                <select
                  value={sentBy}
                  onChange={(e) => setSentBy(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {[...settings.reservationsStaff, ...settings.salesStaff].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'ملاحظات التحويل لقسم المبيعات' : 'Transfer Notes'}
                </label>
                <textarea
                  rows={3}
                  value={transferNotes}
                  onChange={(e) => setTransferNotes(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'متطلبات القاعة أو العرض الخاص المطلوب متابعته...'
                      : 'Client requirements or package details...'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTransferModal(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'إرسال لقسم المبيعات' : 'Send to Sales'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
