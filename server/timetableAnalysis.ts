import { assignSubjectColor, DEFAULT_TIME_SLOTS, type DayOfWeek, type TimetableEntryLike } from "./ai";

export interface TimetableIssue {
  id: string;
  type: "collision_class" | "collision_room" | "collision_teacher" | "duplicate" | "gap" | "heavy_day";
  severity: "error" | "warning" | "info";
  day: DayOfWeek;
  period: number;
  title: string;
  description: string;
  affectedEntryIds: string[];
}

export interface TimetableAnalysisResult {
  score: number;
  totalLessons: number;
  issues: TimetableIssue[];
  stats: {
    daysWithLessons: number;
    gapsCount: number;
    collisionsCount: number;
    heavyDaysCount: number;
  };
}

const DAYS: DayOfWeek[] = ["Mo", "Di", "Mi", "Do", "Fr"];

export function analyzeTimetableStructure(entries: TimetableEntryLike[]): TimetableAnalysisResult {
  const issues: TimetableIssue[] = [];
  let collisionsCount = 0;
  let gapsCount = 0;
  let heavyDaysCount = 0;

  for (const day of DAYS) {
    const dayEntries = entries.filter((e) => e.day === day);
    if (dayEntries.length === 0) continue;

    if (dayEntries.length > 7) {
      heavyDaysCount++;
      issues.push({
        id: `heavy-${day}`,
        type: "heavy_day",
        severity: "warning",
        day,
        period: 8,
        title: `Langer Schultag (${day})`,
        description: `${dayEntries.length} Stunden am ${day}.`,
        affectedEntryIds: dayEntries.map((e) => e.id),
      });
    }

    const byPeriod = new Map<number, TimetableEntryLike[]>();
    for (const e of dayEntries) {
      const p = Number(e.period) || 1;
      const list = byPeriod.get(p) || [];
      list.push(e);
      byPeriod.set(p, list);
    }

    for (const [period, pEntries] of byPeriod.entries()) {
      for (let i = 0; i < pEntries.length; i++) {
        for (let j = i + 1; j < pEntries.length; j++) {
          const a = pEntries[i];
          const b = pEntries[j];
          const sameClass = (a.targetClass || "").toLowerCase() === (b.targetClass || "").toLowerCase();

          if (sameClass && a.subject.toLowerCase() === b.subject.toLowerCase()) {
            collisionsCount++;
            issues.push({
              id: `dup-${a.id}-${b.id}`,
              type: "duplicate",
              severity: "warning",
              day,
              period,
              title: `Doppelter Eintrag: ${a.subject}`,
              description: `${day}, ${period}. Stunde (${a.targetClass || "Standard"}).`,
              affectedEntryIds: [a.id, b.id],
            });
          } else if (sameClass) {
            collisionsCount++;
            issues.push({
              id: `col-class-${a.id}-${b.id}`,
              type: "collision_class",
              severity: "error",
              day,
              period,
              title: `Überschneidung: ${a.subject} & ${b.subject}`,
              description: `${day}, ${period}. Stunde hat zwei Fächer gleichzeitig.`,
              affectedEntryIds: [a.id, b.id],
            });
          } else if (
            a.room &&
            b.room &&
            a.room !== "—" &&
            a.room.toLowerCase() === b.room.toLowerCase()
          ) {
            collisionsCount++;
            issues.push({
              id: `col-room-${a.id}-${b.id}`,
              type: "collision_room",
              severity: "error",
              day,
              period,
              title: `Raum doppelt belegt: ${a.room}`,
              description: `${day}, ${period}. Stunde (${a.subject} & ${b.subject}).`,
              affectedEntryIds: [a.id, b.id],
            });
          }
        }
      }
    }

    const sortedPeriods = Array.from(byPeriod.keys()).sort((x, y) => x - y);
    if (sortedPeriods.length > 1) {
      for (let p = sortedPeriods[0] + 1; p < sortedPeriods[sortedPeriods.length - 1]; p++) {
        if (!byPeriod.has(p)) {
          gapsCount++;
          issues.push({
            id: `gap-${day}-${p}`,
            type: "gap",
            severity: "info",
            day,
            period: p,
            title: `Freistunde am ${day}`,
            description: `Lücke in der ${p}. Stunde.`,
            affectedEntryIds: [],
          });
        }
      }
    }
  }

  const score = Math.max(0, Math.min(100, 100 - collisionsCount * 15 - gapsCount * 4 - heavyDaysCount * 5));
  return {
    score,
    totalLessons: entries.length,
    issues,
    stats: {
      daysWithLessons: DAYS.filter((d) => entries.some((e) => e.day === d)).length,
      gapsCount,
      collisionsCount,
      heavyDaysCount,
    },
  };
}

export function autoFixTimetableStructure(entries: TimetableEntryLike[]) {
  const seen = new Set<string>();
  const cleaned: TimetableEntryLike[] = [];
  const changes: string[] = [];

  for (const e of entries) {
    const period = Math.min(10, Math.max(1, Number(e.period) || 1));
    const day: DayOfWeek = DAYS.includes(e.day) ? e.day : "Mo";
    const key = `${day}-${period}-${(e.targetClass || "").toLowerCase()}-${e.subject.toLowerCase()}`;
    if (seen.has(key)) {
      changes.push(`Doppelter Eintrag entfernt: ${e.subject} (${day}, ${period}. Std.)`);
      continue;
    }
    seen.add(key);
    cleaned.push({
      ...e,
      day,
      period,
      time: e.time || DEFAULT_TIME_SLOTS[period] || "08:00 - 08:45",
      color: e.color || assignSubjectColor(e.subject),
    });
  }

  const dayOrder: Record<DayOfWeek, number> = { Mo: 1, Di: 2, Mi: 3, Do: 4, Fr: 5 };
  cleaned.sort((a, b) => (dayOrder[a.day] - dayOrder[b.day]) || (a.period - b.period));
  return { entries: cleaned, fixedCount: changes.length, changes };
}
