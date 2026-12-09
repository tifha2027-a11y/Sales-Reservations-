export type Language = 'ar' | 'en';

export type DepartmentPortal = 'reservations' | 'sales' | 'executive';

export type PortalView =
  | 'dashboard'
  | 'new_opportunity'
  | 'direct_meeting'
  | 'opportunities'
  | 'followups'
  | 'matrix'
  | 'packages'
  | 'honeymoon'
  | 'revenue_loss'
  | 'comprehensive'
  | 'pm_folios'
  | 'taif_rates'
  | 'assistant'
  | 'settings';

export type OpportunityCategory =
  | 'Rooms'
  | 'Suites'
  | 'Meetings & Events'
  | 'Packages / Groups';

export type OpportunityStatus =
  | 'Pending'
  | 'Quoted'
  | 'Follow-Up Needed'
  | 'Sent to Sales'
  | 'Awaiting Arrival'
  | 'Confirmed'
  | 'Lost'
  | 'Cancelled';

export type FollowUpChannel = 'Phone' | 'WhatsApp' | 'Email' | 'Visit/Meeting';

export type FollowUpPriority = 'Overdue' | 'Due Today' | 'Upcoming' | 'Completed';

export interface FollowUpLog {
  id: string;
  date: string;
  channel: FollowUpChannel;
  outcome: string;
  notes: string;
  nextAction: string;
  nextFollowUpDate?: string;
  agentName: string;
}

export interface TransferInfo {
  sentBy: string;
  fromDepartment: 'Reservations' | 'Sales';
  targetDepartment: 'Sales' | 'Reservations';
  notes: string;
  sentAt: string;
  salesAccepted: boolean;
  acceptedBy?: string;
  acceptedAt?: string;
}

export interface Opportunity {
  id: string; // e.g. ICT-1001
  category: OpportunityCategory;
  status: OpportunityStatus;
  clientName: string;
  companyName: string;
  phone: string;
  email: string;
  source: string;
  assignedAgent: string;
  department: 'Reservations' | 'Sales';
  arrivalDate: string;
  departureDate: string;
  nights: number;
  roomsCount: number;
  roomNights: number;
  roomTypeOrHall: string;
  packageName: string;
  baseRatePerNight: number;
  mealsAmount: number;
  extrasAmount: number;
  discountAmount: number;
  applyMunicipalityTax: boolean;
  subtotalBeforeTax: number;
  vatAmount: number;
  municipalityAmount: number;
  totalAmount: number;
  adr: number;
  payOnArrival: boolean;
  operaConfirmationNo: string;
  nextFollowUpDate: string;
  notes: string;
  transferInfo?: TransferInfo;
  followUps: FollowUpLog[];
  dismissedAlert?: boolean;
  deleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PmFolioStatus = 'Open' | 'Paid' | 'Closed';

export interface PmFolio {
  id: string;
  pmNumber: string;
  accountName: string;
  department: 'Reservations' | 'Sales';
  amount: number;
  status: PmFolioStatus;
  dueDate: string;
  notes: string;
  closedAt?: string;
  dismissedAlert?: boolean;
}

export interface MatrixDetailRow {
  id: string;
  rateCode: string;
  arrival: string;
  departure: string;
  fullName: string;
  roomCategoryLabel: string;
  nights: number;
  revenue: number;
  adr: number;
}

export interface MatrixSegmentRow {
  segment: string;
  nights: number;
  revenue: number;
  adr: number;
}

export interface MatrixReportData {
  fileName: string;
  uploadedAt: string;
  totalNights: number;
  totalRevenue: number;
  adr: number;
  marketSegments: MatrixSegmentRow[];
  rows: MatrixDetailRow[];
}

export interface JournalEntry {
  id: string;
  date: string;
  time: string;
  roomNo: string;
  name: string;
  trnCode: string;
  description: string;
  curr: string;
  debit: number;
  credit: number;
  netAmount: number;
  cashId: string;
  userName: string;
  note: string;
  category: 'Room Package' | 'Upselling' | 'Other';
}

export interface JournalReportData {
  fileName: string;
  uploadedAt: string;
  entries: JournalEntry[];
  roomPackageTotal: number;
  upsellingTotal: number;
  grandNetTotal: number;
}

export interface CancelledReservationRow {
  id: string;
  confirmationNo: string;
  guestName: string;
  rateCode: string;
  arrival: string;
  departure: string;
  nights: number;
  cancellationReason: string;
  revenueLoss: number;
}

export interface CancelledReportData {
  fileName: string;
  uploadedAt: string;
  grandTotalNights: number;
  grandTotalLoss: number;
  rows: CancelledReservationRow[];
}

export interface ComprehensiveUpsellingPackageRow {
  id: string;
  productDesc: string;
  guestName?: string;
  adults: number;
  arrival: string;
  nights: number;
  amount: number;
  packageTag?: string;
}

export interface ComprehensiveExecutiveSuiteRow {
  id: string;
  productDesc: string;
  arrival: string;
  departure: string;
  quantity: number;
  amount: number;
}

export interface ComprehensiveStayDineRow {
  id: string;
  rateCode: string;
  arrival: string;
  departure: string;
  fullName: string;
  roomCategoryLabel: string;
  nights: number;
  amount: number;
}

export interface ComprehensiveHoneymoonRow {
  id: string;
  rateCode: string;
  arrival: string;
  departure: string;
  fullName: string;
  nights: number;
  amount: number;
}

export interface ComprehensiveReportData {
  lastSyncedAt: string;
  upsellingPackages: ComprehensiveUpsellingPackageRow[];
  upsellExecutiveSuite: ComprehensiveExecutiveSuiteRow[];
  stayAndDine: ComprehensiveStayDineRow[];
  honeymoonersOffer: ComprehensiveHoneymoonRow[];
  reservationCancellations: {
    totalNights: number;
    revenueLoss: number;
    note: string;
  };
}

export interface CalendarTask {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
  kind: 'task' | 'alert' | 'supervisor_alert';
  assignedTo: string;
  createdBy: string;
  priority: 'urgent' | 'normal';
  notes?: string;
  completed: boolean;
  dismissed?: boolean;
  createdAt: string;
}

export interface SystemSettings {
  referenceDate: string; // >= 2026-11-01
  vatRate: number;
  municipalityRate: number;
  applyMunicipalityOnMeetings: boolean;
  applyMunicipalityOnExtras: boolean;
  reservationsStaff: string[];
  salesStaff: string[];
  roomTypes: string[];
  meetingHalls: string[];
  packages: string[];
  bookingSources: string[];
  honeymoonKeywords: string[];
  statusLabels: Record<OpportunityStatus, { ar: string; en: string }>;
  hotelProfile: {
    agentName: string;
    greetingMessage: string;
    dailyTarget: number;
    shiftEndTime: string;
  };
}

export interface HotelRateItem {
  hotelName: string;
  hotelKey: string;
  isOwnHotel?: boolean;
  nightlyRate: number;
  taxesAndFees: number;
  totalStay: number;
  currency: string;
  provider: string;
  priceRank: number;
}

export interface AppDatabase {
  settings: SystemSettings;
  opportunities: Opportunity[];
  pmFolios: PmFolio[];
  calendarTasks: CalendarTask[];
  matrixReport: MatrixReportData;
  honeymoonMatrixReport: MatrixReportData | null;
  journalReport: JournalReportData;
  cancelledReport: CancelledReportData;
  comprehensiveReport: ComprehensiveReportData;
  dismissedAlertIds: string[];
}
