// Notifications sur le téléphone : savoir si c'est possible, les activer, les couper.
import { api } from "./api.js";

const ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installee = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

// "ok" (activées), "off" (possibles, pas activées), "refusees", "installer" (iPhone : ajouter à l'écran d'accueil d'abord), "impossible"
export async function etatNotifs() {
  if (!("serviceWorker" in navigator)) return "impossible";
  if (!("PushManager" in window) || !("Notification" in window)) return ios() && !installee() ? "installer" : "impossible";
  if (Notification.permission === "denied") return "refusees";
  try { const r = await navigator.serviceWorker.ready; return (await r.pushManager.getSubscription()) && Notification.permission === "granted" ? "ok" : "off"; }
  catch (e) { return "off"; }
}
const versOctets = (b64) => { const p = "=".repeat((4 - b64.length % 4) % 4), s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };

// À appeler depuis un tap (le navigateur l'exige pour demander la permission)
export async function activerNotifs() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(perm === "denied" ? "Notifications refusées. Tu peux les réautoriser dans les réglages de ton téléphone." : "Notifications pas activées.");
  const r = await navigator.serviceWorker.ready;
  const { cle } = await api("/push/cle");
  let abo = await r.pushManager.getSubscription();
  if (!abo) abo = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(cle) });
  await api("/push/abonner", { abo: abo.toJSON() });
}
export async function couperNotifs() {
  const r = await navigator.serviceWorker.ready, abo = await r.pushManager.getSubscription();
  if (abo) { await api("/push/desabonner", { endpoint: abo.endpoint }).catch(() => {}); await abo.unsubscribe(); }
}
// Garde l'abonnement à jour pour le compte connecté (il peut changer de compte sur le même téléphone)
export async function rafraichirAbonnement() {
  try { if ((await etatNotifs()) !== "ok") return; const r = await navigator.serviceWorker.ready, abo = await r.pushManager.getSubscription(); if (abo) await api("/push/abonner", { abo: abo.toJSON() }); } catch (e) {}
}
