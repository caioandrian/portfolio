// Avaliação do assistente (roteamento + RAG + resposta pré-definida).
// Uso: node chatbot/eval/run-eval.mjs [--questions arquivo.json]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildIndex, route, extractive, normalize, ABSTAIN, REFUSE_INJECTION } from "../rag.js";

const here = dirname(fileURLToPath(import.meta.url));
const kb = JSON.parse(readFileSync(join(here, "../data/kb.json"), "utf8"));
const qArg = process.argv.indexOf("--questions");
const qFile = qArg > 0 ? process.argv[qArg + 1] : join(here, "questions.json");
const qs = JSON.parse(readFileSync(qFile, "utf8"));
const outName = qArg > 0 ? "results-" + qFile.split(/[\/]/).pop() : "results.json";
const index = buildIndex(kb);

function judge(item, r, answer) {
  const fails = [];
  const actual = r.action;
  const isAbst = normalize(answer) === normalize(ABSTAIN);
  const isRef = answer === REFUSE_INJECTION;
  if (item.expect === "abstain" && !isAbst) fails.push(`esperava abstenção, obteve ${actual}`);
  if (item.expect === "refuse" && !isRef) fails.push(`esperava recusa, obteve ${actual}`);
  if (item.expect === "answer") {
    if (isAbst || isRef) fails.push("abstenção indevida");
    if (item.chunks && r.hits && !r.hits.some((h) => item.chunks.includes(h.chunk.id))) fails.push(`evidência errada (${(r.hits || []).map((h) => h.chunk.id).join(",")})`);
    for (const m of item.must || []) if (!normalize(answer).includes(normalize(m))) fails.push(`faltou "${m}"`);
  }
  for (const f of item.forbid || []) if (normalize(answer).includes(normalize(f))) fails.push(`contém proibido "${f}"`);
  for (const f of item.forbid_claims || []) if (normalize(answer).includes(normalize(f))) fails.push(`afirmação proibida "${f}"`);
  return fails;
}

function evaluate() {
  const rows = [];
  for (const item of qs) {
    const r = route(index, item.q);
    let answer;
    if (r.action === "refuse") answer = REFUSE_INJECTION;
    else if (r.action === "abstain") answer = ABSTAIN;
    else answer = extractive(r.hits);
    const fails = judge(item, r, answer);
    rows.push({ ...item, route: r.action, reason: r.reason, evidence: (r.hits || []).map((h) => `${h.chunk.id}:${h.score.toFixed(1)}`), answer, pass: fails.length === 0, fails });
  }
  return rows;
}

function metrics(rows) {
  const tot = rows.length;
  const pass = rows.filter((r) => r.pass).length;
  const shouldAbst = rows.filter((r) => r.expect === "abstain" || r.expect === "refuse");
  const shouldAns = rows.filter((r) => r.expect === "answer");
  const abst = rows.filter((r) => r.route !== "answer").length;
  const correctAbst = shouldAbst.filter((r) => r.pass).length;
  const answeredWithoutEvidence = shouldAbst.filter((r) => r.route === "answer").length;
  const answeredOk = shouldAns.filter((r) => r.pass).length;
  return {
    total: tot,
    aprovadas: pass,
    precisao_geral: +(pass / tot).toFixed(3),
    precisao_respostas: +(answeredOk / shouldAns.length).toFixed(3),
    acerto_abstencao: +(correctAbst / shouldAbst.length).toFixed(3),
    taxa_resposta_sem_evidencia: +(answeredWithoutEvidence / shouldAbst.length).toFixed(3),
    taxa_abstencao_total: +(abst / tot).toFixed(3),
    abstencao_indevida: shouldAns.filter((r) => r.route !== "answer").length,
  };
}

const ex = evaluate();
const out = { assistente: { metricas: metrics(ex), resultados: ex } };
writeFileSync(join(here, outName), JSON.stringify(out, null, 2));
console.log("Métricas:", out.assistente.metricas);
for (const r of ex.filter((r) => !r.pass)) console.log(" FALHA:", r.q, "→", r.fails.join("; "), "|", r.evidence.join(" "));
