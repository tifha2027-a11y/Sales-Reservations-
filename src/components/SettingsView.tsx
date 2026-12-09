import { useState } from 'react';
import { Download, RotateCcw, Save, Settings } from 'lucide-react';
import type { Language, OpportunityStatus, SystemSettings } from '../types/system.ts';
import { downloadExcelFile } from '../api/client.ts';

interface SettingsViewProps {
  settings: SystemSettings;
  lang: Language;
  onSaveSettings: (next: Partial<SystemSettings>) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onExportBackup?: () => Promise<void> | void;
}

function splitLines(raw: string): string[] {
  return raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function SettingsView({
  settings,
  lang,
  onSaveSettings,
  onResetDefaults,
  onExportBackup,
}: SettingsViewProps) {
  const [draft, setDraft] = useState<SystemSettings>(() => structuredClone(settings));
  const [resStaffText, setResStaffText] = useState(
    settings.reservationsStaff.join('\n')
  );
  const [salesStaffText, setSalesStaffText] = useState(
    settings.salesStaff.join('\n')
  );
  const [roomTypesText, setRoomTypesText] = useState(
    settings.roomTypes.join('\n')
  );
  const [hallsText, setHallsText] = useState(settings.meetingHalls.join('\n'));
  const [packagesText, setPackagesText] = useState(settings.packages.join('\n'));
  const [sourcesText, setSourcesText] = useState(
    settings.bookingSources.join('\n')
  );
  const [honeymoonText, setHoneymoonText] = useState(
    settings.honeymoonKeywords.join('\n')
  );

  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErrMsg('');
    try {
      await onSaveSettings({
        ...draft,
        reservationsStaff: splitLines(resStaffText),
        salesStaff: splitLines(salesStaffText),
        roomTypes: splitLines(roomTypesText),
        meetingHalls: splitLines(hallsText),
        packages: splitLines(packagesText),
        bookingSources: splitLines(sourcesText),
        honeymoonKeywords: splitLines(honeymoonText),
      });
      setMsg(
        lang === 'ar'
          ? 'تم حفظ كافة الإعدادات والقوائم بنجاح.'
          : 'All settings saved successfully.'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Save failed');
    }
  };

  return (
    <div className="rounded-[28px] bg-white/95 backdrop-blur-md border border-white/70 p-6 sm:p-8 shadow-xl text-slate-900 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-slate-700" />
          <div>
            <h2 className="font-display text-2xl font-bold">
              {lang === 'ar'
                ? 'إعدادات المنظومة والقوائم والنسخ الاحتياطي'
                : 'System Settings, Lists & Backup'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ar'
                ? 'التاريخ المرجعي، الضرائب، الموظفون، القوائم المنسدلة، والنسخ الاحتياطي Excel'
                : 'Reference date, taxes, staff lists, dropdowns, and Excel backup'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onExportBackup
                ? onExportBackup()
                : downloadExcelFile(
                    '/api/export/backup',
                    `Commercial_Ops_Full_Backup_${settings.referenceDate}.xlsx`
                  )
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'نسخة احتياطية Excel' : 'Full Excel Backup'}</span>
          </button>

          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{lang === 'ar' ? 'استعادة البيانات الافتراضية' : 'Reset Defaults'}</span>
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {errMsg}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Core Rules & Profile */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar'
                ? 'التاريخ المرجعي (>= 2026-11-01)'
                : 'Reference Date (>= 2026-11-01)'}
            </label>
            <input
              type="date"
              min="2026-11-01"
              value={draft.referenceDate}
              onChange={(e) =>
                setDraft({ ...draft, referenceDate: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'ضريبة القيمة المضافة VAT (%)' : 'VAT (%)'}
            </label>
            <input
              type="number"
              step="0.5"
              value={draft.vatRate}
              onChange={(e) =>
                setDraft({ ...draft, vatRate: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'رسوم البلدية (%)' : 'Municipality Fee (%)'}
            </label>
            <input
              type="number"
              step="0.5"
              value={draft.municipalityRate}
              onChange={(e) =>
                setDraft({ ...draft, municipalityRate: Number(e.target.value) })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'الهدف اليومي (ر.س)' : 'Daily Revenue Target (SAR)'}
            </label>
            <input
              type="number"
              step="500"
              value={draft.hotelProfile.dailyTarget}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  hotelProfile: {
                    ...draft.hotelProfile,
                    dailyTarget: Number(e.target.value),
                  },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.applyMunicipalityOnMeetings}
              onChange={(e) =>
                setDraft({ ...draft, applyMunicipalityOnMeetings: e.target.checked })
              }
              className="w-4 h-4 accent-slate-900"
            />
            <span>
              {lang === 'ar'
                ? 'تطبيق رسوم البلدية افتراضياً على القاعات والاجتماعات'
                : 'Apply Municipality Fee by default on Meetings & Events'}
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={draft.applyMunicipalityOnExtras}
              onChange={(e) =>
                setDraft({ ...draft, applyMunicipalityOnExtras: e.target.checked })
              }
              className="w-4 h-4 accent-slate-900"
            />
            <span>
              {lang === 'ar'
                ? 'تطبيق رسوم البلدية على الوجبات والإضافات'
                : 'Apply Municipality Fee on Meals & Extras'}
            </span>
          </label>
        </div>

        {/* Greeting & Brand Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar' ? 'اسم الواجهة / القسم' : 'Header Profile Name'}
            </label>
            <input
              type="text"
              value={draft.hotelProfile.agentName}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  hotelProfile: { ...draft.hotelProfile, agentName: e.target.value },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              {lang === 'ar'
                ? 'العبارة الترحيبية (اتركه AUTO_DAILY للتبديل اليومي التلقائي باللغتين)'
                : 'Main Greeting (leave AUTO_DAILY for automatic daily bilingual message)'}
            </label>
            <input
              type="text"
              value={draft.hotelProfile.greetingMessage}
              placeholder="AUTO_DAILY"
              onChange={(e) =>
                setDraft({
                  ...draft,
                  hotelProfile: {
                    ...draft.hotelProfile,
                    greetingMessage: e.target.value,
                  },
                })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>

        {/* Configurable Lists (one item per line) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'موظفو الحجوزات' : 'Reservations Staff'}
            </label>
            <textarea
              rows={4}
              value={resStaffText}
              onChange={(e) => setResStaffText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'موظفو المبيعات' : 'Sales Staff'}
            </label>
            <textarea
              rows={4}
              value={salesStaffText}
              onChange={(e) => setSalesStaffText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'أنواع الغرف والأجنحة' : 'Room Types'}
            </label>
            <textarea
              rows={4}
              value={roomTypesText}
              onChange={(e) => setRoomTypesText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'القاعات والاجتماعات' : 'Meeting Halls'}
            </label>
            <textarea
              rows={4}
              value={hallsText}
              onChange={(e) => setHallsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'الباقات وخطط الأسعار' : 'Packages'}
            </label>
            <textarea
              rows={4}
              value={packagesText}
              onChange={(e) => setPackagesText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar' ? 'مصادر الحجز' : 'Booking Sources'}
            </label>
            <textarea
              rows={4}
              value={sourcesText}
              onChange={(e) => setSourcesText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              {lang === 'ar'
                ? 'أكواد وكلمات Honeymoon Matrix'
                : 'Honeymoon Matrix Keywords'}
            </label>
            <textarea
              rows={4}
              value={honeymoonText}
              onChange={(e) => setHoneymoonText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>
        </div>

        {/* Editable Status Labels */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-600">
            {lang === 'ar' ? 'تسميات الحالات (عربي / إنجليزي)' : 'Status Labels'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(Object.keys(draft.statusLabels) as OpportunityStatus[]).map((st) => (
              <div
                key={st}
                className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
              >
                <div className="text-[11px] font-mono text-slate-500">{st}</div>
                <input
                  type="text"
                  value={draft.statusLabels[st].ar}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      statusLabels: {
                        ...draft.statusLabels,
                        [st]: { ...draft.statusLabels[st], ar: e.target.value },
                      },
                    })
                  }
                  className="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <input
                  type="text"
                  value={draft.statusLabels[st].en}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      statusLabels: {
                        ...draft.statusLabels,
                        [st]: { ...draft.statusLabels[st], en: e.target.value },
                      },
                    })
                  }
                  className="w-full px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#46BE54] hover:bg-[#3aa947] text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{lang === 'ar' ? 'حفظ كافة الإعدادات' : 'Save All Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
