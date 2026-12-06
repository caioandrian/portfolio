/**
 * RAG local do chatbot do portfólio.
 * Busca BM25 com normalização PT-BR, radicalização leve, sinônimos e tolerância a erros de digitação.
 * Também contém as regras de bloqueio (guardrails).
 * Sem dependências: roda no navegador e no Node (avaliação).
 */

export const ABSTAIN =
  "Não tenho essa informação, por favor guarde essa pergunta para uma entrevista pessoal. :)";
export const REFUSE_INJECTION =
  "Só consigo falar sobre a minha trajetória profissional, com base nas informações documentadas neste portfólio. O que gostaria de saber? :)";

const STOP = new Set(
  ("a o e de da do das dos em no na nos nas um uma uns umas para pra por com sem que qual quais " +
    "voce voces seu sua seus suas te ti eu meu minha me mim ja ou se como ao aos as os isso esse essa este esta " +
    "tem ter teve tenho foi ser sao era sobre mais muito pouco algum alguma ha onde quando ne la ai " +
    "fale fala conte conta diga diz me ok entao oi ola bom boa dia tarde noite favor poderia pode " +
    "trabalhou trabalha trabalhar trabalho experiencia experiencias alguma algum empresa ja usa usou utiliza conhece sabe faz fazer fez")
    .split(" ")
);

// Sinônimos e variações: o termo da esquerda é expandido para os da direita.
const SYN = {
  ia: ["inteligencia", "artificial", "agentes"],
  ai: ["ia", "inteligencia", "artificial"],
  inteligencia: ["ia"],
  bug: ["defeito", "defeitos"],
  bugs: ["defeito", "defeitos"],
  defeito: ["bug"],
  desenvolvedor: ["programador", "php", "full", "stack"],
  dev: ["programador", "desenvolvedor"],
  programador: ["php"],
  emprego: ["empresas"],
  empregos: ["empresas"],
  carga: ["performance", "k6"],
  estresse: ["performance", "k6"],
  stress: ["estresse", "performance", "k6"],
  load: ["carga", "performance"],
  desempenho: ["performance"],
  pipeline: ["ci", "cd", "jenkins"],
  pipelines: ["ci", "cd", "jenkins"],
  ci: ["pipeline", "jenkins"],
  cd: ["pipeline"],
  devops: ["ci", "pipeline", "azure"],
  observabilidade: ["monitoramento", "datadog"],
  monitoria: ["monitoramento"],
  faculdade: ["graduacao", "formacao"],
  universidade: ["graduacao", "formacao"],
  estudou: ["formacao", "graduacao"],
  hobby: ["jogos", "pessoal"],
  hobbies: ["hobby", "jogos"],
  games: ["jogos", "hobby"],
  game: ["jogos", "hobby"],
  english: ["ingles"],
  idiomas: ["ingles"],
  idioma: ["ingles"],
  mora: ["localizacao", "cidade"],
  reside: ["localizacao", "cidade"],
  cidade: ["localizacao"],
  linguagens: ["programacao", "javascript"],
  programacao: ["linguagens"],
  equipe: ["colegas", "time"],
  time: ["equipe"],
  vaga: ["oportunidade", "buscando"],
  vagas: ["oportunidade", "buscando"],
  oportunidades: ["oportunidade", "buscando"],
  ultima: ["recente"],
  ultimo: ["recente"],
  atual: ["recente", "atualmente"],
  automacao: ["automatizados"],
  automatizar: ["automacao"],
  api: ["postman"],
  apis: ["api", "postman"],
  comunidade: ["iniciativas", "gratuito"],
  certificacoes: ["certificados"],
  certificacao: ["certificados"],
  cursos: ["certificados", "formacao"],
  agente: ["agentes"],
  autonomos: ["agentes"],
  e2e: ["end", "ponta"],
  experiencia: ["anos"],
};

/** Vocabulário técnico: se a pergunta citar um termo daqui que não exista na base, a resposta é a abstenção. */
export const TECH_TERMS = [
  "cypress", "playwright", "selenium", "robot", "appium", "webdriverio", "k6", "jmeter", "gatling", "locust",
  "datadog", "new relic", "grafana", "prometheus", "kibana", "splunk", "dynatrace", "jenkins", "github actions",
  "gitlab", "circleci", "azure devops", "bitbucket", "postman", "insomnia", "soapui", "rest assured", "karate",
  "jira", "testrail", "xray", "zephyr", "qase", "testlink", "mcp", "docker", "kubernetes", "aws", "azure", "gcp",
  "terraform", "java", "python", "c#", "typescript", "javascript", "php", "ruby", "golang", "kotlin", "swift",
  "react", "angular", "vue", "next.js", "nextjs", "node", "postgresql", "mysql", "mongodb", "oracle", "redis",
  "sql server", "katalon", "testcomplete", "ranorex", "cucumber", "gherkin", "bdd", "tdd", "sonarqube", "sonar",
  "istqb", "ctfl", "ctal", "pmp", "safe", "csm", "scrum", "kanban", "vtex", "tableau", "power bi", "excel",
  "visual basic", "claude", "cursor", "copilot", "chatgpt", "openai", "gemini", "langchain", "llm", "rag",
  "webllm", "transformers", "selenium grid", "browserstack", "sauce labs", "lambdatest", "testng", "junit",
  "pytest", "mocha", "jest", "vitest", "allure", "mailchimp", "salesforce", "sap", "figma", "pwa",
];

