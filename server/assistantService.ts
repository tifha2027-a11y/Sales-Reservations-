import { GoogleGenAI } from '@google/genai';
import type { AppDatabase, Language, Opportunity } from '../src/types/system.ts';
import { getFollowUpPriority } from '../src/utils/calculations.ts';

export interface LiveSystemSnapshot {
  referenceDate: string;
  activeOpportunitiesCount: number;
  confirmedRevenue: number;
  pipelineRevenue: number;
  overdueFollowUps: Opportunity[];
  dueTodayFollowUps: Opportunity[];
  todayArrivals: Opportunity[];
  pendingSalesTransfers: Opportunity[];
  dueOrOverduePmFolios: AppDatabase['pmFolios'];
  pendingCalendarTasks: AppDatabase['calendarTasks'];
  matrixSummary: {
    totalNights: number;
    totalRevenue: number;
    adr: number;
  };
  journalSummary: {
    roomPackageTotal: number;
    upsellingTotal: number;
    grandNetTotal: number;
  };
  cancelledSummary: {
    grandTotalNights: number;
    grandTotalLoss: number;
  };
}

export function buildLiveSnapshot(db: AppDatabase): LiveSystemSnapshot {
  const refDate = db.settings.referenceDate;
  const activeOpps = db.opportunities.filter((o) => !o.deleted);

  const overdueFollowUps = activeOpps.filter(
    (o) => getFollowUpPriority(o, refDate) === 'Overdue'
  );
  const dueTodayFollowUps = activeOpps.filter(
    (o) => getFollowUpPriority(o, refDate) === 'Due Today'
  );
  const todayArrivals = activeOpps.filter(
    (o) =>
      o.arrivalDate === refDate &&
      o.status !== 'Cancelled' &&
      o.status !== 'Lost'
  );
  const pendingSalesTransfers = activeOpps.filter(
    (o) => o.status === 'Sent to Sales' && !o.transferInfo?.salesAccepted
  );
  const dueOrOverduePmFolios = db.pmFolios.filter(
    (p) => p.status === 'Open' && p.dueDate <= refDate
  );
  const pendingCalendarTasks = (db.calendarTasks || []).filter(
    (t) => !t.completed && !t.dismissed && t.date <= refDate
  );

  const confirmedRevenue = Number(
    activeOpps
      .filter((o) => o.status === 'Confirmed' || o.status === 'Awaiting Arrival')
      .reduce((s, o) => s + o.totalAmount, 0)
      .toFixed(2)
  );
  const pipelineRevenue = Number(
    activeOpps
      .filter(
        (o) =>
          o.status !== 'Confirmed' &&
          o.status !== 'Awaiting Arrival' &&
          o.status !== 'Lost' &&
          o.status !== 'Cancelled'
      )
      .reduce((s, o) => s + o.totalAmount, 0)
      .toFixed(2)
  );

  return {
    referenceDate: refDate,
    activeOpportunitiesCount: activeOpps.length,
    confirmedRevenue,
    pipelineRevenue,
    overdueFollowUps,
    dueTodayFollowUps,
    todayArrivals,
    pendingSalesTransfers,
    dueOrOverduePmFolios,
    pendingCalendarTasks,
    matrixSummary: {
      totalNights: db.matrixReport.totalNights,
      totalRevenue: db.matrixReport.totalRevenue,
      adr: db.matrixReport.adr,
    },
    journalSummary: {
      roomPackageTotal: db.journalReport.roomPackageTotal,
      upsellingTotal: db.journalReport.upsellingTotal,
      grandNetTotal: db.journalReport.grandNetTotal,
    },
    cancelledSummary: {
      grandTotalNights: db.cancelledReport.grandTotalNights,
      grandTotalLoss: db.cancelledReport.grandTotalLoss,
    },
  };
}

