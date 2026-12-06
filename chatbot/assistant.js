/**
 * Orquestra o assistente: base de conhecimento → roteamento/RAG → resposta pré-definida.
 * As respostas são os próprios trechos do contexto, escritos em primeira pessoa e validados.
 * Nada é baixado além da base (~40 KB) e nada é enviado a servidores.
 */
import { buildIndex, route, extractive, ABSTAIN, REFUSE_INJECTION } from "./rag.js";

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class Assistant {
  constructor(base) {
    this.base = base; // URL da pasta chatbot/
    this.index = null;
  }

  async init() {
    const [body, meta] = await Promise.all([
      fetch(new URL("data/kb.json", this.base)).then((r) => r.text()),
      fetch(new URL("data/kb.meta.json", this.base)).then((r) => r.json()),
    ]);
    if ((await sha256Hex(body)) !== meta.sha256) throw new Error("Integridade da base de conhecimento não confere.");
    this.index = buildIndex(JSON.parse(body));
  }

  /** Responde a uma pergunta. Retorna { answer, mode, route, evidence }. */
  ask(question) {
    const r = route(this.index, question);
    const evidence = r.hits.map((h) => ({ id: h.chunk.id, score: +h.score.toFixed(2), fonte: h.chunk.fonte }));
    if (r.action === "refuse") return { answer: REFUSE_INJECTION, mode: "regra", route: r, evidence };
    if (r.action === "abstain") return { answer: ABSTAIN, mode: "regra", route: r, evidence };
    const anexo = r.hits[0].chunk.anexo;
    const attachment = anexo ? new URL(anexo, this.base).href : null;
    return { answer: extractive(r.hits), mode: "contexto", route: r, evidence, attachment };
  }
}
