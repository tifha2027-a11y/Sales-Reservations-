import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase.ts';
import type {
  AppDatabase,
  CalendarTask,
  CancelledReportData,
  ComprehensiveReportData,
  FollowUpChannel,
  FollowUpLog,
  JournalReportData,
  MatrixReportData,
  Opportunity,
  OpportunityStatus,
  PmFolio,
  SystemSettings,
} from '../types/system.ts';
import { calculateOpportunityFinancials } from '../utils/calculations.ts';

function toIsoString(val: unknown, fallback: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallback;
}

function clampStr(val: unknown, max: number, fallback = ''): string {
  return String(val ?? fallback).trim().slice(0, max);
}

function requiresOperaNumber(status: OpportunityStatus, payOnArrival: boolean): boolean {
  if (status === 'Confirmed') return true;
  if (status === 'Awaiting Arrival' && !payOnArrival) return true;
  return false;
}

function emptyMatrixReport(): MatrixReportData {
  return {
    fileName: '',
    uploadedAt: '',
    totalNights: 0,
    totalRevenue: 0,
    adr: 0,
    marketSegments: [],
    rows: [],
  };
}

function emptyJournalReport(): JournalReportData {
  return {
    fileName: '',
    uploadedAt: '',
    entries: [],
    roomPackageTotal: 0,
    upsellingTotal: 0,
    grandNetTotal: 0,
  };
}

function emptyCancelledReport(): CancelledReportData {
  return {
    fileName: '',
    uploadedAt: '',
    grandTotalNights: 0,
    grandTotalLoss: 0,
    rows: [],
  };
}

function emptyComprehensiveReport(): ComprehensiveReportData {
  return {
    lastSyncedAt: new Date().toISOString(),
    upsellingPackages: [],
    upsellExecutiveSuite: [],
    stayAndDine: [],
    honeymoonersOffer: [],
    reservationCancellations: {
      totalNights: 0,
      revenueLoss: 0,
      note: '',
    },
  };
}

