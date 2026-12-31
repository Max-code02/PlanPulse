import React, { useEffect, useState } from "react";
import { Trash2, X } from "lucide-react";
import {
  DAYS,
  DAY_LABELS,
  DEFAULT_TIME_SLOTS,
  STATUS_LABELS,
  SUBJECT_PALETTE,
  createSafeId,
  getSubjectColor,
} from "../lib/constants";
import type { DayOfWeek, LessonStatus, TimetableEntry, UserSubject } from "../types";

interface LessonEntryModalProps {
  isOpen: boolean;
  initialEntry?: Partial<TimetableEntry> | null;
  subjects: UserSubject[];
  defaultClass: string;
  onClose: () => void;
  onSave: (entry: TimetableEntry) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}

export const LessonEntryModal: React.FC<LessonEntryModalProps> = ({
  isOpen,
  initialEntry,
  subjects,
  defaultClass,
  onClose,
  onSave,
  onDelete,
}) => {
  const [day, setDay] = useState<DayOfWeek>("Mo");
  const [period, setPeriod] = useState(1);
  const [time, setTime] = useState(DEFAULT_TIME_SLOTS[1]);
  const [subject, setSubject] = useState("");
  const [teacher, setTeacher] = useState("");
  const [room, setRoom] = useState("");
  const [targetClass, setTargetClass] = useState(defaultClass || "Standard");
  const [status, setStatus] = useState<LessonStatus>("regular");
  const [substituteTeacher, setSubstituteTeacher] = useState("");
  const [substituteRoom, setSubstituteRoom] = useState("");
  const [note, setNote] = useState("");
  const [color, setColor] = useState(SUBJECT_PALETTE[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const p = initialEntry?.period || 1;
    setDay(initialEntry?.day || "Mo");
    setPeriod(p);
    setTime(initialEntry?.time || DEFAULT_TIME_SLOTS[p] || "08:00 - 08:45");
    setSubject(initialEntry?.subject || "");
    setTeacher(initialEntry?.teacher === "—" ? "" : initialEntry?.teacher || "");
    setRoom(initialEntry?.room === "—" ? "" : initialEntry?.room || "");
    setTargetClass(initialEntry?.targetClass || defaultClass || "Standard");
    setStatus(initialEntry?.status || "regular");
    setSubstituteTeacher(initialEntry?.substituteTeacher || "");
    setSubstituteRoom(initialEntry?.substituteRoom || "");
    setNote(initialEntry?.note || "");
    setColor(initialEntry?.color || getSubjectColor(initialEntry?.subject || "Mathe"));
  }, [isOpen, initialEntry, defaultClass]);

  if (!isOpen) return null;

  const isEditing = Boolean(initialEntry?.id);

  const handleSubjectPick = (name: string) => {
    setSubject(name);
    const match = subjects.find((s) => s.name.toLowerCase() === name.toLowerCase());
    if (match) {
      if (match.color) setColor(match.color);
      if (!teacher && match.teacher) setTeacher(match.teacher);
      if (!room && match.room) setRoom(match.room);
    } else {
      setColor(getSubjectColor(name));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setSaving(true);
    try {
      await onSave({
        id: initialEntry?.id || createSafeId("tt"),
        day,
        period,
        time: time.trim() || DEFAULT_TIME_SLOTS[period] || "08:00 - 08:45",
        subject: subject.trim(),
        teacher: teacher.trim() || "—",
        room: room.trim() || "—",
        targetClass: targetClass.trim() || "Standard",
        status,
        color,
        substituteTeacher: substituteTeacher.trim() || undefined,
        substituteRoom: substituteRoom.trim() || undefined,
        note: note.trim() || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-modal-title"
    >
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 id="lesson-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isEditing ? "Stunde bearbeiten" : "Neue Stunde eintragen"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Tag
              <select
                value={day}
                onChange={(e) => setDay(e.target.value as DayOfWeek)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>
                    {DAY_LABELS[d]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Stunde
              <select
                value={period}
                onChange={(e) => {
                  const p = Number(e.target.value);
                  setPeriod(p);
                  setTime(DEFAULT_TIME_SLOTS[p] || time);
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((p) => (
                  <option key={p} value={p}>
                    {p}. Stunde
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 col-span-2 sm:col-span-1">
              Uhrzeit
              <input
                type="text"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                placeholder="08:00 - 08:45"
                maxLength={40}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fach *
              <input
                type="text"
                required
                list="subject-suggestions"
                value={subject}
                onChange={(e) => handleSubjectPick(e.target.value)}
                placeholder="z. B. Mathematik"
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="subject-suggestions">
                {subjects.map((s) => (
                  <option key={s.id} value={s.name} />
                ))}
              </datalist>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Klasse / Gruppe
              <input
                type="text"
                value={targetClass}
                onChange={(e) => setTargetClass(e.target.value)}
                placeholder="z. B. 10A"
                maxLength={40}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Lehrkraft
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                placeholder="z. B. Fr. Weber"
                maxLength={120}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Raum
              <input
                type="text"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="z. B. R204"
                maxLength={60}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LessonStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(Object.keys(STATUS_LABELS) as LessonStatus[]).map((k) => (
                  <option key={k} value={k}>
                    {STATUS_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>

            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Farbe
              <div className="mt-2 flex flex-wrap gap-2">
                {SUBJECT_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Farbe ${c}`}
                    onClick={() => setColor(c)}
                    style={{ backgroundColor: c }}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === c ? "scale-110 ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100 dark:ring-offset-slate-900" : "opacity-80 hover:opacity-100"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          {(status === "substituted" || status === "room_changed") && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {status === "substituted" && (
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Vertretungslehrkraft
                  <input
                    type="text"
                    value={substituteTeacher}
                    onChange={(e) => setSubstituteTeacher(e.target.value)}
                    maxLength={120}
                    className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </label>
              )}
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Neuer Raum
                <input
                  type="text"
                  value={substituteRoom}
                  onChange={(e) => setSubstituteRoom(e.target.value)}
                  maxLength={60}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Notiz (optional)
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="z. B. Arbeitsblatt mitbringen"
              maxLength={400}
              className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </label>

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div>
              {isEditing && onDelete && initialEntry?.id && (
                <button
                  type="button"
                  onClick={async () => {
                    await onDelete(initialEntry.id!);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Löschen
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors cursor-pointer"
              >
                {saving ? "Speichert..." : "Speichern"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
