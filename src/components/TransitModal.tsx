import React, { useState } from "react";
import { ArrowRight, Search, Train, X } from "lucide-react";
import { apiRequest } from "../lib/api";

interface TransitModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Stop {
  id: string;
  name: string;
}

interface Leg {
  origin?: { name?: string };
  destination?: { name?: string };
  departure?: string | null;
  arrival?: string | null;
  departureDelay?: number;
  line?: { name?: string; mode?: string };
}

interface Journey {
  legs: Leg[];
}

function formatTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
}

export const TransitModal: React.FC<TransitModalProps> = ({ isOpen, onClose }) => {
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromStop, setFromStop] = useState<Stop | null>(null);
  const [toStop, setToStop] = useState<Stop | null>(null);
  const [fromResults, setFromResults] = useState<Stop[]>([]);
  const [toResults, setToResults] = useState<Stop[]>([]);
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [source, setSource] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const searchStops = async (q: string, side: "from" | "to") => {
    if (side === "from") {
      setFromQuery(q);
      setFromStop(null);
    } else {
      setToQuery(q);
      setToStop(null);
    }
    if (q.trim().length < 2) {
      side === "from" ? setFromResults([]) : setToResults([]);
      return;
    }
    const res = await apiRequest<Stop[]>(`/api/transit/locations?query=${encodeURIComponent(q.trim())}`);
    if (res.ok && Array.isArray(res.data)) {
      side === "from" ? setFromResults(res.data) : setToResults(res.data);
    }
  };

  const handleSearchJourneys = async (e: React.FormEvent) => {
    e.preventDefault();
    const fromVal = fromStop?.id || fromQuery.trim();
    const toVal = toStop?.id || toQuery.trim();
    if (!fromVal || !toVal) return;

    setLoading(true);
    setError(null);
    setJourneys([]);
    const res = await apiRequest<{ source: string; journeys: Journey[] }>(
      `/api/transit/journeys?from=${encodeURIComponent(fromVal)}&to=${encodeURIComponent(toVal)}&fromName=${encodeURIComponent(fromStop?.name || fromQuery)}&toName=${encodeURIComponent(toStop?.name || toQuery)}`
    );
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || "Keine Verbindungen gefunden.");
      return;
    }
    setSource(res.data.source);
    setJourneys(res.data.journeys || []);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transit-modal-title"
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Train className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <h2 id="transit-modal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              ÖPNV-Verbindungen
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Schließen"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <form onSubmit={handleSearchJourneys} className="space-y-3">
            <div className="relative">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Start-Haltestelle
                <input
                  type="text"
                  value={fromQuery}
                  onChange={(e) => searchStops(e.target.value, "from")}
                  placeholder="z. B. München Hbf"
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              {fromResults.length > 0 && !fromStop && (
                <ul className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                  {fromResults.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setFromStop(s);
                          setFromQuery(s.name);
                          setFromResults([]);
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {s.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="relative">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Ziel-Haltestelle
                <input
                  type="text"
                  value={toQuery}
                  onChange={(e) => searchStops(e.target.value, "to")}
                  placeholder="z. B. Marienplatz"
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </label>
              {toResults.length > 0 && !toStop && (
                <ul className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800 max-h-40 overflow-y-auto">
                  {toResults.map((s) => (
                    <li key={s.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setToStop(s);
                          setToQuery(s.name);
                          setToResults([]);
                        }}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {s.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !fromQuery.trim() || !toQuery.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium cursor-pointer"
            >
              <Search className="w-4 h-4" />
              {loading ? "Suche Verbindungen..." : "Verbindungen suchen"}
            </button>
          </form>

          {error && (
            <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-300">
              {error}
            </div>
          )}

          {journeys.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Quelle: {source === "transitous" ? "Transitous (Open Data)" : "Deutsche Bahn Vendo"}
              </div>
              {journeys.map((j, idx) => {
                const first = j.legs[0];
                const last = j.legs[j.legs.length - 1];
                const lines = j.legs.map((l) => l.line?.name).filter(Boolean).join(" → ");
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-1.5"
                  >
                    <div className="flex items-center gap-2 text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      <span>{formatTime(first?.departure)}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span>{formatTime(last?.arrival)}</span>
                      {first?.departureDelay ? (
                        <span className="text-xs font-sans text-amber-700 dark:text-amber-400">
                          +{Math.round(first.departureDelay / 60)} min
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {lines || "Direktverbindung"} · {Math.max(0, j.legs.length - 1)} Umstieg(e)
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
