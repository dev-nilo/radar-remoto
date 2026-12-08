import type { JsonSchema } from "@/lib/monid/types";
import type { SlotValues } from "@/lib/flows";

// Preenche o input de um endpoint a partir do esquema devolvido por /v1/inspect,
// casando o nome de cada campo com as "vagas semânticas" da busca.

const SLOT_PATTERNS: [keyof SlotValues, RegExp][] = [
  ["domain", /(domain|website|site|companyurl|company_url)/i],
  ["company", /(company|organi[sz]ation|employer|org(name)?$)/i],
  ["person", /(fullname|full_name|personname|^name$|^person)/i],
  ["title", /(jobtitle|job_title|title|position|role)/i],
  ["location", /(location|country|region|city|geo)/i],
  ["query", /(query|search|keyword|term|^q$|text|prompt)/i],
];

const LIMIT_PATTERN = /^(max_?items|max_?results|limit|count|num(_?results)?|results_?limit|page_?size|size)$/i;

function typeOf(schema: JsonSchema): string {
  return Array.isArray(schema.type) ? schema.type[0] ?? "string" : schema.type ?? "string";
}

function coerce(schema: JsonSchema, value: string | number): unknown {
  const t = typeOf(schema);
  if (t === "array") {
    const itemType = schema.items ? typeOf(schema.items) : "string";
    return itemType === "number" || itemType === "integer" ? [Number(value)] : [String(value)];
  }
  if (t === "number" || t === "integer") return Number(value);
  return String(value);
}

export function prefillInput(schema: JsonSchema | undefined, slots: SlotValues, maxItems: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const props = schema?.properties ?? {};
  for (const [name, prop] of Object.entries(props)) {
    if (LIMIT_PATTERN.test(name)) {
      const max = typeof prop.maximum === "number" ? Math.min(prop.maximum, maxItems) : maxItems;
      out[name] = coerce(prop, max);
      continue;
    }
    // URL genérica: só preenche se houver domínio.
    if (/^url$|urls$/i.test(name) && slots.domain) {
      const url = slots.domain.startsWith("http") ? slots.domain : `https://${slots.domain}`;
      out[name] = coerce(prop, url);
      continue;
    }
    const match = SLOT_PATTERNS.find(([slot, re]) => re.test(name) && slots[slot]);
    if (match) {
      out[name] = coerce(prop, slots[match[0]] as string);
      continue;
    }
    if (prop.default !== undefined) out[name] = prop.default;
  }
  // Esquema vazio ou desconhecido: manda ao menos a consulta em texto.
  if (Object.keys(props).length === 0 && slots.query) out.query = slots.query;
  return out;
}

/** Garante que nenhum campo de limite ultrapasse `max` (usado no modo contatos). */
export function clampLimits(input: Record<string, unknown>, max: number): Record<string, unknown> {
  const out = { ...input };
  for (const key of Object.keys(out)) {
    if (LIMIT_PATTERN.test(key)) {
      const v = Array.isArray(out[key]) ? Number((out[key] as unknown[])[0]) : Number(out[key]);
      if (!Number.isFinite(v) || v > max) out[key] = Array.isArray(out[key]) ? [max] : max;
    }
  }
  return out;
}
