// Service worker : permet l'installation et un démarrage rapide.
// Stratégie « réseau d'abord » : on prend toujours la dernière version, la copie locale ne sert que hors connexion.
const CACHE = "mtb-v118";
const COQUILLE = ["/", "/index.html", "/app/style.css", "/manifest.webmanifest", "/icones/icone-192.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return; // l'API n'est jamais mise en cache
  e.respondWith(
    fetch(e.request)
      .then((r) => { if (r.ok) { const copie = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copie)); } return r; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match("/index.html")))
  );
});

// Notifications : demande d'ami, partie qui commence
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titre: "Monte ta boîte", texte: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titre || "Monte ta boîte", {
    body: d.texte || "", icon: "/icones/icone-192.png?v=2", badge: "/icones/icone-192.png?v=2", tag: d.tag, data: { lien: d.lien || "/" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const lien = new URL((e.notification.data && e.notification.data.lien) || "/", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => {
    const c = l.find((x) => x.url.startsWith(self.location.origin));
    if (c) return c.focus().then((w) => (w || c).navigate ? (w || c).navigate(lien) : null).catch(() => self.clients.openWindow(lien));
    return self.clients.openWindow(lien);
  }));
});
