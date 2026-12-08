# Radar Remoto

Painel em Next.js e TypeScript que usa a API do [Monid](https://monid.ai) para ir do seu perfil até a pessoa certa para contatar numa vaga remota. Tudo organizado num stepper de cinco etapas:

| Etapa | O que faz |
| --- | --- |
| 1. Meu perfil | Pede seu nome e empresa atual e busca seu perfil público: histórico profissional, formação e outras redes. |
| 2. Vagas remotas | Busca vagas remotas para o seu cargo (LinkedIn e agregadores). Você escolhe uma vaga e a empresa dela segue para as próximas etapas. |
| 3. Pesquisa da empresa | Dados da empresa (porte, setor, sede), concorrentes com preços e posicionamento, e repercussão recente nas redes. Bom para preparar a entrevista. |
| 4. Reputação como empregadora | Avaliações de funcionários e conversas recentes, com um resumo do que elogiam e do que reclamam. |
| 5. Quem contatar | Recrutadores ou gestores da área na empresa, com perfil profissional público, para você abordar um a um. |

## Como o Monid é usado

O Monid é um marketplace de endpoints de dados cobrados por chamada. O app segue o fluxo da própria API:

1. **Descobrir** (`POST /v1/discover`): cada busca do stepper tem uma frase em linguagem natural, e o Monid devolve os endpoints que servem, com preço.
2. **Inspecionar** (`POST /v1/inspect`): ao escolher um endpoint, o app lê o esquema de entrada e monta um formulário já preenchido com os dados da etapa (nome, empresa, cargo, local).
3. **Executar** (`POST /v1/run`): só depois de você conferir o custo estimado e confirmar. Execuções assíncronas são acompanhadas por `GET /v1/runs/:runId`.

Como os endpoints são descobertos na hora, o app não fica preso a um provedor: se um endpoint vier vazio ou falhar, escolha outro da lista.

## Proteções de custo

- A chave fica só no servidor (rotas em `src/app/api/monid`); o navegador nunca a vê.
- Nenhuma execução acontece sem o botão de confirmação, que mostra o custo estimado.
- O preço é conferido no servidor via `/v1/inspect`, não confiado ao navegador.
- Teto por execução (`MONID_MAX_PRICE_PER_RUN_USD`) e teto diário (`MONID_DAILY_BUDGET_USD`), com registro local em `.data/ledger.json`.
- Resultados pagos ficam em cache local por `MONID_RUN_CACHE_HOURS`; repetir a mesma busca não cobra de novo.
- Buscas e detalhes de endpoints também ficam em cache (`MONID_CATALOG_CACHE_HOURS`).
- `MONID_ALLOW_RUNS=false` desliga todas as execuções pagas.

## Cuidados com dados de terceiros

Na etapa **Quem contatar**:

- no máximo 5 perfis por busca;
- endpoints de "achar e-mail" ou telefone são escondidos e bloqueados no servidor;
- e-mails, telefones e endereços são removidos da resposta antes de chegar à tela;
- nada é gravado em cache no disco.

A ideia é abordar pessoas uma a uma pelo perfil profissional público, não montar listas para envio em massa.

## Como rodar

Requisitos: Node.js 20 ou mais novo.

```bash
npm install
cp .env.example .env
```

Abra o `.env` e coloque sua chave em `MONID_API_KEY` (crie uma em https://app.monid.ai/access/api-keys). Depois:

```bash
npm run dev
```

Acesse http://localhost:3000. A barra do topo mostra o saldo da carteira do Monid e quanto você já gastou hoje.

Outros comandos: `npm run build`, `npm start` e `npm run lint`.

## Estrutura

```
src/
  app/
    page.tsx                  stepper
    api/monid/                rotas do servidor (discover, inspect, run, runs/[runId], status)
  components/                 Stepper, SearchCard, SchemaForm, ResultsView, SentimentPanel, StatusBar
  lib/
    flows.ts                  etapas e buscas do stepper (edite aqui para mudar as buscas)
    monid/client.ts           cliente da API do Monid (só servidor)
    prefill.ts                preenche a entrada do endpoint a partir do esquema
    pricing.ts                estimativa de custo
    store.ts                  cache e registro de gastos em .data/
    sentiment.ts              resumo local de elogios e reclamações
    output.ts                 transforma a saída em tabela e limpa dados de contato
```

### Adicionando uma busca

Em `src/lib/flows.ts`, acrescente um item em `searches` de uma etapa com:

- `discoverQuery`: a frase que vai para `/v1/discover`;
- `slots`: quais dados da etapa entram como consulta, empresa, domínio, pessoa, cargo e local;
- `maxItems`: quantos itens pedir por padrão;
- opcionalmente `sentiment`, `pickCompany` ou `privacy: "contatos"`.

## Limites conhecidos

- O resumo de elogios e reclamações usa um léxico simples em português e inglês, sem IA. Serve para orientar a leitura.
- O formato da saída varia por endpoint; o app procura a maior lista de objetos e mostra as colunas mais úteis. O JSON completo fica disponível para download.
- A documentação do Monid não diz se `/v1/discover` e `/v1/inspect` são cobrados; por isso os dois ficam em cache.
