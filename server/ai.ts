import { GoogleGenAI } from "@google/genai";

export type DayOfWeek = "Mo" | "Di" | "Mi" | "Do" | "Fr";
export type LessonStatus = "regular" | "cancelled" | "substituted" | "room_changed" | "exam";

export interface TimetableEntryLike {
  id: string;
  day: DayOfWeek;
  period: number;
  time: string;
  subject: string;
  teacher: string;
  room: string;
  targetClass: string;
  status: LessonStatus;
  color?: string;
  note?: string;
}

export interface ParsedSubject {
  name: string;
  teacher: string;
  room: string;
}

export interface ParsedPlanResult {
  detectedType: "subject_list" | "timetable" | "substitution";
  summary: string;
  extractedSubjects: ParsedSubject[];
  timetableEntries: Omit<TimetableEntryLike, "id">[];
  engineUsed: string;
  modelUsed: string;
}

let aiClient: GoogleGenAI | null = null;
function getAi(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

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

const SUBJECT_COLORS: Record<string, string> = {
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
  sozialkunde: "#475569",
  politik: "#475569",
};

export function assignSubjectColor(subjectName: string): string {
  const clean = (subjectName || "").toLowerCase().trim();
  for (const [key, col] of Object.entries(SUBJECT_COLORS)) {
    if (clean.includes(key)) return col;
  }
  const palette = ["#2563eb", "#059669", "#7c3aed", "#d97706", "#dc2626", "#0891b2", "#ea580c", "#4f46e5"];
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = clean.charCodeAt(i) + ((hash << 5) - hash);
  }
  return palette[Math.abs(hash) % palette.length];
}

const ABBREV_MAP: Record<string, string> = {
  d: "Deutsch",
  m: "Mathematik",
  e: "Englisch",
  ph: "Physik",
  ch: "Chemie",
  bio: "Biologie",
  b: "Biologie",
  g: "Geschichte",
  ges: "Geschichte",
  geo: "Geographie",
  ek: "Erdkunde",
  sk: "Sozialkunde",
  pol: "Politik",
  rel: "Religion",
  ev: "Evang. Religionslehre",
  kath: "Kath. Religionslehre",
  eth: "Ethik",
  sp: "Sport",
  ku: "Kunst",
  mu: "Musik",
  inf: "Informatik",
  wr: "Wirtschaft und Recht",
  wi: "Wirtschaftsinformatik",
  l: "Latein",
  f: "Französisch",
  spa: "Spanisch",
  ita: "Italienisch",
  phil: "Philosophie",
};

const KNOWN_SUBJECTS_RE =
  /^(Evang\.\s*Religionslehre|Kath\.\s*Religionslehre|Religionslehre|Religion|Ethik|Mathematik|Mathe|Deutsch|Englisch|Latein|Französisch|Spanisch|Physik|Chemie|Biologie|Geschichte|Wirtschaftsinformatik|Wirtschaft\s*und\s*Recht|Wirtschaft|Informatik|Kunst|Musik|Sport|Geographie|Erdkunde|Sozialkunde|Philosophie)/i;

