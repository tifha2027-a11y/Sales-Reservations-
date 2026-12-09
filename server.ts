import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import type {
  CalendarTask,
  FollowUpLog,
  Opportunity,
  OpportunityStatus,
  PmFolio,
} from './src/types/system.ts';
import { calculateOpportunityFinancials } from './src/utils/calculations.ts';
import { readDatabase, resetDatabase, writeDatabase } from './server/db.ts';
import {
  buildSampleMatrixPdfBuffer,
  parseCancelledPdf,
  parseJournalPdf,
  parseMatrixPdf,
  syncComprehensiveFromReports,
} from './server/pdfParsers.ts';
import {
  exportCancelledExcel,
  exportComprehensiveExcel,
  exportFullBackupExcel,
  exportHoneymoonExcel,
  exportJournalExcel,
  exportMatrixExcel,
  exportOpportunitiesExcel,
} from './server/excelExporter.ts';
import { fetchTaifHotelRates } from './server/xoteloService.ts';
import { generateAssistantResponse } from './server/assistantService.ts';

const PORT = 3000;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

function requiresOperaNumber(status: OpportunityStatus, payOnArrival: boolean): boolean {
  if (status === 'Confirmed') return true;
  if (status === 'Awaiting Arrival' && !payOnArrival) return true;
  return false;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Load initial database on boot
  readDatabase();

  // 1. State & Settings
  app.get('/api/state', (_req, res) => {
    res.json(readDatabase());
  });

  app.post('/api/reset', (_req, res) => {
    const db = resetDatabase();
    res.json(db);
  });

  app.put('/api/settings', (req, res) => {
    const db = readDatabase();
    const incoming = req.body;
    if (!incoming || typeof incoming !== 'object') {
      res.status(400).json({ error: 'بيانات الإعدادات غير صالحة.' });
      return;
    }

    if (
      typeof incoming.referenceDate === 'string' &&
      incoming.referenceDate < '2026-11-01'
    ) {
      res.status(400).json({
        error:
          'التاريخ المرجعي يجب أن يكون 2026-11-01 فما بعد. / Reference date must be >= 2026-11-01.',
      });
      return;
    }

    db.settings = { ...db.settings, ...incoming };
    writeDatabase(db);
    res.json(db);
  });

  // 2. Opportunities Lifecycle
  app.post('/api/opportunities', (req, res) => {
    const db = readDatabase();
    const body = req.body as Partial<Opportunity>;

    if (!body.clientName || !body.arrivalDate || !body.departureDate) {
      res.status(400).json({ error: 'يرجى إدخال اسم العميل وتاريخ الوصول والمغادرة.' });
      return;
    }

    const status: OpportunityStatus = body.status || 'Pending';
    const payOnArrival = Boolean(body.payOnArrival);
    const operaNo = (body.operaConfirmationNo || '').trim();

    if (requiresOperaNumber(status, payOnArrival) && !operaNo) {
      res.status(400).json({
        error:
          'التحويل إلى حالة Confirmed أو Awaiting Arrival (بدون الدفع عند الوصول) يتطلب رقم تأكيد OPERA صالح.',
      });
      return;
    }

    const category = body.category || 'Rooms';
    const fin = calculateOpportunityFinancials(
      {
        category,
        arrivalDate: body.arrivalDate,
        departureDate: body.departureDate,
        roomsCount: Number(body.roomsCount) || 1,
        baseRatePerNight: Number(body.baseRatePerNight) || 0,
        mealsAmount: Number(body.mealsAmount) || 0,
        extrasAmount: Number(body.extrasAmount) || 0,
        discountAmount: Number(body.discountAmount) || 0,
        applyMunicipalityTax: body.applyMunicipalityTax,
      },
      db.settings
    );

    const maxNum = db.opportunities.reduce((max, o) => {
      const m = o.id.match(/ICT-(\d+)/);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 1000);

    const nowIso = new Date().toISOString();
    const created: Opportunity = {
      id: `ICT-${maxNum + 1}`,
      category,
      status,
      clientName: String(body.clientName).trim(),
      companyName: String(body.companyName || '').trim() || 'ضيف فردي',
      phone: String(body.phone || '').trim(),
      email: String(body.email || '').trim(),
      source: String(body.source || db.settings.bookingSources[0] || 'Direct'),
      assignedAgent: String(
        body.assignedAgent || db.settings.reservationsStaff[0] || 'Agent'
      ),
      department: body.department || 'Reservations',
      arrivalDate: body.arrivalDate,
      departureDate: body.departureDate,
      nights: fin.nights,
      roomsCount: Math.max(1, Number(body.roomsCount) || 1),
      roomNights: fin.roomNights,
      roomTypeOrHall: String(body.roomTypeOrHall || db.settings.roomTypes[0]),
      packageName: String(body.packageName || db.settings.packages[0]),
      baseRatePerNight: Number(body.baseRatePerNight) || 0,
      mealsAmount: Number(body.mealsAmount) || 0,
      extrasAmount: Number(body.extrasAmount) || 0,
      discountAmount: Number(body.discountAmount) || 0,
      applyMunicipalityTax: fin.applyMunicipalityTax,
      subtotalBeforeTax: fin.subtotalBeforeTax,
      vatAmount: fin.vatAmount,
      municipalityAmount: fin.municipalityAmount,
      totalAmount: fin.totalAmount,
      adr: fin.adr,
      payOnArrival,
      operaConfirmationNo: operaNo,
      nextFollowUpDate: body.nextFollowUpDate || db.settings.referenceDate,
      notes: String(body.notes || ''),
      transferInfo: body.transferInfo,
      followUps: Array.isArray(body.followUps) ? body.followUps : [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.opportunities.unshift(created);
    writeDatabase(db);
    res.status(201).json({ opportunity: created, state: db });
  });

  app.patch('/api/opportunities/:id', (req, res) => {
    const db = readDatabase();
    const idx = db.opportunities.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الفرصة غير موجودة.' });
      return;
    }

    const current = db.opportunities[idx];
    const patch = req.body as Partial<Opportunity>;

    const nextStatus = patch.status ?? current.status;
    const nextPayOnArrival = patch.payOnArrival ?? current.payOnArrival;
    const nextOperaNo = (
      patch.operaConfirmationNo ?? current.operaConfirmationNo
    ).trim();

    if (requiresOperaNumber(nextStatus, nextPayOnArrival) && !nextOperaNo) {
      res.status(400).json({
        error:
          'يتطلب إدخال رقم تأكيد OPERA صالح قبل التحويل إلى هذه الحالة.',
      });
      return;
    }

    const merged: Opportunity = {
      ...current,
      ...patch,
      status: nextStatus,
      payOnArrival: nextPayOnArrival,
      operaConfirmationNo: nextOperaNo,
      updatedAt: new Date().toISOString(),
    };

    const fin = calculateOpportunityFinancials(
      {
        category: merged.category,
        arrivalDate: merged.arrivalDate,
        departureDate: merged.departureDate,
        roomsCount: merged.roomsCount,
        baseRatePerNight: merged.baseRatePerNight,
        mealsAmount: merged.mealsAmount,
        extrasAmount: merged.extrasAmount,
        discountAmount: merged.discountAmount,
        applyMunicipalityTax: merged.applyMunicipalityTax,
      },
      db.settings
    );

    merged.nights = fin.nights;
    merged.roomNights = fin.roomNights;
    merged.subtotalBeforeTax = fin.subtotalBeforeTax;
    merged.municipalityAmount = fin.municipalityAmount;
    merged.vatAmount = fin.vatAmount;
    merged.totalAmount = fin.totalAmount;
    merged.adr = fin.adr;

    db.opportunities[idx] = merged;
    writeDatabase(db);
    res.json({ opportunity: merged, state: db });
  });

  app.post('/api/opportunities/:id/transfer', (req, res) => {
    const db = readDatabase();
    const idx = db.opportunities.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الفرصة غير موجودة.' });
      return;
    }

    const { sentBy, fromDepartment, notes } = req.body as {
      sentBy?: string;
      fromDepartment?: 'Reservations' | 'Sales';
      notes?: string;
    };

    if (!sentBy?.trim()) {
      res.status(400).json({ error: 'يرجى تحديد اسم الموظف المرسل.' });
      return;
    }

    const opp = db.opportunities[idx];
    opp.status = 'Sent to Sales';
    opp.transferInfo = {
      sentBy: sentBy.trim(),
      fromDepartment: fromDepartment || 'Reservations',
      targetDepartment: 'Sales',
      notes: (notes || '').trim(),
      sentAt: new Date().toISOString(),
      salesAccepted: false,
    };
    opp.updatedAt = new Date().toISOString();

    writeDatabase(db);
    res.json({ opportunity: opp, state: db });
  });

  app.post('/api/opportunities/:id/accept-transfer', (req, res) => {
    const db = readDatabase();
    const idx = db.opportunities.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الفرصة غير موجودة.' });
      return;
    }

    const { acceptedBy } = req.body as { acceptedBy?: string };
    if (!acceptedBy?.trim()) {
      res.status(400).json({ error: 'يرجى تحديد اسم موظف المبيعات المستلم.' });
      return;
    }

    const opp = db.opportunities[idx];
    opp.department = 'Sales';
    opp.assignedAgent = acceptedBy.trim();
    opp.transferInfo = {
      sentBy: opp.transferInfo?.sentBy || opp.assignedAgent,
      fromDepartment: opp.transferInfo?.fromDepartment || 'Reservations',
      targetDepartment: 'Sales',
      notes: opp.transferInfo?.notes || '',
      sentAt: opp.transferInfo?.sentAt || new Date().toISOString(),
      salesAccepted: true,
      acceptedBy: acceptedBy.trim(),
      acceptedAt: new Date().toISOString(),
    };
    opp.updatedAt = new Date().toISOString();

    writeDatabase(db);
    res.json({ opportunity: opp, state: db });
  });

  app.post('/api/opportunities/:id/followups', (req, res) => {
    const db = readDatabase();
    const idx = db.opportunities.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'الفرصة غير موجودة.' });
      return;
    }

    const body = req.body as Partial<FollowUpLog> & {
      newStatus?: OpportunityStatus;
      operaConfirmationNo?: string;
    };

    const opp = db.opportunities[idx];
    if (body.newStatus) {
      const operaNo = (body.operaConfirmationNo ?? opp.operaConfirmationNo).trim();
      if (requiresOperaNumber(body.newStatus, opp.payOnArrival) && !operaNo) {
        res.status(400).json({
          error: 'يتطلب رقم تأكيد OPERA صالح للتحويل إلى هذه الحالة.',
        });
        return;
      }
      opp.status = body.newStatus;
      opp.operaConfirmationNo = operaNo;
    }

    const log: FollowUpLog = {
      id: `fu-${Date.now()}`,
      date: body.date || db.settings.referenceDate,
      channel: body.channel || 'Phone',
      outcome: String(body.outcome || '').trim() || 'تم التواصل',
      notes: String(body.notes || '').trim(),
      nextAction: String(body.nextAction || '').trim(),
      nextFollowUpDate: body.nextFollowUpDate,
      agentName: String(body.agentName || opp.assignedAgent),
    };

    opp.followUps.unshift(log);
    if (body.nextFollowUpDate) {
      opp.nextFollowUpDate = body.nextFollowUpDate;
    }
    opp.updatedAt = new Date().toISOString();

    writeDatabase(db);
    res.json({ opportunity: opp, state: db });
  });

  app.post('/api/alerts/dismiss', (req, res) => {
    const db = readDatabase();
    const { alertId } = req.body as { alertId?: string };
    if (alertId && !db.dismissedAlertIds.includes(alertId)) {
      db.dismissedAlertIds.push(alertId);
      writeDatabase(db);
    }
    res.json(db);
  });

  // 3. PM Folios
  app.post('/api/pm-folios', (req, res) => {
    const db = readDatabase();
    const body = req.body as Partial<PmFolio>;
    if (!body.pmNumber || !body.accountName) {
      res.status(400).json({ error: 'يرجى إدخال رقم الـ PM واسم الحساب.' });
      return;
    }

    const created: PmFolio = {
      id: `pm-${Date.now()}`,
      pmNumber: String(body.pmNumber).trim(),
      accountName: String(body.accountName).trim(),
      department: body.department || 'Reservations',
      amount: Math.max(0, Number(body.amount) || 0),
      status: body.status || 'Open',
      dueDate: body.dueDate || db.settings.referenceDate,
      notes: String(body.notes || '').trim(),
      closedAt: body.status === 'Closed' ? new Date().toISOString() : undefined,
    };
    db.pmFolios.unshift(created);
    writeDatabase(db);
    res.status(201).json({ folio: created, state: db });
  });

  app.patch('/api/pm-folios/:id', (req, res) => {
    const db = readDatabase();
    const idx = db.pmFolios.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المحفظة غير موجودة.' });
      return;
    }
    const patch = req.body as Partial<PmFolio>;
    const updated: PmFolio = {
      ...db.pmFolios[idx],
      ...patch,
      closedAt:
        patch.status === 'Closed'
          ? db.pmFolios[idx].closedAt || new Date().toISOString()
          : db.pmFolios[idx].closedAt,
    };
    db.pmFolios[idx] = updated;
    writeDatabase(db);
    res.json({ folio: updated, state: db });
  });

  app.delete('/api/pm-folios/:id', (req, res) => {
    const db = readDatabase();
    db.pmFolios = db.pmFolios.filter((p) => p.id !== req.params.id);
    writeDatabase(db);
    res.json(db);
  });

  // 3B. Calendar Tasks & Supervisor Employee Alerts
  app.post('/api/calendar-tasks', (req, res) => {
    const db = readDatabase();
    const body = req.body as Partial<CalendarTask>;
    if (!body.title?.trim() || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
      res.status(400).json({
        error: 'يرجى إدخال عنوان المهمة أو التنبيه وتحديد التاريخ الصحيح.',
      });
      return;
    }
    const kind =
      body.kind === 'supervisor_alert' || body.kind === 'alert' || body.kind === 'task'
        ? body.kind
        : 'task';
    const created: CalendarTask = {
      id: `ct-${Date.now()}`,
      title: String(body.title).trim(),
      date: body.date,
      time: body.time ? String(body.time).trim() : undefined,
      kind,
      assignedTo: String(
        body.assignedTo || db.settings.reservationsStaff[0] || 'Staff'
      ).trim(),
      createdBy: String(
        body.createdBy || (kind === 'supervisor_alert' ? 'مشرف القسم' : 'الموظف')
      ).trim(),
      priority: body.priority === 'urgent' ? 'urgent' : 'normal',
      notes: body.notes ? String(body.notes).trim() : '',
      completed: Boolean(body.completed),
      dismissed: false,
      createdAt: new Date().toISOString(),
    };
    db.calendarTasks = [created, ...(db.calendarTasks || [])];
    writeDatabase(db);
    res.status(201).json({ task: created, state: db });
  });

  app.patch('/api/calendar-tasks/:id', (req, res) => {
    const db = readDatabase();
    const tasks = db.calendarTasks || [];
    const idx = tasks.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'المهمة أو التنبيه غير موجود.' });
      return;
    }
    const patch = req.body as Partial<CalendarTask>;
    const updated: CalendarTask = {
      ...tasks[idx],
      ...patch,
    };
    tasks[idx] = updated;
    db.calendarTasks = tasks;
    writeDatabase(db);
    res.json({ task: updated, state: db });
  });

  app.delete('/api/calendar-tasks/:id', (req, res) => {
    const db = readDatabase();
    db.calendarTasks = (db.calendarTasks || []).filter((t) => t.id !== req.params.id);
    writeDatabase(db);
    res.json(db);
  });

  // 4. OPERA PDF Upload & Parsers
  app.post('/api/reports/matrix/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'يرجى اختيار ملف PDF للرفع.' });
        return;
      }
      const target = req.query.target === 'honeymoon' ? 'honeymoon' : 'main';
      const parsed = await parseMatrixPdf(req.file.buffer, req.file.originalname);
      const db = readDatabase();
      let ctx: Record<string, unknown> = {};
      if (typeof req.body?.context === 'string') {
        try {
          ctx = JSON.parse(req.body.context);
        } catch {
          ctx = {};
        }
      }
      const journalRep = (ctx.journalReport as typeof db.journalReport) || db.journalReport;
      const cancelledRep = (ctx.cancelledReport as typeof db.cancelledReport) || db.cancelledReport;
      const keywords = Array.isArray(ctx.honeymoonKeywords)
        ? (ctx.honeymoonKeywords as string[])
        : db.settings.honeymoonKeywords;

      let comprehensiveReport = db.comprehensiveReport;
      if (target === 'honeymoon') {
        db.honeymoonMatrixReport = parsed;
      } else {
        db.matrixReport = parsed;
        comprehensiveReport = syncComprehensiveFromReports(
          parsed,
          journalRep,
          cancelledRep,
          keywords
        );
        db.comprehensiveReport = comprehensiveReport;
      }
      writeDatabase(db);
      res.json({ report: parsed, comprehensiveReport, state: db });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل قراءة ملف Matrix PDF.';
      res.status(400).json({ error: msg });
    }
  });

  app.get('/api/reports/matrix/sample-pdf', (_req, res) => {
    const buf = buildSampleMatrixPdfBuffer();
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="OPERA_Sample_Matrix.pdf"'
    );
    res.send(buf);
  });

  app.post('/api/reports/journal/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'يرجى اختيار ملف PDF للرفع.' });
        return;
      }
      const parsed = await parseJournalPdf(req.file.buffer, req.file.originalname);
      const db = readDatabase();
      let ctx: Record<string, unknown> = {};
      if (typeof req.body?.context === 'string') {
        try {
          ctx = JSON.parse(req.body.context);
        } catch {
          ctx = {};
        }
      }
      const matrixRep = (ctx.matrixReport as typeof db.matrixReport) || db.matrixReport;
      const cancelledRep = (ctx.cancelledReport as typeof db.cancelledReport) || db.cancelledReport;
      const keywords = Array.isArray(ctx.honeymoonKeywords)
        ? (ctx.honeymoonKeywords as string[])
        : db.settings.honeymoonKeywords;

      const comprehensiveReport = syncComprehensiveFromReports(
        matrixRep,
        parsed,
        cancelledRep,
        keywords
      );
      db.journalReport = parsed;
      db.comprehensiveReport = comprehensiveReport;
      writeDatabase(db);
      res.json({ report: parsed, comprehensiveReport, state: db });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'فشل قراءة ملف Journal PDF.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/reports/cancelled/upload', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'يرجى اختيار ملف PDF للرفع.' });
        return;
      }
      const parsed = await parseCancelledPdf(req.file.buffer, req.file.originalname);
      const db = readDatabase();
      let ctx: Record<string, unknown> = {};
      if (typeof req.body?.context === 'string') {
        try {
          ctx = JSON.parse(req.body.context);
        } catch {
          ctx = {};
        }
      }
      const matrixRep = (ctx.matrixReport as typeof db.matrixReport) || db.matrixReport;
      const journalRep = (ctx.journalReport as typeof db.journalReport) || db.journalReport;
      const keywords = Array.isArray(ctx.honeymoonKeywords)
        ? (ctx.honeymoonKeywords as string[])
        : db.settings.honeymoonKeywords;

      const comprehensiveReport = syncComprehensiveFromReports(
        matrixRep,
        journalRep,
        parsed,
        keywords
      );
      db.cancelledReport = parsed;
      db.comprehensiveReport = comprehensiveReport;
      writeDatabase(db);
      res.json({ report: parsed, comprehensiveReport, state: db });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'فشل قراءة ملف Cancelled Reservations PDF.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/reports/comprehensive/sync', (req, res) => {
    const db = readDatabase();
    const matrixRep = req.body?.matrixReport || db.matrixReport;
    const journalRep = req.body?.journalReport || db.journalReport;
    const cancelledRep = req.body?.cancelledReport || db.cancelledReport;
    const keywords = Array.isArray(req.body?.honeymoonKeywords)
      ? req.body.honeymoonKeywords
      : db.settings.honeymoonKeywords;

    db.comprehensiveReport = syncComprehensiveFromReports(
      matrixRep,
      journalRep,
      cancelledRep,
      keywords
    );
    writeDatabase(db);
    res.json(db);
  });

  app.put('/api/reports/comprehensive', (req, res) => {
    const db = readDatabase();
    if (!req.body || typeof req.body !== 'object') {
      res.status(400).json({ error: 'بيانات التقرير الشامل غير صالحة.' });
      return;
    }
    db.comprehensiveReport = {
      ...db.comprehensiveReport,
      ...req.body,
      lastSyncedAt: new Date().toISOString(),
    };
    writeDatabase(db);
    res.json(db);
  });

  // 5. ExcelJS Exports
  app.post('/api/export/opportunities', async (req, res) => {
    const db = readDatabase();
    const list = Array.isArray(req.body?.opportunities)
      ? (req.body.opportunities as Opportunity[])
      : db.opportunities.filter((o) => !o.deleted);
    const buf = await exportOpportunitiesExcel(list);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Commercial_Ops_Opportunities.xlsx"'
    );
    res.send(buf);
  });

  const handleExportMatrix = async (req: express.Request, res: express.Response) => {
    const db = readDatabase();
    if (req.query.scope === 'honeymoon') {
      const source = db.honeymoonMatrixReport || db.matrixReport;
      const keywords = db.settings.honeymoonKeywords.map((k) => k.toLowerCase());
      const rows = Array.isArray(req.body?.rows)
        ? req.body.rows
        : source.rows.filter((r) =>
            keywords.some((kw) =>
              `${r.rateCode} ${r.roomCategoryLabel}`.toLowerCase().includes(kw)
            )
          );
      const buf = await exportHoneymoonExcel(rows);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="Commercial_Ops_Honeymoon_Matrix.xlsx"'
      );
      res.send(buf);
      return;
    }
    const matrixRep = req.body?.matrixReport || db.matrixReport;
    const buf = await exportMatrixExcel(matrixRep);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="Commercial_Ops_Matrix.xlsx"');
    res.send(buf);
  };
  app.get('/api/export/matrix', handleExportMatrix);
  app.post('/api/export/matrix', handleExportMatrix);

  const handleExportJournal = async (req: express.Request, res: express.Response) => {
    const db = readDatabase();
    const journalRep = req.body?.journalReport || db.journalReport;
    const buf = await exportJournalExcel(journalRep);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="Commercial_Ops_Journal.xlsx"');
    res.send(buf);
  };
  app.get('/api/export/journal', handleExportJournal);
  app.post('/api/export/journal', handleExportJournal);

  const handleExportCancelled = async (req: express.Request, res: express.Response) => {
    const db = readDatabase();
    const cancelledRep = req.body?.cancelledReport || db.cancelledReport;
    const buf = await exportCancelledExcel(cancelledRep);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Commercial_Ops_Revenue_Loss.xlsx"'
    );
    res.send(buf);
  };
  app.get('/api/export/cancelled', handleExportCancelled);
  app.post('/api/export/cancelled', handleExportCancelled);

  const handleExportComprehensive = async (req: express.Request, res: express.Response) => {
    const db = readDatabase();
    const compRep = req.body?.comprehensiveReport || db.comprehensiveReport;
    const buf = await exportComprehensiveExcel(compRep);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Commercial_Ops_Upselling_Comprehensive.xlsx"'
    );
    res.send(buf);
  };
  app.get('/api/export/comprehensive', handleExportComprehensive);
  app.post('/api/export/comprehensive', handleExportComprehensive);

  const handleExportBackup = async (req: express.Request, res: express.Response) => {
    const db = req.body?.db || readDatabase();
    const buf = await exportFullBackupExcel(db);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Commercial_Ops_Full_Backup_${db.settings.referenceDate}.xlsx"`
    );
    res.send(buf);
  };
  app.get('/api/export/backup', handleExportBackup);
  app.post('/api/export/backup', handleExportBackup);

  // 6. Taif Competitor Rates (Xotelo API + Cache)
  app.get('/api/taif-rates', async (req, res) => {
    try {
      const db = readDatabase();
      const chkIn =
        typeof req.query.chkIn === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.chkIn)
          ? req.query.chkIn
          : db.settings.referenceDate;

      const defaultOutDate = new Date(`${chkIn}T00:00:00Z`);
      defaultOutDate.setUTCDate(defaultOutDate.getUTCDate() + 1);
      const fallbackOut = defaultOutDate.toISOString().slice(0, 10);

      const chkOut =
        typeof req.query.chkOut === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.chkOut)
          ? req.query.chkOut
          : fallbackOut;

      const adults = Math.min(6, Math.max(1, Number(req.query.adults) || 2));
      const forceRefresh = req.query.refresh === 'true';

      const data = await fetchTaifHotelRates({ chkIn, chkOut, adults, forceRefresh });
      res.json(data);
    } catch (err) {
      res.status(502).json({
        error:
          err instanceof Error
            ? err.message
            : 'تعذر الاتصال بخدمة أسعار الفنادق اللحظية.',
      });
    }
  });

  // 7. Executive Personal Assistant (Gemini API + Deterministic Live Data Fallback)
  app.get('/api/assistant/briefing', async (req, res) => {
    const db = readDatabase();
    const lang = req.query.lang === 'en' ? 'en' : 'ar';
    const result = await generateAssistantResponse({
      db,
      mode: 'briefing',
      lang,
    });
    res.json(result);
  });

  app.post('/api/assistant/briefing', async (req, res) => {
    const db = req.body?.db?.settings ? req.body.db : readDatabase();
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    const result = await generateAssistantResponse({
      db,
      mode: 'briefing',
      lang,
    });
    res.json(result);
  });

  app.post('/api/assistant/chat', async (req, res) => {
    const db = req.body?.db?.settings ? req.body.db : readDatabase();
    const message = String(req.body?.message || '').trim();
    const lang = req.body?.lang === 'en' ? 'en' : 'ar';
    if (!message) {
      res.status(400).json({ error: 'يرجى كتابة السؤال أو الطلب.' });
      return;
    }
    const result = await generateAssistantResponse({
      db,
      message,
      mode: 'chat',
      lang,
    });
    res.json(result);
  });

  // Frontend middleware / static serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Commercial Operations Server running on port ${PORT}`);
  });
}

startServer();
