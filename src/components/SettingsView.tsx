import React, { useState } from "react";
import {
  Calendar,
  Download,
  LogIn,
  LogOut,
  Moon,
  RefreshCw,
  Scale,
  School,
  Shield,
  ShieldCheck,
  Sun,
  Train,
} from "lucide-react";
import { csvEscape } from "../lib/constants";
import type {
  ActiveTab,
  AuthUser,
  GradeEntry,
  GradeScale,
  HomeworkItem,
  TimetableEntry,
  UserConfig,
  UserSubject,
} from "../types";

interface SettingsViewProps {
  user: AuthUser | null;
  config: UserConfig;
  theme: "light" | "dark";
  loadingData: boolean;
  timetable: TimetableEntry[];
  subjects: UserSubject[];
  homework: HomeworkItem[];
  grades: GradeEntry[];
  onToggleTheme: () => void;
  onUpdateConfig: (patch: Partial<UserConfig>) => Promise<void>;
  onSignIn: () => void;
  onLogout: () => void;
  onRefreshCloud: () => void;
  onNavigate: (tab: ActiveTab) => void;
  onOpenTransit: () => void;
  onOpenHolidays: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  config,
  theme,
  loadingData,
  timetable,
  subjects,
  homework,
  grades,
  onToggleTheme,
  onUpdateConfig,
  onSignIn,
  onLogout,
  onRefreshCloud,
  onNavigate,
  onOpenTransit,
  onOpenHolidays,
  onNotify,
}) => {
  const [orgName, setOrgName] = useState(config.organizationName || "PlanPulse");
  const [savingOrg, setSavingOrg] = useState(false);

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      await onUpdateConfig({ organizationName: orgName.trim().slice(0, 80) || "PlanPulse" });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      config,
      timetable,
      subjects,
      homework,
      grades,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `planpulse-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify("JSON-Backup heruntergeladen.", "success");
  };

  const handleExportCsv = () => {
    const header = ["Tag", "Stunde", "Uhrzeit", "Fach", "Lehrkraft", "Raum", "Klasse", "Status"];
    const rows = timetable.map((e) =>
      [e.day, e.period, e.time, e.subject, e.teacher, e.room, e.targetClass, e.status]
        .map(csvEscape)
        .join(";")
    );
    const csv = [header.join(";"), ...rows].join("\n");
    const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `planpulse-stundenplan-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify("Stundenplan als CSV exportiert.", "success");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Konto &amp; Einstellungen
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Synchronisation, Darstellung, Export und rechtliche Hinweise.
        </p>
      </div>

      {/* Account */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {user ? user.email : "Lokaler Gastmodus"}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
              {user
                ? user.role === "admin"
                  ? "Verifiziertes Google-Konto mit Administratorrechten."
                  : "Deine Daten werden sicher in der Cloud synchronisiert."
                : "Daten werden aktuell nur in diesem Browser gespeichert."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <>
                <button
                  onClick={onRefreshCloud}
                  disabled={loadingData}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingData ? "animate-spin" : ""}`} />
                  <span>Aktualisieren</span>
                </button>
                <button
                  onClick={onLogout}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Abmelden</span>
                </button>
              </>
            ) : (
              <button
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Mit Google anmelden</span>
              </button>
            )}
          </div>
        </div>

        {user?.role === "admin" && (
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => onNavigate("admin")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 transition-colors"
            >
              <Shield className="w-4 h-4" />
              <span>Admin-Bereich öffnen</span>
            </button>
          </div>
        )}
      </section>

      {/* Preferences */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Darstellung &amp; Bewertung
        </h2>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Farbschema</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Aktuell: {theme === "dark" ? "Dunkelmodus" : "Hellmodus"}
            </p>
          </div>
          <button
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{theme === "dark" ? "Hell aktivieren" : "Dunkel aktivieren"}</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Notensystem</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Klassische Schulnoten oder Oberstufen-Punkte
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            {(["1-6", "0-15"] as GradeScale[]).map((scale) => {
              const active = (config.gradeScale || "1-6") === scale;
              return (
                <button
                  key={scale}
                  onClick={() => onUpdateConfig({ gradeScale: scale })}
                  className={`px-3 py-1.5 text-sm font-medium tabular-nums transition-colors ${
                    active
                      ? "bg-blue-700 text-white"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {scale === "1-6" ? "Noten 1–6" : "Punkte 0–15"}
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSaveOrg} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <label
            htmlFor="org-name-input"
            className="block text-sm font-medium text-slate-900 dark:text-slate-100"
          >
            Schul- oder Planbezeichnung
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="org-name-input"
              type="text"
              maxLength={80}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="z. B. Gymnasium Musterstadt – 10A"
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={savingOrg}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium hover:bg-slate-800 dark:hover:bg-slate-200 disabled:opacity-50 transition-colors"
            >
              Speichern
            </button>
          </div>
        </form>
      </section>

      {/* Tools & Backup */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Werkzeuge &amp; Export
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => onNavigate("school_hub")}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <School className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Schul-Hub</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Geteilte Vorlagen laden</p>
            </div>
          </button>

          <button
            onClick={onOpenTransit}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <Train className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Schulweg &amp; ÖPNV</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Verbindungen live suchen</p>
            </div>
          </button>

          <button
            onClick={onOpenHolidays}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <Calendar className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Ferien &amp; Feiertage</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Alle 16 Bundesländer &amp; iCal</p>
            </div>
          </button>

          <button
            onClick={handleExportJson}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <Download className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">JSON-Backup</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {timetable.length} Std. · {homework.length} Aufg. · {grades.length} Noten
              </p>
            </div>
          </button>

          <button
            onClick={handleExportCsv}
            disabled={timetable.length === 0}
            className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 transition-colors"
          >
            <Download className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">CSV-Export</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Stundenplan für Excel &amp; Tabellen
              </p>
            </div>
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          Gespeicherte Fächer: {subjects.length}
        </p>
      </section>

      {/* Legal */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
          Rechtliches
        </h2>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate("impressum")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Scale className="w-4 h-4" />
            <span>Impressum</span>
          </button>
          <button
            onClick={() => onNavigate("datenschutz")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Datenschutz</span>
          </button>
        </div>
      </section>
    </div>
  );
};
