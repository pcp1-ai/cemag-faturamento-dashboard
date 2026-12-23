import { useState } from "react";
import { getFortalezaHolidays } from "../lib/businessCalendar";
import type { CompanyCalendarSettings } from "@shared/companySettings";

const WEEKDAYS = [
  { value: 1, label: "Seg" }, { value: 2, label: "Ter" }, { value: 3, label: "Qua" },
  { value: 4, label: "Qui" }, { value: 5, label: "Sex" }, { value: 6, label: "Sáb" }, { value: 0, label: "Dom" },
];

export function CompanyCalendarSettingsPanel({
  settings,
  canEdit,
  saving,
  onChange,
}: {
  settings: CompanyCalendarSettings;
  canEdit: boolean;
  saving: boolean;
  onChange: (next: CompanyCalendarSettings) => void;
}) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [closureDate, setClosureDate] = useState("");
  const [closureLabel, setClosureLabel] = useState("");
  const [workingOverride, setWorkingOverride] = useState("");
  const holidays = getFortalezaHolidays(year);

  const toggleWeekday = (day: number) => {
    if (!canEdit) return;
    const exists = settings.workingWeekdays.includes(day);
    if (exists && settings.workingWeekdays.length === 1) return;
    const workingWeekdays = exists
      ? settings.workingWeekdays.filter((value) => value !== day)
      : [...settings.workingWeekdays, day];
    onChange({ ...settings, workingWeekdays });
  };

  const addClosure = () => {
    if (!closureDate || !closureLabel.trim() || settings.closures.some((item) => item.date === closureDate)) return;
    onChange({ ...settings, closures: [...settings.closures, { date: closureDate, label: closureLabel.trim() }].sort((a, b) => a.date.localeCompare(b.date)) });
    setClosureDate("");
    setClosureLabel("");
  };

  const addWorkingOverride = () => {
    if (!workingOverride || settings.workingOverrides.includes(workingOverride)) return;
    onChange({ ...settings, workingOverrides: [...settings.workingOverrides, workingOverride].sort() });
    setWorkingOverride("");
  };

  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Calendário de dias úteis da empresa</h3>
          <p className="mt-1 text-[11px] text-slate-400">Compartilhado por todos. Feriados legais de Fortaleza são aplicados automaticamente; pontos facultativos não são excluídos.</p>
        </div>
        <span className="rounded-full border border-emerald-800 bg-emerald-950/40 px-2.5 py-1 text-[10px] text-emerald-300">{canEdit ? saving ? "Salvando…" : "Edição de administrador" : "Somente consulta"}</span>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold text-slate-300">Dias da semana considerados úteis</div>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => (
            <button key={day.value} type="button" disabled={!canEdit || saving} aria-pressed={settings.workingWeekdays.includes(day.value)} onClick={() => toggleWeekday(day.value)} className={`min-w-12 rounded-lg border px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${settings.workingWeekdays.includes(day.value) ? "border-orange-500 bg-orange-500/15 text-orange-200" : "border-slate-700 bg-slate-950/40 text-slate-400"}`}>
              {day.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-slate-200">Feriados legais automáticos</h4>
            <select aria-label="Ano dos feriados" value={year} onChange={(event) => setYear(Number(event.target.value))} className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white">
              {[year - 1, year, year + 1].map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </div>
          <ul className="max-h-44 space-y-1 overflow-y-auto text-[11px] text-slate-400">
            {holidays.map((holiday) => <li key={`${holiday.date}-${holiday.label}`} className="flex justify-between gap-2"><span>{holiday.label} <span className="text-slate-600">· {holiday.scope}</span></span><time className="shrink-0 text-slate-500">{new Date(`${holiday.date}T12:00:00`).toLocaleDateString("pt-BR")}</time></li>)}
          </ul>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-3 space-y-3">
          <div>
            <h4 className="text-xs font-semibold text-slate-200">Paralisação da empresa</h4>
            <p className="mb-2 mt-1 text-[10px] text-slate-500">Cadastre férias coletivas, manutenção ou outra data sem expediente.</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_1.5fr_auto]">
              <input disabled={!canEdit} type="date" value={closureDate} onChange={(event) => setClosureDate(event.target.value)} className="min-w-0 rounded border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white disabled:opacity-60" />
              <input disabled={!canEdit} value={closureLabel} onChange={(event) => setClosureLabel(event.target.value)} placeholder="Motivo" className="min-w-0 rounded border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white disabled:opacity-60" />
              <button disabled={!canEdit || !closureDate || !closureLabel.trim() || saving} type="button" onClick={addClosure} className="rounded bg-slate-700 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-600 disabled:opacity-40">Adicionar</button>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-3">
            <h4 className="text-xs font-semibold text-slate-200">Exceção: empresa trabalhou em dia não útil</h4>
            <div className="mt-2 flex gap-2">
              <input disabled={!canEdit} type="date" value={workingOverride} onChange={(event) => setWorkingOverride(event.target.value)} className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-2 text-xs text-white disabled:opacity-60" />
              <button disabled={!canEdit || !workingOverride || saving} type="button" onClick={addWorkingOverride} className="rounded bg-slate-700 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-600 disabled:opacity-40">Marcar como útil</button>
            </div>
          </div>

          {(settings.closures.length > 0 || settings.workingOverrides.length > 0) && <ul className="max-h-36 space-y-1 overflow-y-auto border-t border-slate-800 pt-2 text-[11px]">
            {settings.closures.map((item) => <li key={`closed-${item.date}`} className="flex items-center justify-between gap-2 text-slate-300"><span>{new Date(`${item.date}T12:00:00`).toLocaleDateString("pt-BR")} · {item.label}</span>{canEdit && <button type="button" disabled={saving} onClick={() => onChange({ ...settings, closures: settings.closures.filter((value) => value.date !== item.date) })} className="shrink-0 text-orange-300 hover:text-orange-200">Remover</button>}</li>)}
            {settings.workingOverrides.map((date) => <li key={`open-${date}`} className="flex items-center justify-between gap-2 text-sky-300"><span>{new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR")} · Expediente excepcional</span>{canEdit && <button type="button" disabled={saving} onClick={() => onChange({ ...settings, workingOverrides: settings.workingOverrides.filter((value) => value !== date) })} className="shrink-0 text-orange-300 hover:text-orange-200">Remover</button>}</li>)}
          </ul>}
        </div>
      </div>
    </section>
  );
}
