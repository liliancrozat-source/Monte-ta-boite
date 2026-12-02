// Hasard à graine : une même graine donne toujours la même suite de tirages.
// Indispensable pour les niveaux scriptés, la vérification des parties classées et les tests.

function hacher(texte) {
  let h = 1779033703 ^ texte.length;
  for (let i = 0; i < texte.length; i++) {
    h = Math.imul(h ^ texte.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

// Générateur mulberry32 : rapide, bonne répartition pour un jeu.
function generateur(graine) {
  let a = typeof graine === "number" ? graine >>> 0 : hacher(String(graine));
  const suivant = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const h = {
    nombre: suivant,                                        // [0, 1[
    entre: (min, max) => min + suivant() * (max - min),     // réel
    entier: (min, max) => Math.floor(min + suivant() * (max - min + 1)), // entier inclus
    choisir: (liste) => liste[Math.floor(suivant() * liste.length)],
    melanger: (liste) => { const c = liste.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(suivant() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; },
    proba: (p) => suivant() < p,                            // vrai avec la probabilité p, exactement
    normal: (moy = 0, ecart = 1) => { const u = 1 - suivant(), v = suivant(); return moy + ecart * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); },
  };
  return h;
}

// Un flux indépendant par usage (« partie:42:exercice:3:joueur:2 ») : ajouter un tirage
// quelque part ne décale pas tous les autres.
const flux = (graine, ...etiquettes) => generateur(`${graine}:${etiquettes.join(":")}`);

module.exports = { generateur, flux, hacher };
