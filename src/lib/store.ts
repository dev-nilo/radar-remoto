import "server-only";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "@/lib/config";

// Cache e registro de gastos em arquivos JSON locais (pasta .data, fora do git).
// Simples de propósito: o app roda na máquina do próprio usuário.

const root = () => path.resolve(/*turbopackIgnore: true*/ process.cwd(), config.dataDir);

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

async function writeJson(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(value, null, 2), "utf8");
}

export function cacheKey(...parts: unknown[]): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 32);
}

interface CacheEntry<T> {
  savedAt: string;
  value: T;
}

export async function cacheGet<T>(bucket: string, key: string, maxAgeHours: number): Promise<{ value: T; savedAt: string } | null> {
  if (maxAgeHours <= 0) return null;
  const entry = await readJson<CacheEntry<T>>(path.join(root(), "cache", bucket, `${key}.json`));
  if (!entry) return null;
  const age = Date.now() - new Date(entry.savedAt).getTime();
  if (age > maxAgeHours * 3600_000) return null;
  return entry;
}

export async function cacheSet<T>(bucket: string, key: string, value: T) {
  const entry: CacheEntry<T> = { savedAt: new Date().toISOString(), value };
  await writeJson(path.join(root(), "cache", bucket, `${key}.json`), entry);
}

export interface LedgerEntry {
  at: string;
  runId: string;
  provider: string;
  endpoint: string;
  estimatedUsd: number;
  /** Custo informado pelo Monid (billing.reportedCost, em USD), quando disponível. */
  reportedUsd?: number;
}

const ledgerFile = () => path.join(root(), "ledger.json");

export async function readLedger(): Promise<LedgerEntry[]> {
  return (await readJson<LedgerEntry[]>(ledgerFile())) ?? [];
}

export async function appendLedger(entry: LedgerEntry) {
  const all = await readLedger();
  all.push(entry);
  await writeJson(ledgerFile(), all);
}

export async function updateLedger(runId: string, reportedUsd: number) {
  const all = await readLedger();
  const item = all.find((e) => e.runId === runId);
  if (!item) return;
  item.reportedUsd = reportedUsd;
  await writeJson(ledgerFile(), all);
}

/** Gasto de hoje (fuso local), usando o custo real quando conhecido e a estimativa senão. */
export async function spentToday(): Promise<number> {
  const today = new Date().toDateString();
  const all = await readLedger();
  return all
    .filter((e) => new Date(e.at).toDateString() === today)
    .reduce((sum, e) => sum + (e.reportedUsd ?? e.estimatedUsd), 0);
}
