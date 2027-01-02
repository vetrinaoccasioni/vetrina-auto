/* Titoli di coda standard — footer unico per tutte le pagine del sito.
   Sostituisce qualsiasi footer presente nella pagina e si mette SEMPRE
   in fondo, come ultima cosa. Contenuto: riga descrittiva del sito,
   pulsanti «Scrivimi via email» e «Contattami su WhatsApp», link Privacy,
   contatore visite. NIENTE striscia «La nostra rete» (regola confermata
   da Gianluca il 01/01/2027: la striscia non si usa piu'). */
(function () {
  var RIGA = "Vetrina Auto — vetrina di annunci di veicoli gestita da Gianluca Bisesi, attività &laquo;Siti Web &amp; Social Media Manager&raquo;";
  var GC = "vetrinaauto";
  function monta() {
    if (!document.body || document.getElementById("titoli-coda")) return;
    document.querySelectorAll("footer").forEach(function (f) { f.remove(); });
    var st = document.createElement("style");
    st.textContent = "#titoli-coda{background:#12263a;color:#e8f1fa;text-align:center;padding:26px 16px 30px;margin-top:34px}" +
      "#titoli-coda p{margin:0 0 10px}" +
      "#titoli-coda a{color:#ffb400}" +
      ".tc-btn{display:inline-block;border-radius:999px;padding:11px 22px;font-weight:700;text-decoration:none;margin:2px 4px}" +
      ".tc-mail{background:#f5c542;color:#20303f !important}" +
      ".tc-wa{background:#25d366;color:#06300f !important}" +
      "#tc-visite{display:inline-block;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:6px 16px;font-size:.95rem}";
    document.head.appendChild(st);
    var f = document.createElement("footer");
    f.id = "titoli-coda";
    f.innerHTML = "<p>" + RIGA + "</p>" +
      '<p><a class="tc-btn tc-mail" href="mailto:contatti@vetrina2027.it">Scrivimi via email</a>' +
      '<a class="tc-btn tc-wa" href="https://wa.me/393791607767?text=Buongiorno%2C%20vorrei%20informazioni" target="_blank" rel="noopener">Contattami su WhatsApp</a></p>' +
      '<p><a href="privacy.html">Privacy</a></p>' +
      (GC ? '<p><span id="tc-visite">\uD83D\uDC41\uFE0F Visite: <strong id="tc-visite-num">\u2026</strong></span></p>' : "");
    document.body.appendChild(f);
    if (GC) {
      var path = encodeURIComponent(location.pathname || "/");
      fetch("https://" + GC + ".goatcounter.com/counter/" + path + ".json")
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (d) {
          var n = (d && d.count) || "";
          var el = document.getElementById("tc-visite-num");
          if (el && n) el.textContent = n;
          else { var w = document.getElementById("tc-visite"); if (w) w.style.display = "none"; }
        })
        .catch(function () { var w = document.getElementById("tc-visite"); if (w) w.style.display = "none"; });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", monta);
  else monta();
})();
