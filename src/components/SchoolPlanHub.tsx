import React, { useCallback, useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, limit, query, setDoc } from "firebase/firestore";
import { Download, Plus, Search, Trash2 } from "lucide-react";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import { createSafeId } from "../lib/constants";
import type { AuthUser, SchoolPlanTemplate, TimetableEntry } from "../types";

interface SchoolPlanHubProps {
  currentUser: AuthUser | null;
  currentTimetable: TimetableEntry[];
  onAdopt: (entries: TimetableEntry[], mode: "replace" | "merge") => Promise<void>;
  onSignIn: () => void;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export const SchoolPlanHub: React.FC<SchoolPlanHubProps> = ({
  currentUser,
  currentTimetable,
  onAdopt,
  onSignIn,
  onNotify,
}) => {
  const [templates, setTemplates] = useState<SchoolPlanTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showPublish, setShowPublish] = useState(false);

  const [title, setTitle] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [schoolCity, setSchoolCity] = useState("");
  const [targetClass, setTargetClass] = useState("10A");
  const [description, setDescription] = useState("");

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, "school_templates"), limit(50)));
      setTemplates(snap.docs.map((d) => d.data() as SchoolPlanTemplate));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, "school_templates");
      } catch {
        onNotify("Schul-Vorlagen konnten nicht geladen werden.", "error");
      }
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const filtered = templates.filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${t.title} ${t.schoolName} ${t.schoolCity || ""} ${t.targetClass}`.toLowerCase().includes(q);
  });

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onSignIn();
      return;
    }
    if (currentTimetable.length === 0) {
      onNotify("Trage zuerst Stunden in deinen Plan ein.", "error");
      return;
    }
    const id = createSafeId("tpl");
    const tpl: SchoolPlanTemplate = {
      id,
      title: title.trim(),
      schoolName: schoolName.trim(),
      schoolCity: schoolCity.trim() || undefined,
      targetClass: targetClass.trim() || "10A",
      uploadedBy: currentUser.email.split("@")[0],
      ownerId: currentUser.id,
      createdAt: new Date().toISOString(),
      description: description.trim() || undefined,
      entriesCount: currentTimetable.length,
      entries: currentTimetable.slice(0, 120),
    };
    try {
      await setDoc(doc(db, "school_templates", id), tpl);
      setTemplates((prev) => [tpl, ...prev]);
      setTitle("");
      setSchoolName("");
      setSchoolCity("");
      setDescription("");
      setShowPublish(false);
      onNotify("Vorlage veröffentlicht.", "success");
    } catch (err) {
      onNotify("Veröffentlichung fehlgeschlagen.", "error");
      handleFirestoreError(err, OperationType.CREATE, `school_templates/${id}`);
    }
  };

  const handleDelete = async (tpl: SchoolPlanTemplate) => {
    try {
      await deleteDoc(doc(db, "school_templates", tpl.id));
      setTemplates((prev) => prev.filter((t) => t.id !== tpl.id));
      onNotify("Vorlage gelöscht.", "info");
    } catch (err) {
      onNotify("Keine Berechtigung zum Löschen.", "error");
      handleFirestoreError(err, OperationType.DELETE, `school_templates/${tpl.id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Schul-Hub
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Echte Stundenplan-Vorlagen von Schulen und Klassen übernehmen oder teilen.
          </p>
        </div>

        <button
          onClick={() => (currentUser ? setShowPublish((v) => !v) : onSignIn())}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Eigenen Plan teilen
        </button>
      </div>

      {showPublish && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 sm:col-span-2">
              Titel der Vorlage *
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="z. B. Klasse 10A – Schuljahr 2026/27"
                maxLength={160}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Schule *
              <input
                type="text"
                required
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                maxLength={160}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Klasse *
              <input
                type="text"
                required
                value={targetClass}
                onChange={(e) => setTargetClass(e.target.value)}
                maxLength={40}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Stadt (optional)
              <input
                type="text"
                value={schoolCity}
                onChange={(e) => setSchoolCity(e.target.value)}
                maxLength={100}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Beschreibung (optional)
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPublish(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium cursor-pointer"
            >
              Veröffentlichen ({currentTimetable.length} Stunden)
            </button>
          </div>
        </form>
      )}

      <div className="relative max-w-sm">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nach Schule, Stadt oder Klasse suchen..."
          className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Noch keine Vorlagen vorhanden
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Teile deinen aktuellen Stundenplan als Erste oder Erster mit deiner Klasse.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((tpl) => {
            const canDelete = Boolean(
              currentUser && (currentUser.role === "admin" || currentUser.id === tpl.ownerId)
            );
            return (
              <div
                key={tpl.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {tpl.schoolName}
                    {tpl.schoolCity ? ` · ${tpl.schoolCity}` : ""} · Klasse {tpl.targetClass}
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-100">
                    {tpl.title}
                  </h2>
                  {tpl.description && (
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{tpl.description}</p>
                  )}
                  <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {tpl.entriesCount} Stunden
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onAdopt(
                          (tpl.entries || []).map((e) => ({ ...e, id: createSafeId("tt") })),
                          "replace"
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Ersetzen
                    </button>
                    <button
                      onClick={() =>
                        onAdopt(
                          (tpl.entries || []).map((e) => ({ ...e, id: createSafeId("tt") })),
                          "merge"
                        )
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Hinzufügen
                    </button>
                  </div>
                  {canDelete && (
                    <button
                      onClick={() => handleDelete(tpl)}
                      aria-label="Vorlage löschen"
                      className="p-1.5 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
