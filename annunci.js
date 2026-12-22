// Annunci degli utenti registrati di Vetrina Auto
// (Firebase Firestore, raccolta condivisa "annunci").
// - Ogni annuncio di questo sito porta il campo sito: "auto", così non si
//   mescola con gli annunci degli altri siti.
// - Solo gli utenti registrati possono pubblicare: il modulo (pubblica.html)
//   è visibile solo dopo l'accesso; gli annunci entrano con stato "attesa"
//   e vanno online solo dopo l'approvazione del gestore.
// - Home: sezione "Annunci" con i soli annunci approvati di questo sito,
//   filtrabili per categoria.
// - Pagina account.html: elenco "I miei annunci" di questo sito con lo stato.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, query, where, limit,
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

  // --- Home: vetrina annunci approvati di questo sito, con filtro categoria ---
  const vetrina = document.getElementById("vetrina-annunci");
  if (vetrina) {
    const filtro = document.getElementById("filtro-categoria");
    let annunci = [];

    function nascondiSezione() {
      // Nessun annuncio da mostrare: la sezione annunci non compare proprio
      // (niente riquadro vuoto). Torna visibile da sola quando c'è un annuncio.
      vetrina.style.display = "none";
      const wrap = filtro ? filtro.closest(".filtro-categoria") : null;
      const titolo = wrap ? wrap.previousElementSibling : vetrina.previousElementSibling;
      if (wrap) wrap.style.display = "none";
      if (titolo && titolo.tagName === "H2") titolo.style.display = "none";
    }

    function mostra() {
      const scelta = filtro ? filtro.value : "";
      const daMostrare = scelta
        ? annunci.filter((a) => a.categoria === scelta)
        : annunci;
      if (!daMostrare.length) {
        if (!annunci.length) { nascondiSezione(); return; }
        vetrina.innerHTML = '<p style="text-align:center;color:#666">Nessun annuncio in questa categoria per ora.</p>';
        return;
      }
      let html = '<div class="griglia-categorie">';
      daMostrare.forEach((a) => {
        html += '<div class="riquadro">' + fotoHtml(a) + '<h3>' + esc(a.titolo) + '</h3><p>' +
          esc(a.descrizione) + '</p><p><strong>' + esc(a.prezzo) + '</strong> · ' +
          esc(a.zona) + '</p><p><span class="etichetta-categoria">' +
          esc(a.categoria) + '</span></p></div>';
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
          if (a.sito === SITO) annunci.push(a);
        });
        ordina(annunci);
        mostra();
      } catch (e) {
        nascondiSezione();
      }
    })();

    if (filtro) filtro.addEventListener("change", mostra);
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
          if (a.sito === SITO) mieiAnnunci.push(a);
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
          html += "<li><strong>" + esc(a.titolo) + "</strong> (" +
            esc(a.categoria) + ") — " + esc(stato) + "</li>";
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
        form.style.display = "none";
        if (avviso) {
          avviso.style.display = "block";
          avviso.innerHTML = "<strong>Email da verificare.</strong> Per pubblicare devi prima verificare il tuo indirizzo: apri l'email di verifica che ti abbiamo inviato e clicca il link, poi ricarica questa pagina. " +
            '<button type="button" id="btn-reinvia-verifica2" class="pulsante">Reinvia email di verifica</button>';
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
        form.style.display = "none";
        if (avviso) { avviso.style.display = "block"; avviso.innerHTML = avvisoOriginale; }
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
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const u = auth.currentUser;
      if (!u || !u.emailVerified) return;
      const msg = document.getElementById("annuncio-msg");
      try {
        await addDoc(collection(db, "annunci"), {
          titolo: document.getElementById("an-titolo").value.trim(),
          categoria: document.getElementById("an-categoria").value,
          descrizione: document.getElementById("an-descrizione").value.trim(),
          prezzo: document.getElementById("an-prezzo").value.trim(),
          zona: document.getElementById("an-zona").value.trim(),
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
