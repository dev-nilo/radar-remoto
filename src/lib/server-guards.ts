import "server-only";
import { config } from "@/lib/config";
import { monid } from "@/lib/monid/client";
import type { InspectResponse } from "@/lib/monid/types";
import { cacheGet, cacheKey, cacheSet } from "@/lib/store";

/** Endpoints que servem para achar e-mail/telefone ficam fora do modo contatos. */
export const CONTACT_FINDER = /(e-?mail|phone|telefone|contact (info|details|data)|mobile number|verify)/i;

export function isContactFinder(text: string): boolean {
  return CONTACT_FINDER.test(text);
}

/** /v1/inspect com cache em disco (o catálogo muda pouco). */
export async function inspectCached(provider: string, endpoint: string): Promise<{ data: InspectResponse; cached: boolean }> {
  const key = cacheKey("inspect", provider, endpoint);
  const hit = await cacheGet<InspectResponse>("catalog", key, config.catalogCacheHours);
  if (hit) return { data: hit.value, cached: true };
  const data = await monid.inspect(provider, endpoint);
  await cacheSet("catalog", key, data);
  return { data, cached: false };
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}
