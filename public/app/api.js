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
