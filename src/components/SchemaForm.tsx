"use client";

import { useState } from "react";
import type { JsonSchema } from "@/lib/monid/types";

interface Props {
  schema: JsonSchema | undefined;
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}

function typeOf(s: JsonSchema): string {
  return Array.isArray(s.type) ? s.type[0] ?? "string" : s.type ?? "string";
}

const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-indigo-900";

/** Formulário gerado a partir do JSON Schema que o /v1/inspect devolve. */
export function SchemaForm({ schema, value, onChange }: Props) {
  const [rawMode, setRawMode] = useState(false);
  const [raw, setRaw] = useState("");
  const [rawError, setRawError] = useState<string | null>(null);
  const props = Object.entries(schema?.properties ?? {});
  const required = new Set(schema?.required ?? []);

  const set = (k: string, v: unknown) => {
    const next = { ...value };
    if (v === "" || v === undefined || (Array.isArray(v) && v.length === 0)) delete next[k];
    else next[k] = v;
    onChange(next);
  };

  const toggleRaw = () => {
    if (!rawMode) setRaw(JSON.stringify(value, null, 2));
    setRawError(null);
    setRawMode(!rawMode);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Entrada do endpoint</span>
        <button type="button" onClick={toggleRaw} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
          {rawMode ? "Voltar ao formulário" : "Editar como JSON"}
        </button>
      </div>

      {rawMode || props.length === 0 ? (
        <div>
          <textarea
            className={`${inputCls} h-40 font-mono text-xs`}
            value={rawMode ? raw : JSON.stringify(value, null, 2)}
            onChange={(e) => {
              setRaw(e.target.value);
              if (!rawMode) setRawMode(true);
              try {
                onChange(JSON.parse(e.target.value || "{}"));
                setRawError(null);
              } catch {
                setRawError("JSON inválido");
              }
            }}
          />
          {rawError && <p className="mt-1 text-xs text-red-600">{rawError}</p>}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {props.map(([name, prop]) => {
            const t = typeOf(prop);
            const label = (
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                {name}
                {required.has(name) && <span className="text-red-500"> *</span>}
              </span>
            );
            const hint = prop.description && (
              <span className="mt-1 block text-[11px] leading-snug text-zinc-500">{prop.description}</span>
            );
            const current = value[name];

            if (prop.enum) {
              return (
                <label key={name} className="block">
                  {label}
                  <select className={inputCls} value={String(current ?? "")} onChange={(e) => set(name, e.target.value)}>
                    <option value="">—</option>
                    {prop.enum.map((o) => (
                      <option key={String(o)} value={String(o)}>
                        {String(o)}
                      </option>
                    ))}
                  </select>
                  {hint}
                </label>
              );
            }
            if (t === "boolean") {
              return (
                <label key={name} className="flex items-start gap-2 pt-5">
                  <input type="checkbox" checked={current === true} onChange={(e) => set(name, e.target.checked)} />
                  <span>
                    <span className="text-xs font-medium">{name}</span>
                    {hint}
                  </span>
                </label>
              );
            }
            if (t === "number" || t === "integer") {
              return (
                <label key={name} className="block">
                  {label}
                  <input
                    type="number"
                    className={inputCls}
                    value={current === undefined ? "" : String(current)}
                    min={prop.minimum}
                    max={prop.maximum}
                    onChange={(e) => set(name, e.target.value === "" ? undefined : Number(e.target.value))}
                  />
                  {hint}
                </label>
              );
            }
            if (t === "array" && (!prop.items || ["string", "number", "integer"].includes(typeOf(prop.items)))) {
              const numeric = prop.items && ["number", "integer"].includes(typeOf(prop.items));
              return (
                <label key={name} className="block">
                  {label}
                  <input
                    className={inputCls}
                    placeholder="separe por vírgula"
                    value={Array.isArray(current) ? current.join(", ") : ""}
                    onChange={(e) =>
                      set(
                        name,
                        e.target.value
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .map((s) => (numeric ? Number(s) : s)),
                      )
                    }
                  />
                  {hint}
                </label>
              );
            }
            if (t === "object" || t === "array") {
              return (
                <label key={name} className="block sm:col-span-2">
                  {label}
                  <textarea
                    className={`${inputCls} h-20 font-mono text-xs`}
                    defaultValue={current === undefined ? "" : JSON.stringify(current)}
                    onBlur={(e) => {
                      try {
                        set(name, e.target.value ? JSON.parse(e.target.value) : undefined);
                      } catch {
                        /* mantém o valor anterior */
                      }
                    }}
                  />
                  {hint}
                </label>
              );
            }
            return (
              <label key={name} className="block">
                {label}
                <input className={inputCls} value={String(current ?? "")} onChange={(e) => set(name, e.target.value)} />
                {hint}
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}
