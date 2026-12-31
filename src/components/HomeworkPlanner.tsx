import React, { useMemo, useState } from "react";
import { CheckCircle2, Circle, Plus, Search, Trash2 } from "lucide-react";
import {
  TASK_CATEGORY_LABELS,
  createSafeId,
  getGermanTodayISO,
} from "../lib/constants";
import type { HomeworkItem, TaskCategory, TimetableEntry, UserSubject } from "../types";

interface HomeworkPlannerProps {
  items: HomeworkItem[];
  subjects: UserSubject[];
  timetable: TimetableEntry[];
  onSave: (item: HomeworkItem) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const PRIORITY_LABEL: Record<HomeworkItem["priority"], string> = {
  high: "Hoch",
  medium: "Normal",
  low: "Niedrig",
};

export const HomeworkPlanner: React.FC<HomeworkPlannerProps> = ({
  items,
  subjects,
  timetable,
  onSave,
  onDelete,
}) => {
  const [filterStatus, setFilterStatus] = useState<"open" | "done" | "all">("open");
  const [filterCategory, setFilterCategory] = useState<"all" | TaskCategory>("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [dueDate, setDueDate] = useState(getGermanTodayISO());
  const [category, setCategory] = useState<TaskCategory>("homework");
  const [priority, setPriority] = useState<HomeworkItem["priority"]>("medium");
  const [description, setDescription] = useState("");

  const subjectOptions = useMemo(() => {
    const names = new Set<string>();
    subjects.forEach((s) => names.add(s.name));
    timetable.forEach((t) => names.add(t.subject));
    return Array.from(names).sort();
  }, [subjects, timetable]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((it) => {
        if (filterStatus === "open" && it.completed) return false;
        if (filterStatus === "done" && !it.completed) return false;
        if (filterCategory !== "all" && (it.category || "homework") !== filterCategory) return false;
        if (q && !`${it.title} ${it.subject} ${it.description || ""}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return (a.dueDate || "9999").localeCompare(b.dueDate || "9999");
      });
  }, [items, filterStatus, filterCategory, search]);

  const openCount = items.filter((i) => !i.completed).length;
  const examCount = items.filter((i) => !i.completed && (i.category === "exam" || i.category === "short_test")).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave({
      id: createSafeId("hw"),
      subject: subject.trim() || "Allgemein",
      title: title.trim(),
      description: description.trim() || undefined,
      dueDate: dueDate || getGermanTodayISO(),
      category,
      priority,
      completed: false,
      createdAt: new Date().toISOString(),
    });
    setTitle("");
    setDescription("");
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Aufgaben &amp; Klausuren
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {openCount} offen · {examCount} Klausuren / Tests
          </p>
        </div>

        <button
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Neue Aufgabe
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              Aufgabe *
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. S. 42 Nr. 1–4 bearbeiten"
                maxLength={200}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fach
              <input
                type="text"
                list="hw-subjects"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Mathematik"
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
              <datalist id="hw-subjects">
                {subjectOptions.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fällig am
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Kategorie
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TaskCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {TASK_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Priorität
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as HomeworkItem["priority"])}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="low">Niedrig</option>
                <option value="medium">Normal</option>
                <option value="high">Hoch</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Details (optional)
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Hinweise oder Themen"
                maxLength={1000}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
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
        </form>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
          {(["open", "done", "all"] as const).map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                filterStatus === status
                  ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {status === "open" ? "Offen" : status === "done" ? "Erledigt" : "Alle"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Kategorie filtern"
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value as "all" | TaskCategory)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="all">Alle Kategorien</option>
            {(Object.keys(TASK_CATEGORY_LABELS) as TaskCategory[]).map((k) => (
              <option key={k} value={k}>
                {TASK_CATEGORY_LABELS[k]}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen..."
              className="pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>
      </div>

      {/* Task List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Keine passenden Aufgaben
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {items.length === 0
              ? "Lege deine erste Hausaufgabe oder Klausur an."
              : "Passe deine Filter an, um weitere Einträge zu sehen."}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map((item) => {
            const cat = TASK_CATEGORY_LABELS[item.category || "homework"];
            const isOverdue = !item.completed && item.dueDate && item.dueDate < getGermanTodayISO();
            return (
              <div key={item.id} className="p-4 flex items-start gap-3">
                <button
                  onClick={() => onSave({ ...item, completed: !item.completed })}
                  aria-label={item.completed ? "Als offen markieren" : "Als erledigt markieren"}
                  className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-medium ${
                      item.completed
                        ? "line-through text-slate-500 dark:text-slate-400"
                        : "text-slate-900 dark:text-slate-100"
                    }`}
                  >
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{item.description}</p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>{item.subject}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cat}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-mono tabular-nums ${isOverdue ? "text-red-700 dark:text-red-400 font-medium" : ""}`}>
                      {isOverdue ? `Überfällig (${item.dueDate})` : item.dueDate}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={item.priority === "high" ? "text-amber-700 dark:text-amber-400 font-medium" : ""}>
                      Priorität {PRIORITY_LABEL[item.priority]}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => onDelete(item.id)}
                  aria-label="Aufgabe löschen"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
