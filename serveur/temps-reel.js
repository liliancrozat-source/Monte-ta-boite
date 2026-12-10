// Mises à jour en direct : chaque téléphone qui affiche une partie reçoit sa nouvelle version
// dès qu'elle change (quelqu'un arrive, part, un bot est ajouté, la partie est lancée).
// Le téléphone s'identifie avec le même cookie de session que pour l'API.
"use strict";
const crypto = require("crypto");
const { Server } = require("socket.io");
const { q } = require("./db");
const parties = require("./parties");
const direct = require("./direct");
const notifs = require("./notifs");
const stats = require("./stats");

function lireCookie(entete, nom) {
  const m = String(entete || "").split(/;\s*/).find((c) => c.startsWith(nom + "="));
  return m ? decodeURIComponent(m.slice(nom.length + 1)) : null;
}

function brancher(httpServer) {
  const io = new Server(httpServer, { serveClient: false, cors: { origin: false } });

  // Qui est ce téléphone ? (refusé s'il n'est pas connecté)
  io.use(async (socket, next) => {
    try {
      const jeton = lireCookie(socket.handshake.headers.cookie, "mtb_session");
      if (!jeton) return next(new Error("non connecte"));
      const h = crypto.createHash("sha256").update(jeton).digest("hex");
      const r = await q("select joueur_id from sessions where jeton_hash = $1", [h]);
      if (!r.rows.length) return next(new Error("non connecte"));
      socket.data.joueurId = r.rows[0].joueur_id;
      next();
    } catch (e) { next(new Error("erreur")); }
  });

  io.on("connection", (socket) => {
    // chaque téléphone écoute aussi ce qui concerne son joueur (invitations…)
    socket.join("joueur:" + socket.data.joueurId);
    // Le téléphone affiche une partie : il rejoint son salon et reçoit tout de suite la version actuelle.
    socket.on("suivre", async (m, cb) => {
      try {
        const code = parties.nettoyerCode(m && m.code);
        const avant = socket.data.partie;
        stats.compter(socket); // le temps passé jusqu'ici reste dans la bonne case (menus ou partie)
        for (const salle of socket.rooms) if (salle.startsWith("partie:")) socket.leave(salle);
        if (avant && avant !== code) { socket.data.partie = null; majPresence(socket.data.joueurId, avant, true); }
        const v = await parties.vue(code, socket.data.joueurId);
        if (!v) return typeof cb === "function" && cb({ erreur: "Aucune partie avec ce code." });
        socket.join("partie:" + code);
        socket.data.partie = code;
        if (typeof cb === "function") cb({ partie: v });
        majPresence(socket.data.joueurId, code);
      } catch (e) { if (typeof cb === "function") cb({ erreur: "Le serveur a eu un souci." }); }
    });
    // Une action de jeu : choisir un secteur, enchérir, valider son année…
    socket.on("action", async (m, cb) => {
      const repondre = (x) => typeof cb === "function" && cb(x);
      try {
        await direct.agir(parties.nettoyerCode(m && m.code), socket.data.joueurId, String(m && m.type), (m && m.data) || {});
        repondre({ ok: true });
      } catch (e) {
        if (e instanceof direct.ErreurAction) return repondre({ erreur: e.message });
        console.error("Action :", e); repondre({ erreur: "Le serveur a eu un souci." });
      }
    });
    // L'appli est-elle sous les yeux du joueur ? (pour ne pas lui envoyer de notification inutile)
    socket.data.visible = false;
    const temps = stats.suivreSocket(socket);
    const regler = (v) => { if (v !== socket.data.visible) { socket.data.visible = v; notifs.visible(socket.data.joueurId, v ? 1 : -1); temps(v); } };
    socket.on("visible", (v) => { regler(!!v); if (socket.data.partie) majPresence(socket.data.joueurId, socket.data.partie); });
    socket.on("disconnect", () => { regler(false); if (socket.data.partie) majPresence(socket.data.joueurId, socket.data.partie); });
    socket.on("ne-plus-suivre", () => {
      stats.compter(socket);
      for (const salle of socket.rooms) if (salle.startsWith("partie:")) socket.leave(salle);
      const c = socket.data.partie; socket.data.partie = null; if (c) majPresence(socket.data.joueurId, c, true);
    });
  });

  // Le joueur a-t-il l'écran de cette partie ouvert et visible, sur au moins un de ses appareils ?
  async function majPresence(joueurId, code, immediat = false) {
    try {
      const l = await io.in("partie:" + code).fetchSockets();
      const la = l.some((s) => String(s.data.joueurId) === String(joueurId) && s.data.visible && s.connected !== false);
      await direct.presence(code, joueurId, la, immediat);
    } catch (e) { console.error("présence", e.message); }
  }

  // Après un changement : chaque téléphone du salon reçoit SA vue (elle dépend de qui regarde).
  const envoyer = async (code) => {
    try {
      const sockets = await io.in("partie:" + code).fetchSockets();
      for (const s of sockets) s.emit("partie", await parties.vue(code, s.data.joueurId));
    } catch (e) { console.error("Temps réel :", e.message); }
  };
  stats.vidangePeriodique(io);
  parties.brancherPrevenir(envoyer);
  parties.brancherPrevenirJoueur((joueurId, type) => io.to("joueur:" + joueurId).emit(type));
  direct.brancherPrevenir(envoyer);
  return io;
}

module.exports = { brancher };
