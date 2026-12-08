"use client";

import { formatUsd } from "@/lib/pricing";

export interface AppStatus {
  hasKey: boolean;
  allowRuns: boolean;
  maxPricePerRunUsd: number;
  dailyBudgetUsd: number;
  spentTodayUsd: number;
  wallet?: { balance?: unknown; held?: unknown } | null;
}

function money(v: unknown): string {
  if (typeof v === "number") return formatUsd(v);
  if (typeof v === "object" && v && "value" in v) return formatUsd(Number((v as { value: unknown }).value));
  if (typeof v === "string") return v;
  return "—";
}

export function StatusBar({ status }: { status: AppStatus | null }) {
  if (!status) return <div className="h-10" />;
  if (!status.hasKey) {
    return (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
        Falta a chave do Monid. Copie <code>.env.example</code> para <code>.env</code>, preencha <code>MONID_API_KEY</code> e reinicie o
        <code> npm run dev</code>.
      </div>
    );
  }
  const used = Math.min(100, (status.spentTodayUsd / Math.max(status.dailyBudgetUsd, 0.0001)) * 100);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-950">
      <span>
        <span className="text-zinc-500">Saldo Monid: </span>
        {status.wallet ? money(status.wallet.balance) : "indisponível"}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-zinc-500">Gasto hoje:</span>
        {formatUsd(status.spentTodayUsd)} de {formatUsd(status.dailyBudgetUsd)}
        <span className="inline-block h-1.5 w-24 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
          <span className={`block h-full ${used > 80 ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${used}%` }} />
        </span>
      </span>
      <span>
        <span className="text-zinc-500">Teto por execução: </span>
        {formatUsd(status.maxPricePerRunUsd)}
      </span>
      {!status.allowRuns && <span className="text-amber-700">Execuções desligadas</span>}
    </div>
  );
}
