import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppDatabase,
  ComprehensiveReportData,
  Language,
  SystemSettings,
} from '../types/system.ts';
import { formatSar } from '../utils/calculations.ts';
import {
  downloadExcelFile,
  uploadReportPdfApi,
} from '../api/client.ts';

interface OperaReportsSuiteProps {
  db: AppDatabase;
  reportTab: 'matrix' | 'packages' | 'honeymoon' | 'revenue_loss' | 'comprehensive';
  lang: Language;
  onSaveSettings: (patch: Partial<SystemSettings>) => Promise<void>;
  onSaveReport: (
    reportType: 'matrix' | 'honeymoonMatrix' | 'journal' | 'cancelled' | 'comprehensive',
    data: unknown
  ) => Promise<void>;
}

export function OperaReportsSuite({
  db,
  reportTab,
  lang,
  onSaveSettings,
  onSaveReport,
}: OperaReportsSuiteProps) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [matrixFilter, setMatrixFilter] = useState('');
  const [journalCategoryFilter, setJournalCategoryFilter] = useState<
    'all' | 'Room Package' | 'Upselling' | 'Other'
  >('all');
  const [newHoneymoonKw, setNewHoneymoonKw] = useState('');

  // Comprehensive direct edit mode
  const [editMode, setEditMode] = useState(false);
  const [compDraft, setCompDraft] = useState<ComprehensiveReportData>(
    db.comprehensiveReport
  );

  useEffect(() => {
    if (!editMode) {
      setCompDraft(db.comprehensiveReport);
    }
  }, [db.comprehensiveReport, editMode]);

  const handleUpload = async (
    endpoint: 'matrix' | 'journal' | 'cancelled',
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'main' | 'honeymoon' = 'main'
  ) => {
    const file = e.target.files?.[0];
    // Reset input value so re-uploading the same file triggers onChange
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setUploadError('');
    setUploadSuccess('');
    try {
      const res = await uploadReportPdfApi(endpoint, file, target, {
        matrixReport: db.matrixReport,
        journalReport: db.journalReport,
        cancelledReport: db.cancelledReport,
        honeymoonKeywords: db.settings.honeymoonKeywords,
      });

      const reportType =
        endpoint === 'matrix'
          ? target === 'honeymoon'
            ? 'honeymoonMatrix'
            : 'matrix'
          : endpoint;

      await onSaveReport(reportType, res.report);
      if (res.comprehensiveReport) {
        await onSaveReport('comprehensive', res.comprehensiveReport);
        setCompDraft(res.comprehensiveReport);
      }

      let details = '';
      if (endpoint === 'matrix') {
        const rep = res.report as AppDatabase['matrixReport'];
        details =
          lang === 'ar'
            ? `تم فحص الملف "${file.name}" بنجاح: ${rep.rows.length} صفاً تفصيلياً، ${rep.totalNights} ليلة، إجمالي الإيراد ${formatSar(rep.totalRevenue, lang)} وتم عكسه على الجداول والتقرير الشامل.`
            : `Inspected "${file.name}": ${rep.rows.length} rows, ${rep.totalNights} nights, total ${formatSar(rep.totalRevenue, lang)} reflected across tables.`;
      } else if (endpoint === 'journal') {
        const rep = res.report as AppDatabase['journalReport'];
        details =
          lang === 'ar'
            ? `تم فحص الملف "${file.name}" بنجاح: ${rep.entries.length} قيداً، Room Package (${formatSar(rep.roomPackageTotal, lang)})، Upselling (${formatSar(rep.upsellingTotal, lang)}) وتم عكسه على الجداول.`
            : `Inspected "${file.name}": ${rep.entries.length} entries, Room Package ${formatSar(rep.roomPackageTotal, lang)}, Upselling ${formatSar(rep.upsellingTotal, lang)}.`;
      } else {
        const rep = res.report as AppDatabase['cancelledReport'];
        details =
          lang === 'ar'
            ? `تم فحص الملف "${file.name}" بنجاح: ${rep.rows.length} حجزاً ملغى (${rep.grandTotalNights} ليلة)، إجمالي الخسارة ${formatSar(rep.grandTotalLoss, lang)} وتم عكسه على التقرير الشامل.`
            : `Inspected "${file.name}": ${rep.rows.length} cancelled bookings, total loss ${formatSar(rep.grandTotalLoss, lang)}.`;
      }
      setUploadSuccess(details);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'فشل فحص وتحليل ملف PDF.'
      );
    } finally {
      setUploading(false);
    }
  };

  // Filtered Matrix rows
  const filteredMatrixRows = useMemo(() => {
    const q = matrixFilter.trim().toLowerCase();
    if (!q) return db.matrixReport.rows;
    return db.matrixReport.rows.filter(
      (r) =>
        r.rateCode.toLowerCase().includes(q) ||
        r.fullName.toLowerCase().includes(q) ||
        r.roomCategoryLabel.toLowerCase().includes(q)
    );
  }, [db.matrixReport.rows, matrixFilter]);

  // Honeymoon rows extracted from dedicated honeymoonMatrix or main matrix
  const honeymoonSource = db.honeymoonMatrixReport || db.matrixReport;
  const honeymoonRows = useMemo(() => {
    const kws = db.settings.honeymoonKeywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
    return honeymoonSource.rows.filter((r) =>
      kws.some((kw) => `${r.rateCode} ${r.roomCategoryLabel}`.toLowerCase().includes(kw))
    );
  }, [honeymoonSource.rows, db.settings.honeymoonKeywords]);

  const honeymoonTotals = useMemo(
    () => ({
      nights: honeymoonRows.reduce((s, r) => s + r.nights, 0),
      revenue: honeymoonRows.reduce((s, r) => s + r.revenue, 0),
    }),
    [honeymoonRows]
  );

  // Filtered Journal rows
  const filteredJournal = useMemo(() => {
    if (journalCategoryFilter === 'all') return db.journalReport.entries;
    return db.journalReport.entries.filter(
      (e) => e.category === journalCategoryFilter
    );
  }, [db.journalReport.entries, journalCategoryFilter]);

  const handleAddHoneymoonKeyword = async () => {
    const kw = newHoneymoonKw.trim();
    if (!kw) return;
    if (db.settings.honeymoonKeywords.includes(kw)) return;
    await onSaveSettings({
      honeymoonKeywords: [...db.settings.honeymoonKeywords, kw],
    });
    setNewHoneymoonKw('');
  };

  const handleRemoveHoneymoonKeyword = async (kw: string) => {
    await onSaveSettings({
      honeymoonKeywords: db.settings.honeymoonKeywords.filter((k) => k !== kw),
    });
  };

  const handleSyncComprehensive = async () => {
    const res = await fetch('/api/reports/comprehensive/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        matrixReport: db.matrixReport,
        journalReport: db.journalReport,
        cancelledReport: db.cancelledReport,
        honeymoonKeywords: db.settings.honeymoonKeywords,
      }),
    });
    const data = await res.json();
    const synced = (data.comprehensiveReport || db.comprehensiveReport) as ComprehensiveReportData;
    await onSaveReport('comprehensive', synced);
    setCompDraft(synced);
    setUploadSuccess(
      lang === 'ar'
        ? 'تمت مزامنة التقرير الشامل من تقارير Matrix وJournal وRevenue Loss.'
        : 'Synchronized Comprehensive Report from OPERA sources.'
    );
  };

  const handleSaveComprehensive = async () => {
    const updated: ComprehensiveReportData = {
      ...compDraft,
      lastSyncedAt: new Date().toISOString(),
    };
    await onSaveReport('comprehensive', updated);
    setEditMode(false);
    setUploadSuccess(
      lang === 'ar' ? 'تم حفظ التعديلات المباشرة.' : 'Direct edits saved.'
    );
  };

  const activeComp = editMode ? compDraft : db.comprehensiveReport;

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      {uploadError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}
      {uploadSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
          <span>{uploadSuccess}</span>
        </div>
      )}

      {/* 1. MATRIX REPORT TAB */}
      {reportTab === 'matrix' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-2xl font-bold">
                {lang === 'ar'
                  ? 'تفاصيل الإيراد — OPERA Matrix PDF'
                  : 'Revenue Details — OPERA Matrix'}
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {db.matrixReport.fileName} · {db.matrixReport.totalNights}{' '}
                {lang === 'ar' ? 'ليلة' : 'nights'} ·{' '}
                {formatSar(db.matrixReport.totalRevenue, lang)} · ADR:{' '}
                {formatSar(db.matrixReport.adr, lang)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href="/api/reports/matrix/sample-pdf"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'نموذج Matrix PDF' : 'Sample PDF'}</span>
              </a>

              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4AB8E8] hover:bg-[#3aa9da] text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? '...' : lang === 'ar' ? 'رفع Matrix PDF' : 'Upload PDF'}</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => handleUpload('matrix', e, 'main')}
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  downloadExcelFile('/api/export/matrix', 'Commercial_Ops_Matrix.xlsx', {
                    matrixReport: db.matrixReport,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Market Segments Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {db.matrixReport.marketSegments.map((seg) => (
              <div
                key={seg.segment}
                className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-1"
              >
                <div className="text-xs font-semibold text-slate-600">{seg.segment}</div>
                <div className="font-display text-lg font-bold tabular-nums">
                  {formatSar(seg.revenue, lang)}
                </div>
                <div className="text-xs text-slate-500 tabular-nums">
                  {seg.nights} {lang === 'ar' ? 'ليلة' : 'nights'} · ADR:{' '}
                  {formatSar(seg.adr, lang)}
                </div>
              </div>
            ))}
          </div>

          <input
            type="text"
            value={matrixFilter}
            onChange={(e) => setMatrixFilter(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'تصفية حسب Rate Code أو اسم الضيف أو فئة الغرفة...'
                : 'Filter by Rate Code, Guest Name, or Room Category...'
            }
            className="w-full max-w-md px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-3">RATE_CODE</th>
                  <th className="py-2.5 px-3">ARRIVAL</th>
                  <th className="py-2.5 px-3">DEPARTURE</th>
                  <th className="py-2.5 px-3">FULL_NAME</th>
                  <th className="py-2.5 px-3">ROOM_CATEGORY_LABEL</th>
                  <th className="py-2.5 px-3">NIGHTS</th>
                  <th className="py-2.5 px-3">REVENUE</th>
                  <th className="py-2.5 px-3">ADR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredMatrixRows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-mono text-xs font-semibold">
                      {row.rateCode}
                    </td>
                    <td className="py-2.5 px-3 text-xs">{row.arrival}</td>
                    <td className="py-2.5 px-3 text-xs">{row.departure}</td>
                    <td className="py-2.5 px-3 font-medium">{row.fullName}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {row.roomCategoryLabel}
                    </td>
                    <td className="py-2.5 px-3">{row.nights}</td>
                    <td className="py-2.5 px-3 font-semibold">
                      {formatSar(row.revenue, lang)}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {formatSar(row.adr, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. HONEYMOON PACKAGE (MATRIX) TAB */}
      {reportTab === 'honeymoon' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Honeymoon Package — Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {honeymoonTotals.nights} {lang === 'ar' ? 'ليلة' : 'nights'} ·{' '}
                {lang === 'ar' ? 'الإجمالي:' : 'Total:'}{' '}
                {formatSar(honeymoonTotals.revenue, lang)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#A598E2] hover:bg-[#9384d8] text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'رفع Matrix مخصص' : 'Upload Honeymoon Matrix'}
                </span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => handleUpload('matrix', e, 'honeymoon')}
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  downloadExcelFile(
                    '/api/export/matrix?scope=honeymoon',
                    'Commercial_Ops_Honeymoon_Matrix.xlsx',
                    { rows: honeymoonRows }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          {/* Custom Keywords / Codes Manager */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
            <div className="text-xs font-semibold text-slate-600">
              {lang === 'ar'
                ? 'أكواد وكلمات البحث المستخرجة تلقائياً من Matrix:'
                : 'Active Honeymoon Rate Codes & Keywords:'}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {db.settings.honeymoonKeywords.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => handleRemoveHoneymoonKeyword(kw)}
                  title="حذف الكلمة"
                  className="px-3 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800 hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                >
                  {kw} ×
                </button>
              ))}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newHoneymoonKw}
                  onChange={(e) => setNewHoneymoonKw(e.target.value)}
                  placeholder={lang === 'ar' ? 'أضف كود مخصص...' : 'Add code...'}
                  className="px-3 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddHoneymoonKeyword}
                  className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-medium cursor-pointer"
                >
                  {lang === 'ar' ? 'إضافة' : 'Add'}
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-3">RATE_CODE</th>
                  <th className="py-2.5 px-3">ARRIVAL</th>
                  <th className="py-2.5 px-3">DEPARTURE</th>
                  <th className="py-2.5 px-3">FULL_NAME</th>
                  <th className="py-2.5 px-3">ROOM_CATEGORY_LABEL</th>
                  <th className="py-2.5 px-3">NIGHTS</th>
                  <th className="py-2.5 px-3">REVENUE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {honeymoonRows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-mono text-xs font-bold">
                      {r.rateCode}
                    </td>
                    <td className="py-2.5 px-3 text-xs">{r.arrival}</td>
                    <td className="py-2.5 px-3 text-xs">{r.departure}</td>
                    <td className="py-2.5 px-3 font-medium">{r.fullName}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {r.roomCategoryLabel}
                    </td>
                    <td className="py-2.5 px-3">{r.nights}</td>
                    <td className="py-2.5 px-3 font-bold">
                      {formatSar(r.revenue, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. JOURNAL BY TRANSACTION CODE (ROOM PACKAGES & UPSELLING) */}
      {reportTab === 'packages' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Room Packages & Upselling (Journal By Trn. Code)
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {db.journalReport.fileName} · Room Package:{' '}
                {formatSar(db.journalReport.roomPackageTotal, lang)} · Upselling:{' '}
                {formatSar(db.journalReport.upsellingTotal, lang)} · Net:{' '}
                {formatSar(db.journalReport.grandNetTotal, lang)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#46BE54] hover:bg-[#3aa947] text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'رفع Journal PDF' : 'Upload Journal PDF'}</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => handleUpload('journal', e)}
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  downloadExcelFile('/api/export/journal', 'Commercial_Ops_Journal.xlsx', {
                    journalReport: db.journalReport,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(
              [
                ['all', lang === 'ar' ? 'كافة القيود' : 'All Entries'],
                ['Room Package', 'Room Package (2008/2038/2068)'],
                ['Upselling', 'Upselling (1055/1013/1014)'],
                ['Other', 'Other'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setJournalCategoryFilter(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  journalCategoryFilter === k
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-2">Date / Time</th>
                  <th className="py-2.5 px-2">Room</th>
                  <th className="py-2.5 px-2">Name</th>
                  <th className="py-2.5 px-2">Trn. Code</th>
                  <th className="py-2.5 px-2">Description & Note</th>
                  <th className="py-2.5 px-2">Category</th>
                  <th className="py-2.5 px-2">Debit</th>
                  <th className="py-2.5 px-2">Credit</th>
                  <th className="py-2.5 px-2">Net (SAR)</th>
                  <th className="py-2.5 px-2">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {filteredJournal.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-2 text-xs whitespace-nowrap">
                      {e.date} {e.time}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-xs">{e.roomNo}</td>
                    <td className="py-2.5 px-2 font-medium">{e.name}</td>
                    <td className="py-2.5 px-2 font-mono text-xs font-bold">
                      {e.trnCode}
                    </td>
                    <td className="py-2.5 px-2">
                      <div>{e.description}</div>
                      {e.note && <div className="text-[11px] text-slate-400">{e.note}</div>}
                    </td>
                    <td className="py-2.5 px-2 text-xs font-medium">{e.category}</td>
                    <td className="py-2.5 px-2">{e.debit.toFixed(2)}</td>
                    <td className="py-2.5 px-2">{e.credit.toFixed(2)}</td>
                    <td
                      className={`py-2.5 px-2 font-bold ${
                        e.netAmount < 0 ? 'text-rose-700' : 'text-slate-900'
                      }`}
                    >
                      {e.netAmount.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-2 text-xs text-slate-500">{e.userName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. CANCELLED RESERVATIONS / REVENUE LOSS */}
      {reportTab === 'revenue_loss' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-2xl font-bold">
                Cancelled Reservations & Revenue Loss
              </h2>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {db.cancelledReport.fileName} · Grand Total Nights:{' '}
                {db.cancelledReport.grandTotalNights} · Revenue Loss:{' '}
                {formatSar(db.cancelledReport.grandTotalLoss, lang)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'رفع Cancelled PDF' : 'Upload Cancelled PDF'}
                </span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  className="hidden"
                  onChange={(e) => handleUpload('cancelled', e)}
                />
              </label>

              <button
                type="button"
                onClick={() =>
                  downloadExcelFile('/api/export/cancelled', 'Commercial_Ops_Revenue_Loss.xlsx', {
                    cancelledReport: db.cancelledReport,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Excel</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="py-2.5 px-3">Confirmation #</th>
                  <th className="py-2.5 px-3">Guest Name</th>
                  <th className="py-2.5 px-3">Rate Code</th>
                  <th className="py-2.5 px-3">Arrival → Departure</th>
                  <th className="py-2.5 px-3">Total Nights</th>
                  <th className="py-2.5 px-3">Cancellation Reason</th>
                  <th className="py-2.5 px-3">Revenue Loss</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {db.cancelledReport.rows.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 px-3 font-mono text-xs font-bold">
                      {r.confirmationNo}
                    </td>
                    <td className="py-2.5 px-3 font-medium">{r.guestName}</td>
                    <td className="py-2.5 px-3 font-mono text-xs">{r.rateCode}</td>
                    <td className="py-2.5 px-3 text-xs">
                      {r.arrival} → {r.departure}
                    </td>
                    <td className="py-2.5 px-3">{r.nights}</td>
                    <td className="py-2.5 px-3 text-xs text-slate-600">
                      {r.cancellationReason}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-rose-700">
                      {formatSar(r.revenueLoss, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. COMPREHENSIVE REPORT / UPSELLING 5-SECTION SHEET */}
      {reportTab === 'comprehensive' && (
        <div className="space-y-4 print-comprehensive-sheet">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200 no-print">
            <div>
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <h2 className="font-display text-2xl font-bold">
                  {lang === 'ar'
                    ? 'التقرير الشامل الموحّد (ورقة Upselling)'
                    : 'Comprehensive Executive Report (Upselling Sheet)'}
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {lang === 'ar' ? 'آخر مزامنة:' : 'Last Synced:'}{' '}
                {db.comprehensiveReport.lastSyncedAt.slice(0, 16).replace('T', ' ')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSyncComprehensive}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4AB8E8] hover:bg-[#3aa9da] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'مزامنة فورية' : 'Sync Reports'}</span>
              </button>

              {editMode ? (
                <button
                  type="button"
                  onClick={handleSaveComprehensive}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'حفظ التعديلات' : 'Save Edits'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setCompDraft(structuredClone(db.comprehensiveReport));
                    setEditMode(true);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {lang === 'ar' ? 'وضع التعديل المباشر' : 'Direct Edit Mode'}
                </button>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'طباعة (صفحة واحدة)' : 'Print 1 Page'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  downloadExcelFile(
                    '/api/export/comprehensive',
                    'Commercial_Ops_Upselling_Comprehensive.xlsx',
                    { comprehensiveReport: db.comprehensiveReport }
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#116085] hover:bg-[#0e506f] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {lang === 'ar' ? 'تصدير Excel (مطابق للنموذج)' : 'Export Excel (Formal)'}
                </span>
              </button>
            </div>
          </div>

          {/* Formal Sheet Preview mirroring exported 1-page Excel format */}
          <div dir="ltr" className="space-y-4 font-sans text-slate-900">
            <div className="text-center font-bold text-sm tracking-wide">Upselling</div>

            {/* Section 1: Upselling Packages */}
            <section className="space-y-1">
              {editMode && (
                <div className="flex justify-end no-print">
                  <button
                    type="button"
                    onClick={() =>
                      setCompDraft((d) => ({
                        ...d,
                        upsellingPackages: [
                          ...d.upsellingPackages,
                          {
                            id: `up-${Date.now()}`,
                            productDesc: 'Extra Bed',
                            guestName: 'Guest Name',
                            adults: 2,
                            arrival: db.settings.referenceDate,
                            nights: 1,
                            amount: 0,
                            packageTag: 'Extra Bed',
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs text-sky-700 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Row
                  </button>
                </div>
              )}
              <div className="overflow-x-auto border border-[#6BB6D6]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#116085] text-white font-bold text-center">
                      <th className="py-1.5 px-3 border border-[#6BB6D6] w-28">PRODUCT_DESC</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">ADULTS</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">ARRIVAL</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">Nights</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">Column1</th>
                      {editMode && <th className="py-1.5 px-2 no-print" />}
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {activeComp.upsellingPackages.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={idx % 2 === 1 ? 'bg-[#D9EEF7]' : 'bg-white'}
                      >
                        {idx === 0 && (
                          <td
                            rowSpan={Math.max(1, activeComp.upsellingPackages.length)}
                            className="bg-white border border-[#6BB6D6] font-bold text-center align-middle px-2"
                          >
                            Upselling Packages
                          </td>
                        )}
                        <td className="py-1 px-2.5 border border-[#6BB6D6]">
                          {editMode ? (
                            <input
                              value={row.guestName || row.productDesc}
                              onChange={(e) => {
                                const next = [...compDraft.upsellingPackages];
                                next[idx] = { ...row, guestName: e.target.value };
                                setCompDraft({ ...compDraft, upsellingPackages: next });
                              }}
                              className="w-full px-1.5 py-0.5 border border-slate-300 rounded bg-white"
                            />
                          ) : (
                            row.guestName || row.productDesc
                          )}
                        </td>
                        <td className="py-1 px-2.5 border border-[#6BB6D6] text-right">
                          {row.arrival}
                        </td>
                        <td className="py-1 px-2.5 border border-[#6BB6D6] text-right font-medium">
                          {editMode ? (
                            <input
                              type="number"
                              value={row.amount}
                              onChange={(e) => {
                                const next = [...compDraft.upsellingPackages];
                                next[idx] = { ...row, amount: Number(e.target.value) };
                                setCompDraft({ ...compDraft, upsellingPackages: next });
                              }}
                              className="w-24 px-1.5 py-0.5 border border-slate-300 rounded bg-white text-right"
                            />
                          ) : (
                            row.amount.toFixed(2)
                          )}
                        </td>
                        <td className="py-1 px-2.5 border border-[#6BB6D6]">
                          {row.packageTag || row.productDesc}
                        </td>
                        {editMode && (
                          <td className="py-1 px-2 border border-[#6BB6D6] text-center no-print">
                            <button
                              type="button"
                              onClick={() =>
                                setCompDraft({
                                  ...compDraft,
                                  upsellingPackages: compDraft.upsellingPackages.filter(
                                    (x) => x.id !== row.id
                                  ),
                                })
                              }
                              className="text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                    <tr className="bg-white font-bold">
                      <td colSpan={2} />
                      <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-center">
                        Total amount =
                      </td>
                      <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-right">
                        SAR{' '}
                        {activeComp.upsellingPackages
                          .reduce((s, r) => s + r.amount, 0)
                          .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td />
                      {editMode && <td className="no-print" />}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 2: Upsell Executive Suite */}
            <section className="overflow-x-auto border border-[#6BB6D6]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#116085] text-white font-bold text-center">
                    <th className="py-1.5 px-3 border border-[#6BB6D6] w-28">PRODUCT_DESC</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">ARRIVAL</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">DEPARTURE</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">Quantity</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">Amount</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {activeComp.upsellExecutiveSuite.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={idx % 2 === 1 ? 'bg-[#D9EEF7]' : 'bg-white'}
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={Math.max(1, activeComp.upsellExecutiveSuite.length)}
                          className="bg-white border border-[#6BB6D6] font-bold text-center align-middle px-2"
                        >
                          Upsell Executive Suite
                        </td>
                      )}
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.arrival}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.departure !== row.arrival ? row.departure : row.productDesc}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.quantity}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-right font-medium">
                        {editMode ? (
                          <input
                            type="number"
                            value={row.amount}
                            onChange={(e) => {
                              const next = [...compDraft.upsellExecutiveSuite];
                              next[idx] = { ...row, amount: Number(e.target.value) };
                              setCompDraft({ ...compDraft, upsellExecutiveSuite: next });
                            }}
                            className="w-24 px-1.5 py-0.5 border border-slate-300 rounded bg-white text-right"
                          />
                        ) : (
                          row.amount.toFixed(2)
                        )}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-white font-bold">
                    <td colSpan={2} />
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-center">
                      {activeComp.upsellExecutiveSuite.reduce((s, r) => s + r.quantity, 0)} nights
                    </td>
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-center">
                      Total amount =
                    </td>
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-right">
                      SAR{' '}
                      {activeComp.upsellExecutiveSuite
                        .reduce((s, r) => s + r.amount, 0)
                        .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Section 3: Stay and Dine */}
            <section className="overflow-x-auto border border-[#6BB6D6]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#116085] text-white font-bold text-center">
                    <th className="py-1.5 px-3 border border-[#6BB6D6] w-28">RATE_CODE</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">ARRIVAL</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">DEPARTURE</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">FULL_NAME</th>
                    <th className="py-1.5 px-3 border border-[#6BB6D6]">ROOM_CATEGORY_LABEL</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {activeComp.stayAndDine.map((row, idx) => (
                    <tr
                      key={row.id}
                      className={idx % 2 === 1 ? 'bg-[#D9EEF7]' : 'bg-white'}
                    >
                      {idx === 0 && (
                        <td
                          rowSpan={Math.max(1, activeComp.stayAndDine.length)}
                          className="bg-white border border-[#6BB6D6] font-bold text-center align-middle px-2"
                        >
                          Stay and Dine
                        </td>
                      )}
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.arrival}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.departure}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.fullName}
                      </td>
                      <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                        {row.roomCategoryLabel}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-white font-bold">
                    <td colSpan={2} />
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900">
                      {activeComp.stayAndDine.reduce((s, r) => s + r.nights, 0)} nights
                    </td>
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-center">
                      Total =
                    </td>
                    <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-right">
                      SAR{' '}
                      {activeComp.stayAndDine
                        .reduce((s, r) => s + r.amount, 0)
                        .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* Section 4: Honeymooners Offer */}
            <section className="space-y-1">
              <div className="text-center font-bold text-xs">Honeymooners Offer</div>
              <div className="overflow-x-auto border border-[#6BB6D6]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#116085] text-white font-bold text-center">
                      <th className="py-1.5 px-3 border border-[#6BB6D6] w-28">RATE_CODE</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">ARRIVAL</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">DEPARTURE</th>
                      <th className="py-1.5 px-3 border border-[#6BB6D6]">FULL_NAME</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {activeComp.honeymoonersOffer.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={idx % 2 === 1 ? 'bg-[#D9EEF7]' : 'bg-white'}
                      >
                        {idx === 0 && (
                          <td
                            rowSpan={Math.max(1, activeComp.honeymoonersOffer.length)}
                            className="bg-white border border-[#6BB6D6] font-bold text-center align-middle px-2"
                          >
                            {row.rateCode || 'Tow nights'}
                          </td>
                        )}
                        <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                          {row.arrival}
                        </td>
                        <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                          {row.departure}
                        </td>
                        <td className="py-1 px-2.5 border border-[#6BB6D6] text-center">
                          {row.fullName}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-white font-bold">
                      <td />
                      <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900">
                        {activeComp.honeymoonersOffer.reduce((s, r) => s + r.nights, 0)} nights
                      </td>
                      <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-center">
                        Total =
                      </td>
                      <td className="py-1.5 px-2.5 border-t border-b-2 border-slate-900 text-right">
                        SAR{' '}
                        {activeComp.honeymoonersOffer
                          .reduce((s, r) => s + r.amount, 0)
                          .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            {/* Section 5: Reservation Cancellations */}
            <section className="max-w-sm overflow-x-auto border border-[#6BB6D6]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#116085] text-white font-bold text-center">
                    <th colSpan={2} className="py-1.5 px-3 border border-[#6BB6D6]">
                      Reservation Cancellations
                    </th>
                  </tr>
                </thead>
                <tbody className="tabular-nums bg-white font-bold">
                  <tr>
                    <td className="py-1.5 px-3 border border-slate-900 text-center">
                      Revenue Loss
                    </td>
                    <td className="py-1.5 px-3 border border-slate-900 text-right">
                      {editMode ? (
                        <input
                          type="number"
                          value={compDraft.reservationCancellations.revenueLoss}
                          onChange={(e) =>
                            setCompDraft({
                              ...compDraft,
                              reservationCancellations: {
                                ...compDraft.reservationCancellations,
                                revenueLoss: Number(e.target.value),
                              },
                            })
                          }
                          className="w-32 px-2 py-0.5 border border-slate-300 rounded text-right"
                        />
                      ) : (
                        `SAR ${activeComp.reservationCancellations.revenueLoss.toLocaleString('en-US', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}`
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