export function parseTimetableLocally(rawText: string, targetClass: string): ParsedPlanResult {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const extractedSubjects: ParsedSubject[] = [];
  const timetableEntries: Omit<TimetableEntryLike, "id">[] = [];

  for (const line of lines) {
    if (/^(lehrkräfte|ganze klasse|geteilte klassen)/i.test(line)) continue;

    const dayMatch = line.match(/\b(mo|di|mi|do|fr|montag|dienstag|mittwoch|donnerstag|freitag)\b/i);
    if (dayMatch) {
      const d = dayMatch[1].toLowerCase();
      const day: DayOfWeek = d.startsWith("di")
        ? "Di"
        : d.startsWith("mi")
          ? "Mi"
          : d.startsWith("do")
            ? "Do"
            : d.startsWith("fr")
              ? "Fr"
              : "Mo";
      const periodMatch = line.match(/(\d+)\s*(?:\.|std|stunde)/i);
      const period = Math.min(10, Math.max(1, periodMatch ? parseInt(periodMatch[1], 10) : 1));
      const cleanAfterDay = line
        .replace(dayMatch[0], "")
        .replace(/(\d+)\s*(?:\.|std|stunde)/i, "")
        .trim();
      const tokens = cleanAfterDay.split(/[\s,;|]+/).filter(Boolean);
      const rawSubj = tokens[0] || "Allgemein";
      const subject = ABBREV_MAP[rawSubj.toLowerCase()] || rawSubj;
      const teacher = tokens[1] || "—";
      const room = tokens[2] || "—";
      timetableEntries.push({
        day,
        period,
        time: DEFAULT_TIME_SLOTS[period] || "08:00 - 08:45",
        subject,
        teacher,
        room,
        targetClass,
        status: "regular",
        color: assignSubjectColor(subject),
        note: "",
      });
      continue;
    }

    if (line.includes("|")) {
      const parts = line.split("|").map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2 && !/fach/i.test(parts[0])) {
        const name = ABBREV_MAP[parts[0].toLowerCase()] || parts[0];
        extractedSubjects.push({ name, teacher: parts[1] || "—", room: parts[2] || "" });
        continue;
      }
    }

    const subjMatch = line.match(KNOWN_SUBJECTS_RE);
    if (subjMatch) {
      const name = subjMatch[1].trim();
      const rest = line.slice(subjMatch[0].length).replace(/^[:\-–—,\s]+/, "").trim();
      extractedSubjects.push({ name, teacher: rest || "—", room: "" });
      continue;
    }

    const abbrevMatch = line.match(/^([A-Za-z]{1,4})[:\-–—\s]+(.+)$/);
    if (abbrevMatch && ABBREV_MAP[abbrevMatch[1].toLowerCase()]) {
      extractedSubjects.push({
        name: ABBREV_MAP[abbrevMatch[1].toLowerCase()],
        teacher: abbrevMatch[2].trim(),
        room: "",
      });
    }
  }

  const isSubjectList = extractedSubjects.length > 0 && timetableEntries.length === 0;
  return {
    detectedType: isSubjectList ? "subject_list" : "timetable",
    summary: isSubjectList
      ? `${extractedSubjects.length} Fächer im lokalen Text-Modus erkannt.`
      : `${timetableEntries.length} Stunden und ${extractedSubjects.length} Fächer im lokalen Text-Modus erkannt.`,
    extractedSubjects,
    timetableEntries,
    engineUsed: "Lokaler Text-Parser (offline)",
    modelUsed: "regex-parser",
  };
}

const PLAN_JSON_SCHEMA = {
  type: "object",
  properties: {
    detectedType: {
      type: "string",
      enum: ["subject_list", "timetable", "substitution"],
    },
    summary: { type: "string" },
    extractedSubjects: {
      type: "array",
      items: {
        type: "object",
        properties: {
          name: { type: "string" },
          teacher: { type: "string" },
          room: { type: "string" },
        },
        required: ["name", "teacher", "room"],
      },
    },
    timetableEntries: {
      type: "array",
      items: {
        type: "object",
        properties: {
          day: { type: "string", enum: ["Mo", "Di", "Mi", "Do", "Fr"] },
          period: { type: "integer" },
          time: { type: "string" },
          subject: { type: "string" },
          teacher: { type: "string" },
          room: { type: "string" },
          note: { type: "string" },
        },
        required: ["day", "period", "time", "subject", "teacher", "room"],
      },
    },
  },
  required: ["detectedType", "summary", "extractedSubjects", "timetableEntries"],
};

