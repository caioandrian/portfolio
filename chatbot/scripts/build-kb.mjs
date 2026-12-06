// Pipeline de preparação da base: valida context/profile-knowledge.json e publica data/kb.json com hash SHA-256.
// Uso: node chatbot/scripts/build-kb.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const kb = JSON.parse(readFileSync(join(root, "context/profile-knowledge.json"), "utf8"));

const errors = [];
const REQUIRED = ["id", "secao", "classe", "confianca", "fonte", "termos", "texto"];
const CLASSES = ["profissional", "pessoal", "estudo", "experimental", "hobby"];
// Dados que o titular decidiu não divulgar.
const FORBIDDEN = [/@[a-z0-9-]+\.[a-z]/i, /\(?\d{2}\)?\s?9?\d{4}-?\d{4}/, /\b\d{2} anos de idade\b|\b39 anos\b/i];
const ids = new Set();
for (const c of kb.chunks) {
  for (const f of REQUIRED) if (!c[f]) errors.push(`${c.id || "?"}: campo ausente ${f}`);
  if (ids.has(c.id)) errors.push(`${c.id}: id duplicado`);
  ids.add(c.id);
  if (!CLASSES.includes(c.classe)) errors.push(`${c.id}: classe inválida ${c.classe}`);
  for (const r of FORBIDDEN) if (r.test(c.texto)) errors.push(`${c.id}: contém dado pessoal proibido (${r})`);
  if (c.anexo && !existsSync(join(root, c.anexo))) errors.push(`${c.id}: anexo não encontrado ${c.anexo}`);
  if (c.texto.length > 900) errors.push(`${c.id}: texto longo demais (${c.texto.length})`);
}
if (errors.length) {
  console.error("Base inválida:\n- " + errors.join("\n- "));
  process.exit(1);
}

const out = { versao: kb.versao, resposta_padrao: kb.resposta_padrao, chunks: kb.chunks.map(({ id, secao, classe, confianca, fonte, termos, texto, anexo }) => ({ id, secao, classe, confianca, fonte, termos, texto, ...(anexo ? { anexo } : {}) })) };
const body = JSON.stringify(out);
const sha256 = createHash("sha256").update(body).digest("hex");
mkdirSync(join(root, "data"), { recursive: true });
writeFileSync(join(root, "data/kb.json"), body);
writeFileSync(join(root, "data/kb.meta.json"), JSON.stringify({ versao: kb.versao, sha256, chunks: out.chunks.length }, null, 2));
console.log(`OK: ${out.chunks.length} trechos, sha256 ${sha256.slice(0, 16)}…`);
