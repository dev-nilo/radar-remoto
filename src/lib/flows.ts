// Definição do stepper: cada etapa tem campos e uma ou mais "buscas".
// Cada busca descobre endpoints no Monid (/v1/discover) por uma frase em
// linguagem natural; o usuário escolhe o endpoint, confere o preço e executa.
// Arquivo compartilhado entre cliente e servidor: sem segredos aqui.

export interface StepperContext {
  nome: string;
  empresaAtual: string;
  cargo: string;
  palavrasChave: string;
  localizacao: string;
  empresaAlvo: string;
  siteEmpresaAlvo: string;
  area: string;
}

export const emptyContext: StepperContext = {
  nome: "",
  empresaAtual: "",
  cargo: "Software Engineer",
  palavrasChave: "React, TypeScript, Next.js",
  localizacao: "Remote",
  empresaAlvo: "",
  siteEmpresaAlvo: "",
  area: "Engineering",
};

/** "Vagas semânticas" que o preenchimento automático sabe encaixar no esquema do endpoint. */
export interface SlotValues {
  query?: string;
  company?: string;
  domain?: string;
  person?: string;
  title?: string;
  location?: string;
}

/**
 * - normal: resultados podem ir para o cache em disco.
 * - contatos: dados de terceiros. Sem cache em disco, no máximo 5 itens por execução,
 *   e-mails e telefones removidos no servidor, endpoints de "achar e-mail" escondidos.
 */
export type PrivacyMode = "normal" | "contatos";

export interface SearchDef {
  id: string;
  title: string;
  help: string;
  discoverQuery: (ctx: StepperContext) => string;
  slots: (ctx: StepperContext) => SlotValues;
  /** Quantidade padrão de itens pedida ao endpoint. */
  maxItems?: number;
  privacy?: PrivacyMode;
  /** Mostra o resumo local de elogios e reclamações sobre os resultados. */
  sentiment?: boolean;
  /** Permite escolher uma linha do resultado como empresa-alvo (etapa de vagas). */
  pickCompany?: boolean;
}

export interface FieldDef {
  key: keyof StepperContext;
  label: string;
  placeholder?: string;
}

export interface StepDef {
  id: string;
  title: string;
  subtitle: string;
  fields: FieldDef[];
  searches: SearchDef[];
  /** Campos que precisam estar preenchidos para liberar as buscas. */
  requires: (keyof StepperContext)[];
}