export async function parsePlanWithGemini(params: {
  rawText?: string;
  imageBase64?: string;
  imageMimeType?: string;
  targetClass: string;
}): Promise<ParsedPlanResult> {
  const ai = getAi();
  if (!ai) {
    throw new Error("GEMINI_API_KEY ist auf dem Server nicht konfiguriert.");
  }

  const prompt = `Analysiere die Eingabe für die Klasse "${params.targetClass}".
- Wenn es sich um eine reine Fächer-/Lehrerliste handelt (ohne Wochentage Mo–Fr), setze detectedType auf "subject_list", lasse timetableEntries leer und befülle extractedSubjects vollständig.
- Wenn es sich um einen Stundenplan handelt, bestimme für jede Stunde Tag (Mo, Di, Mi, Do, Fr), Stunde (1–10), Uhrzeit (z. B. 08:00 - 08:45), Fach, Lehrkraft und Raum.
- Fasse das Ergebnis kurz auf Deutsch in summary zusammen.${
    params.rawText ? `\n\nEingabetext:\n${params.rawText}` : ""
  }`;

  const inputBlocks: Array<{ type: "text"; text: string } | { type: "image"; mime_type: string; data: string }> = [];
  if (params.imageBase64) {
    const cleanBase64 = params.imageBase64.includes(",")
      ? params.imageBase64.split(",")[1]
      : params.imageBase64;
    const mimeMatch = params.imageBase64.match(/^data:([^;]+);base64,/);
    const mimeType = params.imageMimeType || (mimeMatch ? mimeMatch[1] : "image/jpeg");
    inputBlocks.push({
      type: "image",
      mime_type: mimeType,
      data: cleanBase64,
    });
  }
  inputBlocks.push({ type: "text", text: prompt });

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    system_instruction:
      "Du bist ein präziser Parser für deutsche Schul-Stundenpläne, Lehrerlisten und Vertretungspläne. Erfinde keine Einträge.",
    input: inputBlocks,
    generation_config: { thinking_level: "low" },
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: PLAN_JSON_SCHEMA,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    throw new Error("Die KI hat keine auswertbare Antwort zurückgegeben.");
  }

  const parsed = JSON.parse(text) as {
    detectedType?: "subject_list" | "timetable" | "substitution";
    summary?: string;
    extractedSubjects?: ParsedSubject[];
    timetableEntries?: Array<{
      day: DayOfWeek;
      period: number;
      time: string;
      subject: string;
      teacher: string;
      room: string;
      note?: string;
    }>;
  };

  const validDays = new Set<DayOfWeek>(["Mo", "Di", "Mi", "Do", "Fr"]);
  const entries: Omit<TimetableEntryLike, "id">[] = (parsed.timetableEntries || [])
    .filter((e) => e && e.subject && validDays.has(e.day))
    .slice(0, 80)
    .map((e) => {
      const period = Math.min(10, Math.max(1, Number(e.period) || 1));
      return {
        day: e.day,
        period,
        time: e.time || DEFAULT_TIME_SLOTS[period] || "08:00 - 08:45",
        subject: String(e.subject).trim().slice(0, 100),
        teacher: String(e.teacher || "—").trim().slice(0, 120),
        room: String(e.room || "—").trim().slice(0, 60),
        targetClass: params.targetClass,
        status: "regular",
        color: assignSubjectColor(e.subject),
        note: String(e.note || "").trim().slice(0, 400),
      };
    });

  const subjects: ParsedSubject[] = (parsed.extractedSubjects || [])
    .filter((s) => s && s.name)
    .slice(0, 50)
    .map((s) => ({
      name: String(s.name).trim().slice(0, 100),
      teacher: String(s.teacher || "—").trim().slice(0, 120),
      room: String(s.room || "").trim().slice(0, 60),
    }));

  return {
    detectedType: parsed.detectedType || (entries.length > 0 ? "timetable" : "subject_list"),
    summary: parsed.summary || `${entries.length} Stunden und ${subjects.length} Fächer erkannt.`,
    extractedSubjects: subjects,
    timetableEntries: entries,
    engineUsed: "Gemini",
    modelUsed: "gemini-helium",
  };
}

export async function askAssistantWithGemini(params: {
  question: string;
  timetableContext: string;
}): Promise<{ reply: string; modelUsed: string }> {
  const ai = getAi();
  if (!ai) {
    throw new Error("GEMINI_API_KEY ist auf dem Server nicht konfiguriert.");
  }

  const interaction = await ai.interactions.create({
    model: "gemini-helium",
    system_instruction:
      "Du bist ein kompakter, hilfreicher Lern- und Planungsassistent für Schülerinnen und Schüler auf Deutsch. Antworte klar, sachlich und ohne Floskeln. Nutze den bereitgestellten Stundenplan-Kontext.",
    input: `Kontext:\n${params.timetableContext}\n\nFrage:\n${params.question}`,
    generation_config: { thinking_level: "low" },
    store: false,
  });

  const reply = interaction.output_text?.trim();
  if (!reply) {
    throw new Error("Keine Antwort vom KI-Modell erhalten.");
  }
  return { reply, modelUsed: "gemini-helium" };
}
