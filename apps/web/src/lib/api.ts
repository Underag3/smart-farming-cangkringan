import type {
  AuditResponse,
  CostEstimateResponse,
  CostItem,
  HealthResponse,
  LandAnalyzeRequest,
  LandAnalyzeResponse,
  RegionsResponse,
  ChatResponse,
} from "./types";

function getApiBase(): string {
  const configured = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return "http://localhost:8000";
}

const DEFAULT_TIMEOUT_MS = 75_000;

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DEFAULT_TIMEOUT_MS);

  const callerSignal = init?.signal;
  const onCallerAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener("abort", onCallerAbort, { once: true });
    }
  }

  try {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      cache: "no-store",
    });

    if (!res.ok) {
      let message = `Permintaan gagal (${res.status})`;
      try {
        const errBody = await res.json();
        if (typeof errBody.detail === "string") {
          message = errBody.detail;
        } else if (Array.isArray(errBody.detail) && errBody.detail[0]?.msg) {
          message = errBody.detail
            .map((d: { loc?: string[]; msg: string }) => `${d.loc?.slice(-1)[0] ?? "input"}: ${d.msg}`)
            .join("; ");
        }
      } catch {
        // keep default error text
      }
      throw new Error(message);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (timedOut && !callerSignal?.aborted) {
      throw new Error(
        "Koneksi ke server melebihi batas waktu. Jika backend baru aktif dari mode tidur, tunggu beberapa detik lalu kirim ulang."
      );
    }
    throw err;
  } finally {
    globalThis.clearTimeout(timeoutId);
    callerSignal?.removeEventListener("abort", onCallerAbort);
  }
}

export const api = {
  health: (signal?: AbortSignal) => apiFetch<HealthResponse>("/api/v1/health", { signal }),
  analyzeLand: (payload: LandAnalyzeRequest, signal?: AbortSignal) =>
    apiFetch<LandAnalyzeResponse>("/api/v1/land/analyze", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  getCosts: (signal?: AbortSignal) =>
    apiFetch<{
      costs: CostItem[];
      official_bps_benchmarks: Record<string, number | string>;
      price_rejection_note: string;
    }>("/api/v1/costs", { signal }),
  estimateCost: (
    payload: {
      commodity: string;
      area_ha: number;
      target_yield_ton_per_ha?: number | null;
    },
    signal?: AbortSignal
  ) =>
    apiFetch<CostEstimateResponse>("/api/v1/cost/estimate", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  getRegions: (signal?: AbortSignal) => apiFetch<RegionsResponse>("/api/v1/regions", { signal }),
  getAudit: (signal?: AbortSignal) => apiFetch<AuditResponse>("/api/v1/audit", { signal }),
  chat: (
    payload: {
      question: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
      land_context?: Record<string, unknown> | null;
    },
    signal?: AbortSignal
  ) =>
    apiFetch<ChatResponse>("/api/v1/chat", {
      method: "POST",
      body: JSON.stringify(payload),
      signal,
    }),
  sendFeedback: (payload: { message_id: string; rating: 1 | -1; comment?: string }) =>
    apiFetch<{ status: string; message_id: string }>("/api/v1/feedback", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