export const steps: StepDef[] = [
  {
    id: "perfil",
    title: "Meu perfil",
    subtitle: "Seu perfil público: histórico profissional, formação e redes. Serve de base para as buscas seguintes.",
    requires: ["nome", "empresaAtual"],
    fields: [
      { key: "nome", label: "Seu nome completo", placeholder: "Ex.: Maria da Silva" },
      { key: "empresaAtual", label: "Empresa atual", placeholder: "Ex.: Acme" },
      { key: "cargo", label: "Cargo que você procura", placeholder: "Ex.: Frontend Engineer" },
    ],
    searches: [
      {
        id: "perfil-publico",
        title: "Perfil profissional público",
        help: "Procura seu perfil (LinkedIn e afins) com histórico de trabalho e formação.",
        discoverQuery: () => "find a person's LinkedIn profile with work history and education by full name and company",
        slots: (c) => ({ person: c.nome, company: c.empresaAtual, query: `${c.nome} ${c.empresaAtual}` }),
        maxItems: 3,
      },
      {
        id: "perfil-redes",
        title: "Outros perfis públicos",
        help: "Procura menções e perfis públicos seus em outras redes (GitHub, X, etc.).",
        discoverQuery: () => "web search for a person's public social media profiles",
        slots: (c) => ({ query: `"${c.nome}" ${c.empresaAtual}`, person: c.nome }),
        maxItems: 10,
      },
    ],
  },
  {
    id: "vagas",
    title: "Vagas remotas",
    subtitle: "Busca vagas remotas para o seu cargo. Escolha uma vaga para pesquisar a empresa nas próximas etapas.",
    requires: ["cargo"],
    fields: [
      { key: "cargo", label: "Cargo", placeholder: "Ex.: Frontend Engineer" },
      { key: "palavrasChave", label: "Palavras-chave", placeholder: "Ex.: React, TypeScript" },
      { key: "localizacao", label: "Local", placeholder: "Ex.: Remote, Brazil, LATAM" },
    ],
    searches: [
      {
        id: "vagas-linkedin",
        title: "Vagas no LinkedIn",
        help: "Endpoints que raspam vagas do LinkedIn por cargo e local.",
        discoverQuery: () => "LinkedIn job listings search by job title and location",
        slots: (c) => ({ query: `${c.cargo} ${c.palavrasChave}`.trim(), title: c.cargo, location: c.localizacao }),
        maxItems: 20,
        pickCompany: true,
      },
      {
        id: "vagas-remotas",
        title: "Vagas remotas em outros sites",
        help: "Agregadores e buscas de vagas remotas (Indeed, Google Jobs, sites de remoto).",
        discoverQuery: () => "remote job postings search aggregator",
        slots: (c) => ({ query: `remote ${c.cargo} ${c.palavrasChave}`.trim(), title: c.cargo, location: c.localizacao }),
        maxItems: 20,
        pickCompany: true,
      },
    ],
  },
  {
    id: "empresa",
    title: "Pesquisa da empresa",
    subtitle: "Dados da empresa, concorrentes e repercussão recente. Bom para preparar a entrevista.",
    requires: ["empresaAlvo"],
    fields: [
      { key: "empresaAlvo", label: "Empresa", placeholder: "Escolha uma vaga ou digite" },
      { key: "siteEmpresaAlvo", label: "Site da empresa (opcional)", placeholder: "Ex.: acme.com" },
    ],
    searches: [
      {
        id: "empresa-dados",
        title: "Dados da empresa",
        help: "Enriquecimento: porte, setor, sede, financiamento, tecnologias.",
        discoverQuery: () => "company enrichment firmographics by company name or domain",
        slots: (c) => ({ company: c.empresaAlvo, domain: c.siteEmpresaAlvo, query: c.empresaAlvo }),
        maxItems: 1,
      },
      {
        id: "empresa-concorrentes",
        title: "Concorrentes e posicionamento",
        help: "Quem compete com a empresa, preços, funcionalidades e posicionamento de mercado.",
        discoverQuery: () => "find competitors and alternatives of a company with pricing and features",
        slots: (c) => ({ company: c.empresaAlvo, domain: c.siteEmpresaAlvo, query: `${c.empresaAlvo} competitors alternatives pricing` }),
        maxItems: 10,
      },
      {
        id: "empresa-buzz",
        title: "Repercussão recente nas redes",
        help: "Posts recentes em redes sociais que mencionam a empresa.",
        discoverQuery: () => "recent social media posts mentioning a company on X Twitter and LinkedIn",
        slots: (c) => ({ query: c.empresaAlvo, company: c.empresaAlvo }),
        maxItems: 20,
        sentiment: true,
      },
    ],
  },
  {
    id: "reputacao",
    title: "Reputação como empregadora",
    subtitle: "O que se fala da empresa como lugar para trabalhar: o que elogiam e do que reclamam.",
    requires: ["empresaAlvo"],
    fields: [{ key: "empresaAlvo", label: "Empresa" }],
    searches: [
      {
        id: "reputacao-avaliacoes",
        title: "Avaliações de funcionários",
        help: "Avaliações de quem trabalha ou trabalhou lá (Glassdoor, Indeed e afins).",
        discoverQuery: () => "employee reviews of a company Glassdoor Indeed",
        slots: (c) => ({ company: c.empresaAlvo, query: c.empresaAlvo, domain: c.siteEmpresaAlvo }),
        maxItems: 30,
        sentiment: true,
      },
      {
        id: "reputacao-reddit",
        title: "Conversas no Reddit e redes",
        help: "Posts e comentários recentes sobre trabalhar na empresa.",
        discoverQuery: () => "Reddit posts and comments search",
        slots: (c) => ({ query: `working at ${c.empresaAlvo}` }),
        maxItems: 30,
        sentiment: true,
      },
    ],
  },
  {
    id: "contatos",
    title: "Quem contatar",
    subtitle:
      "Recrutadores ou gestores da área na empresa, com perfil profissional público, para você abordar um a um. Sem e-mails nem telefones.",
    requires: ["empresaAlvo", "area"],
    fields: [
      { key: "empresaAlvo", label: "Empresa" },
      { key: "area", label: "Área ou cargo", placeholder: "Ex.: Recruiter, Engineering Manager" },
    ],
    searches: [
      {
        id: "contatos-pessoas",
        title: "Pessoas da área na empresa",
        help: "Perfis profissionais públicos (LinkedIn) de quem trabalha na área. No máximo 5 por busca.",
        discoverQuery: () => "search LinkedIn profiles of people working at a company by job title",
        slots: (c) => ({ company: c.empresaAlvo, title: c.area, query: `${c.area} ${c.empresaAlvo}` }),
        maxItems: 5,
        privacy: "contatos",
      },
    ],
  },
];

export function findSearch(stepId: string, searchId: string): { step: StepDef; search: SearchDef } | null {
  const step = steps.find((s) => s.id === stepId);
  const search = step?.searches.find((s) => s.id === searchId);
  return step && search ? { step, search } : null;
}

export const CONTACTS_MAX_ITEMS = 5;
