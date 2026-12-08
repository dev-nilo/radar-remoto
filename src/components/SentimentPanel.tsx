import type { SentimentSummary } from "@/lib/sentiment";

export function SentimentPanel({ summary }: { summary: SentimentSummary }) {
  if (summary.analyzed === 0) return null;
  const pct = (n: number) => Math.round((n / summary.analyzed) * 100);
  return (
    <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="mb-3 flex items-baseline justify-between">
        <h4 className="text-sm font-semibold">O que elogiam e do que reclamam</h4>
        <span className="text-xs text-zinc-500">resumo local de {summary.analyzed} textos</span>
      </div>
      <div className="mb-4 flex h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div className="bg-emerald-500" style={{ width: `${pct(summary.positive)}%` }} />
        <div className="bg-zinc-400" style={{ width: `${pct(summary.neutral)}%` }} />
        <div className="bg-rose-500" style={{ width: `${pct(summary.negative)}%` }} />
      </div>
      <p className="mb-4 text-xs text-zinc-500">
        {pct(summary.positive)}% positivos · {pct(summary.neutral)}% neutros · {pct(summary.negative)}% negativos
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <h5 className="mb-2 text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">Elogios</h5>
          <ul className="flex flex-wrap gap-1.5">
            {summary.loves.map((t) => (
              <li key={t.theme} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {t.theme} · {t.count}
              </li>
            ))}
          </ul>
          {summary.bestQuotes.map((q, i) => (
            <blockquote key={i} className="mt-2 border-l-2 border-emerald-400 pl-2 text-xs text-zinc-600 dark:text-zinc-400">
              {q}
            </blockquote>
          ))}
        </div>
        <div>
          <h5 className="mb-2 text-xs font-semibold uppercase text-rose-700 dark:text-rose-400">Reclamações</h5>
          <ul className="flex flex-wrap gap-1.5">
            {summary.complaints.map((t) => (
              <li key={t.theme} className="rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-800 dark:bg-rose-950 dark:text-rose-300">
                {t.theme} · {t.count}
              </li>
            ))}
          </ul>
          {summary.worstQuotes.map((q, i) => (
            <blockquote key={i} className="mt-2 border-l-2 border-rose-400 pl-2 text-xs text-zinc-600 dark:text-zinc-400">
              {q}
            </blockquote>
          ))}
        </div>
      </div>
    </div>
  );
}
