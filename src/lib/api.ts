export interface ApiResponse<T = unknown> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
}

export async function apiRequest<T = any>(
  url: string,
  options?: RequestInit,
  timeoutMs = 30_000
): Promise<ApiResponse<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      signal: controller.signal,
    });
    const contentType = res.headers.get("content-type") || "";
    const json = contentType.includes("application/json") ? await res.json() : null;

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: json?.error || `Anfrage fehlgeschlagen (HTTP ${res.status}).`,
      };
    }

    return { ok: true, status: res.status, data: json as T };
  } catch (err: any) {
    const isAbort = err?.name === "AbortError";
    return {
      ok: false,
      status: 0,
      data: null,
      error: isAbort
        ? "Zeitüberschreitung bei der Serveranfrage."
        : "Server nicht erreichbar. Bitte Verbindung prüfen.",
    };
  } finally {
    clearTimeout(timer);
  }
}

export function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}
