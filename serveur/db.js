// Connexion à la base Postgres (Neon en ligne, Postgres local en test).
// L'adresse vient de la variable d'environnement DATABASE_URL.
"use strict";
const { Pool } = require("pg");
const fs = require("fs");
const path = require("path");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL manquante : impossible de se connecter à la base.");
  process.exit(1);
}
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);

const pool = new Pool({
  connectionString: url,
  ssl: local ? false : { rejectUnauthorized: false }, // Neon exige une connexion chiffrée
  max: 5,
  idleTimeoutMillis: 30000
});
pool.on("error", (e) => console.error("Base de données :", e.message));

const q = (texte, valeurs) => pool.query(texte, valeurs);

// Crée les tables si elles n'existent pas (sans rien effacer).
async function preparer() {
  const sql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  await pool.query(sql);
}

// Plusieurs requêtes en une seule transaction : tout passe, ou rien ne change.
async function transaction(fn) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const r = await fn((texte, valeurs) => c.query(texte, valeurs));
    await c.query("commit");
    return r;
  } catch (e) {
    try { await c.query("rollback"); } catch (x) {}
    throw e;
  } finally { c.release(); }
}

module.exports = { q, pool, preparer, transaction };
