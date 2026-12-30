/* =====================================================================
   Sahîh Mouslim — mode hors connexion
   ---------------------------------------------------------------------
   IMPORTANT : à chaque fois que tu modifies un fichier de l'application
   (hadiths.js, app.js, styles.css, index.html…), change le numéro de
   VERSION ci-dessous : mouslim-v2, mouslim-v3… C'est ce numéro qui
   déclenche la mise à jour sur les téléphones.
   ===================================================================== */
const VERSION = "mouslim-v1";

const FICHIERS = [
  "./", "./index.html", "./styles.css", "./app.js", "./icones.js", "./hadiths.js", "./manifest.webmanifest",
  "./eb-garamond-400.woff2", "./eb-garamond-400-italique.woff2", "./eb-garamond-500.woff2",
  "./cormorant-garamond-400.woff2", "./cormorant-garamond-400-italique.woff2", "./cormorant-garamond-600-italique.woff2",
  "./cinzel-400.woff2", "./amiri-400.woff2",
  "./icone-180.png", "./icone-192.png", "./icone-512.png"
];

/* installation : tout est mis en réserve, en contournant l'ancien cache du navigateur */
self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(VERSION).then(function (cache) {
      return cache.addAll(FICHIERS.map(function (f) { return new Request(f, { cache: "reload" }); }));
    })
  );
});

/* activation : on efface les anciennes versions de cette application, et seulement elles */
self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (cles) {
      return Promise.all(cles.filter(function (c) { return c.indexOf("mouslim-") === 0 && c !== VERSION; })
                             .map(function (c) { return caches.delete(c); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* lecture : la réserve d'abord (démarrage immédiat, même sans réseau), le réseau sinon ;
   ce qui vient du réseau est remis en réserve, au cas où elle aurait été vidée */
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(function (cache) {
      return cache.match(e.request, { ignoreSearch: true }).then(function (r) {
        return r || fetch(e.request).then(function (neuf) {
          if (neuf.ok && neuf.type === "basic") cache.put(e.request, neuf.clone());
          return neuf;
        });
      });
    })
  );
});

/* la page demande de passer tout de suite à la nouvelle version */
self.addEventListener("message", function (e) { if (e.data === "activer") self.skipWaiting(); });
