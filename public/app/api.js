// Appels au serveur. Renvoie les données, ou lève une erreur avec un message lisible.
export async function api(chemin, donnees, methode) {
  let r;
  try {
    r = await fetch("/api" + chemin, {
      method: methode || (donnees === undefined ? "GET" : "POST"),
      headers: donnees == null ? {} : { "Content-Type": "application/json" },
      body: donnees == null ? undefined : JSON.stringify(donnees),
      credentials: "same-origin"
    });
  } catch (e) {
    throw Object.assign(new Error("Pas de connexion. Vérifie ton réseau et réessaie."), { reseau: true });
  }
  let corps = null;
  try { corps = await r.json(); } catch (e) {}
  if (!r.ok) throw Object.assign(new Error((corps && corps.erreur) || "Le serveur ne répond pas comme prévu."), { statut: r.status });
  return corps;
}

// Dernières données reçues, gardées en mémoire (et sur le téléphone) : quand on revient sur un onglet,
// on affiche tout de suite ce qu'on avait, puis on met à jour sans clignotement.
const memoire = new Map();
export function enCache(cle) {
  if (memoire.has(cle)) return memoire.get(cle);
  try { const v = JSON.parse(localStorage.getItem("mtb-cache-" + cle)); if (v !== null) { memoire.set(cle, v); return v; } } catch (e) {}
  return null;
}
export function mettreEnCache(cle, v) {
  memoire.set(cle, v);
  try { localStorage.setItem("mtb-cache-" + cle, JSON.stringify(v)); } catch (e) {}
  return v;
}
export function viderCache() {
  memoire.clear();
  try { Object.keys(localStorage).filter((k) => k.startsWith("mtb-cache-")).forEach((k) => localStorage.removeItem(k)); } catch (e) {}
}
