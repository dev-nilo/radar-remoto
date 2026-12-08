"use client";

import { cellText, companyOf, extractRows, isUrl, pickColumns, type Row } from "@/lib/output";
import { summarizeSentiment } from "@/lib/sentiment";
import { SentimentPanel } from "./SentimentPanel";

interface Props {
  output: unknown;
  sentiment?: boolean;
  onPickCompany?: (company: string) => void;
  selectedCompany?: string;
  fileName: string;
}

function download(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function Cell({ value }: { value: unknown }) {
  if (isUrl(value)) {
    return (
      <a href={value} target="_blank" rel="noreferrer noopener" className="text-indigo-600 hover:underline dark:text-indigo-400">
        abrir
      </a>
    );
  }
  const text = cellText(value);
  return <span title={text}>{text.length > 120 ? `${text.slice(0, 119)}…` : text}</span>;
}

export function ResultsView({ output, sentiment, onPickCompany, selectedCompany, fileName }: Props) {
  const rows: Row[] = extractRows(output);
  const columns = pickColumns(rows);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {rows.length} {rows.length === 1 ? "resultado" : "resultados"}
        </p>
        <button
          type="button"
          onClick={() => download(fileName, output)}
          className="text-xs text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Baixar JSON
        </button>
      </div>

      {sentiment && rows.length > 0 && <SentimentPanel summary={summarizeSentiment(rows)} />}

      {rows.length > 0 && columns.length > 0 ? (
        <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-zinc-50 text-xs uppercase text-zinc-500 dark:bg-zinc-900">
              <tr>
                {onPickCompany && <th className="px-3 py-2" />}
                {columns.map((c) => (
                  <th key={c} className="whitespace-nowrap px-3 py-2 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {rows.slice(0, 100).map((row, i) => {
                const company = onPickCompany ? companyOf(row) : null;
                const selected = company !== null && company === selectedCompany;
                return (
                  <tr key={i} className={selected ? "bg-indigo-50 dark:bg-indigo-950/40" : undefined}>
                    {onPickCompany && (
                      <td className="px-3 py-2">
                        {company && (
                          <button
                            type="button"
                            onClick={() => onPickCompany(company)}
                            className={`whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium ${
                              selected
                                ? "bg-indigo-600 text-white"
                                : "border border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-700 dark:text-indigo-300"
                            }`}
                          >
                            {selected ? "Escolhida" : "Escolher"}
                          </button>
                        )}
                      </td>
                    )}
                    {columns.map((c) => (
                      <td key={c} className="max-w-xs px-3 py-2 align-top">
                        <Cell value={row[c]} />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-zinc-500">
          Nenhum dado em formato de lista. Resultado vazio não quer dizer que a informação não exista: tente outro endpoint.
        </p>
      )}

      <details className="text-xs">
        <summary className="cursor-pointer text-zinc-500">Ver JSON completo</summary>
        <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-zinc-950 p-3 text-zinc-100">
          {JSON.stringify(output, null, 2)}
        </pre>
      </details>
    </div>
  );
}
