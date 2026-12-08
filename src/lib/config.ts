import "server-only";

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function bool(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  return ["1", "true", "yes", "sim", "on"].includes(raw);
}

/** Configuração lida do .env (somente no servidor). */
export const config = {
  apiKey: process.env.MONID_API_KEY?.trim() ?? "",
  baseUrl: (process.env.MONID_BASE_URL?.trim() || "https://api.monid.ai").replace(/\/$/, ""),
  /** Se false, o app só descobre e inspeciona endpoints; nunca executa /v1/run. */
  allowRuns: bool("MONID_ALLOW_RUNS", true),
  /** Preço máximo estimado (USD) aceito para uma única execução. */
  maxPricePerRunUsd: num("MONID_MAX_PRICE_PER_RUN_USD", 0.1),
  /** Teto de gasto local por dia (USD), somado a partir do registro em .data/ledger.json. */
  dailyBudgetUsd: num("MONID_DAILY_BUDGET_USD", 1),
  /** Por quanto tempo reaproveitar resultados de /v1/run em cache (horas). */
  runCacheHours: num("MONID_RUN_CACHE_HOURS", 24),
  /** Por quanto tempo reaproveitar /v1/discover e /v1/inspect em cache (horas). */
  catalogCacheHours: num("MONID_CATALOG_CACHE_HOURS", 72),
  /** Número padrão de itens pedidos aos endpoints que aceitam limite. */
  defaultMaxItems: num("MONID_DEFAULT_MAX_ITEMS", 10),
  /** Pasta onde ficam cache e registro de gastos. */
  dataDir: process.env.RADAR_DATA_DIR?.trim() || ".data",
} as const;

export function hasApiKey(): boolean {
  return config.apiKey.length > 0;
}
