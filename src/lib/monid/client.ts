import "server-only";
import { config } from "@/lib/config";
import type { DiscoverResponse, InspectResponse, RunResponse } from "./types";

export class MonidApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public requestId?: string | null,
  ) {
    super(message);
  }
}

/** Chamada crua à API do Monid. A chave só existe aqui, no servidor. */
async function monidFetch<T>(path: string, init: { method: "GET" | "POST"; body?: unknown }): Promise<{ status: number; data: T }> {
  if (!config.apiKey) {
    throw new MonidApiError(401, "MONID_API_KEY não está definida no .env");
  }
  const res = await fetch(`${config.baseUrl}${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const requestId = res.headers.get("x-request-id");
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }
  // /v1/run espelha o status HTTP do provedor; nesses casos o corpo ainda traz o run.
  const isRunBody = typeof data === "object" && data !== null && "runId" in data;
  if (!res.ok && !isRunBody) {
    const message =
      (typeof data === "object" && data && "message" in data && String((data as { message: unknown }).message)) ||
      `Erro ${res.status} do Monid`;
    throw new MonidApiError(res.status, message, requestId);
  }
  return { status: res.status, data: data as T };
}

export const monid = {
  /** POST /v1/discover — procura endpoints por linguagem natural. */
  async discover(query: string, limit = 8): Promise<DiscoverResponse> {
    const { data } = await monidFetch<DiscoverResponse>("/v1/discover", {
      method: "POST",
      body: { query, limit },
    });
    return data;
  },

  /** POST /v1/inspect — detalhes, esquema de entrada e preço de um endpoint. */
  async inspect(provider: string, endpoint: string): Promise<InspectResponse> {
    const { data } = await monidFetch<InspectResponse>("/v1/inspect", {
      method: "POST",
      body: { provider, endpoint },
    });
    return data;
  },

  /** POST /v1/run — executa um endpoint (COBRADO). Responde 200 (síncrono) ou 202 (assíncrono). */
  async run(provider: string, endpoint: string, input: Record<string, unknown>): Promise<RunResponse> {
    const { data } = await monidFetch<RunResponse>("/v1/run", {
      method: "POST",
      body: { provider, endpoint, input },
    });
    return data;
  },

  /** GET /v1/runs/:runId — status e resultado de uma execução. */
  async getRun(runId: string): Promise<RunResponse> {
    const { data } = await monidFetch<RunResponse>(`/v1/runs/${encodeURIComponent(runId)}`, { method: "GET" });
    return data;
  },

  /** GET /v1/wallet/balance — saldo da carteira. */
  async balance(): Promise<{ balance?: unknown; held?: unknown; [k: string]: unknown }> {
    const { data } = await monidFetch<Record<string, unknown>>("/v1/wallet/balance", { method: "GET" });
    return data;
  },
};
