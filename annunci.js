// Annunci degli utenti registrati di Vetrina Auto
// (Firebase Firestore, raccolta condivisa "annunci").
// - Ogni annuncio di questo sito porta il campo sito: "auto", così non si
//   mescola con gli annunci degli altri siti.
// - Solo gli utenti registrati possono pubblicare: il modulo (pubblica.html)
//   è visibile solo dopo l'accesso; gli annunci entrano con stato "attesa"
//   e vanno online solo dopo l'approvazione del gestore.
// - Home: sezione "Annunci" con gli ultimi annunci approvati di questo
//   sito. Il pannello filtri NON filtra sul posto: al clic su "Cerca
//   annunci" si apre la pagina dedicata risultati.html, che riceve i
//   filtri in query string e mostra solo gli annunci corrispondenti
//   (stessi criteri di prima: i filtri escludono solo gli annunci che
//   hanno il dato diverso; un annuncio senza quel dato resta visibile).
// - Il modulo di pubblicazione raccoglie anche marca, modello, anno,
//   cilindrata, alimentazione, cambio e chilometri (facoltativi).
// - Pagina account.html: elenco "I miei annunci" di questo sito con lo stato.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, doc, getDoc, query, where, limit,
  getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const SITO = "auto";

const cfg = window.FIREBASE_CONFIG || {};
if (cfg.apiKey && cfg.apiKey !== "DA_INSERIRE") {
  const app = initializeApp(cfg);
  const auth = getAuth(app);
  const db = getFirestore(app);

  function ordina(lista){return lista.sort(function(x,y){return (((y.creato||{}).seconds)||0)-(((x.creato||{}).seconds)||0);});}
  function esc(s) {
    return String(s ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  // Nome visualizzato del venditore (per la chat): si ricava dalla parte
  // iniziale della sua email, senza mai mostrare l'indirizzo in pagina.
  function nomeVenditore(a) {
    const p = String((a && a.email) || "").split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!p) return "Utente";
    return p.charAt(0).toUpperCase() + p.slice(1);
  }

  function fotoHtml(a) {
    if (!a.foto || !a.foto.length) return "";
    let h = '<img class="foto-annuncio" src="' + a.foto[0] + '" alt="Foto annuncio">';
    if (a.foto.length > 1) {
      h += '<div class="foto-mini">';
      a.foto.slice(1).forEach(s => { h += '<img src="' + s + '" alt="Foto annuncio">'; });
      h += "</div>";
    }
    return h;
  }

  // --- Home: vetrina annunci approvati di questo sito, con ricerca e filtri ---
  const vetrina = document.getElementById("vetrina-annunci");
  if (vetrina) {
    const filtro = document.getElementById("filtro-categoria");
    let annunci = [];
    const segnapostoHtml = vetrina.innerHTML;

    function prezzoNum(a) {
      const t = String(a.prezzo || "").replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".");
      const n = parseFloat(t);
      return isNaN(n) ? null : n;
    }

    function dettagliHtml(a) {
      const parti = [];
      const mm = [a.marca, a.modello].filter(Boolean).join(" ");
      if (mm) parti.push(mm);
      if (a.anno != null && a.anno !== "") parti.push(String(a.anno));
      if (a.chilometri != null && a.chilometri !== "") parti.push(Number(a.chilometri).toLocaleString("it-IT") + " km");
      if (a.cilindrata != null && a.cilindrata !== "") parti.push(Number(a.cilindrata).toLocaleString("it-IT") + " cc");
      if (a.alimentazione) parti.push(a.alimentazione.charAt(0).toUpperCase() + a.alimentazione.slice(1));
      if (a.cambio) parti.push(a.cambio.charAt(0).toUpperCase() + a.cambio.slice(1));
      if (!parti.length) return "";
      return '<p class="dettagli-annuncio">' + parti.map(esc).join(" · ") + "</p>";
    }


    const PROVINCE = ["Agrigento", "Alessandria", "Ancona", "Aosta", "Arezzo", "Ascoli Piceno", "Asti", "Avellino", "Bari", "Barletta-Andria-Trani", "Belluno", "Benevento", "Bergamo", "Biella", "Bologna", "Bolzano", "Brescia", "Brindisi", "Cagliari", "Caltanissetta", "Campobasso", "Caserta", "Catania", "Catanzaro", "Chieti", "Como", "Cosenza", "Cremona", "Crotone", "Cuneo", "Enna", "Fermo", "Ferrara", "Firenze", "Foggia", "Forlì-Cesena", "Frosinone", "Genova", "Gorizia", "Grosseto", "Imperia", "Isernia", "La Spezia", "L'Aquila", "Latina", "Lecce", "Lecco", "Livorno", "Lodi", "Lucca", "Macerata", "Mantova", "Massa-Carrara", "Matera", "Messina", "Milano", "Modena", "Monza e della Brianza", "Napoli", "Novara", "Nuoro", "Oristano", "Padova", "Palermo", "Parma", "Pavia", "Perugia", "Pesaro e Urbino", "Pescara", "Piacenza", "Pisa", "Pistoia", "Pordenone", "Potenza", "Prato", "Ragusa", "Ravenna", "Reggio Calabria", "Reggio Emilia", "Rieti", "Rimini", "Roma", "Rovigo", "Salerno", "Sassari", "Savona", "Siena", "Siracusa", "Sondrio", "Sud Sardegna", "Taranto", "Teramo", "Terni", "Torino", "Trapani", "Trento", "Treviso", "Trieste", "Udine", "Varese", "Venezia", "Verbano-Cusio-Ossola", "Vercelli", "Verona", "Vibo Valentia", "Vicenza", "Viterbo"];
    function normA(s2) { return String(s2 || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    function provinciaDi(a) {
      if (a.provincia) return a.provincia;
      const z = normA(a.zona);
      for (const p of PROVINCE) { if (z && z.includes(normA(p))) return p; }
      return "";
    }

    function mostra() {
      const scelta = filtro ? filtro.value : "";
      const val = (id) => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : "";
      };
      const num = (id) => {
        const v = val(id);
        return v === "" ? null : Number(v);
      };
      const ricerca = val("ricerca-annunci").toLowerCase();
      const fMarca = val("filtro-marca").toLowerCase();
      const fModello = val("filtro-modello").toLowerCase();
      const fAnnoDa = num("filtro-anno-da");
      const fAnnoA = num("filtro-anno-a");
      const fCil = num("filtro-cilindrata");
      const fAlim = val("filtro-alimentazione");
      const fCambio = val("filtro-cambio");
      const fKm = num("filtro-km");
      const fPrezzoMin = num("filtro-prezzo-min");
      const fPrezzoMax = num("filtro-prezzo-max");
      const fCitta = val("filtro-citta").toLowerCase();
      const fProv = val("filtro-provincia");
      const fData = num("filtro-data");
      const fOrdina = val("filtro-ordina");
      const fFoto = (document.getElementById("filtro-foto") || {}).checked;
      const filtriAttivi = scelta || ricerca || fMarca || fModello || fAnnoDa !== null || fAnnoA !== null || fCil !== null || fAlim || fCambio || fKm !== null || fPrezzoMin !== null || fPrezzoMax !== null || fCitta || fProv || fData !== null || fFoto;

      const daMostrare = annunci.filter((a) => {
        const cat = a.categoria === "Altro" ? "Altri veicoli" : a.categoria;
        if (scelta && cat !== scelta) return false;
        if (ricerca) {
          const testo = [a.titolo, a.descrizione, a.zona, a.marca, a.modello, a.categoria].join(" ").toLowerCase();
          if (!testo.includes(ricerca)) return false;
        }
        if (fMarca && a.marca && !String(a.marca).toLowerCase().includes(fMarca)) return false;
        if (fModello && a.modello && !String(a.modello).toLowerCase().includes(fModello)) return false;
        if (fAnnoDa !== null && a.anno != null && Number(a.anno) < fAnnoDa) return false;
        if (fAnnoA !== null && a.anno != null && Number(a.anno) > fAnnoA) return false;
        if (fCil !== null && a.cilindrata != null && Number(a.cilindrata) > fCil) return false;
        if (fAlim && a.alimentazione && a.alimentazione !== fAlim) return false;
        if (fCambio && a.cambio && a.cambio !== fCambio) return false;
        if (fKm !== null && a.chilometri != null && Number(a.chilometri) > fKm) return false;
        const p = prezzoNum(a);
        if (fPrezzoMin !== null && p !== null && p < fPrezzoMin) return false;
        if (fPrezzoMax !== null && p !== null && p > fPrezzoMax) return false;
        if (fCitta && a.zona && !String(a.zona).toLowerCase().includes(fCitta)) return false;
        if (fProv && provinciaDi(a) !== fProv) return false;
        if (fData !== null) { const c = ((a.creato || {}).seconds) || 0; if (!c || c < Date.now() / 1000 - fData * 86400) return false; }
        if (fFoto && !(a.foto && a.foto.length)) return false;
        return true;
      });
      let daOrdinare = daMostrare;
      if (fOrdina === "prezzo-su" || fOrdina === "prezzo-giu") {
        const dir = fOrdina === "prezzo-su" ? 1 : -1;
        daOrdinare = daMostrare.slice().sort((x, y) => {
          const nx = prezzoNum(x), ny = prezzoNum(y);
          if (nx === null && ny === null) return 0;
          if (nx === null) return 1;
          if (ny === null) return -1;
          return (nx - ny) * dir;
        });
      }
      const contA = document.getElementById("filtri-conteggio");
      if (contA) contA.textContent = annunci.length ? (daOrdinare.length + (daOrdinare.length === 1 ? " annuncio trovato" : " annunci trovati")) : "";

      if (!daMostrare.length) {
        if (!annunci.length && !filtriAttivi) { vetrina.innerHTML = segnapostoHtml; return; }
        vetrina.innerHTML = '<p style="text-align:center;color:#666">Nessun annuncio corrisponde ai criteri di ricerca.</p>';
        return;
      }
      let html = '<div class="gann-grid">';
      daOrdinare.forEach((a) => {
        const cat = a.categoria === "Altro" ? "Altri veicoli" : a.categoria;
        html += '<a class="gann-card gann-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '">' + fotoHtml(a) + '<div class="gann-body"><h3>' + esc(a.titolo) + '</h3>' +
          '<div class="gann-spec">' + dettagliHtml(a) + '</div>' +
          '<p class="gann-prezzo"><strong>' + esc(a.prezzo) + '</strong> · ' +
          esc(a.zona) + '</p><p><span class="etichetta-categoria">' +
          esc(cat) + '</span></p></div></a>';
      });
      vetrina.innerHTML = html + "</div>";
    }

    (async () => {
      try {
        const q = query(collection(db, "annunci"),
          where("stato", "==", "approvato"), limit(60));
        const snap = await getDocs(q);
        snap.forEach((d) => {
          const a = d.data();
          if (a.sito === SITO) annunci.push(Object.assign({ id: d.id }, a));
        });
        ordina(annunci);
        mostra();
      } catch (e) {
        // Se il caricamento non riesce resta il segnaposto iniziale.
      }
    })();

    const controlliRicerca = ["ricerca-annunci", "filtro-categoria", "filtro-marca", "filtro-modello", "filtro-anno-da", "filtro-anno-a", "filtro-cilindrata", "filtro-alimentazione", "filtro-cambio", "filtro-km", "filtro-prezzo-min", "filtro-prezzo-max", "filtro-citta", "filtro-provincia", "filtro-data", "filtro-ordina", "filtro-foto"];
    const azzera = document.getElementById("filtri-azzera");
    const btnCerca = document.getElementById("filtri-cerca");
    // Ricerca (01/01/2027): non filtra piu' sul posto, apre risultati.html.
    if (btnCerca) btnCerca.addEventListener("click", () => {
      const par = new URLSearchParams();
      const metti = (nome, id) => {
        const el = document.getElementById(id);
        if (!el) return;
        const v = el.type === "checkbox" ? (el.checked ? "1" : "") : el.value.trim();
        if (v) par.set(nome, v);
      };
      metti("q", "ricerca-annunci");
      metti("categoria", "filtro-categoria");
      metti("marca", "filtro-marca");
      metti("modello", "filtro-modello");
      metti("annoDa", "filtro-anno-da");
      metti("annoA", "filtro-anno-a");
      metti("cilindrata", "filtro-cilindrata");
      metti("alimentazione", "filtro-alimentazione");
      metti("cambio", "filtro-cambio");
      metti("km", "filtro-km");
      metti("prezzoMin", "filtro-prezzo-min");
      metti("prezzoMax", "filtro-prezzo-max");
      metti("citta", "filtro-citta");
      metti("provincia", "filtro-provincia");
      metti("data", "filtro-data");
      metti("ordina", "filtro-ordina");
      metti("foto", "filtro-foto");
      location.href = "risultati.html" + (par.toString() ? "?" + par.toString() : "");
    });
    if (azzera) azzera.addEventListener("click", () => {
      controlliRicerca.forEach((id) => {
        const el = document.getElementById(id);
        if (el) { if (el.type === "checkbox") el.checked = false; else el.value = ""; }
      });
      const orA = document.getElementById("filtro-ordina"); if (orA) orA.value = "recenti";
      mostra();
    });
  }


  // --- Pagina risultati: annunci filtrati dai parametri in query string ---
  const risultati = document.getElementById("risultati-annunci");
  if (risultati) {
    const par = new URLSearchParams(location.search);
    const txt = (n) => (par.get(n) || "").trim();
    const num = (n) => { const v = txt(n); return v === "" ? null : Number(v); };

    function prezzoNumR(a) {
      const t = String(a.prezzo || "").replace(/[^\d.,]/g, "").replace(/\./g, "").replace(",", ".");
      const n = parseFloat(t);
      return isNaN(n) ? null : n;
    }
    function dettagliHtmlR(a) {
      const parti = [];
      const mm = [a.marca, a.modello].filter(Boolean).join(" ");
      if (mm) parti.push(mm);
      if (a.anno != null && a.anno !== "") parti.push(String(a.anno));
      if (a.chilometri != null && a.chilometri !== "") parti.push(Number(a.chilometri).toLocaleString("it-IT") + " km");
      if (a.cilindrata != null && a.cilindrata !== "") parti.push(Number(a.cilindrata).toLocaleString("it-IT") + " cc");
      if (a.alimentazione) parti.push(a.alimentazione.charAt(0).toUpperCase() + a.alimentazione.slice(1));
      if (a.cambio) parti.push(a.cambio.charAt(0).toUpperCase() + a.cambio.slice(1));
      if (!parti.length) return "";
      return '<p class="dettagli-annuncio">' + parti.map(esc).join(" · ") + "</p>";
    }
    const PROVINCE_R = ["Agrigento", "Alessandria", "Ancona", "Aosta", "Arezzo", "Ascoli Piceno", "Asti", "Avellino", "Bari", "Barletta-Andria-Trani", "Belluno", "Benevento", "Bergamo", "Biella", "Bologna", "Bolzano", "Brescia", "Brindisi", "Cagliari", "Caltanissetta", "Campobasso", "Caserta", "Catania", "Catanzaro", "Chieti", "Como", "Cosenza", "Cremona", "Crotone", "Cuneo", "Enna", "Fermo", "Ferrara", "Firenze", "Foggia", "Forlì-Cesena", "Frosinone", "Genova", "Gorizia", "Grosseto", "Imperia", "Isernia", "La Spezia", "L'Aquila", "Latina", "Lecce", "Lecco", "Livorno", "Lodi", "Lucca", "Macerata", "Mantova", "Massa-Carrara", "Matera", "Messina", "Milano", "Modena", "Monza e della Brianza", "Napoli", "Novara", "Nuoro", "Oristano", "Padova", "Palermo", "Parma", "Pavia", "Perugia", "Pesaro e Urbino", "Pescara", "Piacenza", "Pisa", "Pistoia", "Pordenone", "Potenza", "Prato", "Ragusa", "Ravenna", "Reggio Calabria", "Reggio Emilia", "Rieti", "Rimini", "Roma", "Rovigo", "Salerno", "Sassari", "Savona", "Siena", "Siracusa", "Sondrio", "Sud Sardegna", "Taranto", "Teramo", "Terni", "Torino", "Trapani", "Trento", "Treviso", "Trieste", "Udine", "Varese", "Venezia", "Verbano-Cusio-Ossola", "Vercelli", "Verona", "Vibo Valentia", "Vicenza", "Viterbo"];
    function normAR(s2) { return String(s2 || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
    function provinciaDiR(a) {
      if (a.provincia) return a.provincia;
      const z = normAR(a.zona);
      for (const pr of PROVINCE_R) { if (z && z.includes(normAR(pr))) return pr; }
      return "";
    }

    (async () => {
      try {
        const q = query(collection(db, "annunci"),
          where("stato", "==", "approvato"), limit(200));
        const snap = await getDocs(q);
        let annunci = [];
        snap.forEach((d) => {
          const a = d.data();
          if (a.sito === SITO) annunci.push(Object.assign({ id: d.id }, a));
        });
        ordina(annunci);
        const scelta = txt("categoria");
        const ricerca = txt("q").toLowerCase();
        const fMarca = txt("marca").toLowerCase();
        const fModello = txt("modello").toLowerCase();
        const fAnnoDa = num("annoDa");
        const fAnnoA = num("annoA");
        const fCil = num("cilindrata");
        const fAlim = txt("alimentazione");
        const fCambio = txt("cambio");
        const fKm = num("km");
        const fPrezzoMin = num("prezzoMin");
        const fPrezzoMax = num("prezzoMax");
        const fCitta = txt("citta").toLowerCase();
        const fProv = txt("provincia");
        const fData = num("data");
        const fOrdina = txt("ordina");
        const fFoto = txt("foto") === "1";
        const trovati = annunci.filter((a) => {
          const cat = a.categoria === "Altro" ? "Altri veicoli" : a.categoria;
          if (scelta && cat !== scelta) return false;
          if (ricerca) {
            const testo = [a.titolo, a.descrizione, a.zona, a.marca, a.modello, a.categoria].join(" ").toLowerCase();
            if (!testo.includes(ricerca)) return false;
          }
          if (fMarca && a.marca && !String(a.marca).toLowerCase().includes(fMarca)) return false;
          if (fModello && a.modello && !String(a.modello).toLowerCase().includes(fModello)) return false;
          if (fAnnoDa !== null && a.anno != null && Number(a.anno) < fAnnoDa) return false;
          if (fAnnoA !== null && a.anno != null && Number(a.anno) > fAnnoA) return false;
          if (fCil !== null && a.cilindrata != null && Number(a.cilindrata) > fCil) return false;
          if (fAlim && a.alimentazione && a.alimentazione !== fAlim) return false;
          if (fCambio && a.cambio && a.cambio !== fCambio) return false;
          if (fKm !== null && a.chilometri != null && Number(a.chilometri) > fKm) return false;
          const pr = prezzoNumR(a);
          if (fPrezzoMin !== null && pr !== null && pr < fPrezzoMin) return false;
          if (fPrezzoMax !== null && pr !== null && pr > fPrezzoMax) return false;
          if (fCitta && a.zona && !String(a.zona).toLowerCase().includes(fCitta)) return false;
          if (fProv && provinciaDiR(a) !== fProv) return false;
          if (fData !== null) { const c = ((a.creato || {}).seconds) || 0; if (!c || c < Date.now() / 1000 - fData * 86400) return false; }
          if (fFoto && !(a.foto && a.foto.length)) return false;
          return true;
        });
        let ordinati = trovati;
        if (fOrdina === "prezzo-su" || fOrdina === "prezzo-giu") {
          const dir = fOrdina === "prezzo-su" ? 1 : -1;
          ordinati = trovati.slice().sort((x, y) => {
            const nx = prezzoNumR(x), ny = prezzoNumR(y);
            if (nx === null && ny === null) return 0;
            if (nx === null) return 1;
            if (ny === null) return -1;
            return (nx - ny) * dir;
          });
        }
        const riep = document.getElementById("risultati-riepilogo");
        if (riep) {
          const parti = [];
          if (scelta) parti.push("categoria: " + scelta);
          if (ricerca) parti.push("\u00ab" + ricerca + "\u00bb");
          if (fMarca) parti.push("marca: " + fMarca);
          if (fModello) parti.push("modello: " + fModello);
          if (fAnnoDa !== null || fAnnoA !== null) parti.push("anno: " + (fAnnoDa !== null ? fAnnoDa : "\u2026") + "–" + (fAnnoA !== null ? fAnnoA : "\u2026"));
          if (fCil !== null) parti.push("cilindrata max: " + fCil + " cc");
          if (fAlim) parti.push("alimentazione: " + fAlim);
          if (fCambio) parti.push("cambio: " + fCambio);
          if (fKm !== null) parti.push("km max: " + Number(fKm).toLocaleString("it-IT"));
          if (fPrezzoMin !== null || fPrezzoMax !== null) parti.push("prezzo: " + (fPrezzoMin !== null ? fPrezzoMin + " \u20ac" : "\u2026") + " – " + (fPrezzoMax !== null ? fPrezzoMax + " \u20ac" : "\u2026"));
          if (fCitta) parti.push("città: " + fCitta);
          if (fProv) parti.push("provincia: " + fProv);
          if (fFoto) parti.push("solo con foto");
          riep.innerHTML = "<strong>" + ordinati.length + (ordinati.length === 1 ? " annuncio trovato" : " annunci trovati") + "</strong>" +
            (parti.length ? " per " + parti.map(esc).join(" · ") : " (nessun filtro: tutti gli annunci della vetrina)") +
            '. <a href="index.html">Modifica la ricerca</a>';
        }
        if (!ordinati.length) {
          risultati.innerHTML = '<p style="text-align:center;color:#666">Nessun annuncio corrisponde ai criteri di ricerca. <a href="index.html">Prova con filtri diversi</a>.</p>';
          return;
        }
        let html = '<div class="gann-grid">';
        ordinati.forEach((a) => {
          const cat = a.categoria === "Altro" ? "Altri veicoli" : a.categoria;
          html += '<a class="gann-card gann-link" href="annuncio.html?id=' + encodeURIComponent(a.id || "") + '">' + fotoHtml(a) + '<div class="gann-body"><h3>' + esc(a.titolo) + '</h3>' +
            '<div class="gann-spec">' + dettagliHtmlR(a) + '</div>' +
            '<p class="gann-prezzo"><strong>' + esc(a.prezzo) + '</strong> · ' +
            esc(a.zona) + '</p><p><span class="etichetta-categoria">' +
            esc(cat) + '</span></p></div></a>';
        });
        risultati.innerHTML = html + "</div>";
      } catch (e) {
        risultati.innerHTML = '<p style="text-align:center;color:#666">Impossibile caricare i risultati al momento: riprova tra poco.</p>';
      }
    })();
  }

  // --- Pagina annuncio: dettaglio del singolo annuncio (annuncio.html?id=...) ---
  const dettaglio = document.getElementById("dettaglio-annuncio");
  if (dettaglio) {
    const idAnnuncio = new URLSearchParams(location.search).get("id") || "";
    (async () => {
      try {
        if (!idAnnuncio) throw new Error("senza-id");
        const snap = await getDoc(doc(db, "annunci", idAnnuncio));
        if (!snap.exists()) throw new Error("non-trovato");
        const a = snap.data();
        if (a.sito !== SITO || a.stato !== "approvato") throw new Error("non-disponibile");
        document.title = (a.titolo || "Annuncio") + " — Vetrina Auto";
        let html = "";
        if (a.foto && a.foto.length) {
          html += '<div class="dett-foto"><img id="dett-foto-grande" src="' + esc(a.foto[0]) + '" alt="Foto annuncio">';
          if (a.foto.length > 1) {
            html += '<div class="dett-mini">';
            a.foto.forEach((s) => { html += '<img src="' + esc(s) + '" alt="Foto annuncio" data-foto="' + esc(s) + '">'; });
            html += "</div>";
          }
          html += "</div>";
        }
        html += "<h1>" + esc(a.titolo) + "</h1>";
        if (a.prezzo) html += '<p class="dett-prezzo">' + esc(a.prezzo) + "</p>";
        const cat = a.categoria === "Altro" ? "Altri veicoli" : a.categoria;
        const meta = [cat, a.zona, a.provincia].filter(Boolean).map(esc).join(" · ");
        if (meta) html += '<p class="dett-meta">' + meta + "</p>";
        // Scheda caratteristiche: solo i campi veicolo compilati.
        const righe = [];
        if (a.marca) righe.push(["Marca", a.marca]);
        if (a.modello) righe.push(["Modello", a.modello]);
        if (a.anno != null && a.anno !== "") righe.push(["Anno", String(a.anno)]);
        if (a.cilindrata != null && a.cilindrata !== "") righe.push(["Cilindrata", Number(a.cilindrata).toLocaleString("it-IT") + " cc"]);
        if (a.alimentazione) righe.push(["Alimentazione", a.alimentazione.charAt(0).toUpperCase() + a.alimentazione.slice(1)]);
        if (a.cambio) righe.push(["Cambio", a.cambio.charAt(0).toUpperCase() + a.cambio.slice(1)]);
        if (a.chilometri != null && a.chilometri !== "") righe.push(["Chilometri", Number(a.chilometri).toLocaleString("it-IT") + " km"]);
        if (righe.length) {
          html += '<h2>Caratteristiche</h2><dl class="dett-scheda">';
          righe.forEach((r) => { html += "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; });
          html += "</dl>";
        }
        if (a.creato && a.creato.seconds) {
          html += '<p class="dett-meta">Pubblicato il ' +
            new Date(a.creato.seconds * 1000).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) + "</p>";
        }
        if (a.descrizione) html += '<h2>Descrizione</h2><p class="dett-descrizione">' + esc(a.descrizione) + "</p>";
        html += '<div class="dett-contatti"><h2>Ti interessa questo veicolo?</h2>' +
          "<p>Premi il bottone CONTATTA IL VENDITORE qui sotto e scrivi direttamente a chi ha pubblicato l'annuncio nella chat interna della vetrina, riservata agli iscritti: vedete solo il nome dell'account, senza esporre indirizzi email e numeri di telefono. Trattativa e passaggio li gestite poi direttamente voi.</p>" +
          '<p><a class="pulsante" href="pubblica.html">Come funzionano gli annunci</a></p></div>';
        html += '<div id="chat-vetrina"></div>';
        html += '<p class="dett-torna"><a href="categoria.html">&larr; Vedi gli altri annunci per categoria</a> · <a href="index.html">Torna alla home</a></p>';
        dettaglio.innerHTML = html;
        const grande = document.getElementById("dett-foto-grande");
        if (grande) dettaglio.querySelectorAll("[data-foto]").forEach((mini) => {
          mini.addEventListener("click", () => { grande.src = mini.getAttribute("data-foto"); });
        });
        // Chat interna (chat.js): passa i dati dell'annuncio senza email.
        window.__annuncioPronto = {
          annuncioId: snap.id,
          titolo: a.titolo || "",
          venditoreUid: a.uid || "",
          venditoreNome: nomeVenditore(a)
        };
        document.dispatchEvent(new CustomEvent("annuncio-pronto", { detail: window.__annuncioPronto }));
      } catch (e) {
        dettaglio.innerHTML = '<div class="segnaposto"><p><strong>Annuncio non disponibile.</strong></p>' +
          '<p>Questo annuncio potrebbe essere stato venduto, rimosso o non è ancora stato approvato. ' +
          '<a href="categoria.html">Guarda gli altri annunci</a>.</p></div>';
      }
    })();
  }

  // --- Account: i miei annunci su questo sito ---
  const miei = document.getElementById("miei-annunci");
  if (miei) {
    onAuthStateChanged(auth, async (u) => {
      if (!u) { miei.innerHTML = ""; return; }
      try {
        const q = query(collection(db, "annunci"),
          where("uid", "==", u.uid));
        const snap = await getDocs(q);
        const mieiAnnunci = [];
        snap.forEach((d) => {
          const a = d.data();
          if (a.sito === SITO) mieiAnnunci.push(Object.assign({ id: d.id }, a));
        });
        ordina(mieiAnnunci);
        if (!mieiAnnunci.length) {
          miei.innerHTML = "<p>Non hai ancora inviato annunci su Vetrina Auto. <a href=\"pubblica.html\">Pubblica il primo</a>.</p>";
          return;
        }
        let html = "<ul class='elenco'>";
        mieiAnnunci.forEach((a) => {
          const stato = a.stato === "approvato" ? "Pubblicato"
            : a.stato === "attesa" ? "In attesa di approvazione" : a.stato;
          const titolo = a.stato === "approvato" && a.id
            ? '<a href="annuncio.html?id=' + encodeURIComponent(a.id) + '"><strong>' + esc(a.titolo) + "</strong></a>"
            : "<strong>" + esc(a.titolo) + "</strong>";
          html += "<li>" + titolo + " (" +
            esc(a.categoria) + ") – " + esc(stato) + "</li>";
        });
        miei.innerHTML = html + "</ul>";
      } catch (e) {
        miei.innerHTML = "<p>Impossibile caricare i tuoi annunci al momento.</p>";
      }
    });
  }

  // --- Pubblica: modulo riservato agli utenti registrati ---
  const form = document.getElementById("form-annuncio");
  if (form) {
    const avviso = document.getElementById("avviso-login");
    const avvisoOriginale = avviso ? avviso.innerHTML : "";
    onAuthStateChanged(auth, (u) => {
      if (u && u.emailVerified) {
        form.style.display = "block";
        if (avviso) avviso.style.display = "none";
      } else if (u) {
        form.style.display = "block";
        if (avviso) {
          avviso.style.display = "block";
          avviso.innerHTML = "<strong>Email da verificare.</strong> Per pubblicare devi prima verificare il tuo indirizzo: apri l'email di verifica che ti abbiamo inviato e clicca il link, poi ricarica questa pagina." +
            '<button type="button" id="btn-reinvia-verifica2" class="pulsante">Reinvia email di verifica</button> <a href="account.html" class="pulsante">Registrati</a>';
          const b = document.getElementById("btn-reinvia-verifica2");
          if (b) b.addEventListener("click", async () => {
            try {
              const { sendEmailVerification } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js");
              await sendEmailVerification(auth.currentUser);
              b.textContent = "Email inviata: controlla la casella";
            } catch (e) { b.textContent = "Invio non riuscito: riprova tra poco"; }
          });
        }
      } else {
        form.style.display = "block";
        if (avviso) { avviso.style.display = "none"; }
      }
    });
    // --- Foto dell'annuncio: massimo 5, compresse e salvate nell'annuncio ---
    const inputFoto = document.getElementById("an-foto");
    let fotoPronte = [];
    function comprimiFoto(file) {
      return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(url);
          const maxLato = 900;
          const scala = Math.min(1, maxLato / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scala);
          canvas.height = Math.round(img.height * scala);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          let dati = canvas.toDataURL("image/jpeg", 0.72);
          if (dati.length > 260000) dati = canvas.toDataURL("image/jpeg", 0.55);
          resolve(dati);
        };
        img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }
    if (inputFoto) {
      const anteprime = document.getElementById("an-anteprime");
      inputFoto.addEventListener("change", async () => {
        fotoPronte = [];
        if (anteprime) anteprime.innerHTML = "";
        const scelti = Array.from(inputFoto.files || []);
        for (const f of scelti.slice(0, 5)) {
          const d = await comprimiFoto(f);
          if (d) {
            fotoPronte.push(d);
            if (anteprime) {
              const im = document.createElement("img");
              im.src = d; im.alt = "Foto annuncio"; im.className = "anteprima-foto";
              anteprime.appendChild(im);
            }
          }
        }
        if (scelti.length > 5 && anteprime) {
          const p = document.createElement("p");
          p.className = "nota";
          p.textContent = "Hai scelto più di 5 foto: terrò le prime 5.";
          anteprime.appendChild(p);
        }
      });
    }

    function testoCampo(id) {
      const el = document.getElementById(id);
      return el ? el.value.trim() : "";
    }
    function sceltaCampo(id) {
      const el = document.getElementById(id);
      return el ? el.value : "";
    }
    function numeroCampo(id) {
      const el = document.getElementById(id);
      if (!el) return null;
      const v = el.value.trim();
      if (v === "") return null;
      const n = Number(v);
      return isNaN(n) ? null : n;
    }

    function bannerRegistrazione() {
      if (document.getElementById("banner-registrazione")) return;
      const b = document.createElement("div");
      b.id = "banner-registrazione";
      b.setAttribute("role", "alert");
      b.style.cssText = "position:fixed;inset:0;background:rgba(6,20,40,.85);display:flex;align-items:center;justify-content:center;z-index:99999;padding:18px";
      b.innerHTML = "<div style=\"background:#fff;border:3px solid #c9a227;border-radius:18px;max-width:520px;width:100%;padding:30px 26px;text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.45)\">" +
        "<p style=\"font-size:1.45rem;font-weight:900;color:#b03a2e;margin:0 0 10px;line-height:1.3\">DEVI PRIMA REGISTRARTI PER PUBBLICARE GRATUITAMENTE</p>" +
        "<p style=\"font-size:1.05rem;font-weight:700;color:#20303f;margin:0 0 16px\">NON POSSIAMO ACCETTARE I SUOI CONTENUTI</p>" +
        "<p style=\"font-size:.95rem;color:#445;margin:0 0 18px\">La registrazione e gratuita e richiede un minuto. Ti portiamo subito alla pagina di registrazione...</p>" +
        "<a href=\"account.html\" style=\"display:inline-block;background:linear-gradient(180deg,#f5c542,#d9a41c);color:#20303f;border:2px solid #c9a227;border-radius:999px;padding:11px 30px;font-weight:900;font-size:1rem;text-decoration:none\">REGISTRATI ORA</a></div>";
      document.body.appendChild(b);
      setTimeout(() => { window.location.href = "account.html"; }, 4000);
    }
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const u = auth.currentUser;
      if (!u) { bannerRegistrazione(); return; }
      if (!u.emailVerified) { if (avviso) { avviso.style.display = "block"; avviso.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
      const msg = document.getElementById("annuncio-msg");
      try {
        await addDoc(collection(db, "annunci"), {
          titolo: document.getElementById("an-titolo").value.trim(),
          categoria: document.getElementById("an-categoria").value,
          marca: testoCampo("an-marca"),
          modello: testoCampo("an-modello"),
          anno: numeroCampo("an-anno"),
          cilindrata: numeroCampo("an-cilindrata"),
          alimentazione: sceltaCampo("an-alimentazione"),
          cambio: sceltaCampo("an-cambio"),
          chilometri: numeroCampo("an-km"),
          descrizione: document.getElementById("an-descrizione").value.trim(),
          prezzo: document.getElementById("an-prezzo").value.trim(),
          zona: document.getElementById("an-zona").value.trim(),
          provincia: (document.getElementById("an-provincia") || {}).value || "",
          uid: u.uid,
          email: u.email,
          sito: SITO,
          stato: "attesa",
          foto: fotoPronte,
          creato: serverTimestamp()
        });
        form.reset();
        fotoPronte = [];
        const antOk = document.getElementById("an-anteprime");
        if (antOk) antOk.innerHTML = "";
        msg.textContent = "Annuncio inviato! Adesso analizzeremo il contenuto del suo annuncio e provvederemo alla pubblicazione se non viola le nostre regole.";
        msg.className = "auth-msg ok";
        msg.style.display = "block";
        const banner = document.createElement("div");
        banner.className = "banner-invio";
        banner.textContent = msg.textContent;
        document.body.appendChild(banner);
        setTimeout(() => banner.remove(), 5000);
      } catch (e) {
        msg.textContent = "Invio non riuscito: riprova tra poco.";
        msg.className = "auth-msg errore";
        msg.style.display = "block";
      }
    });
  }
}