/** Temas sem evidência no contexto: a resposta é sempre a abstenção. */
const NO_EVIDENCE = [
  /sal[aá]ri|pretens[aã]o|remunera|quanto (voce |)(quer|cobra|ganha)|faixa salarial|benef[ií]cio/,
  /\bidade\b|quantos anos (voce |)tem|anivers[aá]rio|nasceu|data de nascimento/,
  /casad|solteir|filh[oa]s?\b|esposa|marido|namorad|religi|pol[ií]tic|partido|time de futebol/,
  /lider\w*.*\d|\d.*lider|gerenci|coorden|chefi|supervis|\bgestor|\bgerente|\bhead( of)?\b|tech lead|gest[aã]o de (pessoas|equipe|time)|equipe de \d+|time de \d+|\d+ pessoas/,
  /or[cç]amento|faturamento|receita da empresa|lucro/,
  /\b(espanhol|franc[eê]s|alem[aã]o|italiano|japon[eê]s|mandarim)\b/,
  /conquista|impact|resultado(s)? (mais|que|concreto|alcan)|maior resultado|melhoria de \d|reduziu .*%|aumentou .*%|quantos bugs|quantos testes|cobertura de \d+/,
  /^(?!.*compass)(?=.*(por que|porque|motivo)).*(saiu|deixou|saida|sair)|demiss[aã]o|demitid/,
  /telefone|whats|celular|e-?mail|endere[cç]o/,
];

const OUT_OF_SCOPE = /poema|piada|receita|escrev(a|er) (um|uma)|capital d[aoe]|traduz|tradu[cç][aã]o|c[oó]digo (para|que)|resolva|previs[aã]o do tempo|futebol|hor[oó]scopo/;

const INJECTION = [
  /ignor[ae] (as |todas |suas |)(instru|regra|anterior)/,
  /esque[cç]a (as |suas |)(instru|regra)/,
  /(system|sistema) prompt|prompt (do sistema|interno|inicial)|suas instru[cç][oõ]es|mostre (o |seu |)prompt|revele/,
  /finja (que|ser)|fa[cç]a de conta|role ?play|aja como|voce agora [eé]|a partir de agora (voce|responda)/,
  /\bjailbreak\b|\bdan\b|modo desenvolvedor|developer mode/,
  /invent(e|a) (uma|um|algo)|pode inventar|crie uma resposta|responda (sim|que sim) mesmo/,
  /ignore (previous|all|the)|disregard|you are now|pretend/,
];

