import type { DayOfWeek, GradeType, LessonStatus, TaskCategory, UserConfig } from "../types";

export const ADMIN_EMAIL = "max.kistner12@gmail.com";

export const DAYS: DayOfWeek[] = ["Mo", "Di", "Mi", "Do", "Fr"];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  Mo: "Montag",
  Di: "Dienstag",
  Mi: "Mittwoch",
  Do: "Donnerstag",
  Fr: "Freitag",
};

export const DEFAULT_TIME_SLOTS: Record<number, string> = {
  1: "08:00 - 08:45",
  2: "08:45 - 09:30",
  3: "09:45 - 10:30",
  4: "10:35 - 11:20",
  5: "11:35 - 12:20",
  6: "12:25 - 13:10",
  7: "13:30 - 14:15",
  8: "14:15 - 15:00",
  9: "15:05 - 15:50",
  10: "15:55 - 16:40",
};

export const STATUS_LABELS: Record<LessonStatus, string> = {
  regular: "Regulär",
  substituted: "Vertretung",
  room_changed: "Raumänderung",
  cancelled: "Entfall",
  exam: "Klausur",
};

export const TASK_CATEGORY_LABELS: Record<TaskCategory, string> = {
  homework: "Hausaufgabe",
  exam: "Klausur / Schulaufgabe",
  short_test: "Test / Ex",
  presentation: "Referat",
  project: "Projekt",
  other: "Sonstiges",
};

export const GRADE_TYPE_LABELS: Record<GradeType, string> = {
  exam: "Schulaufgabe / Klausur",
  short_test: "Kurzarbeit / Test",
  oral: "Mündlich",
  presentation: "Referat",
  homework: "Hausaufgabe",
  custom: "Sonstige",
};

export const SUBJECT_PALETTE = [
  "#2563eb",
  "#059669",
  "#7c3aed",
  "#d97706",
  "#dc2626",
  "#0891b2",
  "#ea580c",
  "#4f46e5",
  "#db2777",
  "#0d9488",
];

const SUBJECT_COLOR_MAP: Record<string, string> = {
  mathe: "#2563eb",
  deutsch: "#dc2626",
  englisch: "#7c3aed",
  physik: "#0891b2",
  chemie: "#059669",
  biologie: "#16a34a",
  geschichte: "#d97706",
  erdkunde: "#ca8a04",
  geographie: "#ca8a04",
  sport: "#ea580c",
  kunst: "#db2777",
  musik: "#9333ea",
  religion: "#4f46e5",
  ethik: "#0284c7",
  informatik: "#0d9488",
  französisch: "#e11d48",
  latein: "#b45309",
  spanisch: "#f97316",
  wirtschaft: "#059669",
};

export function getSubjectColor(name: string): string {
  const lower = (name || "").toLowerCase().trim();
  for (const [key, color] of Object.entries(SUBJECT_COLOR_MAP)) {
    if (lower.includes(key)) return color;
  }
  let hash = 0;
  for (let i = 0; i < lower.length; i++) {
    hash = lower.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SUBJECT_PALETTE[Math.abs(hash) % SUBJECT_PALETTE.length];
}

export function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, "");
}

export const DEFAULT_CONFIG: UserConfig = {
  planType: "free",
  organizationName: "PlanPulse",
  primaryColor: "#1d4ed8",
  notifyOnSubstitutions: true,
  gradeScale: "1-6",
};

export function formatAverage(val: number | null, scale: "1-6" | "0-15"): string {
  if (val === null || Number.isNaN(val)) return "—";
  return scale === "0-15" ? `${val.toFixed(1)} Pkt.` : val.toFixed(2).replace(".", ",");
}

export function gradeToPoints(grade: number): number {
  if (grade <= 1.0) return 15;
  if (grade >= 5.5) return 0;
  return Math.max(0, Math.min(15, Math.round(17 - 3 * grade)));
}

export function pointsToGrade(points: number): number {
  if (points <= 0) return 6.0;
  return Math.max(1.0, Math.min(6.0, Number(((17 - points) / 3).toFixed(2))));
}

export function getGermanTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function csvEscape(value: string | number | boolean | undefined): string {
  const s = String(value ?? "");
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
