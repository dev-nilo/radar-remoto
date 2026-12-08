import "server-only";
import { monid } from "@/lib/monid/client";
import { TERMINAL_STATUSES, type RunResponse } from "@/lib/monid/types";
import type { PrivacyMode } from "@/lib/flows";
import { stripContactData } from "@/lib/output";
import { cacheGet, cacheSet, updateLedger } from "@/lib/store";

export interface PendingRun {
  cacheKey: string;
  privacy: PrivacyMode;
}

export function isTerminal(run: RunResponse): boolean {
  return TERMINAL_STATUSES.includes(run.status);
}

/** Converte billing.reportedCost (micro-dólares) em USD. */
export function reportedUsd(run: RunResponse): number | undefined {
  const micro = run.billing?.reportedCost ?? run.billing?.actualCost;
  return typeof micro === "number" ? micro / 1_000_000 : undefined;
}

/** Limpa a saída conforme a privacidade, atualiza o gasto real e grava o cache. */
export async function finalizeRun(run: RunResponse, pending: PendingRun): Promise<RunResponse> {
  const usd = reportedUsd(run);
  if (usd !== undefined) await updateLedger(run.runId, usd);
  const clean: RunResponse =
    pending.privacy === "contatos" ? { ...run, output: stripContactData(run.output) } : run;
  const ok = run.status === "COMPLETED" && (run.providerResponse?.httpStatus ?? 200) < 400;
  if (ok && pending.privacy !== "contatos") await cacheSet("runs", pending.cacheKey, clean);
  return clean;
}

export async function savePending(runId: string, pending: PendingRun) {
  await cacheSet("pending", runId.replace(/[^\w-]/g, "_"), pending);
}

export async function loadPending(runId: string): Promise<PendingRun | null> {
  const hit = await cacheGet<PendingRun>("pending", runId.replace(/[^\w-]/g, "_"), 24 * 7);
  return hit?.value ?? null;
}

/** Espera um run assíncrono por até `waitMs`, consultando a cada 3 s. */
export async function waitForRun(runId: string, waitMs: number): Promise<RunResponse> {
  const deadline = Date.now() + waitMs;
  let run = await monid.getRun(runId);
  while (!isTerminal(run) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    run = await monid.getRun(runId);
  }
  return run;
}
