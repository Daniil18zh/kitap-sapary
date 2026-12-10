// Сервис-воркер: делает сайт «устанавливаемым» на телефон и открывает уже виденные экраны без сети.
// Стратегия «сначала сеть»: пока интернет есть, всегда свежая версия (обновления с Render приходят сразу);
// без сети — то, что сохранилось. Запросы /api и озвучку (mp3) не кэшируем: данные должны быть живыми.
const CACHE = "kitap-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/") || url.pathname.endsWith(".mp3")) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("/")))
  );
});
