// Modulo «Copia gratuita» — pagina copia-gratuita.html delle tre vetrine.
// Salva la richiesta su Firebase Firestore, raccolta "richieste-copia"
// (stesso progetto condiviso «vetrina-occasioni» di firebase-config.js).
// Se Firestore non è raggiungibile, mostra il pulsante di invio via email:
// l'indirizzo sta SOLO dentro il link mailto, mai come testo visibile.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, addDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const form = document.getElementById("form-copia");
if (form) {
  const msg = document.getElementById("copia-msg");
  const fallback = document.getElementById("copia-fallback");
  const mailtoBtn = document.getElementById("copia-mailto");
  const btnInvia = document.getElementById("copia-invia");

  function leggiDati() {
    return {
      nome: document.getElementById("cp-nome").value.trim(),
      email: document.getElementById("cp-email").value.trim(),
      link: document.getElementById("cp-link").value.trim(),
      vetrina: document.getElementById("cp-vetrina").value,
      nota: document.getElementById("cp-nota").value.trim(),
      autorizzazioneRicontatto: document.getElementById("cp-autorizzazione").checked
    };
  }

  function mostraFallback(d) {
    const nomi = {
      occasioni: "Vetrina Occasioni",
      termini: "Vetrina Termini Imerese",
      auto: "Vetrina Auto"
    };
    const oggetto = "Richiesta copia gratuita annuncio — " + (nomi[d.vetrina] || d.vetrina);
    const corpo = [
      "Nome: " + d.nome,
      "Email: " + d.email,
      "Link dell'annuncio da copiare: " + d.link,
      "Vetrina di destinazione: " + (nomi[d.vetrina] || d.vetrina),
      "Nota: " + (d.nota || "-"),
      "Autorizzo a essere ricontattato per questa richiesta e per proposte e offerte: sì"
    ].join("\n");
    mailtoBtn.href = "mailto:contatti@vetrina2027.it?subject=" +
      encodeURIComponent(oggetto) + "&body=" + encodeURIComponent(corpo);
    fallback.style.display = "block";
  }

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const d = leggiDati();
    if (!d.autorizzazioneRicontatto) {
      msg.textContent = "Per inviare la richiesta serve la spunta di autorizzazione a essere ricontattato.";
      msg.className = "auth-msg errore";
      msg.style.display = "block";
      return;
    }
    btnInvia.disabled = true;
    btnInvia.textContent = "Invio in corso…";
    const cfg = window.FIREBASE_CONFIG || {};
    let salvata = false;
    if (cfg.apiKey && cfg.apiKey !== "DA_INSERIRE") {
      try {
        const app = initializeApp(cfg);
        const db = getFirestore(app);
        await addDoc(collection(db, "richieste-copia"), {
          nome: d.nome,
          email: d.email,
          link: d.link,
          vetrina: d.vetrina,
          nota: d.nota,
          autorizzazioneRicontatto: true,
          stato: "nuova",
          creato: serverTimestamp()
        });
        salvata = true;
      } catch (e) {
        salvata = false;
      }
    }
    btnInvia.disabled = false;
    btnInvia.textContent = "Invia la richiesta — è gratis";
    if (salvata) {
      form.reset();
      fallback.style.display = "none";
      msg.textContent = "Richiesta ricevuta! Se non sei ancora registrato sulla vetrina, fallo ora dal menu «Accedi»: entro 24 ore copiamo il tuo annuncio e le risposte degli interessati arriveranno sul tuo account.";
      msg.className = "auth-msg ok";
      msg.style.display = "block";
      const banner = document.createElement("div");
      banner.className = "banner-invio";
      banner.textContent = "Richiesta di copia gratuita ricevuta!";
      document.body.appendChild(banner);
      setTimeout(() => banner.remove(), 5000);
    } else {
      msg.textContent = "L'invio automatico non è riuscito in questo momento. Nessun problema: usa il pulsante qui sotto per mandarci la richiesta via email, già compilata.";
      msg.className = "auth-msg errore";
      msg.style.display = "block";
      mostraFallback(d);
    }
  });
}
