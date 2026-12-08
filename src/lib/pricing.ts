import type { MonidPrice } from "@/lib/monid/types";

const LIMIT_KEYS = ["maxItems", "maxResults", "limit", "count", "num", "numResults", "max_results", "resultsLimit", "size", "pageSize"];

/** Procura no input um campo que limite a quantidade de resultados. */
export function findLimit(input: Record<string, unknown>): number | null {
  for (const key of Object.keys(input)) {
    if (LIMIT_KEYS.some((k) => k.toLowerCase() === key.toLowerCase())) {
      const v = Number(input[key]);
      if (Number.isFinite(v) && v > 0) return v;
    }
  }
  return null;
}

/**
 * Estimativa conservadora do custo de uma execução, em USD.
 * PER_CALL: valor fixo. PER_RESULT: taxa fixa + valor × itens esperados
 * (o limite do input, ou `fallbackItems` se o endpoint não tiver limite).
 */
export function estimateCost(price: MonidPrice | undefined, input: Record<string, unknown>, fallbackItems: number): number {
  if (!price) return 0;
  const unit = price.amount?.value ?? 0;
  if (price.type === "PER_RESULT") {
    const items = findLimit(input) ?? fallbackItems;
    return (price.flatFee?.value ?? 0) + unit * items;
  }
  return unit;
}

export function formatUsd(value: number): string {
  if (value === 0) return "US$ 0";
  if (value < 0.01) return `US$ ${value.toFixed(4)}`;
  return `US$ ${value.toFixed(2)}`;
}

export function describePrice(price: MonidPrice | undefined): string {
  if (!price) return "preço desconhecido";
  const v = formatUsd(price.amount?.value ?? 0);
  if (price.type === "PER_CALL") return `${v} por chamada`;
  if (price.type === "PER_RESULT") {
    const fee = price.flatFee ? ` + ${formatUsd(price.flatFee.value)} fixo` : "";
    return `${v} por resultado${fee}`;
  }
  return `${v} (${price.type})`;
}
