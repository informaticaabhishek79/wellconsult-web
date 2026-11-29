export type ModuleId =
  | 'dashboard' | 'patients' | 'doctors' | 'appointments' | 'payments' | 'settlements' | 'subscriptions'
  | 'veda' | 'clinical' | 'support' | 'marketing' | 'content' | 'notifications' | 'compliance' | 'system'
  | 'staff' | 'clinical_records';

export type StaffMe = { staff_role: string; label: string; modules: ModuleId[]; ticket_teams: string[]; name?: string; id?: string };

export type Nav = {
  can: (m: ModuleId) => boolean;
  go: (m: ModuleId, arg?: any) => void;
  me: StaffMe;
  arg?: any;
};
