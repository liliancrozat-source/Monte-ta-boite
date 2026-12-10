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
  await migrations();
}
// Migrations ponctuelles, faites une seule fois (repérées dans la table meta)
async function migrations() {
  await pool.query("create table if not exists meta (cle text primary key, valeur text)");
  // Décembre 2026 : début de la mesure du temps passé dans les menus
  await pool.query("insert into meta (cle, valeur) values ('menu-depuis', to_char((now() at time zone 'Europe/Paris')::date, 'YYYY-MM-DD')) on conflict do nothing");
  // Décembre 2026 : la campagne passe aux règles de la bêta 2 (missions et seuils changés) : les étoiles repartent de zéro
  const fait = (await pool.query("select 1 from meta where cle = 'campagne-beta2'")).rows.length;
  if (!fait) await transaction(async (t) => {
    await t("delete from campagne");
    await t("insert into meta (cle, valeur) values ('campagne-beta2', now()::text)");
  });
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
