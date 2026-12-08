// Utilitários para transformar a saída (formato livre) de um endpoint em tabela.

export type Row = Record<string, unknown>;

function isPlainObject(v: unknown): v is Row {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Acha o maior array de objetos dentro da saída (até 4 níveis de profundidade). */
export function extractRows(output: unknown): Row[] {
  let best: Row[] = [];
  const visit = (v: unknown, depth: number) => {
    if (depth > 4) return;
    if (Array.isArray(v)) {
      const objs = v.filter(isPlainObject);
      if (objs.length > best.length) best = objs;
      v.slice(0, 3).forEach((x) => visit(x, depth + 1));
    } else if (isPlainObject(v)) {
      Object.values(v).forEach((x) => visit(x, depth + 1));
    }
  };
  visit(output, 0);
  if (best.length === 0 && isPlainObject(output)) return [output];
  return best;
}

const PREFERRED = [
  "title", "jobTitle", "position", "name", "fullName", "companyName", "company", "location",
  "headline", "industry", "employees", "rating", "text", "review", "pros", "cons", "date", "postedAt",
  "url", "link", "linkedinUrl", "profileUrl",
];

/** Escolhe até `max` colunas: primeiro as conhecidas, depois as mais frequentes com valor simples. */
export function pickColumns(rows: Row[], max = 6): string[] {
  const freq = new Map<string, number>();
  for (const r of rows.slice(0, 50)) {
    for (const [k, v] of Object.entries(r)) {
      if (v === null || v === undefined || v === "") continue;
      if (typeof v === "object" && !Array.isArray(v)) continue;
      freq.set(k, (freq.get(k) ?? 0) + 1);
    }
  }
  const keys = [...freq.keys()];
  const preferred = PREFERRED.flatMap((p) => keys.filter((k) => k.toLowerCase() === p.toLowerCase()));
  const rest = keys.filter((k) => !preferred.includes(k)).sort((a, b) => (freq.get(b) ?? 0) - (freq.get(a) ?? 0));
  return [...preferred, ...rest].slice(0, max);
}

export function cellText(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.map(cellText).filter(Boolean).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

export function isUrl(v: unknown): v is string {
  return typeof v === "string" && /^https?:\/\//i.test(v);
}

const COMPANY_KEYS = /^(company|companyname|company_name|employer|organization|hiringorganization)$/i;

/** Nome da empresa de uma linha de vaga, se houver. */
export function companyOf(row: Row): string | null {
  for (const [k, v] of Object.entries(row)) {
    if (!COMPANY_KEYS.test(k)) continue;
    if (typeof v === "string" && v.trim()) return v.trim();
    if (isPlainObject(v) && typeof v.name === "string") return v.name;
  }
  return null;
}

const SENSITIVE_KEY = /(e-?mail|phone|telefone|mobile|celular|whatsapp|address|endereco)/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE_RE = /\+?\d[\d\s().-]{7,}\d/g;

/** Remove e-mails, telefones e endereços de uma saída (modo contatos). */
export function stripContactData(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(stripContactData);
  if (isPlainObject(v)) {
    const out: Row = {};
    for (const [k, val] of Object.entries(v)) {
      if (SENSITIVE_KEY.test(k)) continue;
      out[k] = stripContactData(val);
    }
    return out;
  }
  if (typeof v === "string") {
    return v.replace(EMAIL_RE, "[removido]").replace(PHONE_RE, (m) => {
      const digits = m.replace(/\D/g, "").length;
      const looksLikeDate = /^\d{4}-\d{2}-\d{2}/.test(m.trim());
      return digits >= 10 && !looksLikeDate ? "[removido]" : m;
    });
  }
  return v;
}
