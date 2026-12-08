"use client";

import { useState } from "react";
import { getJson, postJson } from "@/lib/api";
import { CONTACTS_MAX_ITEMS, type SearchDef, type StepDef, type StepperContext } from "@/lib/flows";
import type { DiscoverResult, InspectResponse, RunResponse } from "@/lib/monid/types";
import { clampLimits, prefillInput } from "@/lib/prefill";
import { describePrice, estimateCost, formatUsd } from "@/lib/pricing";
import { ResultsView } from "./ResultsView";
import { SchemaForm } from "./SchemaForm";

interface Props {
  step: StepDef;
  search: SearchDef;
  ctx: StepperContext;
  enabled: boolean;
  allowRuns: boolean;
  onPickCompany?: (company: string) => void;
  onRunFinished: (searchId: string) => void;
}

interface RunApiResponse {
  run: RunResponse;
  cached?: boolean;
  cachedAt?: string;
  pending?: boolean;
  estimatedUsd?: number;
}

const btn =
  "inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

export function SearchCard({ step, search, ctx, enabled, allowRuns, onPickCompany, onRunFinished }: Props) {
  const [results, setResults] = useState<DiscoverResult[] | null>(null);
  const [selected, setSelected] = useState<DiscoverResult | null>(null);
  const [spec, setSpec] = useState<InspectResponse | null>(null);
  const [input, setInput] = useState<Record<string, unknown>>({});
  const [busy, setBusy] = useState<"discover" | "inspect" | "run" | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [run, setRun] = useState<RunApiResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const maxItems = search.privacy === "contatos" ? Math.min(search.maxItems ?? 5, CONTACTS_MAX_ITEMS) : search.maxItems ?? 10;
  const effectiveInput = search.privacy === "contatos" ? clampLimits(input, CONTACTS_MAX_ITEMS) : input;
  const estimate = spec ? estimateCost(spec.price, effectiveInput, maxItems) : 0;

  async function discover() {
    setBusy("discover");
    setError(null);
    try {
      const data = await postJson<{ results: DiscoverResult[] }>("/api/monid/discover", {
        stepId: step.id,
        searchId: search.id,
        ctx,
      });
      setResults(data.results);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function choose(r: DiscoverResult) {
    setSelected(r);
    setSpec(null);
    setRun(null);
    setConfirming(false);
    setBusy("inspect");
    setError(null);
    try {
      const data = await postJson<InspectResponse>("/api/monid/inspect", { provider: r.provider, endpoint: r.endpoint });
      setSpec(data);
      setInput(prefillInput(data.input?.body, search.slots(ctx), maxItems));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function poll(runId: string) {
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const data = await getJson<RunApiResponse>(`/api/monid/runs/${encodeURIComponent(runId)}`);
      if (!data.pending) return data;
      setRun(data);
    }
    throw new Error("A execução ainda não terminou. Tente consultar de novo mais tarde.");
  }

  async function execute(refresh = false) {
    if (!selected) return;
    setBusy("run");
    setError(null);
    setConfirming(false);
    try {
      let data = await postJson<RunApiResponse>("/api/monid/run", {
        stepId: step.id,
        searchId: search.id,
        provider: selected.provider,
        endpoint: selected.endpoint,
        input: effectiveInput,
        confirmed: true,
        refresh,
      });
      setRun(data);
      if (data.pending) data = await poll(data.run.runId);
      setRun(data);
      onRunFinished(search.id);
    } catch (e) {
      setError((e as Error).message);
      onRunFinished(search.id);
    } finally {
      setBusy(null);
    }
  }

  const finished = run && !run.pending ? run.run : null;
  const providerFailed = finished && (finished.providerResponse?.httpStatus ?? 200) >= 400;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{search.title}</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{search.help}</p>
        </div>
        <button
          type="button"
          onClick={discover}
          disabled={!enabled || busy !== null}
          className={`${btn} border border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-900`}
        >
          {busy === "discover" ? "Procurando…" : results ? "Procurar de novo" : "Procurar endpoints"}
        </button>
      </header>

      {!enabled && <p className="text-sm text-amber-700 dark:text-amber-400">Preencha os campos da etapa para liberar a busca.</p>}

      {results && results.length === 0 && (
        <p className="text-sm text-zinc-500">Nenhum endpoint encontrado para essa busca.</p>
      )}

      {results && results.length > 0 && (
        <ul className="mb-4 grid gap-2">
          {results.map((r) => {
            const active = selected?.provider === r.provider && selected.endpoint === r.endpoint;
            return (
              <li key={`${r.provider}${r.endpoint}`}>
                <button
                  type="button"
                  onClick={() => choose(r)}
                  disabled={busy !== null}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                      : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-mono text-xs">
                      {r.providerName ?? r.provider} · {r.endpoint}
                    </span>
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">{describePrice(r.price)}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{r.description}</p>
                  <p className="mt-1 text-[11px] text-zinc-400">relevância {Math.round(r.score * 100)}%</p>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {busy === "inspect" && <p className="text-sm text-zinc-500">Lendo detalhes do endpoint…</p>}

      {spec && selected && (
        <div className="space-y-4 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900/60">
          <SchemaForm schema={spec.input?.body} value={input} onChange={setInput} />
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <div className="text-sm">
              <span className="text-zinc-500">Preço: </span>
              {describePrice(spec.price)}
              <span className="text-zinc-500"> · estimativa desta execução: </span>
              <strong>{formatUsd(estimate)}</strong>
              {search.privacy === "contatos" && (
                <span className="block text-xs text-zinc-500">No máximo {CONTACTS_MAX_ITEMS} perfis; e-mails e telefones são removidos.</span>
              )}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setInput(prefillInput(spec.input?.body, search.slots(ctx), maxItems))}
                className={`${btn} text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800`}
              >
                Preencher de novo
              </button>
              {!confirming ? (
                <button
                  type="button"
                  disabled={!allowRuns || busy !== null}
                  onClick={() => setConfirming(true)}
                  className={`${btn} bg-indigo-600 text-white hover:bg-indigo-500`}
                >
                  {busy === "run" ? "Executando…" : "Executar"}
                </button>
              ) : (
                <>
                  <button type="button" onClick={() => setConfirming(false)} className={`${btn} border border-zinc-300 dark:border-zinc-700`}>
                    Cancelar
                  </button>
                  <button type="button" onClick={() => execute(false)} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-500`}>
                    Confirmar ~{formatUsd(estimate)}
                  </button>
                </>
              )}
            </div>
          </div>
          {!allowRuns && <p className="text-xs text-amber-700">Execuções desligadas no .env (MONID_ALLOW_RUNS=false).</p>}
        </div>
      )}

      {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}

      {run?.pending && (
        <p className="mt-4 text-sm text-zinc-500">Execução em andamento ({run.run.status}). Aguardando o resultado…</p>
      )}

      {finished && (
        <div className="mt-5 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
            <span className="rounded bg-zinc-100 px-2 py-0.5 dark:bg-zinc-800">{finished.status}</span>
            {run?.cached ? (
              <>
                <span>do cache local, sem custo</span>
                <button type="button" onClick={() => execute(true)} className="text-indigo-600 hover:underline dark:text-indigo-400">
                  executar de novo (cobra)
                </button>
              </>
            ) : (
              finished.billing?.reportedCost !== undefined && <span>custo: {formatUsd(finished.billing.reportedCost / 1_000_000)}</span>
            )}
          </div>
          {providerFailed ? (
            <p className="text-sm text-red-600">
              O provedor respondeu {finished.providerResponse?.httpStatus}. Erros do provedor não são cobrados; tente outro endpoint.
            </p>
          ) : finished.status !== "COMPLETED" ? (
            <p className="text-sm text-red-600">A execução terminou como {finished.status}{finished.reason ? `: ${finished.reason}` : ""}.</p>
          ) : (
            <ResultsView
              output={finished.output}
              sentiment={search.sentiment}
              onPickCompany={search.pickCompany ? onPickCompany : undefined}
              selectedCompany={ctx.empresaAlvo}
              fileName={`${search.id}-${new Date().toISOString().slice(0, 10)}`}
            />
          )}
        </div>
      )}
    </section>
  );
}
