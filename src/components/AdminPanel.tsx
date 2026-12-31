import React, { useCallback, useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  updateDoc,
} from "firebase/firestore";
import { Ban, RefreshCw, Shield, Trash2, Users } from "lucide-react";
import { db, handleFirestoreError, OperationType } from "../lib/firebase";
import type { AuthUser, SchoolPlanTemplate } from "../types";

interface AdminPanelProps {
  currentUser: AuthUser | null;
  onNotify: (text: string, tone?: "info" | "success" | "error") => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({ currentUser, onNotify }) => {
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [templates, setTemplates] = useState<SchoolPlanTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAdmin = currentUser?.role === "admin";

  const loadAll = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const [userSnap, tplSnap] = await Promise.all([
        getDocs(query(collection(db, "users"), limit(50))),
        getDocs(query(collection(db, "school_templates"), limit(50))),
      ]);
      setUsers(userSnap.docs.map((d) => d.data() as AuthUser));
      setTemplates(tplSnap.docs.map((d) => d.data() as SchoolPlanTemplate));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, "users/school_templates");
      } catch {
        setError("Admin-Daten konnten nicht geladen werden. Prüfe deine Berechtigung.");
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-2">
        <Shield className="w-8 h-8 mx-auto text-slate-400" />
        <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          Kein Zugriff
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Dieser Bereich ist ausschließlich für verifizierte Administratoren verfügbar.
        </p>
      </div>
    );
  }

  const updateUserField = async (target: AuthUser, patch: Partial<Pick<AuthUser, "banned" | "role" | "planType">>) => {
    if (target.id === currentUser.id && patch.banned) {
      onNotify("Das eigene Admin-Konto kann nicht gesperrt werden.", "error");
      return;
    }
    setBusyId(target.id);
    try {
      await updateDoc(doc(db, "users", target.id), patch);
      setUsers((cur) => cur.map((u) => (u.id === target.id ? { ...u, ...patch } : u)));
      onNotify(`Konto ${target.email} aktualisiert.`, "success");
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${target.id}`);
      } catch {
        onNotify("Aktualisierung fehlgeschlagen.", "error");
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteTemplate = async (tpl: SchoolPlanTemplate) => {
    setBusyId(tpl.id);
    try {
      await deleteDoc(doc(db, "school_templates", tpl.id));
      setTemplates((cur) => cur.filter((t) => t.id !== tpl.id));
      onNotify(`Vorlage „${tpl.title}“ gelöscht.`, "success");
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `school_templates/${tpl.id}`);
      } catch {
        onNotify("Vorlage konnte nicht gelöscht werden.", "error");
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Administration
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 tabular-nums">
            {users.length} Konten · {templates.length} geteilte Vorlagen
          </p>
        </div>
        <button
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Aktualisieren</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Users */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <Users className="w-4 h-4 text-slate-500" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Benutzerkonten
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-medium text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-6 py-3">E-Mail</th>
                <th className="px-4 py-3">Rolle</th>
                <th className="px-4 py-3">Tarif</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-6 py-3 text-right">Aktionen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    Lade Konten…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                    Keine Konten gefunden.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {u.email}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {u.role === "admin" ? "Admin" : "Nutzer"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {u.planType === "premium" ? "Premium" : "Kostenlos"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                      {u.banned ? (
                        <span className="text-red-600 dark:text-red-400 font-medium">Gesperrt</span>
                      ) : (
                        <span className="text-emerald-700 dark:text-emerald-400">Aktiv</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        disabled={busyId === u.id}
                        onClick={() =>
                          updateUserField(u, { planType: u.planType === "premium" ? "free" : "premium" })
                        }
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        {u.planType === "premium" ? "Auf Free" : "Auf Premium"}
                      </button>
                      <button
                        disabled={busyId === u.id || u.id === currentUser.id}
                        onClick={() =>
                          updateUserField(u, { role: u.role === "admin" ? "user" : "admin" })
                        }
                        className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        {u.role === "admin" ? "Admin entfernen" : "Zum Admin"}
                      </button>
                      <button
                        disabled={busyId === u.id || u.id === currentUser.id}
                        onClick={() => updateUserField(u, { banned: !u.banned })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50"
                      >
                        <Ban className="w-3 h-3" />
                        <span>{u.banned ? "Entsperren" : "Sperren"}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Shared templates moderation */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Moderation: Schul-Vorlagen
          </h2>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {templates.length === 0 ? (
            <p className="px-6 py-8 text-sm text-center text-slate-500">
              Keine veröffentlichten Vorlagen vorhanden.
            </p>
          ) : (
            templates.map((tpl) => (
              <div key={tpl.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {tpl.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {tpl.schoolName} · Klasse {tpl.targetClass} · {tpl.entriesCount} Stunden
                  </p>
                </div>
                <button
                  disabled={busyId === tpl.id}
                  onClick={() => handleDeleteTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Löschen</span>
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
};
