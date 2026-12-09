import { AssistantProfile, FollowUpTask, Reservation, SalesDeal } from '../types/assistant';

export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseDate: Date, offsetDays: number): string {
  const copy = new Date(baseDate);
  copy.setDate(copy.getDate() + offsetDays);
  return formatLocalDateISO(copy);
}

export const DEFAULT_PROFILE: AssistantProfile = {
  agentName: 'قسم الحجوزات والمبيعات',
  departmentLabel: 'المساعد الشخصي للعمل اليومي',
  greetingMessage: 'لنُنجز حجوزات ومبيعات اليوم بسلاسة وتركيز.',
  dailyTarget: 35000,
  shiftEndTime: '17:00',
};

export function createInitialReservations(today: Date = new Date()): Reservation[] {
  const todayStr = formatLocalDateISO(today);
  const tomorrowStr = addDaysISO(today, 1);
  const dayAfterStr = addDaysISO(today, 2);

  return [
    {
      id: 'res-1',
      code: 'BK-4081',
      clientName: 'سلطان بن فهد القحطاني',
      phone: '0554128901',
      serviceName: 'حجز جناح تنفيذي · 3 ليالٍ',
      date: todayStr,
      time: '14:00',
      guestsCount: 2,
      amount: 4850,
      status: 'confirmed',
      notes: 'تأكيد الوصول المبكر وطلب قاعة اجتماعات مصغرة',
    },
    {
      id: 'res-2',
      code: 'BK-4082',
      clientName: 'نورة عبدالله السبيعي',
      phone: '0508843210',
      serviceName: 'باقة ضيافة عائلية شاملة',
      date: todayStr,
      time: '15:30',
      guestsCount: 5,
      amount: 6200,
      status: 'pending',
      notes: 'بانتظار تحويل الدفعة الأولى قبل الساعة 4 مساءً',
    },
    {
      id: 'res-3',
      code: 'BK-4083',
      clientName: 'شركة المدار للاستشارات',
      phone: '0567710922',
      serviceName: 'قاعة المؤتمرات الكبرى · يوم كامل',
      date: todayStr,
      time: '10:00',
      guestsCount: 28,
      amount: 9400,
      status: 'checked_in',
      notes: 'تم تسجيل الوصول وتجهيز الضيافة الصباحية',
    },
    {
      id: 'res-4',
      code: 'BK-4084',
      clientName: 'خالد محمد الدوسري',
      phone: '0543301875',
      serviceName: 'حجز إقامة رجال أعمال · ليلتان',
      date: todayStr,
      time: '18:00',
      guestsCount: 1,
      amount: 2750,
      status: 'confirmed',
    },
    {
      id: 'res-5',
      code: 'BK-4085',
      clientName: 'ريم عبدالرحمن الحربي',
      phone: '0592145670',
      serviceName: 'حجز باقة نهاية الأسبوع VIP',
      date: tomorrowStr,
      time: '13:00',
      guestsCount: 4,
      amount: 5300,
      status: 'confirmed',
    },
    {
      id: 'res-6',
      code: 'BK-4086',
      clientName: 'فيصل ناصر العتيبي',
      phone: '0531094488',
      serviceName: 'حجز برنامج سياحي متكامل',
      date: dayAfterStr,
      time: '11:30',
      guestsCount: 3,
      amount: 4100,
      status: 'pending',
    },
  ];
}

export function createInitialDeals(today: Date = new Date()): SalesDeal[] {
  const todayStr = formatLocalDateISO(today);
  const tomorrowStr = addDaysISO(today, 1);

  return [
    {
      id: 'deal-1',
      clientName: 'مجموعة النخبة التجارية',
      companyOrSource: 'تعاقد شركات مباشر',
      packageTitle: 'اتفاقية حجوزات سنوية (25 غرفة/شهر)',
      value: 14500,
      stage: 'closed_won',
      probability: 100,
      date: todayStr,
      nextAction: 'إصدار الفاتورة الضريبية وإرسال جدول التسكين',
    },
    {
      id: 'deal-2',
      clientName: 'طارق عبدالعزيز الغامدي',
      companyOrSource: 'استفسار هاتف مباشر',
      packageTitle: 'حجز 6 أجنحة لوفد طبي زائر',
      value: 11200,
      stage: 'negotiation',
      probability: 80,
      date: todayStr,
      nextAction: 'تأكيد خصم 10% وإرسال رابط السداد النهائي',
    },
    {
      id: 'deal-3',
      clientName: 'مؤسسة أفق الفعاليات',
      companyOrSource: 'البريد الإلكتروني',
      packageTitle: 'استضافة ملتقى المبيعات الإقليمي',
      value: 18600,
      stage: 'proposal',
      probability: 60,
      date: todayStr,
      nextAction: 'مراجعة عرض السعر المرسل مع مدير المشتريات',
    },
    {
      id: 'deal-4',
      clientName: 'سارة ماجد الزهراني',
      companyOrSource: 'موقع الحجوزات',
      packageTitle: 'باقة مناسبة خاصة · 40 ضيفاً',
      value: 7900,
      stage: 'inquiry',
      probability: 35,
      date: tomorrowStr,
      nextAction: 'إجراء مكالمة تعريفية وتحديد موعد معاينة',
    },
  ];
}

export function createInitialFollowUps(today: Date = new Date()): FollowUpTask[] {
  const todayStr = formatLocalDateISO(today);
  const tomorrowStr = addDaysISO(today, 1);

  return [
    {
      id: 'task-1',
      title: 'تأكيد حجز السيدة نورة السبيعي واستلام العربون',
      clientName: 'نورة عبدالله السبيعي',
      phone: '0508843210',
      time: '13:15',
      date: todayStr,
      priority: 'high',
      completed: false,
      note: 'إرسال رقم الحساب الموحد عبر واتساب بعد المكالمة',
    },
    {
      id: 'task-2',
      title: 'مكالمة متابعة عرض السعر للوفد الطبي',
      clientName: 'طارق عبدالعزيز الغامدي',
      phone: '0559012344',
      time: '14:30',
      date: todayStr,
      priority: 'high',
      completed: false,
      note: 'مناقشة خيار التمديد ليوم إضافي',
    },
    {
      id: 'task-3',
      title: 'إرسال الفاتورة النهائية لشركة المدار',
      clientName: 'شركة المدار للاستشارات',
      phone: '0567710922',
      time: '16:00',
      date: todayStr,
      priority: 'normal',
      completed: false,
    },
    {
      id: 'task-4',
      title: 'مراجعة تقييم ضيوف الأمس وتحديث السجل',
      clientName: 'قسم الجودة والحجوزات',
      phone: 'داخلي 104',
      time: '11:00',
      date: todayStr,
      priority: 'normal',
      completed: true,
    },
    {
      id: 'task-5',
      title: 'تجهيز قائمة وصول الغد وتأكيد الغرف',
      clientName: 'ريم عبدالرحمن الحربي',
      phone: '0592145670',
      time: '10:30',
      date: tomorrowStr,
      priority: 'normal',
      completed: false,
    },
  ];
}
