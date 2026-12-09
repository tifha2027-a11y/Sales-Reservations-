import type {
  FollowUpPriority,
  Opportunity,
  OpportunityCategory,
  SystemSettings,
} from '../types/system.ts';

export function calculateNights(arrivalDate: string, departureDate: string): number {
  const start = new Date(`${arrivalDate}T00:00:00Z`);
  const end = new Date(`${departureDate}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export interface FinancialInput {
  category: OpportunityCategory;
  arrivalDate: string;
  departureDate: string;
  roomsCount: number;
  baseRatePerNight: number;
  mealsAmount: number;
  extrasAmount: number;
  discountAmount: number;
  applyMunicipalityTax?: boolean;
}

export interface FinancialBreakdown {
  nights: number;
  roomNights: number;
  baseTotal: number;
  subtotalBeforeTax: number;
  municipalityAmount: number;
  vatAmount: number;
  totalAmount: number;
  adr: number;
  applyMunicipalityTax: boolean;
}

export function calculateOpportunityFinancials(
  input: FinancialInput,
  settings: SystemSettings
): FinancialBreakdown {
  const nights = calculateNights(input.arrivalDate, input.departureDate);
  const rooms = Math.max(1, Number(input.roomsCount) || 1);
  const roomNights = nights * rooms;

  // For Meetings & Events, baseRatePerNight is per day/event slot × nights (days), or rooms × nights
  const baseTotal = Math.max(0, Number(input.baseRatePerNight) || 0) * roomNights;
  const meals = Math.max(0, Number(input.mealsAmount) || 0);
  const extras = Math.max(0, Number(input.extrasAmount) || 0);
  const discount = Math.max(0, Number(input.discountAmount) || 0);

  const subtotalBeforeTax = Math.max(0, baseTotal + meals + extras - discount);

  const isMeeting = input.category === 'Meetings & Events';
  const defaultMuni = isMeeting ? settings.applyMunicipalityOnMeetings : true;
  const applyMuni =
    typeof input.applyMunicipalityTax === 'boolean'
      ? input.applyMunicipalityTax
      : defaultMuni;

  const muniBase = settings.applyMunicipalityOnExtras
    ? subtotalBeforeTax
    : Math.max(0, baseTotal - discount);

  const municipalityAmount = applyMuni
    ? Number(((muniBase * settings.municipalityRate) / 100).toFixed(2))
    : 0;

  const vatAmount = Number(
    (((subtotalBeforeTax + municipalityAmount) * settings.vatRate) / 100).toFixed(2)
  );
  const totalAmount = Number((subtotalBeforeTax + municipalityAmount + vatAmount).toFixed(2));
  const adr = Number((subtotalBeforeTax / Math.max(1, roomNights)).toFixed(2));

  return {
    nights,
    roomNights,
    baseTotal,
    subtotalBeforeTax,
    municipalityAmount,
    vatAmount,
    totalAmount,
    adr,
    applyMunicipalityTax: applyMuni,
  };
}

export function getFollowUpPriority(
  opp: Opportunity,
  referenceDate: string
): FollowUpPriority {
  if (opp.status === 'Confirmed' || opp.status === 'Lost' || opp.status === 'Cancelled') {
    return 'Completed';
  }
  const target = opp.nextFollowUpDate || opp.arrivalDate;
  if (!target) return 'Upcoming';
  if (target < referenceDate) return 'Overdue';
  if (target === referenceDate) return 'Due Today';
  return 'Upcoming';
}

export function formatSar(value: number, lang: 'ar' | 'en' = 'ar'): string {
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return lang === 'ar' ? `${formatted} ر.س` : `SAR ${formatted}`;
}

export const DAILY_ENCOURAGING_MESSAGES: Array<{ ar: string; en: string }> = [
  {
    ar: 'يوم جديد وفرص واعدة — لنصنع الفارق بدقة المتابعة وروح الضيافة.',
    en: 'A new day of promising opportunities — let’s excel through precision and warm hospitality.',
  },
  {
    ar: 'كل اتصال ومتابعة سريعة اليوم تقرّبنا خطوة أكبر من أهدافنا التجارية.',
    en: 'Every prompt call and thoughtful follow-up today brings us closer to our commercial goals.',
  },
  {
    ar: 'الإتقان في التفاصيل الصغيرة هو سر التجربة الفندقية التي لا تُنسى.',
    en: 'Excellence in the smallest details is the secret behind every unforgettable guest experience.',
  },
  {
    ar: 'بتكامل فريق الحجوزات والمبيعات نحوّل كل استفسار إلى نجاح مؤكد.',
    en: 'Through seamless teamwork between Reservations and Sales, every inquiry becomes a confirmed success.',
  },
  {
    ar: 'تركيز هادئ، ترتيب أولويات، وإنجاز يليق بطموحنا اليوم.',
    en: 'Calm focus, clear priorities, and achievements worthy of our highest standards today.',
  },
  {
    ar: 'ابتسامتك في التواصل وثقتك في العرض هما أقوى مفاتيح إغلاق الصفقات.',
    en: 'Warmth in communication and confidence in value are the strongest keys to closing every deal.',
  },
  {
    ar: 'لنجعل اليوم نموذجاً في سرعة الاستجابة، دقة الأرقام، وجودة الخدمة.',
    en: 'Let’s make today a benchmark in responsiveness, data accuracy, and service quality.',
  },
  {
    ar: 'النجاح اليومي يبدأ بخطة واضحة ومتابعة منتظمة لا تترك فرصة دون اهتمام.',
    en: 'Daily success begins with a clear plan and consistent follow-up on every single opportunity.',
  },
  {
    ar: 'كل باقة مُقترحة بعناية تضيف قيمة للضيف وترتقي بإيرادات المنشأة.',
    en: 'Every thoughtfully tailored package adds value for the guest and elevates property revenue.',
  },
  {
    ar: 'خطوة واحدة إضافية في الاهتمام بالعميل تصنع ولاءً يدوم طويلاً.',
    en: 'One extra step of genuine guest care builds lasting loyalty and trust.',
  },
  {
    ar: 'الطاقة الإيجابية والتنظيم الجيد يحوّلان تحديات اليوم إلى إنجازات ملموسة.',
    en: 'Positive energy and structured planning turn today’s challenges into measurable wins.',
  },
  {
    ar: 'معاً نصنع أرقاماً نفخر بها وتجربة ضيافة تبقى في الذاكرة.',
    en: 'Together, we deliver results to be proud of and hospitality experiences that endure.',
  },
  {
    ar: 'استثمر ساعات اليوم بذكاء؛ فالتفاصيل الدقيقة تصنع نتائج استثنائية.',
    en: 'Invest today’s hours wisely — sharp attention to detail creates extraordinary outcomes.',
  },
  {
    ar: 'انطلاقة موفقة ويوم مليء بالتأكيدات المثمرة والتعاون البنّاء.',
    en: 'Wishing you a productive start filled with confirmed bookings and inspiring collaboration.',
  },
];

export function getDailyEncouragingMessage(
  lang: 'ar' | 'en',
  customOverride?: string
): string {
  const trimmed = (customOverride || '').trim();
  const isAuto =
    !trimmed ||
    trimmed === 'AUTO_DAILY' ||
    trimmed.includes('انتركونتيننتال') ||
    trimmed.toLowerCase().includes('intercontinental') ||
    trimmed === 'لنُنجز حجوزات ومبيعات اليوم بسلاسة وتركيز.';

  if (!isAuto) {
    return trimmed;
  }

  // Compute day index in Asia/Riyadh timezone so the encouraging message automatically updates every day
  const riyadhDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Riyadh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = riyadhDate.split('-').map((n) => Number(n) || 1);
  const epochDays = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  const index = Math.abs(epochDays) % DAILY_ENCOURAGING_MESSAGES.length;
  return DAILY_ENCOURAGING_MESSAGES[index][lang];
}
