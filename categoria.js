// Vetrina Auto — pagina di categoria con scelta della città.
// Flusso: dalla home si tocca una categoria -> questa pagina chiede la città
// -> mostra gli annunci approvati di quella categoria in quella città.
// Dati: stessa raccolta Firestore "annunci" usata da annunci.js
// (solo annunci con sito "auto" e stato "approvato").
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, query, where, limit, getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const SITO = "auto";

// Nomi mostrati per le categorie (valori come nel modulo di pubblicazione).
const NOMI_CATEGORIE = {
  "Auto": "Auto usate",
  "Moto": "Moto e scooter",
  "Furgoni e veicoli commerciali": "Furgoni e veicoli da lavoro",
  "Camper e caravan": "Camper e caravan",
  "Ricambi e accessori": "Ricambi e accessori",
  "Auto nuove e Km 0": "Auto nuove e Km 0",
  "Elettriche e ibride": "Elettriche e ibride",
  "Auto d'epoca": "Auto d'epoca",
  "Camion e mezzi pesanti": "Camion e mezzi pesanti",
  "Mezzi agricoli": "Mezzi agricoli",
  "Rimorchi e carrelli": "Rimorchi e carrelli",
  "Altri veicoli": "Altri veicoli"
};

const parametri = new URLSearchParams(location.search);
const categoria = parametri.get("categoria") || "";
const cittaScelta = parametri.get("citta") || "";

const elCaricamento = document.getElementById("caricamento");
const elBloccoCitta = document.getElementById("blocco-citta");
const elBloccoAnnunci = document.getElementById("blocco-annunci");
const elBloccoVuoto = document.getElementById("blocco-vuoto");
const elGrigliaCitta = document.getElementById("griglia-citta");
const elGrigliaAnnunci = document.getElementById("griglia-annunci");
const elCercaCitta = document.getElementById("cerca-citta");

document.getElementById("titolo-pagina").textContent =
  "Annunci: " + (NOMI_CATEGORIE[categoria] || categoria || "tutte le categorie");
document.getElementById("crumb-categoria").textContent =
  NOMI_CATEGORIE[categoria] || categoria || "Categorie";
if (cittaScelta) {
  document.getElementById("crumb-citta").textContent =
    " › " + (cittaScelta === "italia" ? "Tutta Italia" : cittaScelta);
}
document.title = "Annunci " + (NOMI_CATEGORIE[categoria] || categoria) +
  (cittaScelta ? " a " + (cittaScelta === "italia" ? "Tutta Italia" : cittaScelta) : "") +
  " — Vetrina Auto";

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function normCitta(z) {
  return String(z || "").trim().replace(/\s+/g, " ");
}

