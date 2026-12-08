import { config, hasApiKey } from "@/lib/config";
import { monid } from "@/lib/monid/client";
import { spentToday } from "@/lib/store";

export async function GET() {
  const base = {
    hasKey: hasApiKey(),
    allowRuns: config.allowRuns,
    maxPricePerRunUsd: config.maxPricePerRunUsd,
    dailyBudgetUsd: config.dailyBudgetUsd,
    spentTodayUsd: await spentToday(),
  };
  if (!base.hasKey) return Response.json(base);
  try {
    const wallet = await monid.balance();
    return Response.json({ ...base, wallet });
  } catch {
    return Response.json({ ...base, wallet: null });
  }
}