function sanitizeOpportunityPayload(
  opp: Opportunity,
  ownerId: string,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clampStr(opp.id, 64),
    ownerId,
    category: opp.category,
    status: opp.status,
    clientName: clampStr(opp.clientName, 200) || 'Guest',
    companyName: clampStr(opp.companyName, 200) || 'ضيف فردي',
    phone: clampStr(opp.phone, 60),
    email: clampStr(opp.email, 200),
    source: clampStr(opp.source, 120),
    assignedAgent: clampStr(opp.assignedAgent, 120),
    department: opp.department,
    arrivalDate: clampStr(opp.arrivalDate, 20),
    departureDate: clampStr(opp.departureDate, 20),
    nights: Number(opp.nights) || 0,
    roomsCount: Math.max(1, Number(opp.roomsCount) || 1),
    roomNights: Number(opp.roomNights) || 0,
    roomTypeOrHall: clampStr(opp.roomTypeOrHall, 200),
    packageName: clampStr(opp.packageName, 200),
    baseRatePerNight: Math.max(0, Number(opp.baseRatePerNight) || 0),
    mealsAmount: Math.max(0, Number(opp.mealsAmount) || 0),
    extrasAmount: Math.max(0, Number(opp.extrasAmount) || 0),
    discountAmount: Math.max(0, Number(opp.discountAmount) || 0),
    applyMunicipalityTax: Boolean(opp.applyMunicipalityTax),
    subtotalBeforeTax: Number(opp.subtotalBeforeTax) || 0,
    vatAmount: Number(opp.vatAmount) || 0,
    municipalityAmount: Number(opp.municipalityAmount) || 0,
    totalAmount: Number(opp.totalAmount) || 0,
    adr: Number(opp.adr) || 0,
    payOnArrival: Boolean(opp.payOnArrival),
    operaConfirmationNo: clampStr(opp.operaConfirmationNo, 80),
    nextFollowUpDate: clampStr(opp.nextFollowUpDate, 20),
    notes: clampStr(opp.notes, 2000),
    followUps: Array.isArray(opp.followUps) ? opp.followUps.slice(0, 100) : [],
    updatedAt: serverTimestamp(),
  };
  if (opp.transferInfo) {
    payload.transferInfo = opp.transferInfo;
  }
  if (typeof opp.dismissedAlert === 'boolean') {
    payload.dismissedAlert = opp.dismissedAlert;
  }
  if (typeof opp.deleted === 'boolean') {
    payload.deleted = opp.deleted;
  }
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function sanitizePmFolioPayload(
  folio: PmFolio,
  ownerId: string,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clampStr(folio.id, 64),
    ownerId,
    pmNumber: clampStr(folio.pmNumber, 64),
    accountName: clampStr(folio.accountName, 200),
    department: folio.department,
    amount: Math.max(0, Number(folio.amount) || 0),
    status: folio.status,
    dueDate: clampStr(folio.dueDate, 20),
    notes: clampStr(folio.notes, 1000),
    updatedAt: serverTimestamp(),
  };
  if (folio.closedAt) {
    payload.closedAt = clampStr(folio.closedAt, 60);
  }
  if (typeof folio.dismissedAlert === 'boolean') {
    payload.dismissedAlert = folio.dismissedAlert;
  }
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function sanitizeCalendarTaskPayload(
  task: CalendarTask,
  ownerId: string,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    id: clampStr(task.id, 64),
    ownerId,
    title: clampStr(task.title, 300),
    date: clampStr(task.date, 20),
    kind: task.kind,
    assignedTo: clampStr(task.assignedTo, 120),
    createdBy: clampStr(task.createdBy, 120),
    priority: task.priority,
    completed: Boolean(task.completed),
    updatedAt: serverTimestamp(),
  };
  if (task.time) {
    payload.time = clampStr(task.time, 20);
  }
  if (typeof task.notes === 'string') {
    payload.notes = clampStr(task.notes, 1000);
  }
  if (typeof task.dismissed === 'boolean') {
    payload.dismissed = task.dismissed;
  }
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export async function checkWorkspaceExists(workspaceId: string): Promise<boolean> {
  const path = `workspaces/${workspaceId}`;
  try {
    const snap = await getDoc(doc(db, 'workspaces', workspaceId));
    return snap.exists() && snap.data()?.initialized === true;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function initializeWorkspaceWithSeed(
  workspaceId: string,
  ownerId: string,
  seedDb: AppDatabase,
  workspaceName = 'منظومة العمليات التجارية'
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  try {
    const existingWs = await getDoc(doc(db, 'workspaces', workspaceId));
    if (existingWs.exists() && existingWs.data()?.initialized === true) {
      return;
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'workspaces', workspaceId), {
      ownerId,
      name: clampStr(workspaceName, 160) || 'منظومة العمليات التجارية',
      initialized: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'workspaces', workspaceId, 'config', 'settings'), {
      ownerId,
      settings: seedDb.settings,
      dismissedAlertIds: (seedDb.dismissedAlertIds || []).slice(0, 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const opp of seedDb.opportunities) {
      const oppRef = doc(db, 'workspaces', workspaceId, 'opportunities', opp.id);
      batch.set(oppRef, sanitizeOpportunityPayload(opp, ownerId, true));
    }

    for (const folio of seedDb.pmFolios) {
      const folioRef = doc(db, 'workspaces', workspaceId, 'pmFolios', folio.id);
      batch.set(folioRef, sanitizePmFolioPayload(folio, ownerId, true));
    }

    for (const task of seedDb.calendarTasks || []) {
      const taskRef = doc(db, 'workspaces', workspaceId, 'calendarTasks', task.id);
      batch.set(taskRef, sanitizeCalendarTaskPayload(task, ownerId, true));
    }

    const reportEntries: Array<[string, unknown]> = [
      ['matrix', seedDb.matrixReport],
      ['journal', seedDb.journalReport],
      ['cancelled', seedDb.cancelledReport],
      ['comprehensive', seedDb.comprehensiveReport],
    ];
    if (seedDb.honeymoonMatrixReport) {
      reportEntries.push(['honeymoonMatrix', seedDb.honeymoonMatrixReport]);
    }
    for (const [reportType, data] of reportEntries) {
      batch.set(doc(db, 'workspaces', workspaceId, 'reports', reportType), {
        ownerId,
        reportType,
        data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }
}

export async function resetWorkspaceInFirestore(
  workspaceId: string,
  ownerId: string,
  seedDb: AppDatabase
): Promise<void> {
  const wsPath = `workspaces/${workspaceId}`;
  try {
    const subcols = ['opportunities', 'pmFolios', 'calendarTasks', 'reports'] as const;
    const batch = writeBatch(db);

    for (const sub of subcols) {
      const q = query(
        collection(db, 'workspaces', workspaceId, sub),
        where('ownerId', '==', ownerId),
        limit(200)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        batch.delete(docSnap.ref);
      });
    }

    batch.set(doc(db, 'workspaces', workspaceId, 'config', 'settings'), {
      ownerId,
      settings: seedDb.settings,
      dismissedAlertIds: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const opp of seedDb.opportunities) {
      batch.set(
        doc(db, 'workspaces', workspaceId, 'opportunities', opp.id),
        sanitizeOpportunityPayload(opp, ownerId, true)
      );
    }
    for (const folio of seedDb.pmFolios) {
      batch.set(
        doc(db, 'workspaces', workspaceId, 'pmFolios', folio.id),
        sanitizePmFolioPayload(folio, ownerId, true)
      );
    }
    for (const task of seedDb.calendarTasks || []) {
      batch.set(
        doc(db, 'workspaces', workspaceId, 'calendarTasks', task.id),
        sanitizeCalendarTaskPayload(task, ownerId, true)
      );
    }
    const reportEntries: Array<[string, unknown]> = [
      ['matrix', seedDb.matrixReport],
      ['journal', seedDb.journalReport],
      ['cancelled', seedDb.cancelledReport],
      ['comprehensive', seedDb.comprehensiveReport],
    ];
    for (const [reportType, data] of reportEntries) {
      batch.set(doc(db, 'workspaces', workspaceId, 'reports', reportType), {
        ownerId,
        reportType,
        data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, wsPath);
  }
}

export function subscribeWorkspaceState(
  workspaceId: string,
  ownerId: string,
  onUpdate: (dbState: AppDatabase) => void
): () => void {
  let settings: SystemSettings | null = null;
  let dismissedAlertIds: string[] = [];
  let opportunities: Opportunity[] = [];
  let pmFolios: PmFolio[] = [];
  let calendarTasks: CalendarTask[] = [];
  let matrixReport: MatrixReportData = emptyMatrixReport();
  let honeymoonMatrixReport: MatrixReportData | null = null;
  let journalReport: JournalReportData = emptyJournalReport();
  let cancelledReport: CancelledReportData = emptyCancelledReport();
  let comprehensiveReport: ComprehensiveReportData = emptyComprehensiveReport();

  const emitIfReady = () => {
    if (!settings) return;
    onUpdate({
      settings,
      opportunities,
      pmFolios,
      calendarTasks,
      matrixReport,
      honeymoonMatrixReport,
      journalReport,
      cancelledReport,
      comprehensiveReport,
      dismissedAlertIds,
    });
  };

  const configPath = `workspaces/${workspaceId}/config/settings`;
  const unsubConfig = onSnapshot(
    doc(db, 'workspaces', workspaceId, 'config', 'settings'),
    (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        settings = d.settings as SystemSettings;
        dismissedAlertIds = Array.isArray(d.dismissedAlertIds) ? d.dismissedAlertIds : [];
        emitIfReady();
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, configPath)
  );

  const oppPath = `workspaces/${workspaceId}/opportunities`;
  const unsubOpps = onSnapshot(
    query(
      collection(db, 'workspaces', workspaceId, 'opportunities'),
      where('ownerId', '==', ownerId),
      limit(200)
    ),
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: Opportunity[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        list.push({
          ...(raw as Opportunity),
          id: d.id,
          createdAt: toIsoString(raw.createdAt, nowIso),
          updatedAt: toIsoString(raw.updatedAt, nowIso),
        });
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      opportunities = list;
      emitIfReady();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, oppPath)
  );

  const pmPath = `workspaces/${workspaceId}/pmFolios`;
  const unsubPm = onSnapshot(
    query(
      collection(db, 'workspaces', workspaceId, 'pmFolios'),
      where('ownerId', '==', ownerId),
      limit(200)
    ),
    (snap) => {
      const list: PmFolio[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        list.push({
          ...(raw as PmFolio),
          id: d.id,
        });
      });
      pmFolios = list;
      emitIfReady();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, pmPath)
  );

  const taskPath = `workspaces/${workspaceId}/calendarTasks`;
  const unsubTasks = onSnapshot(
    query(
      collection(db, 'workspaces', workspaceId, 'calendarTasks'),
      where('ownerId', '==', ownerId),
      limit(200)
    ),
    (snap) => {
      const nowIso = new Date().toISOString();
      const list: CalendarTask[] = [];
      snap.forEach((d) => {
        const raw = d.data();
        list.push({
          ...(raw as CalendarTask),
          id: d.id,
          createdAt: toIsoString(raw.createdAt, nowIso),
        });
      });
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      calendarTasks = list;
      emitIfReady();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, taskPath)
  );

  const repPath = `workspaces/${workspaceId}/reports`;
  const unsubReports = onSnapshot(
    query(
      collection(db, 'workspaces', workspaceId, 'reports'),
      where('ownerId', '==', ownerId),
      limit(10)
    ),
    (snap) => {
      snap.forEach((d) => {
        const raw = d.data();
        if (d.id === 'matrix' && raw.data) {
          matrixReport = raw.data as MatrixReportData;
        } else if (d.id === 'honeymoonMatrix' && raw.data) {
          honeymoonMatrixReport = raw.data as MatrixReportData;
        } else if (d.id === 'journal' && raw.data) {
          journalReport = raw.data as JournalReportData;
        } else if (d.id === 'cancelled' && raw.data) {
          cancelledReport = raw.data as CancelledReportData;
        } else if (d.id === 'comprehensive' && raw.data) {
          comprehensiveReport = raw.data as ComprehensiveReportData;
        }
      });
      emitIfReady();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, repPath)
  );

  return () => {
    unsubConfig();
    unsubOpps();
    unsubPm();
    unsubTasks();
    unsubReports();
  };
}

export async function saveSettingsFirestore(
  workspaceId: string,
  currentSettings: SystemSettings,
  patch: Partial<SystemSettings>
): Promise<void> {
  if (typeof patch.referenceDate === 'string' && patch.referenceDate < '2026-11-01') {
    throw new Error(
      'التاريخ المرجعي يجب أن يكون 2026-11-01 فما بعد. / Reference date must be >= 2026-11-01.'
    );
  }
  const path = `workspaces/${workspaceId}/config/settings`;
  try {
    const nextSettings: SystemSettings = { ...currentSettings, ...patch };
    await updateDoc(doc(db, 'workspaces', workspaceId, 'config', 'settings'), {
      settings: nextSettings,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function dismissAlertFirestore(
  workspaceId: string,
  alertId: string,
  currentDismissed: string[]
): Promise<void> {
  if (!alertId || currentDismissed.includes(alertId)) return;
  const path = `workspaces/${workspaceId}/config/settings`;
  try {
    const next = [...currentDismissed, clampStr(alertId, 120)].slice(-200);
    await updateDoc(doc(db, 'workspaces', workspaceId, 'config', 'settings'), {
      dismissedAlertIds: next,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createOpportunityFirestore(
  workspaceId: string,
  ownerId: string,
  body: Partial<Opportunity>,
  settings: SystemSettings,
  existingOpps: Opportunity[]
): Promise<void> {
  if (!body.clientName || !body.arrivalDate || !body.departureDate) {
    throw new Error('يرجى إدخال اسم العميل وتاريخ الوصول والمغادرة.');
  }
  const status: OpportunityStatus = body.status || 'Pending';
  const payOnArrival = Boolean(body.payOnArrival);
  const operaNo = clampStr(body.operaConfirmationNo, 80);

  if (requiresOperaNumber(status, payOnArrival) && !operaNo) {
    throw new Error(
      'التحويل إلى حالة Confirmed أو Awaiting Arrival (بدون الدفع عند الوصول) يتطلب رقم تأكيد OPERA صالح.'
    );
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
    settings
  );

  const maxNum = existingOpps.reduce((max, o) => {
    const m = o.id.match(/ICT-(\d+)/);
    return m ? Math.max(max, Number(m[1])) : max;
  }, 1000);
  const newId = `ICT-${maxNum + 1}`;
  const nowIso = new Date().toISOString();

  const created: Opportunity = {
    id: newId,
    category,
    status,
    clientName: clampStr(body.clientName, 200),
    companyName: clampStr(body.companyName, 200) || 'ضيف فردي',
    phone: clampStr(body.phone, 60),
    email: clampStr(body.email, 200),
    source: clampStr(body.source || settings.bookingSources[0] || 'Direct', 120),
    assignedAgent: clampStr(
      body.assignedAgent || settings.reservationsStaff[0] || 'Agent',
      120
    ),
    department: body.department || 'Reservations',
    arrivalDate: clampStr(body.arrivalDate, 20),
    departureDate: clampStr(body.departureDate, 20),
    nights: fin.nights,
    roomsCount: Math.max(1, Number(body.roomsCount) || 1),
    roomNights: fin.roomNights,
    roomTypeOrHall: clampStr(body.roomTypeOrHall || settings.roomTypes[0], 200),
    packageName: clampStr(body.packageName || settings.packages[0], 200),
    baseRatePerNight: Math.max(0, Number(body.baseRatePerNight) || 0),
    mealsAmount: Math.max(0, Number(body.mealsAmount) || 0),
    extrasAmount: Math.max(0, Number(body.extrasAmount) || 0),
    discountAmount: Math.max(0, Number(body.discountAmount) || 0),
    applyMunicipalityTax: fin.applyMunicipalityTax,
    subtotalBeforeTax: fin.subtotalBeforeTax,
    vatAmount: fin.vatAmount,
    municipalityAmount: fin.municipalityAmount,
    totalAmount: fin.totalAmount,
    adr: fin.adr,
    payOnArrival,
    operaConfirmationNo: operaNo,
    nextFollowUpDate: clampStr(body.nextFollowUpDate || settings.referenceDate, 20),
    notes: clampStr(body.notes, 2000),
    transferInfo: body.transferInfo,
    followUps: Array.isArray(body.followUps) ? body.followUps.slice(0, 100) : [],
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const path = `workspaces/${workspaceId}/opportunities/${newId}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'opportunities', newId),
      sanitizeOpportunityPayload(created, ownerId, true)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateOpportunityFirestore(
  workspaceId: string,
  ownerId: string,
  current: Opportunity,
  patch: Partial<Opportunity>,
  settings: SystemSettings
): Promise<void> {
  const nextStatus = patch.status ?? current.status;
  const nextPayOnArrival = patch.payOnArrival ?? current.payOnArrival;
  const nextOperaNo = clampStr(
    patch.operaConfirmationNo ?? current.operaConfirmationNo,
    80
  );

  if (requiresOperaNumber(nextStatus, nextPayOnArrival) && !nextOperaNo) {
    throw new Error('يتطلب إدخال رقم تأكيد OPERA صالح قبل التحويل إلى هذه الحالة.');
  }

  const merged: Opportunity = {
    ...current,
    ...patch,
    status: nextStatus,
    payOnArrival: nextPayOnArrival,
    operaConfirmationNo: nextOperaNo,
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
    settings
  );

  merged.nights = fin.nights;
  merged.roomNights = fin.roomNights;
  merged.subtotalBeforeTax = fin.subtotalBeforeTax;
  merged.municipalityAmount = fin.municipalityAmount;
  merged.vatAmount = fin.vatAmount;
  merged.totalAmount = fin.totalAmount;
  merged.adr = fin.adr;

  const fullSanitized = sanitizeOpportunityPayload(merged, ownerId, false);
  delete fullSanitized.id;
  delete fullSanitized.ownerId;

  const path = `workspaces/${workspaceId}/opportunities/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'opportunities', current.id), fullSanitized);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function transferOpportunityFirestore(
  workspaceId: string,
  current: Opportunity,
  payload: { sentBy: string; fromDepartment: 'Reservations' | 'Sales'; notes: string }
): Promise<void> {
  if (!payload.sentBy.trim()) {
    throw new Error('يرجى تحديد اسم الموظف المرسل.');
  }
  const path = `workspaces/${workspaceId}/opportunities/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'opportunities', current.id), {
      status: 'Sent to Sales',
      transferInfo: {
        sentBy: clampStr(payload.sentBy, 120),
        fromDepartment: payload.fromDepartment || 'Reservations',
        targetDepartment: 'Sales',
        notes: clampStr(payload.notes, 500),
        sentAt: new Date().toISOString(),
        salesAccepted: false,
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function acceptTransferFirestore(
  workspaceId: string,
  current: Opportunity,
  acceptedBy: string
): Promise<void> {
  if (!acceptedBy.trim()) {
    throw new Error('يرجى تحديد اسم موظف المبيعات المستلم.');
  }
  const path = `workspaces/${workspaceId}/opportunities/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'opportunities', current.id), {
      department: 'Sales',
      assignedAgent: clampStr(acceptedBy, 120),
      transferInfo: {
        sentBy: current.transferInfo?.sentBy || current.assignedAgent,
        fromDepartment: current.transferInfo?.fromDepartment || 'Reservations',
        targetDepartment: 'Sales',
        notes: current.transferInfo?.notes || '',
        sentAt: current.transferInfo?.sentAt || new Date().toISOString(),
        salesAccepted: true,
        acceptedBy: clampStr(acceptedBy, 120),
        acceptedAt: new Date().toISOString(),
      },
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addFollowUpFirestore(
  workspaceId: string,
  current: Opportunity,
  payload: {
    channel: FollowUpChannel;
    outcome: string;
    notes: string;
    nextAction: string;
    nextFollowUpDate?: string;
    newStatus?: OpportunityStatus;
    operaConfirmationNo?: string;
    agentName: string;
  },
  settings: SystemSettings
): Promise<void> {
  const nextStatus = payload.newStatus ?? current.status;
  const operaNo = clampStr(
    payload.operaConfirmationNo ?? current.operaConfirmationNo,
    80
  );
  if (payload.newStatus && requiresOperaNumber(payload.newStatus, current.payOnArrival) && !operaNo) {
    throw new Error('يتطلب رقم تأكيد OPERA صالح للتحويل إلى هذه الحالة.');
  }

  const log: FollowUpLog = {
    id: `fu-${Date.now()}`,
    date: settings.referenceDate,
    channel: payload.channel || 'Phone',
    outcome: clampStr(payload.outcome, 200) || 'تم التواصل',
    notes: clampStr(payload.notes, 500),
    nextAction: clampStr(payload.nextAction, 300),
    ...(payload.nextFollowUpDate ? { nextFollowUpDate: clampStr(payload.nextFollowUpDate, 20) } : {}),
    agentName: clampStr(payload.agentName || current.assignedAgent, 120),
  };

  const nextFollowUps = [log, ...(current.followUps || [])].slice(0, 100);
  const path = `workspaces/${workspaceId}/opportunities/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'opportunities', current.id), {
      followUps: nextFollowUps,
      status: nextStatus,
      operaConfirmationNo: operaNo,
      nextFollowUpDate: clampStr(
        payload.nextFollowUpDate || current.nextFollowUpDate,
        20
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createPmFolioFirestore(
  workspaceId: string,
  ownerId: string,
  body: Partial<PmFolio>,
  settings: SystemSettings
): Promise<void> {
  if (!body.pmNumber || !body.accountName) {
    throw new Error('يرجى إدخال رقم الـ PM واسم الحساب.');
  }
  const id = `pm-${Date.now()}`;
  const created: PmFolio = {
    id,
    pmNumber: clampStr(body.pmNumber, 64),
    accountName: clampStr(body.accountName, 200),
    department: body.department || 'Reservations',
    amount: Math.max(0, Number(body.amount) || 0),
    status: body.status || 'Open',
    dueDate: clampStr(body.dueDate || settings.referenceDate, 20),
    notes: clampStr(body.notes, 1000),
    closedAt: body.status === 'Closed' ? new Date().toISOString() : undefined,
  };
  const path = `workspaces/${workspaceId}/pmFolios/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'pmFolios', id),
      sanitizePmFolioPayload(created, ownerId, true)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updatePmFolioFirestore(
  workspaceId: string,
  ownerId: string,
  current: PmFolio,
  patch: Partial<PmFolio>
): Promise<void> {
  const updated: PmFolio = {
    ...current,
    ...patch,
    closedAt:
      patch.status === 'Closed'
        ? current.closedAt || new Date().toISOString()
        : current.closedAt,
  };
  const payload = sanitizePmFolioPayload(updated, ownerId, false);
  delete payload.id;
  delete payload.ownerId;
  const path = `workspaces/${workspaceId}/pmFolios/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'pmFolios', current.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deletePmFolioFirestore(
  workspaceId: string,
  id: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/pmFolios/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'pmFolios', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createCalendarTaskFirestore(
  workspaceId: string,
  ownerId: string,
  body: Partial<CalendarTask>,
  settings: SystemSettings
): Promise<void> {
  if (!body.title?.trim() || !body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    throw new Error('يرجى إدخال عنوان المهمة أو التنبيه وتحديد التاريخ الصحيح.');
  }
  const kind =
    body.kind === 'supervisor_alert' || body.kind === 'alert' || body.kind === 'task'
      ? body.kind
      : 'task';
  const id = `ct-${Date.now()}`;
  const created: CalendarTask = {
    id,
    title: clampStr(body.title, 300),
    date: body.date,
    time: body.time ? clampStr(body.time, 20) : undefined,
    kind,
    assignedTo: clampStr(
      body.assignedTo || settings.reservationsStaff[0] || 'Staff',
      120
    ),
    createdBy: clampStr(
      body.createdBy || (kind === 'supervisor_alert' ? 'مشرف القسم' : 'الموظف'),
      120
    ),
    priority: body.priority === 'urgent' ? 'urgent' : 'normal',
    notes: body.notes ? clampStr(body.notes, 1000) : '',
    completed: Boolean(body.completed),
    dismissed: false,
    createdAt: new Date().toISOString(),
  };
  const path = `workspaces/${workspaceId}/calendarTasks/${id}`;
  try {
    await setDoc(
      doc(db, 'workspaces', workspaceId, 'calendarTasks', id),
      sanitizeCalendarTaskPayload(created, ownerId, true)
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCalendarTaskFirestore(
  workspaceId: string,
  current: CalendarTask,
  patch: Partial<CalendarTask>
): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (typeof patch.title === 'string') payload.title = clampStr(patch.title, 300);
  if (typeof patch.date === 'string') payload.date = clampStr(patch.date, 20);
  if (typeof patch.time === 'string') payload.time = clampStr(patch.time, 20);
  if (patch.kind) payload.kind = patch.kind;
  if (typeof patch.assignedTo === 'string') payload.assignedTo = clampStr(patch.assignedTo, 120);
  if (patch.priority) payload.priority = patch.priority;
  if (typeof patch.notes === 'string') payload.notes = clampStr(patch.notes, 1000);
  if (typeof patch.completed === 'boolean') payload.completed = patch.completed;
  if (typeof patch.dismissed === 'boolean') payload.dismissed = patch.dismissed;

  const path = `workspaces/${workspaceId}/calendarTasks/${current.id}`;
  try {
    await updateDoc(doc(db, 'workspaces', workspaceId, 'calendarTasks', current.id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCalendarTaskFirestore(
  workspaceId: string,
  id: string
): Promise<void> {
  const path = `workspaces/${workspaceId}/calendarTasks/${id}`;
  try {
    await deleteDoc(doc(db, 'workspaces', workspaceId, 'calendarTasks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveOperaReportFirestore(
  workspaceId: string,
  ownerId: string,
  reportType: 'matrix' | 'honeymoonMatrix' | 'journal' | 'cancelled' | 'comprehensive',
  data: unknown
): Promise<void> {
  const path = `workspaces/${workspaceId}/reports/${reportType}`;
  const ref = doc(db, 'workspaces', workspaceId, 'reports', reportType);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId,
        reportType,
        data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
