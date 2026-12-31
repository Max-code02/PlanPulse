import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { askAssistantWithGemini, parsePlanWithGemini, parseTimetableLocally } from "./server/ai";
import { transitRouter } from "./server/transit";
import { analyzeTimetableStructure, autoFixTimetableStructure } from "./server/timetableAnalysis";

dotenv.config();

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of buckets.entries()) {
    if (now > v.resetAt) buckets.delete(k);
  }
}, 60_000).unref();

function rateLimit(scope: string, windowMs: number, max: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const forwarded = req.headers["x-forwarded-for"];
    const ip =
      typeof forwarded === "string"
        ? forwarded.split(",")[0].trim()
        : req.socket.remoteAddress || "unknown";
    const key = `${scope}:${ip}`;
    const now = Date.now();
    const rec = buckets.get(key);

    if (!rec || now > rec.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    rec.count += 1;
    if (rec.count > max) {
      const retryAfter = Math.ceil((rec.resetAt - now) / 1000);
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({
        error: "Zu viele Anfragen. Bitte warte kurz und versuche es erneut.",
        retryAfterSeconds: retryAfter,
      });
    }
    return next();
  };
}

function sendSafePublicFile(res: express.Response, fileName: string, fallbackRedirect = "/") {
  const publicDir = path.resolve(process.cwd(), "public");
  const resolved = path.resolve(publicDir, fileName);
  if (resolved.startsWith(publicDir + path.sep) && fs.existsSync(resolved)) {
    return res.sendFile(resolved);
  }
  return res.redirect(fallbackRedirect);
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.disable("x-powered-by");

  // Clean security headers (iframe-compatible for preview environments)
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "microphone=(), geolocation=(), payment=()");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  });

  app.use(express.json({ limit: "12mb" }));
  app.use("/api", rateLimit("api", 60_000, 120));
  app.use("/api/gemini", rateLimit("ai", 60_000, 25));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      timestamp: new Date().toISOString(),
    });
  });

  // Transit proxy (DB Vendo + Transitous open-data fallback)
  app.use("/api/transit", transitRouter);

  // Algorithmic timetable validation & cleanup
  app.post("/api/timetable/check", (req, res) => {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 200) : [];
    const analysis = analyzeTimetableStructure(entries);
    res.json({ success: true, analysis });
  });

  app.post("/api/timetable/auto-fix", (req, res) => {
    const entries = Array.isArray(req.body?.entries) ? req.body.entries.slice(0, 200) : [];
    const fixed = autoFixTimetableStructure(entries);
    const analysis = analyzeTimetableStructure(fixed.entries);
    res.json({ success: true, ...fixed, analysis });
  });

  // Gemini Interactions API: Plan & subject list parsing
  app.post("/api/gemini/parse-plan", async (req, res) => {
    try {
      const rawText = typeof req.body?.rawText === "string" ? req.body.rawText.trim().slice(0, 20_000) : "";
      const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64 : "";
      const imageMimeType = typeof req.body?.imageMimeType === "string" ? req.body.imageMimeType : undefined;
      const targetClass =
        typeof req.body?.targetClass === "string" && req.body.targetClass.trim()
          ? req.body.targetClass.trim().slice(0, 40)
          : "10A";
      const mode = req.body?.mode === "offline" ? "offline" : "gemini";

      if (!rawText && !imageBase64) {
        return res.status(400).json({ error: "Bitte gib Text ein oder lade ein Foto hoch." });
      }

      if (mode === "offline") {
        if (!rawText) {
          return res.status(400).json({ error: "Der Offline-Textparser benötigt Text (kein Bild)." });
        }
        return res.json({ success: true, ...parseTimetableLocally(rawText, targetClass) });
      }

      const result = await parsePlanWithGemini({
        rawText: rawText || undefined,
        imageBase64: imageBase64 || undefined,
        imageMimeType,
        targetClass,
      });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      const msg = err?.message || "KI-Analyse fehlgeschlagen.";
      const isMissingKey = msg.includes("GEMINI_API_KEY");
      const status = isMissingKey ? 503 : 502;
      console.error("[AI Parse Error]:", msg);
      return res.status(status).json({
        error: isMissingKey
          ? "Die KI-Analyse ist aktuell nicht konfiguriert. Du kannst den lokalen Text-Parser nutzen."
          : `KI-Analyse fehlgeschlagen: ${msg}`,
      });
    }
  });

  // Gemini Interactions API: Planning assistant Q&A
  app.post("/api/gemini/assistant", async (req, res) => {
    try {
      const question = typeof req.body?.question === "string" ? req.body.question.trim().slice(0, 2000) : "";
      const timetableContext =
        typeof req.body?.timetableContext === "string" ? req.body.timetableContext.slice(0, 8000) : "";
      if (!question) {
        return res.status(400).json({ error: "Bitte stelle eine Frage." });
      }
      const result = await askAssistantWithGemini({ question, timetableContext });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      const msg = err?.message || "Assistent nicht erreichbar.";
      console.error("[AI Assistant Error]:", msg);
      return res.status(msg.includes("GEMINI_API_KEY") ? 503 : 502).json({ error: msg });
    }
  });

  // Clean legal & SEO static routes (single source in public/)
  const staticPages: Record<string, string> = {
    "/impressum": "impressum.html",
    "/datenschutz": "datenschutz.html",
    "/handyapple": "handyapple.html",
    "/handyandroid": "handyandroid.html",
    "/stundenplan-online": "stundenplan-online.html",
    "/digitaler-stundenplan": "digitaler-stundenplan.html",
    "/stundenplan-fuer-schueler": "stundenplan-fuer-schueler.html",
    "/notenrechner": "notenrechner.html",
    "/hausaufgabenplaner": "hausaufgabenplaner.html",
    "/vertretungsplan-online": "vertretungsplan-online.html",
    "/schulplaner": "schulplaner.html",
  };
  for (const [route, file] of Object.entries(staticPages)) {
    app.get(route, (_req, res) => sendSafePublicFile(res, file));
  }

  // Explicit JSON 404 for unknown API paths
  app.all("/api/*", (req, res) => {
    res.status(404).json({ error: `Unbekannter API-Endpunkt: ${req.method} ${req.path}` });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`PlanPulse server running on http://localhost:${PORT}`);
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
}

startServer().catch((err) => {
  console.error("Server start failed:", err);
  process.exit(1);
});
