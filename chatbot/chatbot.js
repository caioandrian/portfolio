/**
 * Interface do assistente do portfólio. Tudo roda no navegador:
 * nenhuma pergunta ou resposta é enviada a servidores externos.
 */
import { Assistant } from "./assistant.js";

const BASE = new URL("./", import.meta.url);
const STORE = "portfolio-chat-v1";
const GREETING =
  "Olá! Sou o assistente virtual deste portfólio. Posso ajudar você a conhecer melhor minha experiência profissional, conhecimentos técnicos e projetos. O que gostaria de saber?";
const SUGGESTIONS = [
  "Há quanto tempo atua com QA?",
  "Você tem experiência com Cypress?",
  "Já trabalhou com k6?",
  "Como utiliza IA no desenvolvimento?",
  "Quais projetos disponibilizou para a comunidade?",
  "Qual foi sua última experiência?",
  "Você tem um currículo em PDF?",
];

const assistant = new Assistant(BASE);
let ready = null;
let busy = false;
let history = load();

function load() {
  try {
    return JSON.parse(sessionStorage.getItem(STORE)) || [];
  } catch {
    return [];
  }
}
function save() {
  try {
    sessionStorage.setItem(STORE, JSON.stringify(history.slice(-40)));
  } catch {}
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// ---------- montagem ----------
const fab = el("button", "cb-fab");
fab.type = "button";
fab.setAttribute("aria-label", "Abrir assistente virtual");
fab.setAttribute("aria-expanded", "false");
fab.innerHTML =
  '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span class="cb-fab__label">Pergunte ao Caio</span>';

const panel = el("div", "cb-panel");
panel.id = "cbPanel";
panel.hidden = true;
panel.setAttribute("role", "dialog");
panel.setAttribute("aria-label", "Assistente virtual do portfólio");
fab.setAttribute("aria-controls", panel.id);

const head = el("header", "cb-head");
const titleWrap = el("div", "cb-head__title");
titleWrap.append(el("strong", null, "Assistente do portfólio"));
const status = el("span", "cb-status", "Respostas sobre minha trajetória profissional");
titleWrap.append(status);
const clearBtn = el("button", "cb-icon-btn", "Limpar");
clearBtn.type = "button";
clearBtn.setAttribute("aria-label", "Limpar conversa");
const closeBtn = el("button", "cb-icon-btn cb-close", "×");
closeBtn.type = "button";
closeBtn.setAttribute("aria-label", "Fechar assistente");
head.append(titleWrap, clearBtn, closeBtn);

const log = el("div", "cb-log");
log.setAttribute("role", "log");
log.setAttribute("aria-live", "polite");

const sugg = el("details", "cb-sugg");
sugg.append(el("summary", "cb-sugg__toggle", "Perguntas rápidas"));
const chips = el("div", "cb-sugg__list");
sugg.append(chips);
for (const s of SUGGESTIONS) {
  const b = el("button", "cb-chip", s);
  b.type = "button";
  b.addEventListener("click", () => send(s));
  b.addEventListener("click", () => (sugg.open = false));
  chips.append(b);
}

const form = el("form", "cb-form");
// textarea (e não <input>): o autofill de cartão/endereço do Chrome Android e do teclado não atua em textarea
const input = el("textarea", "cb-input");
input.rows = 1;
input.maxLength = 300;
input.name = "cb-q-" + Math.random().toString(36).slice(2, 8); // nome neutro: evita heurística de cartão
input.autocomplete = "off";
input.setAttribute("autocorrect", "off");
input.setAttribute("autocapitalize", "sentences");
input.setAttribute("spellcheck", "false");
input.setAttribute("enterkeyhint", "send");
input.setAttribute("data-form-type", "other"); // gerenciadores de senha/cartão
input.setAttribute("data-lpignore", "true");
input.setAttribute("data-1p-ignore", "true");
form.setAttribute("autocomplete", "off");
input.placeholder = "Digite sua pergunta…";
input.setAttribute("aria-label", "Sua pergunta");
const sendBtn = el("button", "cb-send", "Enviar");
sendBtn.type = "submit";
form.append(input, sendBtn);


panel.append(head, log, sugg, form);
document.body.append(fab, panel);

// ---------- renderização ----------
const AVATAR = {
  ola: new URL("images/ola-mini.png", BASE).href,
  pensando: new URL("images/pensando-mini.png", BASE).href,
  respondendo: new URL("images/respondendo-mini.png", BASE).href,
};
const THINKING = "Um momento estou recolhendo informações para responder a sua pergunta.";
const THINK_MS = 2000;

function bubble(role, text, avatar, attachment) {
  const msg = el("div", "cb-msg cb-msg--" + role);
  if (role === "bot") msg.append(el("span", "cb-msg__who", "Caio · assistente"));
  msg.append(el("p", "cb-msg__text", text));
  if (attachment) {
    const a = el("a", "cb-download", "Baixar currículo (PDF)");
    a.href = attachment;
    a.download = "Curriculo-Caio-Andrian.pdf";
    a.target = "_blank";
    a.rel = "noopener";
    msg.append(a);
  }
  let node = msg;
  if (role === "bot") {
    node = el("div", "cb-row");
    const img = el("img", "cb-avatar");
    img.src = AVATAR[avatar || "respondendo"];
    img.alt = "";
    img.width = 40;
    img.height = 40;
    node.append(img, msg);
  }
  log.append(node);
  log.scrollTop = log.scrollHeight;
  return msg;
}

function renderAll() {
  log.textContent = "";
  bubble("bot", GREETING, "ola");
  for (const m of history) bubble(m.role, m.text, "respondendo", m.attachment);
}

function thinking() {
  const msg = bubble("bot", THINKING, "pensando");
  msg.classList.add("cb-msg--thinking");
  const dots = el("span", "cb-typing");
  dots.setAttribute("aria-hidden", "true");
  dots.append(el("span"), el("span"), el("span"));
  msg.append(dots);
  return msg.parentElement;
}

async function send(text) {
  const q = String(text || "").trim();
  if (!q || busy) return;
  busy = true;
  sendBtn.disabled = true;
  input.value = "";
  history.push({ role: "user", text: q });
  bubble("user", q);
  const t = thinking();
  try {
    await Promise.all([ready, new Promise((res) => setTimeout(res, THINK_MS))]);
    const r = assistant.ask(q);
    t.remove();
    history.push({ role: "bot", text: r.answer, attachment: r.attachment || undefined });
    bubble("bot", r.answer, "respondendo", r.attachment);
  } catch (e) {
    t.remove();
    const msg = "Desculpe, tive um problema para responder agora. Tente novamente em instantes.";
    bubble("bot", msg, "respondendo").classList.add("cb-msg--error");
    console.error("[chatbot]", e);
  } finally {
    save();
    busy = false;
    sendBtn.disabled = false;
    if (!isTouch) input.focus();
  }
}

// ---------- eventos ----------
const isTouch = window.matchMedia("(pointer: coarse)").matches;
function open() {
  panel.hidden = false;
  fab.setAttribute("aria-expanded", "true");
  fab.classList.add("is-open");
  if (!ready) {
    ready = assistant.init().catch((e) => {
      bubble("bot", "Não consegui carregar minha base de conhecimento. Recarregue a página, por favor.").classList.add("cb-msg--error");
      throw e;
    });
  }
  renderAll();
}
function close(keepFocus) {
  panel.hidden = true;
  fab.setAttribute("aria-expanded", "false");
  fab.classList.remove("is-open");
  if (!keepFocus) fab.focus();
}
fab.addEventListener("click", () => (panel.hidden ? open() : close()));
closeBtn.addEventListener("click", () => close());
clearBtn.addEventListener("click", () => {
  history = [];
  save();
  renderAll();
  input.focus();
});
input.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    form.requestSubmit();
  }
});
input.addEventListener("input", () => {
  if (/[\r\n]/.test(input.value)) input.value = input.value.replace(/[\r\n]+/g, " ");
});
form.addEventListener("submit", (e) => {
  e.preventDefault();
  send(input.value);
});
panel.addEventListener("keydown", (e) => {
  if (e.key === "Escape") close();
});
// Fecha ao clicar fora do painel (o botão flutuante já alterna sozinho).
document.addEventListener("pointerdown", (e) => {
  if (panel.hidden) return;
  if (panel.contains(e.target) || fab.contains(e.target)) return;
  close(true);
});

// ---------- offline ----------
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register(new URL("../sw.js", import.meta.url)).catch((e) => console.warn("[chatbot] SW", e));
}
