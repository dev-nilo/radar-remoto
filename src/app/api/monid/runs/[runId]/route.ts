import { hasApiKey } from "@/lib/config";
import { monid, MonidApiError } from "@/lib/monid/client";
import { finalizeRun, isTerminal, loadPending } from "@/lib/run-service";
import { jsonError } from "@/lib/server-guards";

// Consulta um run assíncrono iniciado por este app (GET /v1/runs/:runId).
export async function GET(_req: Request, ctx: RouteContext<"/api/monid/runs/[runId]">) {
  if (!hasApiKey()) return jsonError(400, "MONID_API_KEY ausente.");
  const { runId } = await ctx.params;
  const pending = await loadPending(runId);
  if (!pending) return jsonError(404, "Execução não encontrada neste app.");
  try {
    const run = await monid.getRun(runId);
    if (!isTerminal(run)) return Response.json({ run: { runId, status: run.status }, pending: true });
    return Response.json({ run: await finalizeRun(run, pending), pending: false });
  } catch (err) {
    if (err instanceof MonidApiError) return jsonError(err.status, err.message, { requestId: err.requestId });
    return jsonError(500, "Falha ao falar com o Monid.");
  }
}
