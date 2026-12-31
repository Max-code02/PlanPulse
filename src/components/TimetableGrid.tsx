import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Plus,
  Printer,
  Sparkles,
  Train,
  Trash2,
  Wrench,
} from "lucide-react";
import { LessonEntryModal } from "./LessonEntryModal";
import { apiRequest } from "../lib/api";
import {
  DAYS,
  DAY_LABELS,
  DEFAULT_TIME_SLOTS,
  STATUS_LABELS,
  csvEscape,
} from "../lib/constants";
import type {
  DayOfWeek,
  TimetableAnalysisResult,
  TimetableEntry,
  UserSubject,
} from "../types";

interface TimetableGridProps {
  entries: TimetableEntry[];
  subjects: UserSubject[];
  loading: boolean;
  onSaveEntry: (entry: TimetableEntry) => Promise<void>;
  onDeleteEntry: (id: string) => Promise<void>;
  onReplaceAll: (entries: TimetableEntry[], message?: string) => Promise<void>;
  onOpenAi: () => void;
  onOpenTransit: () => void;
  onOpenHolidays: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export const TimetableGrid: React.FC<TimetableGridProps> = ({
  entries,
  subjects,
  loading,
  onSaveEntry,
  onDeleteEntry,
  onReplaceAll,
  onOpenAi,
  onOpenTransit,
  onOpenHolidays,
  onNotify,
}) => {
  const [selectedClass, setSelectedClass] = useState("alle");
  const [mobileDay, setMobileDay] = useState<DayOfWeek>(() => {
    const jsDay = new Date().getDay();
    return jsDay >= 1 && jsDay <= 5 ? DAYS[jsDay - 1] : "Mo";
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<Partial<TimetableEntry> | null>(null);
  const [analysis, setAnalysis] = useState<TimetableAnalysisResult | null>(null);
  const [checking, setChecking] = useState(false);

  const classes = useMemo(() => {
    const set = new Set<string>();
    entries.forEach((e) => {
      if (e.targetClass) set.add(e.targetClass);
    });
    return Array.from(set).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    if (selectedClass === "alle") return entries;
    return entries.filter((e) => e.targetClass === selectedClass);
  }, [entries, selectedClass]);

  const maxPeriod = useMemo(() => {
    const maxFound = filtered.reduce((acc, e) => Math.max(acc, Number(e.period) || 1), 6);
    return Math.min(10, Math.max(6, maxFound));
  }, [filtered]);

  const periods = useMemo(() => Array.from({ length: maxPeriod }, (_, i) => i + 1), [maxPeriod]);

  const todayDay: DayOfWeek | null = (() => {
    const jsDay = new Date().getDay();
    return jsDay >= 1 && jsDay <= 5 ? DAYS[jsDay - 1] : null;
  })();

  const handleCheck = async () => {
    setChecking(true);
    const res = await apiRequest<{ analysis: TimetableAnalysisResult }>("/api/timetable/check", {
      method: "POST",
      body: JSON.stringify({ entries: filtered }),
    });
    setChecking(false);
    if (res.ok && res.data?.analysis) {
      setAnalysis(res.data.analysis);
    } else {
      onNotify(res.error || "Konfliktprüfung fehlgeschlagen.", "error");
    }
  };

  const handleAutoFix = async () => {
    setChecking(true);
    const res = await apiRequest<{
      entries: TimetableEntry[];
      fixedCount: number;
      analysis: TimetableAnalysisResult;
    }>("/api/timetable/auto-fix", {
      method: "POST",
      body: JSON.stringify({ entries }),
    });
    setChecking(false);
    if (res.ok && res.data?.entries) {
      await onReplaceAll(
        res.data.entries,
        res.data.fixedCount > 0
          ? `${res.data.fixedCount} Dubletten entfernt & Zeiten normalisiert.`
          : "Stundenplan ist bereits sauber strukturiert."
      );
      setAnalysis(res.data.analysis);
    } else {
      onNotify(res.error || "Bereinigung fehlgeschlagen.", "error");
    }
  };

  const handleExportCsv = () => {
    const header = ["Tag", "Stunde", "Uhrzeit", "Fach", "Lehrkraft", "Raum", "Klasse", "Status", "Notiz"];
    const rows = filtered.map((e) => [
      e.day,
      e.period,
      e.time,
      e.subject,
      e.teacher,
      e.room,
      e.targetClass,
      STATUS_LABELS[e.status],
      e.note || "",
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(";")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stundenplan.csv";
    a.click();
    URL.revokeObjectURL(url);
    onNotify("Stundenplan als CSV exportiert.", "success");
  };

  const openNewLesson = (day: DayOfWeek = "Mo", period = 1) => {
    setEditingEntry({
      day,
      period,
      time: DEFAULT_TIME_SLOTS[period] || "08:00 - 08:45",
      targetClass: selectedClass === "alle" ? classes[0] || "10A" : selectedClass,
      status: "regular",
    });
    setModalOpen(true);
  };

  const openEditLesson = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setModalOpen(true);
  };

  const renderLessonCard = (entry: TimetableEntry) => {
    const isCancelled = entry.status === "cancelled";
    const isSub = entry.status === "substituted";
    const isRoom = entry.status === "room_changed";
    const isExam = entry.status === "exam";
    const showStatus = entry.status !== "regular";

    return (
      <button
        key={entry.id}
        onClick={() => openEditLesson(entry)}
        className={`w-full text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
          isCancelled
            ? "bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900/60"
            : isExam
              ? "bg-amber-50/80 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/70"
              : isSub || isRoom
                ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800/70"
                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={`text-sm font-semibold leading-tight truncate ${
              isCancelled
                ? "line-through text-slate-500 dark:text-slate-400"
                : "text-slate-900 dark:text-slate-100"
            }`}
          >
            {entry.subject}
          </span>
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-sm shrink-0 mt-1"
            style={{ backgroundColor: entry.color || "#2563eb" }}
          />
        </div>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 truncate">
          <span className="truncate">{entry.substituteRoom || entry.room}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{entry.substituteTeacher || entry.teacher}</span>
        </div>
        {showStatus && (
          <div
            className={`mt-1 text-xs font-medium ${
              isCancelled
                ? "text-red-700 dark:text-red-400"
                : isExam
                  ? "text-amber-700 dark:text-amber-400"
                  : "text-blue-700 dark:text-blue-400"
            }`}
          >
            {STATUS_LABELS[entry.status]}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Stundenplan
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {filtered.length} {filtered.length === 1 ? "Stunde" : "Stunden"}
            {classes.length > 0 && ` · ${classes.length} ${classes.length === 1 ? "Klasse" : "Klassen"}`}
            {analysis && ` · Struktur-Check ${analysis.score}/100`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          {classes.length > 1 && (
            <select
              aria-label="Klasse filtern"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="alle">Alle Klassen</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  Klasse {c}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={handleCheck}
            disabled={checking || filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Prüfen
          </button>

          <button
            onClick={onOpenTransit}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Train className="w-4 h-4" />
            ÖPNV
          </button>

          <button
            onClick={onOpenHolidays}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            Ferien
          </button>

          <button
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            title="Als CSV exportieren"
            aria-label="Als CSV exportieren"
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>

          <button
            onClick={() => window.print()}
            title="Drucken"
            aria-label="Drucken"
            className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
          </button>

          <button
            onClick={() => openNewLesson("Mo", 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Stunde
          </button>
        </div>
      </div>

      {/* Analysis Summary */}
      {analysis && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              {analysis.stats.collisionsCount > 0 ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              )}
              <span className="tabular-nums">
                {analysis.stats.collisionsCount} Konflikte · {analysis.stats.gapsCount} Freistunden · Score {analysis.score}/100
              </span>
            </div>
            <div className="flex items-center gap-2">
              {analysis.stats.collisionsCount > 0 && (
                <button
                  onClick={handleAutoFix}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium cursor-pointer"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Bereinigen
                </button>
              )}
              <button
                onClick={() => setAnalysis(null)}
                className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                Schließen
              </button>
            </div>
          </div>
          {analysis.issues.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {analysis.issues.slice(0, 6).map((issue) => (
                <li key={issue.id} className="py-2 flex items-center justify-between gap-4">
                  <span className="text-slate-900 dark:text-slate-100 font-medium">{issue.title}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{issue.description}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && entries.length === 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            Noch keine Stunden eingetragen
          </h2>
          <p className="max-w-md mx-auto text-sm text-slate-600 dark:text-slate-400">
            Starte mit deiner ersten Stunde per Klick oder lade einfach ein Foto deines Stundenplans im KI-Scan hoch.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              onClick={() => openNewLesson("Mo", 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Erste Stunde anlegen
            </button>
            <button
              onClick={onOpenAi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Stundenplan scannen
            </button>
          </div>
        </div>
      )}

      {/* Desktop Weekly Grid */}
      {!loading && entries.length > 0 && (
        <>
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full border-collapse table-fixed min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="w-28 px-3 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    Zeit
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d}
                      className={`px-3 py-3 text-left text-sm font-semibold border-l border-slate-200 dark:border-slate-800 ${
                        todayDay === d
                          ? "text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20"
                          : "text-slate-900 dark:text-slate-100"
                      }`}
                    >
                      {DAY_LABELS[d]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {periods.map((period) => (
                  <tr
                    key={period}
                    className="border-b last:border-b-0 border-slate-100 dark:border-slate-800/80"
                  >
                    <td className="px-3 py-3 align-top">
                      <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {period}. Std.
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {DEFAULT_TIME_SLOTS[period]}
                      </div>
                    </td>
                    {DAYS.map((day) => {
                      const cellEntries = filtered.filter((e) => e.day === day && Number(e.period) === period);
                      return (
                        <td
                          key={`${day}-${period}`}
                          className={`p-2 align-top border-l border-slate-100 dark:border-slate-800/80 ${
                            todayDay === day ? "bg-blue-50/25 dark:bg-blue-950/10" : ""
                          }`}
                        >
                          <div className="space-y-1.5 min-h-[58px]">
                            {cellEntries.map(renderLessonCard)}
                            {cellEntries.length === 0 && (
                              <button
                                type="button"
                                onClick={() => openNewLesson(day, period)}
                                aria-label={`Stunde hinzufügen am ${DAY_LABELS[day]}, ${period}. Stunde`}
                                className="w-full h-[58px] rounded-lg border border-dashed border-transparent hover:border-slate-300 dark:hover:border-slate-700 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 flex items-center justify-center opacity-0 hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Day View */}
          <div className="md:hidden space-y-4">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {DAYS.map((d) => (
                <button
                  key={d}
                  onClick={() => setMobileDay(d)}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    mobileDay === d
                      ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {periods.map((period) => {
                const cellEntries = filtered.filter(
                  (e) => e.day === mobileDay && Number(e.period) === period
                );
                if (cellEntries.length === 0) return null;
                return (
                  <div key={period} className="flex items-start gap-3">
                    <div className="w-16 pt-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{period}. Std.</div>
                      <div>{DEFAULT_TIME_SLOTS[period]?.split(" - ")[0]}</div>
                    </div>
                    <div className="flex-1 space-y-1.5">{cellEntries.map(renderLessonCard)}</div>
                  </div>
                );
              })}
              {filtered.filter((e) => e.day === mobileDay).length === 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  Am {DAY_LABELS[mobileDay]} sind keine Stunden eingetragen.
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end no-print">
            <button
              onClick={() => {
                if (selectedClass === "alle") {
                  onReplaceAll([], "Stundenplan geleert.");
                } else {
                  onReplaceAll(
                    entries.filter((e) => e.targetClass !== selectedClass),
                    `Klasse ${selectedClass} entfernt.`
                  );
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700 dark:hover:text-red-400 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {selectedClass === "alle" ? "Gesamten Plan leeren" : `Klasse ${selectedClass} leeren`}
            </button>
          </div>
        </>
      )}

      <LessonEntryModal
        isOpen={modalOpen}
        initialEntry={editingEntry}
        subjects={subjects}
        defaultClass={selectedClass === "alle" ? classes[0] || "10A" : selectedClass}
        onClose={() => setModalOpen(false)}
        onSave={onSaveEntry}
        onDelete={onDeleteEntry}
      />
    </div>
  );
};