function buildDeterministicBriefing(
  snap: LiveSystemSnapshot,
  lang: Language
): string {
  if (lang === 'en') {
    return [
      `Executive Briefing — Commercial Operations (Ref Date: ${snap.referenceDate})`,
      `• Confirmed & Awaiting Arrival Revenue: SAR ${snap.confirmedRevenue.toLocaleString('en-US')} | Active Pipeline: SAR ${snap.pipelineRevenue.toLocaleString('en-US')}`,
      `• Overdue Follow-Ups: ${snap.overdueFollowUps.length} | Due Today: ${snap.dueTodayFollowUps.length}`,
      `• Today's Arrivals: ${snap.todayArrivals.length} | Pending Sales Transfers: ${snap.pendingSalesTransfers.length}`,
      `• Open PM Folios Due/Overdue: ${snap.dueOrOverduePmFolios.length} | Calendar Tasks & Supervisor Alerts Due: ${snap.pendingCalendarTasks.length}`,
      `• OPERA Reports: Matrix SAR ${snap.matrixSummary.totalRevenue.toLocaleString('en-US')} (${snap.matrixSummary.totalNights} nights, ADR SAR ${snap.matrixSummary.adr}) | Journal Net SAR ${snap.journalSummary.grandNetTotal.toLocaleString('en-US')} | Revenue Loss SAR ${snap.cancelledSummary.grandTotalLoss.toLocaleString('en-US')}`,
    ].join('\n');
  }

  return [
    `الموجز التنفيذي اليومي — منظومة العمليات التجارية (التاريخ المرجعي: ${snap.referenceDate})`,
    `• الإيراد المؤكد وبانتظار الوصول: ${snap.confirmedRevenue.toLocaleString('en-US')} ر.س | قيد المتابعة: ${snap.pipelineRevenue.toLocaleString('en-US')} ر.س`,
    `• متابعات متأخرة: ${snap.overdueFollowUps.length} | مستحقة اليوم: ${snap.dueTodayFollowUps.length}`,
    `• وصول اليوم: ${snap.todayArrivals.length} | طلبات محوّلة للمبيعات بانتظار الاستلام: ${snap.pendingSalesTransfers.length}`,
    `• محافظ PM مفتوحة مستحقة/متأخرة: ${snap.dueOrOverduePmFolios.length} | مهام وتنبيهات المشرفين المستحقة: ${snap.pendingCalendarTasks.length}`,
    `• تقارير OPERA: الماتريكس ${snap.matrixSummary.totalRevenue.toLocaleString('en-US')} ر.س (${snap.matrixSummary.totalNights} ليلة، ADR ${snap.matrixSummary.adr}) | الجورنال ${snap.journalSummary.grandNetTotal.toLocaleString('en-US')} ر.س | خسارة الإلغاءات ${snap.cancelledSummary.grandTotalLoss.toLocaleString('en-US')} ر.س`,
  ].join('\n');
}

