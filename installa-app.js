let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredPrompt = e; });
window.addEventListener("appinstalled", () => { const b = document.getElementById("btn-installa-app"); if (b) b.style.display = "none"; });
document.addEventListener("DOMContentLoaded", () => {
  const b = document.getElementById("btn-installa-app");
  if (!b) return;
  b.addEventListener("click", async () => {
    if (!deferredPrompt) {
      // Il segnale di installazione a volte arriva in ritardo: aspetta un attimo e riprova.
      await new Promise((r) => setTimeout(r, 1200));
    }
    if (deferredPrompt) {
      deferredPrompt.prompt();
      try { await deferredPrompt.userChoice; } catch (e) {}
      deferredPrompt = null;
    } else {
      const h = document.getElementById("installa-app-hint");
      if (h) h.style.display = "block";
    }
  });
});
