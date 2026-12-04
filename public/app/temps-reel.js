// Connexion en direct au serveur, pour la salle d'attente et (bientôt) la partie.
// Si le réseau coupe, Socket.io se reconnecte tout seul ; on se réabonne alors à la partie affichée.
import { io } from "/vendor/socket.io/socket.io.esm.min.js";

let socket = null, suivie = null;
const ecouteurs = new Set();

function connecter() {
  if (socket) return socket;
  socket = io({ transports: ["websocket", "polling"], withCredentials: true });
  socket.on("connect", () => { if (suivie) reabonner(); signaler(); socket.emit("visible", document.visibilityState === "visible"); });
  socket.on("disconnect", signaler);
  socket.on("partie", (v) => { if (suivie && v && v.code === suivie.code) suivie.fn(v); });
  return socket;
}
function reabonner() {
  const s = suivie;
  socket.emit("suivre", { code: s.code }, (r) => { if (suivie === s && r && r.partie) s.fn(r.partie); });
}

// Suit une partie : fn(vue) est appelée à chaque changement. Renvoie de quoi arrêter.
export function suivrePartie(code, fn) {
  connecter();
  suivie = { code, fn };
  if (socket.connected) reabonner();
  return () => { if (suivie && suivie.code === code) { suivie = null; socket.emit("ne-plus-suivre"); } };
}

// Un événement adressé à ce joueur (ex. « invitation ») : fn() à chaque fois. Renvoie de quoi arrêter.
export function surEvenement(type, fn) {
  const s = connecter(); s.on(type, fn);
  return () => s.off(type, fn);
}

// État de la connexion, pour afficher un bandeau « reconnexion… ».
export const estConnecte = () => !!(socket && socket.connected);
export function surConnexion(fn) { ecouteurs.add(fn); return () => ecouteurs.delete(fn); }
function signaler() { ecouteurs.forEach((f) => f(estConnecte())); }

// À la déconnexion du compte : on coupe le direct (le prochain compte se reconnectera avec son cookie).
export function couper() { if (socket) { socket.disconnect(); socket = null; } suivie = null; }

// Envoie une action de jeu ; renvoie une promesse rejetée avec le message du serveur en cas de refus.
export function agirJeu(code, type, data = {}) {
  connecter();
  return new Promise((ok, ko) => {
    const t = setTimeout(() => ko(new Error("Pas de réponse du serveur, réessaie.")), 8000);
    socket.emit("action", { code, type, data }, (r) => { clearTimeout(t); r && r.ok ? ok() : ko(new Error((r && r.erreur) || "Action refusée.")); });
  });
}

// Présence : le serveur sait si l'appli est sous tes yeux, pour ne pas t'envoyer de notification inutile.
let presenceBranchee = false;
export function presence() {
  connecter();
  if (presenceBranchee) return;
  presenceBranchee = true;
  document.addEventListener("visibilitychange", () => { if (socket) socket.emit("visible", document.visibilityState === "visible"); });
}
