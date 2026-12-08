import { hasApiKey } from "@/lib/config";
import { MonidApiError } from "@/lib/monid/client";
import { inspectCached, jsonError } from "@/lib/server-guards";

export async function POST(req: Request) {
  if (!hasApiKey()) return jsonError(400, "Coloque sua MONID_API_KEY no arquivo .env e reinicie o servidor.");
  const body = (await req.json().catch(() => null)) as { provider?: string; endpoint?: string } | null;
  if (!body?.provider || !body.endpoint) return jsonError(400, "Informe provider e endpoint.");
  try {
    const { data, cached } = await inspectCached(body.provider, body.endpoint);
    return Response.json({ ...data, cached });
  } catch (err) {
    if (err instanceof MonidApiError) return jsonError(err.status, err.message, { requestId: err.requestId });
    return jsonError(500, "Falha ao falar com o Monid.");
  }
}
