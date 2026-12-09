import type { Language } from '../types/system.ts';

export const UI_TEXT = {
  ar: {
    brandTitle: 'منظومة العمليات التجارية · المساعد الشخصي',
    portals: {
      reservations: 'قسم الحجوزات',
      sales: 'قسم المبيعات',
      executive: 'الإدارة التنفيذية',
    },
    views: {
      dashboard: 'لوحة المعلومات',
      new_opportunity: 'إدخال فرصة / تسعيرة',
      direct_meeting: 'تسجيل قاعة / اجتماع',
      opportunities: 'سجل الفرص',
      followups: 'المتابعة والتنبيهات',
      matrix: 'تفاصيل الإيراد (Matrix)',
      packages: 'Room Packages & Upselling',
      honeymoon: 'Honeymoon Package',
      revenue_loss: 'Revenue Loss',
      comprehensive: 'التقرير الشامل الموحّد',
      pm_folios: 'المحافظ الإلكترونية (PM)',
      taif_rates: 'أسعار فنادق الطائف',
      assistant: 'المساعد التنفيذي',
      settings: 'الإعدادات',
    },
    categories: {
      Rooms: 'غرف',
      Suites: 'أجنحة',
      'Meetings & Events': 'قاعات واجتماعات',
      'Packages / Groups': 'باقات ومجموعات',
    },
    priorities: {
      Overdue: 'متأخر',
      'Due Today': 'مستحق اليوم',
      Upcoming: 'قادم',
      Completed: 'مكتمل',
    },
    quickAdd: 'فرصة جديدة',
    assistantShortcut: 'المساعد الشخصي (Ctrl+K)',
    currency: 'ر.س',
    refDateLabel: 'التاريخ المرجعي',
  },
  en: {
    brandTitle: 'Commercial Operations · Personal Assistant',
    portals: {
      reservations: 'Reservations',
      sales: 'Sales',
      executive: 'Executive',
    },
    views: {
      dashboard: 'Dashboard',
      new_opportunity: 'New Opportunity & Quote',
      direct_meeting: 'Direct Meeting / Hall',
      opportunities: 'Opportunities Log',
      followups: 'Follow-Up & Alerts',
      matrix: 'Revenue Details (Matrix)',
      packages: 'Room Packages & Upselling',
      honeymoon: 'Honeymoon Package',
      revenue_loss: 'Revenue Loss',
      comprehensive: 'Comprehensive Report',
      pm_folios: 'PM Folios',
      taif_rates: 'Taif Hotel Rates',
      assistant: 'Personal Assistant',
      settings: 'Settings',
    },
    categories: {
      Rooms: 'Rooms',
      Suites: 'Suites',
      'Meetings & Events': 'Meetings & Events',
      'Packages / Groups': 'Packages / Groups',
    },
    priorities: {
      Overdue: 'Overdue',
      'Due Today': 'Due Today',
      Upcoming: 'Upcoming',
      Completed: 'Completed',
    },
    quickAdd: 'New Opportunity',
    assistantShortcut: 'Assistant (Ctrl+K)',
    currency: 'SAR',
    refDateLabel: 'Ref Date',
  },
} as const;

export function t(lang: Language) {
  return UI_TEXT[lang];
}