function prezzoNum(a) {
  const n = parseFloat(String(a.prezzo || "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
  return isNaN(n) ? null : n;
}

function fotoHtml(a) {
  if (!a.foto || !a.foto.length) return "";
  let h = '<img class="foto-annuncio" src="' + a.foto[0] + '" alt="Foto annuncio">';
  if (a.foto.length > 1) {
    h += '<div class="foto-mini">';
    a.foto.slice(1).forEach((s) => { h += '<img src="' + s + '" alt="Foto annuncio">'; });
    h += "</div>";
  }
  return h;
}

function rigaTecnica(a) {
  const parti = [];
  const marcaModello = [a.marca, a.modello].filter(Boolean).join(" ").trim();
  if (marcaModello) parti.push(marcaModello);
  if (a.anno) parti.push(String(a.anno));
  if (a.chilometri) {
    const km = String(a.chilometri).replace(/[^\d]/g, "");
    parti.push(km ? Number(km).toLocaleString("it-IT") + " km" : String(a.chilometri));
  }
  if (a.alimentazione) parti.push(String(a.alimentazione).charAt(0).toUpperCase() + String(a.alimentazione).slice(1));
  if (a.cambio) parti.push(String(a.cambio).charAt(0).toUpperCase() + String(a.cambio).slice(1));
  if (a.cilindrata) parti.push(String(a.cilindrata));
  return parti.join(" · ");
}

function schedaAnnuncio(a) {
  const tecnica = rigaTecnica(a);
  const descr = String(a.descrizione || "");
  return '<a class="riquadro scheda-annuncio scheda-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '">' + fotoHtml(a) +
    "<h3>" + esc(a.titolo) + "</h3>" +
    (a.prezzo ? '<p class="prezzo">' + esc(a.prezzo) + "</p>" : "") +
    (a.zona ? '<p class="zona">' + esc(a.zona) + "</p>" : "") +
    (tecnica ? '<p class="tecnica">' + esc(tecnica) + "</p>" : "") +
    (descr ? '<p class="descrizione">' + esc(descr) + "</p>" : "") +
    "</a>";
}

function vaiACitta(citta) {
  const p = new URLSearchParams();
  p.set("categoria", categoria);
  p.set("citta", citta);
  location.href = "categoria.html?" + p.toString();
}

function mostraSceltaCitta(annunci) {
  // Raggruppa gli annunci per città (campo "zona"), senza doppioni.
  const mappa = new Map();
  annunci.forEach((a) => {
    const z = normCitta(a.zona);
    if (!z) return;
    const chiave = z.toLowerCase();
    if (!mappa.has(chiave)) mappa.set(chiave, { nome: z, quanti: 0 });
    mappa.get(chiave).quanti += 1;
  });
  const citta = Array.from(mappa.values()).sort((x, y) => x.nome.localeCompare(y.nome, "it"));

  let html = '<a class="riquadro carta-citta tutta-italia" href="#" data-citta="italia">' +
    "<h3>Tutta Italia</h3><p>Annunci in ogni città</p>" +
    '<span class="conteggio">' + annunci.length + "</span></a>";
  citta.forEach((c) => {
    html += '<a class="riquadro carta-citta" href="#" data-citta="' + esc(c.nome) + '">' +
      "<h3>" + esc(c.nome) + "</h3><p>Annunci in questa città</p>" +
      '<span class="conteggio">' + c.quanti + "</span></a>";
  });
  elGrigliaCitta.innerHTML = html;
  elGrigliaCitta.querySelectorAll("[data-citta]").forEach((carta) => {
    carta.addEventListener("click", (ev) => {
      ev.preventDefault();
      vaiACitta(carta.getAttribute("data-citta"));
    });
  });

  elCercaCitta.addEventListener("input", () => {
    const testo = elCercaCitta.value.trim().toLowerCase();
    let visibili = 0;
    elGrigliaCitta.querySelectorAll(".carta-citta").forEach((carta) => {
      const nome = (carta.getAttribute("data-citta") || "").toLowerCase();
      const mostra = !testo || nome === "italia" || nome.includes(testo);
      carta.style.display = mostra ? "" : "none";
      if (mostra) visibili += 1;
    });
    document.getElementById("citta-vuote").style.display =
      (visibili <= 1 && testo) ? "block" : "none";
  });

  elBloccoCitta.style.display = "block";
}

function mostraAnnunci(annunci) {
  const ordinamento = document.getElementById("ordina");
  function disegna() {
    const lista = annunci.slice();
    if (ordinamento.value === "prezzo-cresc" || ordinamento.value === "prezzo-desc") {
      lista.sort((x, y) => {
        const px = prezzoNum(x), py = prezzoNum(y);
        if (px === null && py === null) return 0;
        if (px === null) return 1;
        if (py === null) return -1;
        return ordinamento.value === "prezzo-cresc" ? px - py : py - px;
      });
    } else {
      lista.sort((x, y) => (((y.creato || {}).seconds) || 0) - (((x.creato || {}).seconds) || 0));
    }
    elGrigliaAnnunci.innerHTML = lista.map(schedaAnnuncio).join("");
    document.getElementById("annunci-vuoti").style.display = lista.length ? "none" : "block";
    elGrigliaAnnunci.style.display = lista.length ? "" : "none";
  }
  ordinamento.addEventListener("change", disegna);
  document.getElementById("cambia-citta").addEventListener("click", (ev) => {
    ev.preventDefault();
    const p = new URLSearchParams();
    p.set("categoria", categoria);
    location.href = "categoria.html?" + p.toString();
  });
  const linkItalia = document.getElementById("link-tutta-italia");
  if (linkItalia) linkItalia.addEventListener("click", (ev) => {
    ev.preventDefault();
    vaiACitta("italia");
  });
  elBloccoAnnunci.style.display = "block";
  disegna();
}

(async () => {
  const cfg = window.FIREBASE_CONFIG || {};
  if (!cfg.apiKey || cfg.apiKey === "DA_INSERIRE") {
    elCaricamento.style.display = "none";
    elBloccoVuoto.style.display = "block";
    return;
  }
  try {
    const app = initializeApp(cfg);
    const db = getFirestore(app);
    const q = query(collection(db, "annunci"),
      where("stato", "==", "approvato"), limit(200));
    const snap = await getDocs(q);
    let annunci = [];
    snap.forEach((d) => {
      const a = d.data();
      if (a.sito === SITO && (!categoria || a.categoria === categoria)) annunci.push(Object.assign({ id: d.id }, a));
    });
    elCaricamento.style.display = "none";
    if (!annunci.length) {
      elBloccoVuoto.style.display = "block";
      return;
    }
    if (!cittaScelta) {
      mostraSceltaCitta(annunci);
    } else if (cittaScelta === "italia") {
      mostraAnnunci(annunci);
    } else {
      const filtrati = annunci.filter(
        (a) => normCitta(a.zona).toLowerCase() === cittaScelta.toLowerCase());
      mostraAnnunci(filtrati);
    }
  } catch (e) {
    elCaricamento.style.display = "none";
    elBloccoVuoto.style.display = "block";
  }
})();
