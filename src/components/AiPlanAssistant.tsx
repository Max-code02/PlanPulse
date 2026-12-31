import React, { useRef, useState } from "react";
import { ImagePlus, Send, Sparkles, Upload } from "lucide-react";
import { apiRequest } from "../lib/api";
import { createSafeId, getSubjectColor } from "../lib/constants";
import type { TimetableEntry, UserSubject } from "../types";

interface AiPlanAssistantProps {
  timetable: TimetableEntry[];
  onImportLessons: (lessons: TimetableEntry[]) => Promise<void>;
  onImportSubjects: (subjects: UserSubject[]) => Promise<void>;
  onDoneNavigate: () => void;
}

interface ParsedResult {
  detectedType: "subject_list" | "timetable" | "substitution";
  summary: string;
  extractedSubjects: Array<{ name: string; teacher: string; room: string }>;
  timetableEntries: Array<Omit<TimetableEntry, "id">>;
  engineUsed: string;
  modelUsed: string;
}

export const AiPlanAssistant: React.FC<AiPlanAssistantProps> = ({
  timetable,
  onImportLessons,
  onImportSubjects,
  onDoneNavigate,
}) => {
  const [mode, setMode] = useState<"scan" | "chat">("scan");
  const [targetClass, setTargetClass] = useState("10A");
  const [rawText, setRawText] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageName, setImageName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ParsedResult | null>(null);

  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([]);
  const [asking, setAsking] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setError("Bitte ein Bild unter 6 MB wählen.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageBase64(String(reader.result || ""));
      setImageName(file.name);
      setError(null);
    };
    reader.readAsDataURL(file);
  };

  const runParse = async (parserMode: "gemini" | "offline") => {
    setError(null);
    setLoading(true);
    const res = await apiRequest<ParsedResult>("/api/gemini/parse-plan", {
      method: "POST",
      body: JSON.stringify({
        rawText,
        imageBase64: parserMode === "gemini" ? imageBase64 : undefined,
        targetClass: targetClass.trim() || "10A",
        mode: parserMode,
      }),
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || "Analyse fehlgeschlagen.");
      return;
    }
    setResult(res.data);
  };

  const handleImport = async () => {
    if (!result) return;
    if (result.timetableEntries.length > 0) {
      const mapped: TimetableEntry[] = result.timetableEntries.map((e) => ({
        ...e,
        id: createSafeId("tt"),
        targetClass: targetClass.trim() || e.targetClass || "10A",
        color: e.color || getSubjectColor(e.subject),
      }));
      await onImportLessons(mapped);
    }
    if (result.extractedSubjects.length > 0) {
      const mapped: UserSubject[] = result.extractedSubjects.map((s) => ({
        id: createSafeId("sub"),
        name: s.name,
        teacher: s.teacher && s.teacher !== "—" ? s.teacher : undefined,
        room: s.room || undefined,
        color: getSubjectColor(s.name),
      }));
      await onImportSubjects(mapped);
    }
    setResult(null);
    onDoneNavigate();
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setQuestion("");
    setAsking(true);
    setError(null);
    const contextLines = timetable
      .slice(0, 60)
      .map((t) => `${t.day} ${t.period}. Std. (${t.time}): ${t.subject}, ${t.teacher}, Raum ${t.room}`)
      .join("\n");
    const res = await apiRequest<{ reply: string }>("/api/gemini/assistant", {
      method: "POST",
      body: JSON.stringify({ question: q, timetableContext: contextLines }),
    });
    setAsking(false);
    if (!res.ok || !res.data?.reply) {
      setError(res.error || "Assistent derzeit nicht erreichbar.");
      return;
    }
    setMessages((prev) => [...prev, { role: "assistant", text: res.data!.reply }]);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            KI-Scan &amp; Planungsassistent
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Scanne Fotos oder Texte deines Stundenplans direkt in dein Raster.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-fit">
          <button
            onClick={() => setMode("scan")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              mode === "scan"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Plan scannen
          </button>
          <button
            onClick={() => setMode("chat")}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
              mode === "chat"
                ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Fragen stellen
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-300">
          {error}
        </div>
      )}

      {mode === "scan" ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Ziel-Klasse
                <input
                  type="text"
                  value={targetClass}
                  onChange={(e) => setTargetClass(e.target.value)}
                  maxLength={40}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>

              <div className="sm:col-span-2 flex items-end">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  {imageName ? `Bild: ${imageName}` : "Foto hochladen"}
                </button>
                {imageBase64 && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageBase64(null);
                      setImageName("");
                    }}
                    className="ml-3 text-xs font-medium text-slate-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                  >
                    Entfernen
                  </button>
                )}
              </div>
            </div>

            {imageBase64 && (
              <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 max-h-60 bg-slate-100 dark:bg-slate-950">
                <img src={imageBase64} alt="Hochgeladener Stundenplan" className="w-full max-h-60 object-contain" />
              </div>
            )}

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Oder Text einfügen (z. B. „Montag 1. Mathe Hr. Weber R204“ oder Fächerliste)
              <textarea
                rows={5}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder={"Mo 1. Mathematik Fr. Becker R101\nMo 2. Deutsch Hr. Sommer R102\nDi 1. Englisch Fr. Miller R201"}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => runParse("gemini")}
                disabled={loading || (!rawText.trim() && !imageBase64)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {loading ? "Analysiert..." : "Mit Gemini analysieren"}
              </button>

              <button
                onClick={() => runParse("offline")}
                disabled={loading || !rawText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Lokaler Text-Parser
              </button>
            </div>
          </div>

          {result && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    Erkannte Vorschau
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {result.summary} · {result.engineUsed} ({result.modelUsed})
                  </p>
                </div>
                <button
                  onClick={handleImport}
                  disabled={result.timetableEntries.length === 0 && result.extractedSubjects.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  In Plan übernehmen
                </button>
              </div>

              {result.timetableEntries.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-xs font-medium text-slate-500">
                        <th className="py-2 pr-3">Tag</th>
                        <th className="py-2 pr-3">Std.</th>
                        <th className="py-2 pr-3">Fach</th>
                        <th className="py-2 pr-3">Lehrkraft</th>
                        <th className="py-2">Raum</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {result.timetableEntries.map((e, i) => (
                        <tr key={i}>
                          <td className="py-2 pr-3 font-medium">{e.day}</td>
                          <td className="py-2 pr-3 font-mono tabular-nums">{e.period}</td>
                          <td className="py-2 pr-3">{e.subject}</td>
                          <td className="py-2 pr-3 text-slate-600 dark:text-slate-400">{e.teacher}</td>
                          <td className="py-2 text-slate-600 dark:text-slate-400">{e.room}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {result.extractedSubjects.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Erkannte Fächer ({result.extractedSubjects.length})
                  </h3>
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {result.extractedSubjects.map((s, i) => (
                      <li key={i} className="py-1.5 flex items-center justify-between gap-4">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{s.name}</span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {s.teacher}
                          {s.room ? ` · ${s.room}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[420px]">
          <div className="flex-1 p-5 space-y-4 overflow-y-auto">
            {messages.length === 0 && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Stelle Fragen zu deinem Stundenplan, zur Prüfungsvorbereitung oder zu Lernzeiten.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`rounded-lg px-4 py-3 text-sm whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-blue-700 text-white ml-12"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 mr-12"
                }`}
              >
                {m.text}
              </div>
            ))}
            {asking && <p className="text-sm text-slate-500">Antwort wird erstellt...</p>}
          </div>

          <form
            onSubmit={handleAsk}
            className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="z. B. An welchem Tag habe ich am meisten Zeit zum Lernen?"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Senden
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
