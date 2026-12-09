export type ReservationStatus = 'confirmed' | 'pending' | 'checked_in' | 'cancelled';

export interface Reservation {
  id: string;
  code: string;
  clientName: string;
  phone: string;
  serviceName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  guestsCount: number;
  amount: number;
  status: ReservationStatus;
  notes?: string;
}

export type DealStage = 'inquiry' | 'proposal' | 'negotiation' | 'closed_won';

export interface SalesDeal {
  id: string;
  clientName: string;
  companyOrSource: string;
  packageTitle: string;
  value: number;
  stage: DealStage;
  probability: number;
  date: string; // YYYY-MM-DD
  nextAction: string;
}

export interface FollowUpTask {
  id: string;
  title: string;
  clientName: string;
  phone: string;
  time: string;
  date: string; // YYYY-MM-DD
  priority: 'high' | 'normal';
  completed: boolean;
  note?: string;
}

export interface AssistantProfile {
  agentName: string;
  departmentLabel: string;
  greetingMessage: string;
  dailyTarget: number;
  shiftEndTime: string;
}

export type WorkspaceTab = 'ambient' | 'reservations' | 'sales' | 'followups';
