import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  GRADE_TYPE_LABELS,
  createSafeId,
  formatAverage,
  getGermanTodayISO,
  getSubjectColor,
} from "../lib/constants";
import type { GradeEntry, GradeScale, GradeType, TimetableEntry, UserSubject } from "../types";

interface GradeCalculatorProps {
  grades: GradeEntry[];
  subjects: UserSubject[];
  timetable: TimetableEntry[];
  gradeScale: GradeScale;
  onChangeScale: (scale: GradeScale) => void;
  onSaveGrade: (entry: GradeEntry) => Promise<void>;
  onDeleteGrade: (id: string) => Promise<void>;
  onSaveSubject: (subject: UserSubject) => Promise<void>;
  onDeleteSubject: (id: string) => Promise<void>;
}

function calcWeightedAvg(list: GradeEntry[]): number | null {
  const valid = list.filter((g) => !g.isPending && Number.isFinite(g.value) && g.weight > 0);
  if (valid.length === 0) return null;
  const totalW = valid.reduce((acc, g) => acc + g.weight, 0);
  if (totalW <= 0) return null;
  return valid.reduce((acc, g) => acc + g.value * g.weight, 0) / totalW;
}

export const GradeCalculator: React.FC<GradeCalculatorProps> = ({
  grades,
  subjects,
  timetable,
  gradeScale,
  onChangeScale,
  onSaveGrade,
  onDeleteGrade,
  onSaveSubject,
  onDeleteSubject,
}) => {
  const [selectedSubject, setSelectedSubject] = useState("alle");
  const [showGradeForm, setShowGradeForm] = useState(false);
  const [showSubjectForm, setShowSubjectForm] = useState(false);

  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [value, setValue] = useState(gradeScale === "0-15" ? "11" : "2.0");
  const [weight, setWeight] = useState("1");
  const [type, setType] = useState<GradeType>("exam");
  const [date, setDate] = useState(getGermanTodayISO());
  const [isPending, setIsPending] = useState(false);

  const [newSubName, setNewSubName] = useState("");
  const [newSubTeacher, setNewSubTeacher] = useState("");
  const [newSubTarget, setNewSubTarget] = useState(gradeScale === "0-15" ? "11" : "2.0");

  const allSubjectNames = useMemo(() => {
    const names = new Set<string>();
    subjects.forEach((s) => names.add(s.name));
    timetable.forEach((t) => names.add(t.subject));
    grades.forEach((g) => names.add(g.subject));
    return Array.from(names).sort();
  }, [subjects, timetable, grades]);

  const summaries = useMemo(() => {
    return allSubjectNames.map((name) => {
      const subGrades = grades.filter((g) => g.subject.toLowerCase() === name.toLowerCase());
      const info = subjects.find((s) => s.name.toLowerCase() === name.toLowerCase());
      const avg = calcWeightedAvg(subGrades);
      return { name, info, grades: subGrades, average: avg };
    });
  }, [allSubjectNames, grades, subjects]);

  const overallAvg = useMemo(() => {
    const withAvg = summaries.filter((s) => s.average !== null).map((s) => s.average as number);
    if (withAvg.length === 0) return null;
    return withAvg.reduce((a, b) => a + b, 0) / withAvg.length;
  }, [summaries]);

  const visibleGrades = useMemo(() => {
    return grades
      .filter((g) => selectedSubject === "alle" || g.subject === selectedSubject)
      .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  }, [grades, selectedSubject]);

  const handleAddGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !title.trim()) return;
    const numericVal = Number(String(value).replace(",", "."));
    const boundedVal =
      gradeScale === "0-15"
        ? Math.min(15, Math.max(0, Number.isFinite(numericVal) ? numericVal : 10))
        : Math.min(6, Math.max(1, Number.isFinite(numericVal) ? numericVal : 2));
    const numericWeight = Math.min(20, Math.max(0.1, Number(String(weight).replace(",", ".")) || 1));

    await onSaveGrade({
      id: createSafeId("gr"),
      subject: subject.trim(),
      title: title.trim(),
      value: isPending ? 0 : boundedVal,
      weight: numericWeight,
      type,
      date: date || getGermanTodayISO(),
      isPending,
    });
    setTitle("");
    setIsPending(false);
    setShowGradeForm(false);
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubName.trim()) return;
    await onSaveSubject({
      id: createSafeId("sub"),
      name: newSubName.trim(),
      teacher: newSubTeacher.trim() || undefined,
      targetGrade: Number(String(newSubTarget).replace(",", ".")) || (gradeScale === "0-15" ? 11 : 2),
      color: getSubjectColor(newSubName.trim()),
    });
    setNewSubName("");
    setNewSubTeacher("");
    setShowSubjectForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Notenrechner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            Gesamtschnitt: <strong className="font-mono text-slate-900 dark:text-slate-100">{formatAverage(overallAvg, gradeScale)}</strong>
            {" · "}
            {grades.length} {grades.length === 1 ? "Note" : "Noten"} · {allSubjectNames.length} Fächer
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => onChangeScale("1-6")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                gradeScale === "1-6"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Noten 1–6
            </button>
            <button
              onClick={() => onChangeScale("0-15")}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
                gradeScale === "0-15"
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              0–15 Punkte
            </button>
          </div>

          <button
            onClick={() => setShowSubjectForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Fach
          </button>

          <button
            onClick={() => setShowGradeForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Note
          </button>
        </div>
      </div>

      {/* Add Subject Form */}
      {showSubjectForm && (
        <form
          onSubmit={handleAddSubject}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
        >
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Fachname *
            <input
              type="text"
              required
              value={newSubName}
              onChange={(e) => setNewSubName(e.target.value)}
              placeholder="z. B. Physik"
              maxLength={100}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Lehrkraft
            <input
              type="text"
              value={newSubTeacher}
              onChange={(e) => setNewSubTeacher(e.target.value)}
              placeholder="optional"
              maxLength={120}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Wunschnote
            <input
              type="text"
              value={newSubTarget}
              onChange={(e) => setNewSubTarget(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
            />
          </label>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-medium cursor-pointer"
          >
            Fach speichern
          </button>
        </form>
      )}

      {/* Add Grade Form */}
      {showGradeForm && (
        <form
          onSubmit={handleAddGrade}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fach *
              <input
                type="text"
                required
                list="grade-subjects"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="z. B. Mathematik"
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="grade-subjects">
                {allSubjectNames.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Bezeichnung *
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. 1. Klausur"
                maxLength={160}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              {gradeScale === "0-15" ? "Punkte (0–15)" : "Note (1.0–6.0)"}
              <input
                type="text"
                disabled={isPending}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 disabled:opacity-50"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Gewichtung
              <input
                type="text"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="1 oder 2"
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Art
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as GradeType)}
                  className="mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {(Object.keys(GRADE_TYPE_LABELS) as GradeType[]).map((k) => (
                    <option key={k} value={k}>
                      {GRADE_TYPE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Datum
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPending}
                  onChange={(e) => setIsPending(e.target.checked)}
                />
                Noch offen (?)
              </label>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowGradeForm(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
              >
                Speichern
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Subject Overview Table */}
      {summaries.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Fach</th>
                <th className="px-4 py-3">Lehrkraft</th>
                <th className="px-4 py-3 text-right">Noten</th>
                <th className="px-4 py-3 text-right">Schnitt</th>
                <th className="px-4 py-3 w-12" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {summaries.map((s) => (
                <tr
                  key={s.name}
                  onClick={() => setSelectedSubject(selectedSubject === s.name ? "alle" : s.name)}
                  className={`cursor-pointer transition-colors ${
                    selectedSubject === s.name
                      ? "bg-blue-50/60 dark:bg-blue-950/25"
                      : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: s.info?.color || getSubjectColor(s.name) }}
                    />
                    {s.name}
                  </td>
                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">{s.info?.teacher || "—"}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {s.grades.length}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {formatAverage(s.average, gradeScale)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.info && (
                      <button
                        type="button"
                        aria-label={`Fach ${s.name} löschen`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSubject(s.info!.id);
                        }}
                        className="p-1 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Grades Detail List */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {selectedSubject === "alle" ? "Alle Einzelnoten" : `Einzelnoten: ${selectedSubject}`}
          </h2>
          {selectedSubject !== "alle" && (
            <button
              onClick={() => setSelectedSubject("alle")}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer"
            >
              Alle anzeigen
            </button>
          )}
        </div>

        {visibleGrades.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            Noch keine Noten erfasst. Trage deine erste Leistung über „Note“ ein.
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {visibleGrades.map((g) => (
              <div key={g.id} className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {g.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {g.subject} · {GRADE_TYPE_LABELS[g.type]} · Gewicht{" "}
                    <span className="font-mono tabular-nums">{g.weight}x</span>
                    {g.date && (
                      <>
                        {" · "}
                        <span className="font-mono tabular-nums">{g.date}</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {g.isPending
                      ? "?"
                      : gradeScale === "0-15"
                        ? `${g.value} P.`
                        : g.value.toFixed(1).replace(".", ",")}
                  </span>
                  <button
                    onClick={() => onDeleteGrade(g.id)}
                    aria-label="Note löschen"
                    className="p-1.5 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
