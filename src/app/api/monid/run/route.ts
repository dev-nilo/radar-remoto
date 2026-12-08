import { config, hasApiKey } from "@/lib/config";
import { CONTACTS_MAX_ITEMS, findSearch } from "@/lib/flows";
import { monid, MonidApiError } from "@/lib/monid/client";
import type { RunResponse } from "@/lib/monid/types";
import { clampLimits } from "@/lib/prefill";
import { estimateCost, formatUsd } from "@/lib/pricing";
import { finalizeRun, isTerminal, savePending, waitForRun, type PendingRun } from "@/lib/run-service";
import { inspectCached, isContactFinder, jsonError } from "@/lib/server-guards";
import { appendLedger, cacheGet, cacheKey, spentToday } from "@/lib/store";

// Executa um endpoint do Monid. ESTA É A ÚNICA ROTA QUE GERA CUSTO.
// Proteções: confirmação explícita, preço conferido no servidor via /v1/inspect,
// teto por execução, teto diário, cache de resultados e modo contatos.

interface Body {
  stepId?: string;
  searchId?: string;
  provider?: string;
  endpoint?: string;
  input?: Record<string, unknown>;
  confirmed?: boolean;
  refresh?: boolean;
}

export async function POST(req: Request) {
  if (!hasApiKey()) return jsonError(400, "Coloque sua MONID_API_KEY no arquivo .env e reinicie o servidor.");
  if (!config.allowRuns) return jsonError(403, "Execuções desligadas (MONID_ALLOW_RUNS=false no .env).");

  const body = (await req.json().catch(() => null)) as Body | null;
  const found = body?.stepId && body.searchId ? findSearch(body.stepId, body.searchId) : null;
  if (!found || !body?.provider || !body.endpoint) return jsonError(400, "Pedido incompleto.");
  if (body.confirmed !== true) return jsonError(400, "A execução precisa ser confirmada na tela.");

  const privacy = found.search.privacy ?? "normal";
  let input = typeof body.input === "object" && body.input ? body.input : {};

  try {
    const { data: spec } = await inspectCached(body.provider, body.endpoint);

    if (privacy === "contatos") {
      if (isContactFinder(`${spec.endpoint} ${spec.description ?? ""}`)) {
        return jsonError(400, "Endpoints de busca de e-mail ou telefone não são usados nesta etapa.");
      }
      input = clampLimits(input, CONTACTS_MAX_ITEMS);
    }

    const key = cacheKey("run", body.provider, body.endpoint, input);
    if (!body.refresh && privacy !== "contatos") {
      const hit = await cacheGet<RunResponse>("runs", key, config.runCacheHours);
      if (hit) return Response.json({ run: hit.value, cached: true, cachedAt: hit.savedAt, estimatedUsd: 0 });
    }

    const estimated = estimateCost(spec.price, input, config.defaultMaxItems);
    if (estimated > config.maxPricePerRunUsd) {
      return jsonError(
        400,
        `Custo estimado de ${formatUsd(estimated)} passa do teto por execução (${formatUsd(config.maxPricePerRunUsd)}). Reduza o limite de itens ou ajuste MONID_MAX_PRICE_PER_RUN_USD.`,
      );
    }
    const spent = await spentToday();
    if (spent + estimated > config.dailyBudgetUsd) {
      return jsonError(
        402,
        `Teto diário atingido: ${formatUsd(spent)} gastos hoje de ${formatUsd(config.dailyBudgetUsd)} (MONID_DAILY_BUDGET_USD).`,
      );
    }

    let run = await monid.run(body.provider, body.endpoint, input);
    await appendLedger({
      at: new Date().toISOString(),
      runId: run.runId,
      provider: body.provider,
      endpoint: body.endpoint,
      estimatedUsd: estimated,
    });

    const pending: PendingRun = { cacheKey: key, privacy };
    if (!isTerminal(run)) {
      await savePending(run.runId, pending);
      run = await waitForRun(run.runId, 45_000);
      if (!isTerminal(run)) {
        return Response.json({ run: { runId: run.runId, status: run.status }, pending: true, estimatedUsd: estimated });
      }
    }
    const clean = await finalizeRun(run, pending);
    return Response.json({ run: clean, cached: false, estimatedUsd: estimated });
  } catch (err) {
    if (err instanceof MonidApiError) return jsonError(err.status, err.message, { requestId: err.requestId });
    return jsonError(500, "Falha ao falar com o Monid.");
  }
}
