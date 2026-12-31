import { useCallback, useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged, signInWithPopup, signOut } from "firebase/auth";
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from "./firebase";
import { ADMIN_EMAIL, DEFAULT_CONFIG, getSubjectColor } from "./constants";
import { readLocalJson, writeLocalJson } from "./api";
import type {
  AuthUser,
  GradeEntry,
  HomeworkItem,
  TimetableEntry,
  UserConfig,
  UserSubject,
} from "../types";

const STORAGE_KEYS = {
  timetable: "planpulse_timetable",
  subjects: "planpulse_subjects",
  homework: "planpulse_homework",
  grades: "planpulse_grades",
  config: "planpulse_config",
  theme: "planpulse_theme",
};

function sanitizeTimetableEntry(entry: TimetableEntry): TimetableEntry {
  const clean: TimetableEntry = {
    id: entry.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128),
    day: entry.day,
    period: Math.min(12, Math.max(1, Number(entry.period) || 1)),
    time: String(entry.time || "08:00 - 08:45").slice(0, 40),
    subject: String(entry.subject || "").trim().slice(0, 100),
    teacher: String(entry.teacher || "—").trim().slice(0, 120),
    room: String(entry.room || "—").trim().slice(0, 60),
    targetClass: String(entry.targetClass || "Standard").trim().slice(0, 40),
    status: entry.status || "regular",
  };
  if (entry.color) clean.color = String(entry.color).slice(0, 20);
  if (entry.substituteTeacher) clean.substituteTeacher = String(entry.substituteTeacher).slice(0, 120);
  if (entry.substituteRoom) clean.substituteRoom = String(entry.substituteRoom).slice(0, 60);
  if (entry.note) clean.note = String(entry.note).slice(0, 400);
  return clean;
}

function sanitizeSubject(subject: UserSubject): UserSubject {
  const clean: UserSubject = {
    id: subject.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128),
    name: String(subject.name || "").trim().slice(0, 100),
  };
  if (subject.code) clean.code = String(subject.code).slice(0, 16);
  if (subject.color) clean.color = String(subject.color).slice(0, 20);
  if (typeof subject.targetGrade === "number") clean.targetGrade = Math.min(15, Math.max(0, subject.targetGrade));
  if (typeof subject.oralRatio === "number") clean.oralRatio = Math.min(100, Math.max(0, subject.oralRatio));
  if (subject.teacher) clean.teacher = String(subject.teacher).slice(0, 120);
  if (subject.room) clean.room = String(subject.room).slice(0, 60);
  return clean;
}

function sanitizeHomework(item: HomeworkItem): HomeworkItem {
  const clean: HomeworkItem = {
    id: item.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128),
    subject: String(item.subject || "Allgemein").trim().slice(0, 100),
    title: String(item.title || "").trim().slice(0, 200),
    dueDate: String(item.dueDate || "").slice(0, 40),
    priority: item.priority || "medium",
    completed: Boolean(item.completed),
    createdAt: String(item.createdAt || new Date().toISOString()).slice(0, 64),
  };
  if (item.description) clean.description = String(item.description).slice(0, 1000);
  if (item.targetClass) clean.targetClass = String(item.targetClass).slice(0, 40);
  if (item.category) clean.category = item.category;
  return clean;
}

function sanitizeGrade(entry: GradeEntry): GradeEntry {
  const clean: GradeEntry = {
    id: entry.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 128),
    subject: String(entry.subject || "").trim().slice(0, 100),
    title: String(entry.title || "").trim().slice(0, 160),
    value: Math.min(15, Math.max(0, Number(entry.value) || 0)),
    weight: Math.min(20, Math.max(0.1, Number(entry.weight) || 1)),
    type: entry.type || "exam",
  };
  if (entry.date) clean.date = String(entry.date).slice(0, 40);
  if (entry.note) clean.note = String(entry.note).slice(0, 500);
  if (typeof entry.isPending === "boolean") clean.isPending = entry.isPending;
  return clean;
}