function buildDeterministicReply(
  db: AppDatabase,
  snap: LiveSystemSnapshot,
  message: string,
  lang: Language
): string {
  const q = message.trim();
  const activeOpps = db.opportunities.filter((o) => !o.deleted);

  // Check if user asks about specific ICT-XXXX ID or client name
  const idMatch = q.match(/ICT-\d+/i);
  let matchedOpp: Opportunity | undefined;
  if (idMatch) {
    matchedOpp = activeOpps.find(
      (o) => o.id.toUpperCase() === idMatch[0].toUpperCase()
    );
  } else {
    const words = q.split(/\s+/).filter((w) => w.length >= 3);
    matchedOpp = activeOpps.find((o) =>
      words.some(
        (w) =>
          o.clientName.toLowerCase().includes(w.toLowerCase()) ||
          o.companyName.toLowerCase().includes(w.toLowerCase())
      )
    );
  }

  // Check if user asks to draft a WhatsApp/Email follow-up message
  const wantsDraft =
    /رسالة|واتساب|ايميل|بريد|صياغة|draft|whatsapp|email|message/i.test(q);

  if (matchedOpp && wantsDraft) {
    if (lang === 'en') {
      return `Suggested follow-up message for ${matchedOpp.clientName} (${matchedOpp.id}):\n\nDear ${matchedOpp.clientName},\nGreetings from Reservations & Sales. We are following up regarding your inquiry (${matchedOpp.id}) for ${matchedOpp.roomTypeOrHall} (${matchedOpp.arrivalDate} to ${matchedOpp.departureDate}, total SAR ${matchedOpp.totalAmount.toLocaleString('en-US')} inclusive of taxes). Kindly confirm if we may finalize your reservation.\nBest regards,\n${matchedOpp.assignedAgent}`;
    }
    return `صياغة مقترحة لرسالة المتابعة للعميل ${matchedOpp.clientName} (${matchedOpp.id}):\n\nالسلام عليكم ورحمة الله وبركاته أستاذ/ة ${matchedOpp.clientName}،\nمعكم ${matchedOpp.assignedAgent} من قسم الحجوزات والمبيعات. نتابع معكم بخصوص طلبكم رقم ${matchedOpp.id} (${matchedOpp.roomTypeOrHall} من ${matchedOpp.arrivalDate} إلى ${matchedOpp.departureDate}) بإجمالي ${matchedOpp.totalAmount.toLocaleString('en-US')} ر.س شامل الضرائب والرسوم.\nيسعدنا تأكيدكم لاستكمال إجراءات الحجز وخدمتكم بأفضل صورة.`;
  }

  if (matchedOpp) {
    if (lang === 'en') {
      return `Opportunity ${matchedOpp.id} — ${matchedOpp.clientName} (${matchedOpp.companyName})\n• Status: ${matchedOpp.status} | Category: ${matchedOpp.category}\n• Stay: ${matchedOpp.arrivalDate} → ${matchedOpp.departureDate} (${matchedOpp.nights} nights, ${matchedOpp.roomNights} room nights)\n• Total: SAR ${matchedOpp.totalAmount.toLocaleString('en-US')} (ADR: SAR ${matchedOpp.adr})\n• Assigned Agent: ${matchedOpp.assignedAgent} | OPERA #: ${matchedOpp.operaConfirmationNo || 'Not issued yet'}\n• Notes: ${matchedOpp.notes || '-'}`;
    }
    return `تفاصيل الفرصة ${matchedOpp.id} — ${matchedOpp.clientName} (${matchedOpp.companyName}):\n• الحالة: ${matchedOpp.status} | الفئة: ${matchedOpp.category}\n• الإقامة: ${matchedOpp.arrivalDate} إلى ${matchedOpp.departureDate} (${matchedOpp.nights} ليالٍ · ${matchedOpp.roomNights} ليلة غرفية)\n• الإجمالي: ${matchedOpp.totalAmount.toLocaleString('en-US')} ر.س (ADR: ${matchedOpp.adr} ر.س)\n• المسؤول: ${matchedOpp.assignedAgent} | رقم OPERA: ${matchedOpp.operaConfirmationNo || 'لم يصدر بعد'}\n• الملاحظات: ${matchedOpp.notes || 'لا توجد'}`;
  }

  if (/متأخر|overdue/i.test(q)) {
    const list = snap.overdueFollowUps
      .map((o) => `• ${o.id}: ${o.clientName} (${o.nextFollowUpDate}) — ${o.totalAmount.toLocaleString('en-US')} ر.س`)
      .join('\n');
    return list || (lang === 'en' ? 'No overdue follow-ups right now.' : 'لا توجد متابعات متأخرة حالياً.');
  }

  if (/محفظ|pm|folio/i.test(q)) {
    const list = snap.dueOrOverduePmFolios
      .map((p) => `• ${p.pmNumber}: ${p.accountName} (${p.amount.toLocaleString('en-US')} ر.س · استحقاق ${p.dueDate})`)
      .join('\n');
    return list || (lang === 'en' ? 'All open PM folios are within schedule.' : 'جميع محافظ PM المفتوحة ضمن الموعد.');
  }

  if (wantsDraft) {
    if (lang === 'en') {
      return `Dear Valued Guest,\nGreetings from Reservations & Sales. Following up on your upcoming stay/event inquiry, please let us know if you need any updates on rates or room availability so we can finalize your OPERA confirmation.\nBest regards,\nReservations & Sales Team`;
    }
    return `السلام عليكم ورحمة الله وبركاته،\nتحية طيبة من قسم الحجوزات والمبيعات. نتابع معكم بخصوص استفساركم الحالي ويسعدنا تزويدكم بأي تفاصيل إضافية لإتمام التأكيد في نظام الحجز. مع خالص التحية، فريق الحجوزات والمبيعات.`;
  }

  return buildDeterministicBriefing(snap, lang);
}

