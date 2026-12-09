import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calculator,
  Download,
  FileSpreadsheet,
  Languages,
  LogIn,
  LogOut,
  MoreVertical,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { getDailyEncouragingMessage } from './utils/calculations.ts';
import type {
  AppDatabase,
  CalendarTask,
  DepartmentPortal,
  FollowUpChannel,
  Language,
  Opportunity,
  OpportunityStatus,
  PmFolio,
  PortalView,
  SystemSettings,
} from './types/system.ts';
import { t } from './i18n/translations.ts';
import {
  downloadExcelFile,
  fetchState,
  resetServerState,
} from './api/client.ts';
import { useFirebaseAuth } from './context/FirebaseAuthContext.tsx';
import {
  acceptTransferFirestore,
  addFollowUpFirestore,
  checkWorkspaceExists,
  createCalendarTaskFirestore,
  createOpportunityFirestore,
  createPmFolioFirestore,
  deleteCalendarTaskFirestore,
  deletePmFolioFirestore,
  dismissAlertFirestore,
  initializeWorkspaceWithSeed,
  resetWorkspaceInFirestore,
  saveOperaReportFirestore,
  saveSettingsFirestore,
  subscribeWorkspaceState,
  transferOpportunityFirestore,
  updateCalendarTaskFirestore,
  updateOpportunityFirestore,
  updatePmFolioFirestore,
} from './services/firestoreWorkspace.ts';
import { PortalAmbientDashboard } from './components/PortalAmbientDashboard.tsx';
import { OpportunityFormAndQuote } from './components/OpportunityFormAndQuote.tsx';
import { OpportunitiesRegistry } from './components/OpportunitiesRegistry.tsx';
import { FollowUpsAndAlerts } from './components/FollowUpsAndAlerts.tsx';
import { PmFoliosView } from './components/PmFoliosView.tsx';
import { OperaReportsSuite } from './components/OperaReportsSuite.tsx';
import { TaifRatesView } from './components/TaifRatesView.tsx';
import { ExecutiveAssistantPanel } from './components/ExecutiveAssistantDrawer.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { FocusTimerModal } from './components/AssistantModals.tsx';

const PORTAL_VIEWS: Record<DepartmentPortal, PortalView[]> = {
  reservations: [
    'dashboard',
    'new_opportunity',
    'opportunities',
    'followups',
    'matrix',
    'packages',
    'honeymoon',
    'revenue_loss',
    'comprehensive',
    'pm_folios',
    'settings',
  ],
  sales: [
    'dashboard',
    'direct_meeting',
    'opportunities',
    'followups',
    'taif_rates',
    'pm_folios',
  ],
  executive: [
    'dashboard',
    'opportunities',
    'followups',
    'comprehensive',
    'matrix',
    'packages',
    'honeymoon',
    'revenue_loss',
    'pm_folios',
    'taif_rates',
    'assistant',
    'settings',
  ],
};

