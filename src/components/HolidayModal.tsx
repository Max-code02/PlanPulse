import React, { useState } from "react";
import { Calendar, Download, MapPin, X } from "lucide-react";
import {
  GermanState,
  GERMAN_STATES,
  getAllHolidaysForState,
  getNextHolidayStatus,
  calculateDaysDuration,
  exportHolidaysToICal,
  StateInfo,
} from "../data/holidaysData";

interface HolidayModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialState?: GermanState;
}

export const HolidayModal: React.FC<HolidayModalProps> = ({
  isOpen,
  onClose,
  initialState = "BY",
}) => {
  const [selectedState, setSelectedState] = useState<GermanState>(() => {
    try {
      const saved = localStorage.getItem("planpulse_selected_state");
      if (saved && GERMAN_STATES.some((s) => s.code === saved)) {
        return saved as GermanState;
      }
    } catch {}
    return initialState;
  });

  const [activeCategory, setActiveCategory] = useState<"ALL" | "school_vacation" | "public_holiday">("ALL");

  if (!isOpen) return null;

  const handleSelectState = (st: GermanState) => {
    setSelectedState(st);
    try {
      localStorage.setItem("planpulse_selected_state", st);
    } catch {}
  };

  const currentStateObj: StateInfo =
    GERMAN_STATES.find((s) => s.code === selectedState) || GERMAN_STATES[1];
  const nextHolidayStatus = getNextHolidayStatus(selectedState);
  const currentYear = new Date().getFullYear();
  const allHolidays = getAllHolidaysForState(selectedState, currentYear, currentYear + 1);
  const todayStr = new Date().toISOString().slice(0, 10);

  const filteredHolidays = allHolidays.filter((h) => {
    if (activeCategory !== "ALL" && h.category !== activeCategory) return false;
    return true;
  });

  const formatDateGerman = (dateStr: string) => {
    if (!dateStr) return "";
    const [y, m, d] = dateStr.split("-");
    const date = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
    const dayName = date.toLocaleDateString("de-DE", { weekday: "short" });
    return `${dayName}, ${d}.${m}.${y}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl shadow-xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Calendar className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                Ferien &amp; Feiertage
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Offizielle Termine für {currentStateObj.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => exportHolidaysToICal(selectedState, currentStateObj.name)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              title="In Kalender (.ics) exportieren"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">iCal exportieren</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Schließen"
              className="p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
            <label htmlFor="holiday-state-select" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              Bundesland
            </label>
            <select
              id="holiday-state-select"
              value={selectedState}
              onChange={(e) => handleSelectState(e.target.value as GermanState)}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {GERMAN_STATES.map((st) => (
                <option key={st.code} value={st.code}>
                  {st.name} ({st.code})
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
            {(
              [
                ["ALL", "Alle"],
                ["school_vacation", "Ferien"],
                ["public_holiday", "Feiertage"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveCategory(key)}
                className={`px-3 py-1.5 font-medium transition-colors ${
                  activeCategory === key
                    ? "bg-blue-700 text-white"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {nextHolidayStatus && (
            <div className="flex items-center justify-between gap-4 p-4 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60">
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  {nextHolidayStatus.isCurrentlyActive ? "Aktuell" : "Nächster Termin"}
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {nextHolidayStatus.holiday.name}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                  {formatDateGerman(nextHolidayStatus.holiday.startDate)}
                  {nextHolidayStatus.holiday.startDate !== nextHolidayStatus.holiday.endDate &&
                    ` – ${formatDateGerman(nextHolidayStatus.holiday.endDate)}`}
                </p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-lg font-bold text-blue-700 dark:text-blue-300">
                  {nextHolidayStatus.daysRemaining}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {nextHolidayStatus.isCurrentlyActive ? "Tage übrig" : "Tage bis dahin"}
                </p>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-b border-slate-100 dark:border-slate-800">
            {filteredHolidays.map((holiday) => {
              const isPast = todayStr > holiday.endDate;
              const isActive = todayStr >= holiday.startDate && todayStr <= holiday.endDate;
              const isVacation = holiday.category === "school_vacation";
              const duration = calculateDaysDuration(holiday.startDate, holiday.endDate);

              return (
                <div
                  key={holiday.id}
                  className={`py-3 flex items-center justify-between gap-4 text-sm ${
                    isPast ? "opacity-50" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span
                        className={`font-medium truncate ${
                          isActive
                            ? "text-blue-700 dark:text-blue-400"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {holiday.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {isVacation ? "Ferien" : "Feiertag"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {formatDateGerman(holiday.startDate)}
                      {holiday.startDate !== holiday.endDate &&
                        ` – ${formatDateGerman(holiday.endDate)}`}
                      {holiday.notes ? ` · ${holiday.notes}` : ""}
                    </p>
                  </div>
                  <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                    {duration} {duration === 1 ? "Tag" : "Tage"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Basierend auf offiziellen KMK-Ferienterminen.</span>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Schließen
          </button>
        </div>
      </div>
    </div>
  );
};
