import { Router } from "express";

export const transitRouter = Router();

interface StationRecord {
  id?: string;
  name: string;
  location?: { latitude?: number; longitude?: number };
  type?: string;
}

let cachedStations: StationRecord[] | null = null;
let loadingStations: Promise<StationRecord[]> | null = null;

async function loadStations(): Promise<StationRecord[]> {
  if (cachedStations) return cachedStations;
  if (loadingStations) return loadingStations;

  loadingStations = (async () => {
    const stations: StationRecord[] = [];
    try {
      const { readStations } = await import("db-stations");
      for await (const s of readStations()) {
        if (s && s.name) {
          stations.push({
            id: s.id,
            name: s.name,
            location: s.location,
            type: "station",
          });
        }
      }
      cachedStations = stations;
    } catch (err) {
      console.error("db-stations konnte nicht geladen werden:", err);
      cachedStations = [];
    }
    return cachedStations;
  })();

  return loadingStations;
}

let vendoClient: any = null;
async function getVendoClient() {
  if (vendoClient) return vendoClient;
  const { createClient } = await import("db-vendo-client");
  const { profile: dbnavProfile } = await import("db-vendo-client/p/dbnav/index.js");
  vendoClient = createClient(dbnavProfile, "planpulse-school-planner");
  return vendoClient;
}

// Active open-data fallback: Transitous (MOTIS / GTFS & GTFS-RT)
async function queryTransitousLocations(query: string, limit: number) {
  const url = `https://api.transitous.org/api/v1/geocode?text=${encodeURIComponent(query)}&type=STOP`;
  const res = await fetch(url, {
    headers: { "User-Agent": "PlanPulse/2.0 (school-planner)" },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`Transitous geocode HTTP ${res.status}`);
  const items = (await res.json()) as Array<{ id?: string; name?: string; lat?: number; lon?: number }>;
  return items.slice(0, limit).map((item) => ({
    id: item.id || item.name || "",
    name: item.name || "",
    location: item.lat && item.lon ? { latitude: item.lat, longitude: item.lon } : undefined,
    source: "transitous",
  }));
}

async function queryTransitousJourneys(from: string, to: string, resultsLimit: number) {
  const resolvePlace = async (input: string) => {
    if (/^-?\d+\.\d+,-?\d+\.\d+$/.test(input)) return input;
    const matches = await queryTransitousLocations(input, 1);
    const loc = matches[0]?.location;
    if (loc?.latitude && loc?.longitude) {
      return `${loc.latitude},${loc.longitude}`;
    }
    return matches[0]?.id || input;
  };

  const [fromPlace, toPlace] = await Promise.all([resolvePlace(from), resolvePlace(to)]);
  const url = `https://api.transitous.org/api/v1/plan?fromPlace=${encodeURIComponent(fromPlace)}&toPlace=${encodeURIComponent(toPlace)}&numItineraries=${Math.min(Math.max(resultsLimit, 1), 6)}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "PlanPulse/2.0 (school-planner)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Transitous plan HTTP ${res.status}`);
  const data = (await res.json()) as {
    itineraries?: Array<{
      legs?: Array<{
        from?: { name?: string };
        to?: { name?: string };
        startTime?: string;
        endTime?: string;
        mode?: string;
        routeShortName?: string;
        displayName?: string;
        departureDelay?: number;
      }>;
    }>;
  };

  return {
    source: "transitous",
    journeys: (data.itineraries || []).map((it) => ({
      legs: (it.legs || []).map((leg) => ({
        origin: { name: leg.from?.name || "Start" },
        destination: { name: leg.to?.name || "Ziel" },
        departure: leg.startTime || null,
        arrival: leg.endTime || null,
        departureDelay: leg.departureDelay || 0,
        line: {
          name: leg.routeShortName || leg.displayName || leg.mode || "Fahrt",
          mode: leg.mode || "transit",
        },
      })),
    })),
  };
}

transitRouter.get("/locations", async (req, res) => {
  const query = String(req.query.query || "").trim();
  const limit = Math.min(Math.max(parseInt(String(req.query.results || "6"), 10) || 6, 1), 15);
  if (query.length < 2) {
    return res.status(400).json({ error: "Bitte mindestens 2 Zeichen für die Haltestellensuche eingeben." });
  }

  try {
    const stations = await loadStations();
    const qLower = query.toLowerCase();
    const localMatches = stations
      .filter((s) => s.name.toLowerCase().includes(qLower))
      .slice(0, limit)
      .map((s) => ({ ...s, source: "db-stations" }));

    if (localMatches.length > 0) {
      return res.json(localMatches);
    }

    const remoteMatches = await queryTransitousLocations(query, limit);
    return res.json(remoteMatches);
  } catch (err: any) {
    console.error("Transit locations error:", err?.message || err);
    return res.status(502).json({ error: "Haltestellensuche derzeit nicht erreichbar." });
  }
});

transitRouter.get("/journeys", async (req, res) => {
  const from = String(req.query.from || "").trim();
  const to = String(req.query.to || "").trim();
  const fromName = String(req.query.fromName || from).trim();
  const toName = String(req.query.toName || to).trim();
  const resultsLimit = Math.min(Math.max(parseInt(String(req.query.results || "4"), 10) || 4, 1), 6);

  if (!from || !to) {
    return res.status(400).json({ error: "Bitte Start- und Zielhaltestelle angeben." });
  }

  try {
    const client = await getVendoClient();
    const data = await client.journeys(from, to, { results: resultsLimit });
    return res.json({ source: "db-vendo", journeys: data?.journeys || [] });
  } catch (vendoErr: any) {
    console.warn("DB Vendo fehlgeschlagen, nutze Transitous-Fallback:", vendoErr?.message || vendoErr);
    try {
      const fallback = await queryTransitousJourneys(fromName, toName, resultsLimit);
      return res.json(fallback);
    } catch (transitousErr: any) {
      console.error("Transitous fallback fehlgeschlagen:", transitousErr?.message || transitousErr);
      return res.status(503).json({
        error: "Fahrplandaten konnten weder über DB Vendo noch über Transitous geladen werden. Bitte später erneut versuchen.",
      });
    }
  }
});
