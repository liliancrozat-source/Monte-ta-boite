// Serveur de l'appli Monte ta boîte : fichiers de l'appli, comptes, et bientôt les parties.
"use strict";
const path = require("path");
const express = require("express");
const cookieParser = require("cookie-parser");
const db = require("./db");
const comptes = require("./comptes");
const parties = require("./parties");
const tempsReel = require("./temps-reel");

const PROD = process.env.NODE_ENV === "production" || !!process.env.RENDER;
const PORT = process.env.PORT || 3100;
const app = express();
app.set("trust proxy", 1); // derrière le proxy de Render : vraie adresse IP et https
app.disable("x-powered-by");

app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "same-origin");
  next();
});
// La photo de profil passe avant le lecteur général (limité à 20 ko)
require("./profil").routePhoto(app);
app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

// Bibliothèques servies depuis node_modules (pas de CDN : l'appli marche aussi sans eux)
const nm = (p) => path.join(__dirname, "..", "node_modules", p);
app.use("/vendor/preact", express.static(nm("preact"), { maxAge: "7d" }));
app.use("/vendor/htm", express.static(nm("htm"), { maxAge: "7d" }));
app.use("/vendor/socket.io", express.static(nm("socket.io/client-dist"), { maxAge: "7d" }));
app.use("/vendor/fonts/inter", express.static(nm("@fontsource/inter"), { maxAge: "30d" }));
app.use("/vendor/fonts/space-grotesk", express.static(nm("@fontsource/space-grotesk"), { maxAge: "30d" }));
app.use("/vendor/fonts/bricolage", express.static(nm("@fontsource/bricolage-grotesque"), { maxAge: "30d" }));
app.use("/vendor/fonts/jetbrains-mono", express.static(nm("@fontsource/jetbrains-mono"), { maxAge: "30d" }));

// API
// version déployée (lue dans le service worker) : les téléphones restés ouverts sur une ancienne version proposent de recharger
const VERSION_APP = (() => { try { return +(require("fs").readFileSync(require("path").join(__dirname, "..", "public", "sw.js"), "utf8").match(/mtb-v(\d+)/) || [])[1] || 0; } catch (e) { return 0; } })();
app.get("/api/version", (req, res) => { res.set("Cache-Control", "no-store"); res.json({ version: VERSION_APP }); });
app.use("/api", comptes.identifier);
app.use("/api", comptes.routes(PROD));
app.use("/api/parties", parties.routes());
app.use("/api", require("./amis").routes());
app.use("/api", require("./campagne").routes());
app.use("/api", require("./defi").routes());
app.use("/api", require("./succes").routes());
app.use("/api", require("./notifs").routes());
app.use("/api", require("./avis").routes());
app.use("/api", require("./stats").routes());
app.use("/api", require("./profil").routes());
app.get("/api/sante", (req, res) => res.json({ ok: true }));
app.use("/api", (req, res) => res.status(404).json({ erreur: "Introuvable." }));

// L'appli : on revalide à chaque ouverture pour que les mises à jour arrivent tout de suite
app.use(express.static(path.join(__dirname, "..", "public"), {
  setHeaders(res, f) { if (/\.(html|js|css|webmanifest)$/.test(f)) res.set("Cache-Control", "no-cache"); }
}));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "..", "public", "index.html")));

app.use((err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  res.status(500).json({ erreur: "Le serveur a eu un souci. Réessaie dans un instant." });
});

db.preparer()
  .then(async () => {
    await require("./notifs").demarrer().catch((e) => console.error("Notifications :", e.message));
    const serveur = app.listen(PORT, () => console.log("Monte ta boîte en ligne sur le port " + PORT));
    tempsReel.brancher(serveur);
    require("./direct").reprendre().catch((e) => console.error("Reprise des parties :", e.message));
  })
  .catch((e) => { console.error("Impossible de préparer la base :", e.message); process.exit(1); });
