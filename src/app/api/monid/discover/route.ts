import { config, hasApiKey } from "@/lib/config";
import { emptyContext, findSearch, type StepperContext } from "@/lib/flows";
import { monid, MonidApiError } from "@/lib/monid/client";
import type { DiscoverResponse } from "@/lib/monid/types";
import { isContactFinder, jsonError } from "@/lib/server-guards";
import { cacheGet, cacheKey, cacheSet } from "@/lib/store";

export async function POST(req: Request) {
  if (!hasApiKey()) return jsonError(400, "Coloque sua MONID_API_KEY no arquivo .env e reinicie o servidor.");
  const body = (await req.json().catch(() => null)) as { stepId?: string; searchId?: string; ctx?: Partial<StepperContext> } | null;
  const found = body?.stepId && body.searchId ? findSearch(body.stepId, body.searchId) : null;
  if (!found) return jsonError(400, "Busca desconhecida.");

  const ctx = { ...emptyContext, ...body?.ctx };
  const query = found.search.discoverQuery(ctx);
  const key = cacheKey("discover", query);

  try {
    let data: DiscoverResponse;
    let cached = false;
    const hit = await cacheGet<DiscoverResponse>("catalog", key, config.catalogCacheHours);
    if (hit) {
      data = hit.value;
      cached = true;
    } else {
      data = await monid.discover(query, 10);
      await cacheSet("catalog", key, data);
    }
    let results = data.results ?? [];
    if (found.search.privacy === "contatos") {
      results = results.filter((r) => !isContactFinder(`${r.endpoint} ${r.description} ${(r.tags ?? []).join(" ")}`));
    }
    return Response.json({ query, cached, results });
  } catch (err) {
    if (err instanceof MonidApiError) return jsonError(err.status, err.message, { requestId: err.requestId });
    return jsonError(500, "Falha ao falar com o Monid.");
  }
}