export default function App() {
  const { authReady, user, authError, signingIn, signInWithGoogle, signOutUser } =
    useFirebaseAuth();

  const [db, setDb] = useState<AppDatabase | null>(null);
  const [loadError, setLoadError] = useState('');
  const [workspaceStatus, setWorkspaceStatus] = useState<
    'checking' | 'needs_init' | 'ready'
  >('checking');
  const [initializingWs, setInitializingWs] = useState(false);

  const [lang, setLang] = useState<Language>('ar');
  const [portal, setPortal] = useState<DepartmentPortal>('reservations');
  const [activeView, setActiveView] = useState<PortalView>('dashboard');
  const [selectedDate, setSelectedDate] = useState('2026-12-08');

  // Modals
  const [showStartupNotice, setShowStartupNotice] = useState(true);
  const [showAssistantModal, setShowAssistantModal] = useState(false);
  const [showQuickTools, setShowQuickTools] = useState(false);
  const [showTimerModal, setShowTimerModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Quick Profile Modal Draft
  const [profileNameDraft, setProfileNameDraft] = useState('');
  const [greetingDraft, setGreetingDraft] = useState('');
  const [targetDraft, setTargetDraft] = useState(45000);

  const uid = user?.uid || '';

  const checkWorkspace = useCallback(async () => {
    if (!authReady || !uid) return;
    setLoadError('');
    setWorkspaceStatus('checking');
    try {
      const exists = await checkWorkspaceExists(uid);
      setWorkspaceStatus(exists ? 'ready' : 'needs_init');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'تعذر التحقق من مساحة العمل في Firebase.'
      );
    }
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady) return;
    if (!uid) {
      setDb(null);
      setWorkspaceStatus('checking');
      return;
    }
    checkWorkspace();
  }, [authReady, uid, checkWorkspace]);

  useEffect(() => {
    if (!authReady || !uid || workspaceStatus !== 'ready') return;
    const unsubscribe = subscribeWorkspaceState(uid, uid, (nextState) => {
      setDb(nextState);
      setSelectedDate((prev) => prev || nextState.settings.referenceDate);
    });
    return unsubscribe;
  }, [authReady, uid, workspaceStatus]);

  const handleInitializeWorkspace = async () => {
    if (!uid) return;
    setInitializingWs(true);
    setLoadError('');
    try {
      const seed = await fetchState();
      await initializeWorkspaceWithSeed(uid, uid, seed);
      setSelectedDate(seed.settings.referenceDate);
      setWorkspaceStatus('ready');
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'تعذر تهيئة مساحة العمل السحابية.'
      );
    } finally {
      setInitializingWs(false);
    }
  };

  // Sync HTML dir & lang dynamically
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  // Ctrl+K / Cmd+K Executive Assistant shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowAssistantModal((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const switchPortal = (nextPortal: DepartmentPortal) => {
    setPortal(nextPortal);
    if (!PORTAL_VIEWS[nextPortal].includes(activeView)) {
      setActiveView('dashboard');
    }
  };

  const labels = t(lang);
  const availableViews = useMemo(() => PORTAL_VIEWS[portal], [portal]);

  // Firestore mutations
  const handleCreateOpportunity = async (payload: Partial<Opportunity>) => {
    if (!db || !uid) return;
    await createOpportunityFirestore(uid, uid, payload, db.settings, db.opportunities);
  };

  const handleUpdateOpportunity = async (id: string, patch: Partial<Opportunity>) => {
    if (!db || !uid) return;
    const current = db.opportunities.find((o) => o.id === id);
    if (!current) return;
    await updateOpportunityFirestore(uid, uid, current, patch, db.settings);
  };

  const handleTransferToSales = async (
    id: string,
    payload: { sentBy: string; fromDepartment: 'Reservations' | 'Sales'; notes: string }
  ) => {
    if (!db || !uid) return;
    const current = db.opportunities.find((o) => o.id === id);
    if (!current) return;
    await transferOpportunityFirestore(uid, current, payload);
  };

  const handleAcceptTransfer = async (id: string, acceptedBy: string) => {
    if (!db || !uid) return;
    const current = db.opportunities.find((o) => o.id === id);
    if (!current) return;
    await acceptTransferFirestore(uid, current, acceptedBy);
  };

  const handleAddFollowUp = async (
    oppId: string,
    payload: {
      channel: FollowUpChannel;
      outcome: string;
      notes: string;
      nextAction: string;
      nextFollowUpDate?: string;
      newStatus?: OpportunityStatus;
      operaConfirmationNo?: string;
      agentName: string;
    }
  ) => {
    if (!db || !uid) return;
    const current = db.opportunities.find((o) => o.id === oppId);
    if (!current) return;
    await addFollowUpFirestore(uid, current, payload, db.settings);
  };

  const handleDismissAlert = async (alertId: string) => {
    if (!db || !uid) return;
    await dismissAlertFirestore(uid, alertId, db.dismissedAlertIds);
  };

  const handleCreatePmFolio = async (payload: Partial<PmFolio>) => {
    if (!db || !uid) return;
    await createPmFolioFirestore(uid, uid, payload, db.settings);
  };

  const handleUpdatePmFolio = async (id: string, patch: Partial<PmFolio>) => {
    if (!db || !uid) return;
    const current = db.pmFolios.find((p) => p.id === id);
    if (!current) return;
    await updatePmFolioFirestore(uid, uid, current, patch);
  };

  const handleDeletePmFolio = async (id: string) => {
    if (!uid) return;
    await deletePmFolioFirestore(uid, id);
  };

  const handleCreateCalendarTask = async (payload: Partial<CalendarTask>) => {
    if (!db || !uid) return;
    await createCalendarTaskFirestore(uid, uid, payload, db.settings);
  };

  const handleUpdateCalendarTask = async (id: string, patch: Partial<CalendarTask>) => {
    if (!db || !uid) return;
    const current = (db.calendarTasks || []).find((tItem) => tItem.id === id);
    if (!current) return;
    await updateCalendarTaskFirestore(uid, current, patch);
  };

  const handleDeleteCalendarTask = async (id: string) => {
    if (!uid) return;
    await deleteCalendarTaskFirestore(uid, id);
  };

  const handleSaveSettings = async (patch: Partial<SystemSettings>) => {
    if (!db || !uid) return;
    await saveSettingsFirestore(uid, db.settings, patch);
  };

  const handleSaveReport = async (
    reportType: 'matrix' | 'honeymoonMatrix' | 'journal' | 'cancelled' | 'comprehensive',
    data: unknown
  ) => {
    if (!uid) return;
    await saveOperaReportFirestore(uid, uid, reportType, data);
  };

  const handleResetDefaults = async () => {
    if (!uid) return;
    const seed = await resetServerState();
    await resetWorkspaceInFirestore(uid, uid, seed);
    setSelectedDate(seed.settings.referenceDate);
    setShowMoreMenu(false);
  };

  const openProfileEditor = () => {
    if (!db) return;
    setProfileNameDraft(db.settings.hotelProfile.agentName);
    setGreetingDraft(db.settings.hotelProfile.greetingMessage);
    setTargetDraft(db.settings.hotelProfile.dailyTarget);
    setShowProfileModal(true);
  };

  const saveQuickProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    await handleSaveSettings({
      hotelProfile: {
        ...db.settings.hotelProfile,
        agentName: profileNameDraft.trim() || db.settings.hotelProfile.agentName,
        greetingMessage: greetingDraft.trim() || 'AUTO_DAILY',
        dailyTarget: Math.max(1000, Number(targetDraft) || 45000),
      },
    });
    setShowProfileModal(false);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#CFCBC4] text-slate-800 text-sm font-medium">
        {lang === 'ar'
          ? 'جاري التحقق من جلسة المصادقة...'
          : 'Verifying authentication session...'}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen relative overflow-hidden bg-[#CFCBC4] flex items-center justify-center p-6">
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src="/src/assets/images/botanical_wall_backdrop_1796675347497.jpg"
            alt="خلفية معمارية هادئة"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.03] blur-[3px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/50" />
        </div>

        <div className="relative z-10 w-full max-w-md rounded-[30px] bg-white/95 backdrop-blur-md p-8 shadow-2xl border border-white/70 text-slate-900 space-y-6">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 rounded-2xl bg-[#13D185]/20 text-emerald-800 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-slate-900">
              {labels.brandTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'ar'
                ? 'سجّل الدخول بحساب Google للمزامنة السحابية الآمنة لبيانات الحجوزات والمبيعات وتقارير OPERA عبر Firebase.'
                : 'Sign in with Google to securely sync Reservations, Sales, and OPERA reports across Firebase.'}
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={signingIn}
            onClick={signInWithGoogle}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold shadow-lg transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {signingIn
                ? lang === 'ar'
                  ? 'جاري تسجيل الدخول...'
                  : 'Signing in...'
                : lang === 'ar'
                  ? 'تسجيل الدخول بحساب Google'
                  : 'Sign in with Google'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#CFCBC4] p-6">
        <div className="max-w-md rounded-2xl bg-white p-6 shadow-xl text-center space-y-3">
          <h1 className="font-display text-lg font-bold text-rose-700">
            تعذر تشغيل المنظومة
          </h1>
          <p className="text-sm text-slate-600 break-words">{loadError}</p>
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={checkWorkspace}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={signOutUser}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              تسجيل الخروج
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (workspaceStatus === 'needs_init') {
    return (
      <div className="min-h-screen relative overflow-hidden bg-[#CFCBC4] flex items-center justify-center p-6">
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src="/src/assets/images/botanical_wall_backdrop_1796675347497.jpg"
            alt="خلفية معمارية هادئة"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover scale-[1.03] blur-[3px]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/30 to-black/50" />
        </div>

        <div className="relative z-10 w-full max-w-lg rounded-[30px] bg-white/95 backdrop-blur-md p-8 shadow-2xl border border-white/70 text-slate-900 space-y-5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg">
              {user.email}
            </div>
            <button
              type="button"
              onClick={signOutUser}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              {lang === 'ar' ? 'تبديل الحساب' : 'Switch Account'}
            </button>
          </div>
          <h1 className="font-display text-2xl font-bold">
            {lang === 'ar'
              ? 'ربط وتهيئة مساحة العمل السحابية'
              : 'Initialize Cloud Workspace'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            {lang === 'ar'
              ? 'مساحة عملك السحابية في Firebase Firestore جاهزة للربط. اضغط أدناه لنقل السجلات الأولية وفتح لوحة العمليات التجارية.'
              : 'Your Firebase Firestore workspace is ready. Click below to initialize your initial operational records and open the dashboard.'}
          </p>
          <button
            type="button"
            disabled={initializingWs}
            onClick={handleInitializeWorkspace}
            className="w-full px-5 py-3.5 rounded-2xl bg-[#13D185] hover:brightness-95 disabled:opacity-60 text-slate-950 text-sm font-bold shadow-md cursor-pointer"
          >
            {initializingWs
              ? lang === 'ar'
                ? 'جاري ربط وتهيئة البيانات...'
                : 'Initializing workspace...'
              : lang === 'ar'
                ? 'تفعيل الربط والبدء الآن'
                : 'Connect & Initialize Now'}
          </button>
        </div>
      </div>
    );
  }

  if (!db) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#CFCBC4] text-slate-800 text-sm font-medium">
        جاري تحميل منظومة العمليات التجارية...
      </div>
    );
  }

  const avatarLetter =
    db.settings.hotelProfile.agentName.trim().charAt(0) || 'إ';

  return (
    <div className="min-h-screen relative overflow-x-hidden bg-[#CFCBC4] text-slate-900">
      {/* Preserved Ambient Botanical Architectural Background */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <img
          src="/src/assets/images/botanical_wall_backdrop_1796675347497.jpg"
          alt="خلفية معمارية هادئة لمنظومة العمليات التجارية"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover scale-[1.03] blur-[3px]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/34 via-black/20 to-black/40" />
      </div>

      <div className="relative z-10 max-w-[1280px] mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Top Utility & 3-Portal Switcher Header */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          {/* Profile Cluster (Avatar + Pencil + 3 Dots mirroring original aesthetic) */}
          <div className="relative flex items-center gap-2.5">
            <button
              type="button"
              onClick={openProfileEditor}
              title="تعديل الترحيب والهدف"
              className="w-9 h-9 rounded-full bg-[#6C5CE7] text-white font-display font-semibold text-sm flex items-center justify-center shadow-md hover:brightness-110 transition-all cursor-pointer"
            >
              {avatarLetter}
            </button>

            <button
              type="button"
              onClick={openProfileEditor}
              aria-label="Edit Profile"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowMoreMenu((v) => !v)}
                aria-label="More Options"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {showMoreMenu && (
                <div
                  className={`absolute ${
                    lang === 'ar' ? 'right-0' : 'left-0'
                  } mt-2 w-60 rounded-2xl bg-white shadow-xl border border-slate-100 py-1.5 z-40 text-sm text-slate-700`}
                >
                  <div className="px-4 py-2 border-b border-slate-100 text-[11px] text-slate-500 truncate">
                    {user.email}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      downloadExcelFile(
                        '/api/export/backup',
                        `Commercial_Ops_Full_Backup_${db.settings.referenceDate}.xlsx`,
                        { db }
                      );
                    }}
                    className="w-full text-start px-4 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    {lang === 'ar'
                      ? 'تصدير نسخة احتياطية Excel'
                      : 'Export Full Excel Backup'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      setActiveView('settings');
                    }}
                    className="w-full text-start px-4 py-2 hover:bg-slate-50 cursor-pointer"
                  >
                    {lang === 'ar' ? 'الإعدادات والقوائم' : 'System Settings'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className="w-full text-start px-4 py-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    {lang === 'ar' ? 'استعادة البيانات الافتراضية' : 'Reset Defaults'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      signOutUser();
                    }}
                    className="w-full text-start px-4 py-2 border-t border-slate-100 text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 3 Independent Department Portals Switcher */}
          <nav
            aria-label="Department Portals"
            className="flex items-center gap-1 p-1 rounded-2xl bg-black/30 backdrop-blur-md border border-white/15 overflow-x-auto max-w-full"
          >
            {(['reservations', 'sales', 'executive'] as const).map((pKey) => (
              <button
                key={pKey}
                type="button"
                onClick={() => switchPortal(pKey)}
                className={`px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  portal === pKey
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-white/85 hover:text-white hover:bg-white/10'
                }`}
              >
                {labels.portals[pKey]}
              </button>
            ))}
          </nav>

          {/* Language Switch + Assistant Shortcut + Quick New Opportunity CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/25 hover:bg-black/40 text-white text-xs font-semibold backdrop-blur-sm border border-white/15 cursor-pointer whitespace-nowrap"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'EN' : 'عربي'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAssistantModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#13D185] text-slate-950 text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{labels.assistantShortcut}</span>
              <span className="sm:hidden">Ctrl+K</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveView(
                  portal === 'sales' ? 'direct_meeting' : 'new_opportunity'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-slate-900 text-xs sm:text-sm font-semibold shadow-sm hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{labels.quickAdd}</span>
            </button>
          </div>
        </header>

        {/* Ambient Hero Greeting (Preserving Exact Original Typography & Atmosphere) */}
        <section className="flex flex-wrap items-end justify-between gap-4 pt-1">
          <div>
            <div className="text-sm sm:text-base font-medium text-white/90 tracking-wide drop-shadow-sm">
              {labels.brandTitle}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-4xl font-semibold text-white leading-tight text-balance drop-shadow-md max-w-3xl">
              {getDailyEncouragingMessage(lang, db.settings.hotelProfile.greetingMessage)}
            </h1>
          </div>
          <div className="text-xs text-white/85 font-medium tabular-nums bg-black/25 backdrop-blur-sm px-3.5 py-2 rounded-xl border border-white/15">
            {labels.refDateLabel}: {db.settings.referenceDate} · SAR · Asia/Riyadh
          </div>
        </section>

        {/* Portal Sub-Navigation Strip */}
        <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-black/25 backdrop-blur-md border border-white/15 overflow-x-auto">
          {availableViews.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setActiveView(v)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeView === v
                  ? 'bg-white text-slate-900 shadow-sm font-semibold'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              {labels.views[v]}
            </button>
          ))}
        </div>

        {/* Active View Renderer */}
        <main className="pb-10">
          {activeView === 'dashboard' && (
            <PortalAmbientDashboard
              db={db}
              portal={portal}
              lang={lang}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onNavigateView={setActiveView}
              onOpenQuickTools={() => setShowQuickTools(true)}
              onOpenTimer={() => setShowTimerModal(true)}
              onAcceptTransfer={handleAcceptTransfer}
              onClosePmFolio={(pmId) =>
                handleUpdatePmFolio(pmId, { status: 'Closed' })
              }
              onDismissAlert={handleDismissAlert}
              onCreateCalendarTask={handleCreateCalendarTask}
              onToggleCalendarTask={(taskId, completed) =>
                handleUpdateCalendarTask(taskId, { completed })
              }
              onDismissCalendarTask={(taskId) =>
                handleUpdateCalendarTask(taskId, { dismissed: true })
              }
              onDeleteCalendarTask={handleDeleteCalendarTask}
            />
          )}

          {activeView === 'new_opportunity' && (
            <OpportunityFormAndQuote
              settings={db.settings}
              lang={lang}
              defaultDepartment="Reservations"
              defaultCategory="Rooms"
              onCreateOpportunity={handleCreateOpportunity}
            />
          )}

          {activeView === 'direct_meeting' && (
            <OpportunityFormAndQuote
              settings={db.settings}
              lang={lang}
              defaultDepartment="Sales"
              defaultCategory="Meetings & Events"
              onCreateOpportunity={handleCreateOpportunity}
            />
          )}

          {activeView === 'opportunities' && (
            <OpportunitiesRegistry
              opportunities={db.opportunities}
              settings={db.settings}
              lang={lang}
              portalDepartment={portal === 'sales' ? 'Sales' : 'Reservations'}
              onUpdateOpportunity={handleUpdateOpportunity}
              onTransferToSales={handleTransferToSales}
              onAcceptTransfer={handleAcceptTransfer}
            />
          )}

          {activeView === 'followups' && (
            <FollowUpsAndAlerts
              db={db}
              lang={lang}
              onAddFollowUp={handleAddFollowUp}
              onDismissAlert={handleDismissAlert}
              onClosePmFolio={(pmId) =>
                handleUpdatePmFolio(pmId, { status: 'Closed' })
              }
              onCreateCalendarTask={handleCreateCalendarTask}
              onToggleCalendarTask={(taskId, completed) =>
                handleUpdateCalendarTask(taskId, { completed })
              }
              onDeleteCalendarTask={handleDeleteCalendarTask}
            />
          )}

          {(activeView === 'matrix' ||
            activeView === 'packages' ||
            activeView === 'honeymoon' ||
            activeView === 'revenue_loss' ||
            activeView === 'comprehensive') && (
            <OperaReportsSuite
              db={db}
              reportTab={activeView}
              lang={lang}
              onSaveSettings={handleSaveSettings}
              onSaveReport={handleSaveReport}
            />
          )}

          {activeView === 'pm_folios' && (
            <PmFoliosView
              folios={db.pmFolios}
              referenceDate={db.settings.referenceDate}
              lang={lang}
              defaultDepartment={portal === 'sales' ? 'Sales' : 'Reservations'}
              onCreateFolio={handleCreatePmFolio}
              onUpdateFolio={handleUpdatePmFolio}
              onDeleteFolio={handleDeletePmFolio}
            />
          )}

          {activeView === 'taif_rates' && (
            <TaifRatesView
              referenceDate={db.settings.referenceDate}
              lang={lang}
            />
          )}

          {activeView === 'assistant' && (
            <ExecutiveAssistantPanel lang={lang} db={db} />
          )}

          {activeView === 'settings' && (
            <SettingsView
              settings={db.settings}
              lang={lang}
              onSaveSettings={handleSaveSettings}
              onResetDefaults={handleResetDefaults}
              onExportBackup={() =>
                downloadExcelFile(
                  '/api/export/backup',
                  `Commercial_Ops_Full_Backup_${db.settings.referenceDate}.xlsx`,
                  { db }
                )
              }
            />
          )}
        </main>
      </div>

      {/* Ctrl+K Executive Assistant Modal */}
      {showAssistantModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4">
          <ExecutiveAssistantPanel
            lang={lang}
            db={db}
            isModal
            onClose={() => setShowAssistantModal(false)}
          />
        </div>
      )}

      {/* Quick Tools Launcher Modal (Mint Apps Tile) */}
      {showQuickTools && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[28px] bg-[#23262B] text-white p-6 shadow-2xl border border-white/10 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-display text-lg font-semibold">
                {lang === 'ar' ? 'الأدوات السريعة' : 'Quick Tools'}
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickTools(false)}
                className="p-1.5 rounded-lg text-white/60 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowQuickTools(false);
                  setActiveView('new_opportunity');
                }}
                className="rounded-2xl bg-[#4AB8E8] p-4 text-start hover:brightness-105 cursor-pointer space-y-1.5"
              >
                <Calculator className="w-5 h-5" />
                <div className="font-display font-semibold text-sm">
                  {lang === 'ar' ? 'الحاسبة السريعة' : 'Quick Quote'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowQuickTools(false);
                  setActiveView('comprehensive');
                }}
                className="rounded-2xl bg-[#46BE54] p-4 text-start hover:brightness-105 cursor-pointer space-y-1.5"
              >
                <FileSpreadsheet className="w-5 h-5" />
                <div className="font-display font-semibold text-sm">
                  {lang === 'ar' ? 'ورقة Upselling' : 'Upselling Sheet'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowQuickTools(false);
                  setShowAssistantModal(true);
                }}
                className="rounded-2xl bg-white/10 hover:bg-white/15 p-4 text-start cursor-pointer space-y-1.5"
              >
                <Sparkles className="w-5 h-5 text-[#13D185]" />
                <div className="font-display font-semibold text-sm">
                  {lang === 'ar' ? 'المساعد التنفيذي' : 'Assistant'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelFile(
                    '/api/export/backup',
                    `Commercial_Ops_Full_Backup_${db.settings.referenceDate}.xlsx`,
                    { db }
                  );
                  setShowQuickTools(false);
                }}
                className="rounded-2xl bg-white/10 hover:bg-white/15 p-4 text-start cursor-pointer space-y-1.5"
              >
                <Download className="w-5 h-5 text-[#A598E2]" />
                <div className="font-display font-semibold text-sm">
                  {lang === 'ar' ? 'نسخة احتياطية' : 'Excel Backup'}
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shift & Focus Timer Modal (Dark Clock Tile) */}
      {showTimerModal && (
        <FocusTimerModal
          shiftEndTime={db.settings.hotelProfile.shiftEndTime}
          onClose={() => setShowTimerModal(false)}
        />
      )}

      {/* Profile & Greeting Quick Editor Modal (Pencil Icon) */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[26px] bg-white p-6 shadow-2xl text-slate-900 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-display text-lg font-bold">
                {lang === 'ar' ? 'تخصيص الترحيب والهدف' : 'Customize Profile & Target'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={saveQuickProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'الاسم / القسم' : 'Profile Name'}
                </label>
                <input
                  type="text"
                  value={profileNameDraft}
                  onChange={(e) => setProfileNameDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-600">
                    {lang === 'ar' ? 'العبارة الترحيبية' : 'Greeting Message'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setGreetingDraft('AUTO_DAILY')}
                    className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {lang === 'ar'
                      ? 'تفعيل الرسالة اليومية التلقائية'
                      : 'Use Auto Daily Bilingual'}
                  </button>
                </div>
                <input
                  type="text"
                  value={greetingDraft}
                  placeholder="AUTO_DAILY"
                  onChange={(e) => setGreetingDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {lang === 'ar' ? 'الهدف اليومي (ر.س)' : 'Daily Target (SAR)'}
                </label>
                <input
                  type="number"
                  min="1000"
                  step="500"
                  value={targetDraft}
                  onChange={(e) => setTargetDraft(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Startup Preliminary Data Notice Modal */}
      {showStartupNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="startup-notice-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-[28px] bg-white p-6 sm:p-7 shadow-2xl border border-amber-200/80 text-slate-900 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h2
                    id="startup-notice-title"
                    className="font-display text-lg font-bold text-slate-900"
                  >
                    {lang === 'ar'
                      ? 'تنبيه هام حول دقة البيانات الحالية'
                      : 'Important Notice: Preliminary Data'}
                  </h2>
                  <p className="text-xs font-medium text-amber-700 mt-0.5">
                    {lang === 'ar'
                      ? 'المنظومة قيد التطوير والاستكمال'
                      : 'Platform Under Active Development & Refinement'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {lang === 'ar' ? 'EN' : 'عربي'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStartupNotice(false)}
                  aria-label="Close Notice"
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-amber-50/80 border border-amber-200/70 p-4 text-sm leading-relaxed text-slate-800 space-y-2">
              <p>
                {lang === 'ar'
                  ? 'نود إشعاركم بأن العمل لا يزال جارياً على استكمال ومراجعة المنظومة، لذا قد لا تكون بعض الأرقام والبيانات الظاهرة في أجزاء من الموقع دقيقة أو نهائية حتى الآن.'
                  : 'Please note that this platform is still under active development and verification; some figures and data displayed across certain sections are preliminary and may not yet be fully accurate.'}
              </p>
              <p className="text-xs text-slate-600">
                {lang === 'ar'
                  ? 'يُرجى التحقق من الأرقام ومطابقتها مع التقارير الرسمية المعتمدة قبل اتخاذ أي قرارات تشغيلية نهائية.'
                  : 'Please cross-check critical figures against officially reviewed reports before making final operational decisions.'}
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowStartupNotice(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {lang === 'ar' ? 'فهمت ذلك · متابعة العمل' : 'I Understand · Continue'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