export async function generateAssistantResponse(params: {
  db: AppDatabase;
  message?: string;
  mode: 'briefing' | 'chat';
  lang: Language;
}): Promise<{ reply: string; engine: 'gemini' | 'deterministic'; snapshot: LiveSystemSnapshot }> {
  const { db, message = '', mode, lang } = params;
  const snapshot = buildLiveSnapshot(db);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const reply =
      mode === 'briefing'
        ? buildDeterministicBriefing(snapshot, lang)
        : buildDeterministicReply(db, snapshot, message, lang);
    return { reply, engine: 'deterministic', snapshot };
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const compactContext = {
      referenceDate: snapshot.referenceDate,
      confirmedRevenueSAR: snapshot.confirmedRevenue,
      pipelineRevenueSAR: snapshot.pipelineRevenue,
      overdueCount: snapshot.overdueFollowUps.length,
      dueTodayCount: snapshot.dueTodayFollowUps.length,
      todayArrivalsCount: snapshot.todayArrivals.length,
      pendingSalesTransfersCount: snapshot.pendingSalesTransfers.length,
      openDuePmFoliosCount: snapshot.dueOrOverduePmFolios.length,
      opportunities: db.opportunities
        .filter((o) => !o.deleted)
        .slice(0, 20)
        .map((o) => ({
          id: o.id,
          client: o.clientName,
          company: o.companyName,
          status: o.status,
          category: o.category,
          arrival: o.arrivalDate,
          departure: o.departureDate,
          totalSAR: o.totalAmount,
          operaNo: o.operaConfirmationNo,
          nextFollowUp: o.nextFollowUpDate,
          agent: o.assignedAgent,
        })),
      pmFolios: db.pmFolios.map((p) => ({
        pm: p.pmNumber,
        account: p.accountName,
        amountSAR: p.amount,
        status: p.status,
        dueDate: p.dueDate,
      })),
      operaReports: {
        matrix: snapshot.matrixSummary,
        journal: snapshot.journalSummary,
        cancelled: snapshot.cancelledSummary,
      },
      calendarTasksAndAlerts: (db.calendarTasks || [])
        .filter((t) => !t.completed)
        .slice(0, 10)
        .map((t) => ({
          title: t.title,
          date: t.date,
          kind: t.kind,
          assignedTo: t.assignedTo,
          priority: t.priority,
        })),
    };

    const promptText =
      mode === 'briefing'
        ? `Generate a concise, actionable executive daily briefing in ${lang === 'ar' ? 'Arabic' : 'English'} for Reservations & Sales Commercial Operations using these live numbers:\n${JSON.stringify(compactContext)}`
        : `User request (${lang === 'ar' ? 'respond in Arabic' : 'respond in English'}): "${message}"\n\nLive hotel commercial operations data:\n${JSON.stringify(compactContext)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction:
          'You are the Executive Commercial Operations Personal Assistant for Hospitality Reservations & Sales (SAR currency, Asia/Riyadh timezone). Be accurate, concise, cite exact ICT-XXXX IDs and SAR figures from the provided live JSON context, and draft polished Arabic or English WhatsApp/Email client messages when requested.',
      },
    });

    const text = response.text?.trim();
    if (text) {
      return { reply: text, engine: 'gemini', snapshot };
    }
  } catch {
    // Graceful deterministic fallback as specified in prompt
  }

  const fallbackReply =
    mode === 'briefing'
      ? buildDeterministicBriefing(snapshot, lang)
      : buildDeterministicReply(db, snapshot, message, lang);
  return { reply: fallbackReply, engine: 'deterministic', snapshot };
}
