import type { CompanyCalendarSettings } from "@shared/companySettings";

export type HolidayEntry = { date: string; label: string; scope: "Nacional" | "Ceará" | "Fortaleza" };

export function dateToLocalIso(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function parseLocalIsoDate(value: string): Date {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function addDays(date: Date, days: number) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

/** Official recurring holidays for the company's Fortaleza operating calendar. */
export function getFortalezaHolidays(year: number): HolidayEntry[] {
  const fixed: Array<[number, number, string, HolidayEntry["scope"]]> = [
    [0, 1, "Confraternização Universal", "Nacional"],
    [3, 21, "Tiradentes", "Nacional"],
    [4, 1, "Dia do Trabalho", "Nacional"],
    [8, 7, "Independência do Brasil", "Nacional"],
    [9, 12, "Nossa Senhora Aparecida", "Nacional"],
    [10, 2, "Finados", "Nacional"],
    [10, 15, "Proclamação da República", "Nacional"],
    [11, 25, "Natal", "Nacional"],
    [2, 25, "Data Magna do Ceará", "Ceará"],
    [2, 19, "São José", "Fortaleza"],
    [7, 15, "Nossa Senhora da Assunção", "Fortaleza"],
  ];
  if (year >= 2024) fixed.push([10, 20, "Dia Nacional de Zumbi e da Consciência Negra", "Nacional"]);
  const holidays = fixed.map(([month, day, label, scope]) => ({ date: dateToLocalIso(new Date(year, month, day)), label, scope }));
  const easter = easterSunday(year);
  holidays.push({ date: dateToLocalIso(addDays(easter, -2)), label: "Sexta-feira da Paixão", scope: "Fortaleza" });
  holidays.push({ date: dateToLocalIso(addDays(easter, 60)), label: "Corpus Christi", scope: "Fortaleza" });
  if (year === 2026) holidays.push({ date: "2026-04-13", label: "Aniversário de Fortaleza (tricentenário, feriado excepcional de 2026)", scope: "Fortaleza" });
  return holidays.sort((a, b) => a.date.localeCompare(b.date));
}

export function isCompanyWorkingDay(date: Date, settings: CompanyCalendarSettings): boolean {
  const iso = dateToLocalIso(date);
  if (settings.workingOverrides.includes(iso)) return true;
  if (settings.closures.some((item) => item.date === iso)) return false;
  if (!settings.workingWeekdays.includes(date.getDay())) return false;
  return !getFortalezaHolidays(date.getFullYear()).some((holiday) => holiday.date === iso);
}

export function countCompanyWorkingDays(start: Date, end: Date, settings: CompanyCalendarSettings): number {
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  if (cursor > last) return 0;
  let count = 0;
  while (cursor <= last) {
    if (isCompanyWorkingDay(cursor, settings)) count++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return count;
}

export function countWorkingDaysInMonth(year: number, month: number, settings: CompanyCalendarSettings): number {
  return countCompanyWorkingDays(new Date(year, month - 1, 1), new Date(year, month, 0), settings);
}

export function countElapsedWorkingDaysInMonth(year: number, month: number, through: Date, settings: CompanyCalendarSettings): number {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0);
  const cutoff = new Date(through.getFullYear(), through.getMonth(), through.getDate());
  if (cutoff < start) return 0;
  return countCompanyWorkingDays(start, cutoff < end ? cutoff : end, settings);
}
