// Apparence : sombre (par défaut), clair, ou auto (comme le téléphone).
// Gardée sur l'appareil, pour chaque compte : un nouveau compte (ou l'écran de connexion) est en sombre ; un choix fait à la main est conservé.
let compte = null;
const cle = () => compte ? "mtb-theme-" + compte : null;
export const lireTheme = () => { try { return (cle() && localStorage.getItem(cle())) || "sombre"; } catch (e) { return "sombre"; } };
export function themeDuCompte(id) { compte = id ? String(id) : null; const avant = document.documentElement.dataset.theme; appliquerTheme(); if (avant !== document.documentElement.dataset.theme) dispatchEvent(new Event("theme")); }
const sysSombre = () => matchMedia("(prefers-color-scheme: dark)").matches;
export const estSombre = () => { const t = lireTheme(); return t === "sombre" || (t === "auto" && sysSombre()); };
export function appliquerTheme() {
  const s = estSombre();
  document.documentElement.dataset.theme = s ? "sombre" : "clair";
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", s ? "#17152A" : "#FFF8EE");
}
export function choisirTheme(t) { try { if (cle()) localStorage.setItem(cle(), t); } catch (e) {} appliquerTheme(); dispatchEvent(new Event("theme")); }
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { if (lireTheme() === "auto") { appliquerTheme(); dispatchEvent(new Event("theme")); } });
