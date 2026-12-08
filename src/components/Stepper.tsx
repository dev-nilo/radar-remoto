"use client";

import { useCallback, useEffect, useState } from "react";
import { getJson } from "@/lib/api";
import { emptyContext, steps, type StepperContext } from "@/lib/flows";
import { SearchCard } from "./SearchCard";
import { StatusBar, type AppStatus } from "./StatusBar";

const STORAGE_KEY = "radar-remoto:contexto";

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-indigo-900";

function loadContext(): StepperContext {
  if (typeof window === "undefined") return emptyContext;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? { ...emptyContext, ...JSON.parse(saved) } : emptyContext;
  } catch {
    return emptyContext;
  }
}

export function Stepper() {
  const [ctx, setCtx] = useState<StepperContext>(emptyContext);
  const [loaded, setLoaded] = useState(false);
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [status, setStatus] = useState<AppStatus | null>(null);

  const refreshStatus = useCallback(() => {
    getJson<AppStatus>("/api/monid/status").then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    // Lê o contexto salvo só no navegador (evita diferença entre servidor e cliente).
    const saved = loadContext();
    queueMicrotask(() => {
      setCtx(saved);
      setLoaded(true);
    });
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (loaded) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ctx));
  }, [ctx, loaded]);

  const step = steps[current];
  const ready = step.requires.every((k) => ctx[k].trim() !== "");
  const update = (key: keyof StepperContext, value: string) => setCtx((c) => ({ ...c, [key]: value }));

  const pickCompany = (company: string) => {
    setCtx((c) => (c.empresaAlvo === company ? c : { ...c, empresaAlvo: company, siteEmpresaAlvo: "" }));
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Radar Remoto</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Do seu perfil à pessoa certa para contatar: vagas remotas e pesquisa de empresa com dados do Monid.
        </p>
      </header>

      <StatusBar status={status} />

      <nav aria-label="Etapas">
        <ol className="flex flex-wrap gap-2">
          {steps.map((s, i) => {
            const active = i === current;
            const complete = s.searches.some((x) => done[x.id]);
            return (
              <li key={s.id} className="flex-1">
                <button
                  type="button"
                  onClick={() => setCurrent(i)}
                  aria-current={active ? "step" : undefined}
                  className={`flex w-full min-w-36 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                    active
                      ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40"
                      : "border-zinc-200 hover:border-zinc-400 dark:border-zinc-800"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      complete ? "bg-emerald-500 text-white" : active ? "bg-indigo-600 text-white" : "bg-zinc-200 dark:bg-zinc-800"
                    }`}
                  >
                    {complete ? "✓" : i + 1}
                  </span>
                  <span className="truncate font-medium">{s.title}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold">
            {current + 1}. {step.title}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{step.subtitle}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {step.fields.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">{f.label}</span>
              <input
                className={inputCls}
                value={ctx[f.key]}
                placeholder={f.placeholder}
                onChange={(e) => update(f.key, e.target.value)}
              />
            </label>
          ))}
        </div>

        {step.id === "vagas" && ctx.empresaAlvo && (
          <p className="text-sm text-indigo-700 dark:text-indigo-300">
            Empresa escolhida: <strong>{ctx.empresaAlvo}</strong>. Siga para a pesquisa da empresa.
          </p>
        )}

        <div className="space-y-4">
          {step.searches.map((search) => (
            <SearchCard
              key={`${step.id}-${search.id}`}
              step={step}
              search={search}
              ctx={ctx}
              enabled={ready && Boolean(status?.hasKey)}
              allowRuns={Boolean(status?.allowRuns)}
              onPickCompany={pickCompany}
              onRunFinished={(id) => {
                setDone((d) => ({ ...d, [id]: true }));
                refreshStatus();
              }}
            />
          ))}
        </div>
      </section>

      <footer className="flex justify-between border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <button
          type="button"
          disabled={current === 0}
          onClick={() => setCurrent((c) => c - 1)}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm disabled:opacity-40 dark:border-zinc-700"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={current === steps.length - 1}
          onClick={() => setCurrent((c) => c + 1)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-40"
        >
          Próxima etapa
        </button>
      </footer>
    </div>
  );
}
