// Service Worker: guarda o site e o assistente para funcionar offline depois da primeira visita.
const VERSION = "portfolio-v10";
const SHELL = [
  "./",
  "index.html",
  "metricas-qa.html",
  "CSS/style.css",
  "JS/main.js",
  "JS/data.json",
  "chatbot/chatbot.css",
  "chatbot/chatbot.js",
  "chatbot/assistant.js",
  "chatbot/rag.js",
  "chatbot/data/kb.json",
  "chatbot/data/kb.meta.json",
  "chatbot/images/ola-mini.png",
  "chatbot/images/pensando-mini.png",
  "chatbot/images/respondendo-mini.png",
  "chatbot/files/curriculo-caio-andrian.pdf",
];
const CDN_HOSTS = ["code.jquery.com", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("portfolio-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.startsWith("/_vercel/")) return; // analytics da Vercel: nunca cachear

  // Site e base de conhecimento: rede primeiro (conteúdo atualizado), cache como reserva offline.
  if (url.origin === location.origin) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match("index.html")))
    );
    return;
  }

  // Bibliotecas e fontes de CDN (jQuery, Google Fonts): cache primeiro.
  if (CDN_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok || res.type === "opaque") {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
  }
});
