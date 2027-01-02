// Service worker Vetrina — cache leggera per avvio rapido dell'app installata.
// v7: pacchetto correzioni 02/01/2027 — pagina risultati.html pubblicata, 12 categorie
// anche nel modulo, scheda Caratteristiche nel dettaglio, titoli di coda su tutte
// le pagine, testata home allargata, niente striscia «La nostra rete».
// v6: correzione pannello chat nel dettaglio (chat.js: contenitore creato
// da annunci.js, avvio robusto).
// v5: pagina risultati.html, campi veicolo nel modulo, 12 categorie, testata compatta.
// v4: chat interna tra iscritti (chat.js) al posto del modulo contatti v1.
// v3: aggiunta la pagina di dettaglio annuncio.html e le card cliccabili.
var CACHE = "vetrina-v7";
self.addEventListener("install", function (e) { self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(function (r) {
      var copia = r.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copia); });
      return r;
    }).catch(function () { return caches.match(e.request); })
  );
});
