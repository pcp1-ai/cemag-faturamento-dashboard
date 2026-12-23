export type CompanyClosure = { date: string; label: string };
export type MonthlySalesTarget = { ano: number; mes: number; meta: number };

export interface CompanyCalendarSettings {
  /** JavaScript weekday indices: Sunday=0 ... Saturday=6. */
  workingWeekdays: number[];
  /** Company-wide one-off closures, in local ISO date format. */
  closures: CompanyClosure[];
  /** Exceptional dates when the company worked despite a weekend/holiday. */
  workingOverrides: string[];
}

export interface CompanySettings {
  calendar: CompanyCalendarSettings;
  targets: MonthlySalesTarget[];
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  calendar: { workingWeekdays: [1, 2, 3, 4, 5], closures: [], workingOverrides: [] },
  targets: [],
};

export const COMPANY_SETTINGS_SHEET = "cemag_config";
