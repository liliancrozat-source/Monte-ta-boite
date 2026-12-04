// Ce que le joueur a déjà vu (intro du contexte, révélations, plan de début d'année) : gardé dans le navigateur,
// pour ne pas tout rejouer quand on recharge la page. Sans stockage, on retombe sur la mémoire de l'onglet.
const CLE = "mtb-vus", memoire = new Set();
const lire = () => { try { return JSON.parse(localStorage.getItem(CLE) || "[]"); } catch (e) { return []; } };
export const dejaVu = (k) => memoire.has(k) || lire().includes(k);
export function marquerVu(k) {
  memoire.add(k);
  try { const l = lire().filter((x) => x !== k).concat(k).slice(-300); localStorage.setItem(CLE, JSON.stringify(l)); } catch (e) {}
}