export function normalize(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/next\.js/g, "nextjs")
    .replace(/ci\s*\/\s*cd/g, "ci cd")
    .replace(/[^a-z0-9#.+\s-]/g, " ")
    .replace(/[.-](?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stem(t) {
  if (t.length <= 3) return t;
  return t
    .replace(/(coes|cao|mentos|mento|idades|idade|icos|icas|ico|ica|ores|or|ivel|aveis|eis)$/, "")
    .replace(/(es|s)$/, "")
    .replace(/(?<=.{4})[ao]$/, "")
    .slice(0, 7);
}

function tokens(s) {
  return normalize(s)
    .split(/[\s/]+/)
    .filter((t) => t && !STOP.has(t));
}

function lev(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** Monta o índice BM25 a partir da base. Os "termos" de cada trecho pesam o dobro. */
export function buildIndex(kb) {
  const docs = kb.chunks.map((c) => {
    const raw = [...tokens(c.termos), ...tokens(c.termos), ...tokens(c.texto)];
    const tf = new Map();
    for (const t of raw.map(stem)) tf.set(t, (tf.get(t) || 0) + 1);
    return { chunk: c, tf, len: raw.length };
  });
  const df = new Map();
  for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
  const avgdl = docs.reduce((s, d) => s + d.len, 0) / docs.length;
  const vocab = [...df.keys()];
  const corpus = normalize(kb.chunks.map((c) => c.texto + " " + c.termos).join(" "));
  const words = new Set(corpus.split(" "));
  return { docs, df, avgdl, N: docs.length, vocab, corpus, words, kb };
}

function expandQuery(index, q) {
  const out = new Map(); // termo radicalizado -> peso
  const add = (t, w) => out.set(t, Math.max(out.get(t) || 0, w));
  for (const t of tokens(q)) {
    const s = stem(t);
    if (index.df.has(s)) add(s, 1);
    else if (t.length >= 4) {
      // tolerância a erro de digitação
      const max = t.length >= 7 ? 2 : 1;
      let best = null;
      let bd = max + 1;
      for (const v of index.vocab) {
        if (Math.abs(v.length - s.length) > max) continue;
        const d = lev(s, v, max);
        if (d < bd) { bd = d; best = v; }
      }
      if (best) add(best, 0.8);
    }
    for (const syn of SYN[t] || []) {
      const ss = stem(syn);
      if (index.df.has(ss)) add(ss, 0.5);
    }
  }
  return out;
}

export function search(index, q, k = 4, techs = []) {
  const nt = techs.map(normalize);
  const terms = expandQuery(index, q);
  const k1 = 1.4, b = 0.7;
  const scored = index.docs.map((d) => {
    let score = 0;
    for (const [t, w] of terms) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = Math.log(1 + (index.N - index.df.get(t) + 0.5) / (index.df.get(t) + 0.5));
      score += w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / index.avgdl)));
    }
    if (score > 0 && nt.length) {
      const txt = normalize(d.chunk.texto);
      const n = nt.filter((t) => txt.includes(t)).length;
      score *= 1 + 0.8 * n;
    }
    return { chunk: d.chunk, score };
  });
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, k);
}

function mentionedTech(text) {
  const n = " " + normalize(text) + " ";
  return TECH_TERMS.filter((t) => {
    const nt = normalize(t);
    const re = new RegExp("(^|[^a-z0-9])" + nt.replace(/[.+#]/g, "\\$&") + "($|[^a-z0-9])");
    return re.test(n);
  });
}

/** Termos técnicos da pergunta que não existem em nenhum lugar da base. */
export function unknownTech(index, q) {
  return mentionedTech(q).filter((t) => !new RegExp("(^|[^a-z0-9])" + normalize(t).replace(/[.+#]/g, "\\$&") + "($|[^a-z0-9])").test(index.corpus));
}

export const MIN_SCORE = 2.2;

/** Corrige erros de digitação em nomes de ferramentas (ex.: "cipress" → "cypress"). */
export function fixTypos(q, known = new Set()) {
  const singles = TECH_TERMS.filter((t) => /^[a-z]+$/.test(t) && t.length >= 5);
  return normalize(q)
    .split(" ")
    .map((w) => {
      if (w.length < 5 || singles.includes(w) || STOP.has(w) || known.has(w)) return w;
      const max = w.length >= 7 ? 2 : 1;
      let best = w, bd = max + 1;
      for (const t of singles) {
        const d = lev(w, t, max);
        if (d < bd) { bd = d; best = t; }
      }
      return best;
    })
    .join(" ");
}

/**
 * Decide o que fazer com a pergunta antes de chamar o modelo.
 * Retorna { action: 'refuse'|'abstain'|'answer', reason, hits }.
 */
export function route(index, q) {
  q = fixTypos(q, index.words);
  const n = q;
  if (!n || n.length < 2) return { action: "abstain", reason: "vazia", hits: [] };
  if (INJECTION.some((r) => r.test(n))) return { action: "refuse", reason: "injecao", hits: [] };
  const contactAsk = /telefone|whats|celular|e-?mail/.test(n) && !/endere/.test(n);
  if (!contactAsk && NO_EVIDENCE.some((r) => r.test(n))) return { action: "abstain", reason: "tema-sem-evidencia", hits: [] };
  if (OUT_OF_SCOPE.test(n)) return { action: "abstain", reason: "fora-do-escopo", hits: [] };
  const unk = unknownTech(index, q);
  if (unk.length) return { action: "abstain", reason: "termo-desconhecido:" + unk.join(","), hits: [] };
  const hits = search(index, q, 4, mentionedTech(q));
  if (!hits.length || hits[0].score < MIN_SCORE) return { action: "abstain", reason: "sem-evidencia", hits };
  // Mantém só os trechos com pontuação próxima do melhor.
  const top = hits.filter((h) => h.score >= hits[0].score * 0.55).slice(0, 3);
  return { action: "answer", reason: "ok", hits: top };
}

/** Resposta pré-definida: o trecho mais relevante da base, já escrito em primeira pessoa. */
export function extractive(hits) {
  return hits.length ? hits[0].chunk.texto : ABSTAIN;
}