export function usePlanPulseStore() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: "info" | "success" | "error" } | null>(null);

  const [timetable, setTimetable] = useState<TimetableEntry[]>(() =>
    readLocalJson<TimetableEntry[]>(STORAGE_KEYS.timetable, [])
  );
  const [subjects, setSubjects] = useState<UserSubject[]>(() =>
    readLocalJson<UserSubject[]>(STORAGE_KEYS.subjects, [])
  );
  const [homework, setHomework] = useState<HomeworkItem[]>(() =>
    readLocalJson<HomeworkItem[]>(STORAGE_KEYS.homework, [])
  );
  const [grades, setGrades] = useState<GradeEntry[]>(() =>
    readLocalJson<GradeEntry[]>(STORAGE_KEYS.grades, [])
  );
  const [config, setConfig] = useState<UserConfig>(() =>
    readLocalJson<UserConfig>(STORAGE_KEYS.config, DEFAULT_CONFIG)
  );
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  const notify = useCallback((text: string, tone: "info" | "success" | "error" = "info") => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        localStorage.setItem(STORAGE_KEYS.theme, next);
      } catch {}
      return next;
    });
  }, []);

  // Keep guest state persisted locally
  useEffect(() => {
    if (authReady && !user) {
      writeLocalJson(STORAGE_KEYS.timetable, timetable);
    }
  }, [authReady, user, timetable]);

  useEffect(() => {
    if (authReady && !user) {
      writeLocalJson(STORAGE_KEYS.subjects, subjects);
    }
  }, [authReady, user, subjects]);

  useEffect(() => {
    if (authReady && !user) {
      writeLocalJson(STORAGE_KEYS.homework, homework);
    }
  }, [authReady, user, homework]);

  useEffect(() => {
    if (authReady && !user) {
      writeLocalJson(STORAGE_KEYS.grades, grades);
    }
  }, [authReady, user, grades]);

  useEffect(() => {
    writeLocalJson(STORAGE_KEYS.config, config);
  }, [config]);

  const loadCloudData = useCallback(async (uid: string) => {
    setLoadingData(true);
    try {
      const [ttSnap, subSnap, hwSnap, grSnap, cfgSnap] = await Promise.all([
        getDocs(query(collection(db, `users/${uid}/timetable`), limit(150))),
        getDocs(query(collection(db, `users/${uid}/subjects`), limit(80))),
        getDocs(query(collection(db, `users/${uid}/homework`), limit(150))),
        getDocs(query(collection(db, `users/${uid}/grades`), limit(200))),
        getDoc(doc(db, `users/${uid}/config/main`)),
      ]);
      setTimetable(ttSnap.docs.map((d) => d.data() as TimetableEntry));
      setSubjects(subSnap.docs.map((d) => d.data() as UserSubject));
      setHomework(hwSnap.docs.map((d) => d.data() as HomeworkItem));
      setGrades(grSnap.docs.map((d) => d.data() as GradeEntry));
      if (cfgSnap.exists()) {
        setConfig({ ...DEFAULT_CONFIG, ...(cfgSnap.data() as UserConfig) });
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      } catch {
        notify("Cloud-Daten konnten nicht vollständig geladen werden.", "error");
      }
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }

      const email = (fbUser.email || "").toLowerCase().trim();
      const isBootstrapAdmin = fbUser.emailVerified && email === ADMIN_EMAIL;

      let profile: AuthUser = {
        id: fbUser.uid,
        email: fbUser.email || "",
        planType: "free",
        role: isBootstrapAdmin ? "admin" : "user",
        banned: false,
        createdAt: new Date().toISOString(),
      };

      try {
        const userRef = doc(db, "users", fbUser.uid);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const data = snap.data() as Partial<AuthUser>;
          profile = {
            id: fbUser.uid,
            email: data.email || fbUser.email || "",
            planType: data.planType === "premium" ? "premium" : "free",
            role: data.role === "admin" || isBootstrapAdmin ? "admin" : "user",
            banned: Boolean(data.banned),
            createdAt: data.createdAt || profile.createdAt,
          };
        } else {
          await setDoc(userRef, {
            id: profile.id,
            email: profile.email,
            planType: "free",
            role: isBootstrapAdmin ? "admin" : "user",
            banned: false,
            createdAt: profile.createdAt,
          });
        }
      } catch (err) {
        console.warn("Profil konnte nicht geladen/erstellt werden:", err);
      }

      setUser(profile);
      setAuthReady(true);
      await loadCloudData(fbUser.uid);
    });
    return unsubscribe;
  }, [loadCloudData]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      notify("Erfolgreich mit Google angemeldet.", "success");
    } catch (err: any) {
      if (err?.code === "auth/popup-closed-by-user") return;
      notify("Anmeldung fehlgeschlagen. Bitte versuche es erneut.", "error");
    }
  }, [notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setUser(null);
    setTimetable(readLocalJson<TimetableEntry[]>(STORAGE_KEYS.timetable, []));
    setSubjects(readLocalJson<UserSubject[]>(STORAGE_KEYS.subjects, []));
    setHomework(readLocalJson<HomeworkItem[]>(STORAGE_KEYS.homework, []));
    setGrades(readLocalJson<GradeEntry[]>(STORAGE_KEYS.grades, []));
    notify("Abgemeldet. Lokale Ansicht aktiv.", "info");
  }, [notify]);

  // --- Timetable CRUD ---
  const saveLesson = useCallback(
    async (entry: TimetableEntry) => {
      const clean = sanitizeTimetableEntry({ ...entry, color: entry.color || getSubjectColor(entry.subject) });
      const prev = timetable;
      setTimetable((cur) => {
        const idx = cur.findIndex((e) => e.id === clean.id);
        return idx >= 0 ? cur.map((e) => (e.id === clean.id ? clean : e)) : [...cur, clean];
      });
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.id}/timetable`, clean.id), clean);
        } catch (err) {
          setTimetable(prev);
          notify("Stunde konnte nicht in der Cloud gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/timetable/${clean.id}`);
        }
      }
      notify(`Stunde „${clean.subject}“ gespeichert.`, "success");
    },
    [timetable, user, notify]
  );

  const deleteLesson = useCallback(
    async (id: string) => {
      const prev = timetable;
      setTimetable((cur) => cur.filter((e) => e.id !== id));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.id}/timetable`, id));
        } catch (err) {
          setTimetable(prev);
          notify("Löschen fehlgeschlagen.", "error");
          handleFirestoreError(err, OperationType.DELETE, `users/${user.id}/timetable/${id}`);
        }
      }
      notify("Stunde entfernt.", "info");
    },
    [timetable, user, notify]
  );

  const replaceTimetable = useCallback(
    async (nextEntries: TimetableEntry[], message?: string) => {
      const cleaned = nextEntries.slice(0, 120).map(sanitizeTimetableEntry);
      const prev = timetable;
      setTimetable(cleaned);
      if (user) {
        try {
          const snap = await getDocs(query(collection(db, `users/${user.id}/timetable`), limit(200)));
          const batch = writeBatch(db);
          snap.docs.forEach((d) => batch.delete(d.ref));
          cleaned.forEach((entry) => batch.set(doc(db, `users/${user.id}/timetable`, entry.id), entry));
          await batch.commit();
        } catch (err) {
          setTimetable(prev);
          notify("Stundenplan konnte nicht synchronisiert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/timetable`);
        }
      }
      if (message) notify(message, "success");
    },
    [timetable, user, notify]
  );

  const addManyLessons = useCallback(
    async (newEntries: TimetableEntry[]) => {
      const cleaned = newEntries.slice(0, 80).map(sanitizeTimetableEntry);
      const prev = timetable;
      setTimetable((cur) => [...cur, ...cleaned]);
      if (user) {
        try {
          const batch = writeBatch(db);
          cleaned.forEach((entry) => batch.set(doc(db, `users/${user.id}/timetable`, entry.id), entry));
          await batch.commit();
        } catch (err) {
          setTimetable(prev);
          notify("Stunden konnten nicht gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/timetable`);
        }
      }
      notify(`${cleaned.length} Stunden übernommen.`, "success");
    },
    [timetable, user, notify]
  );

  // --- Subjects CRUD ---
  const saveSubject = useCallback(
    async (subject: UserSubject) => {
      const clean = sanitizeSubject({ ...subject, color: subject.color || getSubjectColor(subject.name) });
      const prev = subjects;
      setSubjects((cur) => {
        const idx = cur.findIndex((s) => s.id === clean.id || s.name.toLowerCase() === clean.name.toLowerCase());
        return idx >= 0 ? cur.map((s, i) => (i === idx ? { ...s, ...clean, id: s.id } : s)) : [...cur, clean];
      });
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.id}/subjects`, clean.id), clean);
        } catch (err) {
          setSubjects(prev);
          notify("Fach konnte nicht gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/subjects/${clean.id}`);
        }
      }
    },
    [subjects, user, notify]
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      const prev = subjects;
      setSubjects((cur) => cur.filter((s) => s.id !== id));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.id}/subjects`, id));
        } catch (err) {
          setSubjects(prev);
          notify("Fach konnte nicht gelöscht werden.", "error");
          handleFirestoreError(err, OperationType.DELETE, `users/${user.id}/subjects/${id}`);
        }
      }
    },
    [subjects, user, notify]
  );

  const addManySubjects = useCallback(
    async (list: UserSubject[]) => {
      const cleaned = list.slice(0, 60).map(sanitizeSubject);
      const prev = subjects;
      const mergedMap = new Map<string, UserSubject>();
      subjects.forEach((s) => mergedMap.set(s.name.toLowerCase(), s));
      cleaned.forEach((s) => {
        const existing = mergedMap.get(s.name.toLowerCase());
        mergedMap.set(s.name.toLowerCase(), existing ? { ...existing, ...s, id: existing.id } : s);
      });
      const merged = Array.from(mergedMap.values());
      setSubjects(merged);
      if (user) {
        try {
          const batch = writeBatch(db);
          merged.forEach((s) => batch.set(doc(db, `users/${user.id}/subjects`, s.id), s));
          await batch.commit();
        } catch (err) {
          setSubjects(prev);
          notify("Fächer konnten nicht gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/subjects`);
        }
      }
      notify(`${cleaned.length} Fächer übernommen.`, "success");
    },
    [subjects, user, notify]
  );

  // --- Homework CRUD ---
  const saveHomework = useCallback(
    async (item: HomeworkItem) => {
      const clean = sanitizeHomework(item);
      const prev = homework;
      setHomework((cur) => {
        const idx = cur.findIndex((h) => h.id === clean.id);
        return idx >= 0 ? cur.map((h) => (h.id === clean.id ? clean : h)) : [clean, ...cur];
      });
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.id}/homework`, clean.id), clean);
        } catch (err) {
          setHomework(prev);
          notify("Aufgabe konnte nicht gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/homework/${clean.id}`);
        }
      }
    },
    [homework, user, notify]
  );

  const deleteHomework = useCallback(
    async (id: string) => {
      const prev = homework;
      setHomework((cur) => cur.filter((h) => h.id !== id));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.id}/homework`, id));
        } catch (err) {
          setHomework(prev);
          notify("Aufgabe konnte nicht gelöscht werden.", "error");
          handleFirestoreError(err, OperationType.DELETE, `users/${user.id}/homework/${id}`);
        }
      }
    },
    [homework, user, notify]
  );

  // --- Grades CRUD ---
  const saveGrade = useCallback(
    async (entry: GradeEntry) => {
      const clean = sanitizeGrade(entry);
      const prev = grades;
      setGrades((cur) => {
        const idx = cur.findIndex((g) => g.id === clean.id);
        return idx >= 0 ? cur.map((g) => (g.id === clean.id ? clean : g)) : [clean, ...cur];
      });
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.id}/grades`, clean.id), clean);
        } catch (err) {
          setGrades(prev);
          notify("Note konnte nicht gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/grades/${clean.id}`);
        }
      }
    },
    [grades, user, notify]
  );

  const deleteGrade = useCallback(
    async (id: string) => {
      const prev = grades;
      setGrades((cur) => cur.filter((g) => g.id !== id));
      if (user) {
        try {
          await deleteDoc(doc(db, `users/${user.id}/grades`, id));
        } catch (err) {
          setGrades(prev);
          notify("Note konnte nicht gelöscht werden.", "error");
          handleFirestoreError(err, OperationType.DELETE, `users/${user.id}/grades/${id}`);
        }
      }
    },
    [grades, user, notify]
  );

  // --- Config ---
  const updateConfig = useCallback(
    async (patch: Partial<UserConfig>) => {
      const next: UserConfig = {
        ...config,
        ...patch,
        planType: config.planType, // planType is server/admin controlled
      };
      setConfig(next);
      if (user) {
        try {
          await setDoc(doc(db, `users/${user.id}/config/main`), next);
        } catch (err) {
          notify("Einstellungen konnten nicht in der Cloud gespeichert werden.", "error");
          handleFirestoreError(err, OperationType.WRITE, `users/${user.id}/config/main`);
        }
      }
      notify("Einstellungen gespeichert.", "success");
    },
    [config, user, notify]
  );

  const refreshCloud = useCallback(async () => {
    if (!user) {
      notify("Melde dich mit Google an, um geräteübergreifend zu synchronisieren.", "info");
      return;
    }
    await loadCloudData(user.id);
    notify("Daten aktualisiert.", "success");
  }, [user, loadCloudData, notify]);

  return {
    authReady,
    user,
    loadingData,
    toast,
    notify,
    clearToast: () => setToast(null),
    theme,
    toggleTheme,
    timetable,
    subjects,
    homework,
    grades,
    config,
    signInWithGoogle,
    logout,
    refreshCloud,
    saveLesson,
    deleteLesson,
    replaceTimetable,
    addManyLessons,
    saveSubject,
    deleteSubject,
    addManySubjects,
    saveHomework,
    deleteHomework,
    saveGrade,
    deleteGrade,
    updateConfig,
  };
}
