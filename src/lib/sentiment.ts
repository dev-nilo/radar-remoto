import { type Row } from "@/lib/output";

// Resumo local e gratuito (sem chamar IA nem o Monid) de elogios e reclamações.
// Usa um léxico simples em português e inglês. É uma aproximação: serve para
// orientar a leitura, não substitui ler as avaliações.

const POSITIVE: Record<string, string> = {
  great: "ótimo", good: "bom", excellent: "excelente", amazing: "incrível", love: "adoram", loved: "adoram",
  flexible: "flexibilidade", flexibility: "flexibilidade", remote: "remoto", supportive: "apoio", support: "apoio",
  growth: "crescimento", learning: "aprendizado", learn: "aprendizado", benefits: "benefícios", culture: "cultura",
  balance: "equilíbrio", friendly: "ambiente amigável", smart: "pessoas talentosas", talented: "pessoas talentosas",
  autonomy: "autonomia", transparent: "transparência", transparency: "transparência", fair: "justiça",
  ótimo: "ótimo", otimo: "ótimo", bom: "bom", excelente: "excelente", incrível: "incrível", adoro: "adoram",
  flexível: "flexibilidade", flexibilidade: "flexibilidade", crescimento: "crescimento", aprendizado: "aprendizado",
  benefícios: "benefícios", cultura: "cultura", equilíbrio: "equilíbrio", autonomia: "autonomia", transparência: "transparência",
};

const NEGATIVE: Record<string, string> = {
  bad: "ruim", poor: "ruim", terrible: "péssimo", awful: "péssimo", toxic: "ambiente tóxico", layoffs: "demissões",
  layoff: "demissões", fired: "demissões", underpaid: "salário baixo",
  overtime: "horas extras", burnout: "esgotamento", stress: "estresse", stressful: "estresse", micromanagement: "microgerenciamento",
  micromanage: "microgerenciamento", chaotic: "desorganização", disorganized: "desorganização", politics: "política interna",
  slow: "lentidão", bureaucracy: "burocracia", bureaucratic: "burocracia", turnover: "rotatividade", hate: "detestam",
  ruim: "ruim", péssimo: "péssimo", pessimo: "péssimo", tóxico: "ambiente tóxico", toxico: "ambiente tóxico",
  demissões: "demissões", demissao: "demissões", demissão: "demissões", "hora-extra": "horas extras",
  esgotamento: "esgotamento", estresse: "estresse", microgerenciamento: "microgerenciamento", desorganização: "desorganização",
  burocracia: "burocracia", rotatividade: "rotatividade",
};

const TEXT_KEYS = /^(text|content|body|review|reviewtext|review_text|description|comment|title|summary|fulltext|full_text|selftext|caption)$/i;
const PROS_KEYS = /^(pros|positives|likes)$/i;
const CONS_KEYS = /^(cons|negatives|dislikes)$/i;

export interface SentimentSummary {
  analyzed: number;
  positive: number;
  negative: number;
  neutral: number;
  loves: { theme: string; count: number }[];
  complaints: { theme: string; count: number }[];
  bestQuotes: string[];
  worstQuotes: string[];
}

function textsOf(row: Row): { all: string; pros: string; cons: string } {
  let all = "", pros = "", cons = "";
  for (const [k, v] of Object.entries(row)) {
    if (typeof v !== "string") continue;
    if (PROS_KEYS.test(k)) pros += ` ${v}`;
    else if (CONS_KEYS.test(k)) cons += ` ${v}`;
    else if (TEXT_KEYS.test(k)) all += ` ${v}`;
  }
  return { all: all.trim(), pros: pros.trim(), cons: cons.trim() };
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}-]+/gu) ?? [];
}

function bump(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function top(map: Map<string, number>, n = 6) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([theme, count]) => ({ theme, count }));
}

function shorten(text: string, max = 220): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export function summarizeSentiment(rows: Row[]): SentimentSummary {
  const loves = new Map<string, number>();
  const complaints = new Map<string, number>();
  const scored: { text: string; score: number }[] = [];
  let positive = 0, negative = 0, neutral = 0, analyzed = 0;

  for (const row of rows) {
    const { all, pros, cons } = textsOf(row);
    if (!all && !pros && !cons) continue;
    analyzed++;
    // Campos de prós e contras (estilo Glassdoor) contam direto.
    for (const w of new Set(words(pros))) if (POSITIVE[w] || NEGATIVE[w]) bump(loves, POSITIVE[w] ?? NEGATIVE[w]);
    for (const w of new Set(words(cons))) if (NEGATIVE[w] || POSITIVE[w]) bump(complaints, NEGATIVE[w] ?? POSITIVE[w]);

    let score = 0;
    for (const w of new Set(words(all))) {
      if (POSITIVE[w]) { score++; bump(loves, POSITIVE[w]); }
      if (NEGATIVE[w]) { score--; bump(complaints, NEGATIVE[w]); }
    }
    if (pros) score += 1;
    if (cons) score -= 1;
    if (score > 0) positive++;
    else if (score < 0) negative++;
    else neutral++;
    const text = all || [pros && `Prós: ${pros}`, cons && `Contras: ${cons}`].filter(Boolean).join(" · ");
    scored.push({ text, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return {
    analyzed,
    positive,
    negative,
    neutral,
    loves: top(loves),
    complaints: top(complaints),
    bestQuotes: scored.filter((s) => s.score > 0).slice(0, 3).map((s) => shorten(s.text)),
    worstQuotes: scored.filter((s) => s.score < 0).slice(-3).reverse().map((s) => shorten(s.text)),
  };
}
