import { useEffect, useState } from 'react';
import {
  Calculator,
  Download,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AssistantProfile,
  DealStage,
  Reservation,
  ReservationStatus,
  SalesDeal,
} from '../types/assistant';

/* ------------------------------------------------------------------
   1. Profile & Greeting Editor Modal (Pencil Icon in Header)
------------------------------------------------------------------ */
interface ProfileModalProps {
  profile: AssistantProfile;
  onClose: () => void;
  onSave: (updated: AssistantProfile) => void;
}

export function ProfileEditorModal({ profile, onClose, onSave }: ProfileModalProps) {
  const [form, setForm] = useState<AssistantProfile>(profile);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...form,
      agentName: form.agentName.trim() || profile.agentName,
      greetingMessage: form.greetingMessage.trim() || profile.greetingMessage,
      dailyTarget: Math.max(1000, Number(form.dailyTarget) || 35000),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[26px] bg-white p-6 sm:p-7 shadow-2xl text-slate-900">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 className="font-display text-lg font-bold">تخصيص المساعد الشخصي</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              اسم الموظف أو القسم
            </label>
            <input
              type="text"
              value={form.agentName}
              onChange={(e) => setForm({ ...form, agentName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              العبارة الترحيبية في الواجهة الرئيسية
            </label>
            <input
              type="text"
              value={form.greetingMessage}
              onChange={(e) => setForm({ ...form, greetingMessage: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                هدف المبيعات اليومي (ر.س)
              </label>
              <input
                type="number"
                min="1000"
                step="500"
                value={form.dailyTarget}
                onChange={(e) =>
                  setForm({ ...form, dailyTarget: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                وقت انتهاء الوردية
              </label>
              <input
                type="time"
                value={form.shiftEndTime}
                onChange={(e) => setForm({ ...form, shiftEndTime: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 cursor-pointer"
            >
              حفظ التعديلات
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   2. Focus & Shift Timer Modal (Dark Clock Tile)
------------------------------------------------------------------ */
interface TimerModalProps {
  shiftEndTime: string;
  onClose: () => void;
}

export function FocusTimerModal({ shiftEndTime, onClose }: TimerModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-[28px] bg-[#23262B] text-white p-7 shadow-2xl border border-white/10 text-center space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/60 tabular-nums">
            نهاية الوردية: {shiftEndTime}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="font-display text-base font-medium text-white/90">
            مؤقت التركيز للمكالمات والمبيعات
          </h3>
          <div className="mt-3 font-display text-6xl font-light tracking-tight tabular-nums">
            {mins}:{secs}
          </div>
        </div>

        <div className="flex items-center justify-center gap-2">
          {[15, 25, 45].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(m * 60);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs tabular-nums transition-colors cursor-pointer"
            >
              {m} دقيقة
            </button>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#13D185] text-slate-950 font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{running ? 'إيقاف مؤقت' : 'بدء الجلسة'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setSecondsLeft(25 * 60);
            }}
            aria-label="إعادة ضبط المؤقت"
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   3. Quick Tools & Quote Modal (Emerald Apps Tile)
------------------------------------------------------------------ */
interface QuickToolsModalProps {
  onClose: () => void;
  onNewReservation: () => void;
  onNewDeal: () => void;
  onExportCsv: () => void;
  onOpenSalesCalculator: () => void;
}

export function QuickToolsModal({
  onClose,
  onNewReservation,
  onNewDeal,
  onExportCsv,
  onOpenSalesCalculator,
}: QuickToolsModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] bg-[#23262B] text-white p-6 sm:p-7 shadow-2xl border border-white/10 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <h3 className="font-display text-lg font-semibold">الأدوات السريعة</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNewReservation();
            }}
            className="rounded-2xl bg-[#4AB8E8] p-4 text-right text-white hover:brightness-105 transition-all cursor-pointer space-y-2"
          >
            <Plus className="w-5 h-5" />
            <div className="font-display font-semibold text-sm">حجز جديد</div>
            <div className="text-xs text-white/85">إضافة سريعة لسجل الحجوزات</div>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onNewDeal();
            }}
            className="rounded-2xl bg-[#46BE54] p-4 text-right text-white hover:brightness-105 transition-all cursor-pointer space-y-2"
          >
            <Sparkles className="w-5 h-5" />
            <div className="font-display font-semibold text-sm">فرصة بيعية</div>
            <div className="text-xs text-white/85">تسجيل عميل أو عرض سعر</div>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSalesCalculator();
            }}
            className="rounded-2xl bg-white/10 hover:bg-white/15 p-4 text-right text-white transition-all cursor-pointer space-y-2"
          >
            <Calculator className="w-5 h-5 text-[#13D185]" />
            <div className="font-display font-semibold text-sm">حاسبة العروض</div>
            <div className="text-xs text-white/70">حساب الخصم وضريبة 15%</div>
          </button>

          <button
            type="button"
            onClick={() => {
              onExportCsv();
              onClose();
            }}
            className="rounded-2xl bg-white/10 hover:bg-white/15 p-4 text-right text-white transition-all cursor-pointer space-y-2"
          >
            <Download className="w-5 h-5 text-[#A598E2]" />
            <div className="font-display font-semibold text-sm">تصدير التقرير</div>
            <div className="text-xs text-white/70">تنزيل ملخص الحجوزات CSV</div>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   4. New Reservation Modal
------------------------------------------------------------------ */
interface NewReservationModalProps {
  defaultDate: string;
  onClose: () => void;
  onCreate: (res: Omit<Reservation, 'id' | 'code'>) => void;
}

export function NewReservationModal({
  defaultDate,
  onClose,
  onCreate,
}: NewReservationModalProps) {
  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [time, setTime] = useState('14:00');
  const [guestsCount, setGuestsCount] = useState(2);
  const [amount, setAmount] = useState(2500);
  const [status, setStatus] = useState<ReservationStatus>('confirmed');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !serviceName.trim()) return;
    onCreate({
      clientName: clientName.trim(),
      phone: phone.trim() || '0500000000',
      serviceName: serviceName.trim(),
      date,
      time,
      guestsCount: Math.max(1, Number(guestsCount) || 1),
      amount: Math.max(0, Number(amount) || 0),
      status,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[26px] bg-white p-6 sm:p-7 shadow-2xl text-slate-900">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 className="font-display text-lg font-bold">تسجيل حجز جديد</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                اسم العميل / الجهة
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="الاسم الكامل"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                رقم الجوال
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

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              الخدمة أو الباقة المحجوزة
            </label>
            <input
              type="text"
              required
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
              placeholder="مثال: جناح تنفيذي · ليلتان"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                التاريخ
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                الوقت
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                عدد الأشخاص
              </label>
              <input
                type="number"
                min="1"
                value={guestsCount}
                onChange={(e) => setGuestsCount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                المبلغ (ر.س)
              </label>
              <input
                type="number"
                min="0"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                الحالة الأولية
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ReservationStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              >
                <option value="confirmed">مؤكد</option>
                <option value="pending">بانتظار التأكيد</option>
                <option value="checked_in">تم الوصول</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                ملاحظات (اختياري)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="طلبات خاصة أو تفاصيل السداد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#4AB8E8] text-white text-sm font-medium hover:bg-[#3aa9da] cursor-pointer"
            >
              تأكيد وإضافة الحجز
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------
   5. New Sales Deal Modal
------------------------------------------------------------------ */
interface NewDealModalProps {
  defaultDate: string;
  onClose: () => void;
  onCreate: (deal: Omit<SalesDeal, 'id'>) => void;
}

export function NewDealModal({ defaultDate, onClose, onCreate }: NewDealModalProps) {
  const [clientName, setClientName] = useState('');
  const [companyOrSource, setCompanyOrSource] = useState('اتصال هاتفي مباشر');
  const [packageTitle, setPackageTitle] = useState('');
  const [value, setValue] = useState(8500);
  const [stage, setStage] = useState<DealStage>('proposal');
  const [nextAction, setNextAction] = useState('إرسال عرض السعر والمتابعة بعد ساعتين');

  const stageProb: Record<DealStage, number> = {
    inquiry: 35,
    proposal: 60,
    negotiation: 80,
    closed_won: 100,
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !packageTitle.trim()) return;
    onCreate({
      clientName: clientName.trim(),
      companyOrSource: companyOrSource.trim(),
      packageTitle: packageTitle.trim(),
      value: Math.max(0, Number(value) || 0),
      stage,
      probability: stageProb[stage],
      date: defaultDate,
      nextAction: nextAction.trim() || 'متابعة العميل',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[26px] bg-white p-6 sm:p-7 shadow-2xl text-slate-900">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h3 className="font-display text-lg font-bold">إضافة فرصة بيعية جديدة</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                اسم العميل / الشركة
              </label>
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="اسم العميل"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                مصدر الطلب
              </label>
              <input
                type="text"
                value={companyOrSource}
                onChange={(e) => setCompanyOrSource(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              تفاصيل العرض أو الباقة
            </label>
            <input
              type="text"
              required
              value={packageTitle}
              onChange={(e) => setPackageTitle(e.target.value)}
              placeholder="مثال: تعاقد إقامة لوفد شركات"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                القيمة التقديرية (ر.س)
              </label>
              <input
                type="number"
                min="0"
                value={value}
                onChange={(e) => setValue(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                المرحلة الحالية
              </label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as DealStage)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="inquiry">استفسار جديد</option>
                <option value="proposal">عرض سعر</option>
                <option value="negotiation">قيد التفاوض</option>
                <option value="closed_won">صفقة مغلقة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              الإجراء التالي المطلوب
            </label>
            <input
              type="text"
              value={nextAction}
              onChange={(e) => setNextAction(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div className="pt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-[#46BE54] text-white text-sm font-medium hover:bg-[#3aa947] cursor-pointer"
            >
              حفظ الفرصة
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
