-- Tables de l'appli. Ce fichier est relancé à chaque démarrage : uniquement des créations « si absent ».

create table if not exists joueurs (
  id          bigserial primary key,
  pseudo      text not null,
  hash        text not null,
  couleur     smallint not null default 0,
  cree_le     timestamptz not null default now()
);
-- un pseudo est unique sans tenir compte des majuscules
create unique index if not exists joueurs_pseudo_unique on joueurs (lower(pseudo));

create table if not exists sessions (
  jeton_hash  text primary key,
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  cree_le     timestamptz not null default now(),
  vu_le       timestamptz not null default now()
);
create index if not exists sessions_joueur on sessions (joueur_id);

-- Parties : réglages choisis à la création, état d'avancement, et (plus tard) l'état du jeu.
create table if not exists parties (
  id          bigserial primary key,
  code        text not null,
  hote_id     bigint references joueurs(id) on delete set null,
  etat        text not null default 'attente',      -- attente | en_cours | terminee | abandonnee
  reglages    jsonb not null,
  jeu         jsonb,                                  -- état du jeu, calculé par le serveur
  cree_le     timestamptz not null default now(),
  lance_le    timestamptz,
  maj_le      timestamptz not null default now()
);
-- un code n'est réservé que tant que la partie n'est pas finie
create unique index if not exists parties_code_actif on parties (code) where etat in ('attente', 'en_cours');

-- Participants : un joueur humain (joueur_id) ou un bot (bot_nom), à une place de la partie.
create table if not exists participants (
  partie_id   bigint not null references parties(id) on delete cascade,
  place       smallint not null,
  joueur_id   bigint references joueurs(id) on delete cascade,
  bot_nom     text,
  rejoint_le  timestamptz not null default now(),
  primary key (partie_id, place)
);
create unique index if not exists participants_joueur on participants (partie_id, joueur_id) where joueur_id is not null;
create index if not exists participants_par_joueur on participants (joueur_id);

-- Jusqu'où chaque joueur a vraiment joué : une partie lâchée avant la 3e année disparaît de ses listes
alter table participants add column if not exists dernier_an smallint not null default 0;
alter table participants add column if not exists derniere_action timestamptz;
-- les parties déjà terminées avant cette règle restent visibles
update participants pa set dernier_an = 99 from parties p where p.id = pa.partie_id and p.etat = 'terminee' and pa.dernier_an = 0 and pa.derniere_action is null and p.maj_le < '2026-12-03 08:00+00';

-- Elo et ligues : un seul elo par joueur, qui bouge à chaque partie classée contre de vrais joueurs
alter table joueurs add column if not exists elo integer not null default 1000;
alter table joueurs add column if not exists classees integer not null default 0;
alter table joueurs add column if not exists dernier_delta integer;
alter table joueurs add column if not exists vu_le timestamptz;
alter table parties add column if not exists elo_fait boolean not null default false;

-- Amis : une ligne par paire ; « demande » tant que l'autre n'a pas accepté
create table if not exists amis (
  de          bigint not null references joueurs(id) on delete cascade,
  a           bigint not null references joueurs(id) on delete cascade,
  statut      text not null default 'demande',          -- demande | ami
  cree_le     timestamptz not null default now(),
  primary key (de, a)
);
create index if not exists amis_a on amis (a);

-- Invitations à une partie, envoyées à des amis
create table if not exists invitations (
  partie_id   bigint not null references parties(id) on delete cascade,
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  de_id       bigint references joueurs(id) on delete set null,
  cree_le     timestamptz not null default now(),
  primary key (partie_id, joueur_id)
);
create index if not exists invitations_joueur on invitations (joueur_id);

-- Campagne : les étoiles gagnées sur chaque niveau (les niveaux arrivent plus tard)
create table if not exists campagne (
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  niveau      smallint not null,
  etoiles     smallint not null default 0,
  maj_le      timestamptz not null default now(),
  primary key (joueur_id, niveau)
);

-- Campagne : le détail des étoiles (lesquelles sont faites) et le record de l'objectif chiffré
alter table campagne add column if not exists detail jsonb;
-- les niveaux sont passés en « une mission, 3 paliers » : les étoiles gagnées avec l'ancienne version sont remises à zéro (une seule fois)
delete from campagne where maj_le < '2026-12-03 13:58:00+00';

-- Succès : ceux obtenus, avec leur date ; et le meilleur elo atteint (pour les succès de ligue)
create table if not exists succes (
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  id          text not null,
  obtenu_le   timestamptz not null default now(),
  primary key (joueur_id, id)
);
alter table joueurs add column if not exists elo_max integer not null default 1000;
update joueurs set elo_max = elo where elo > elo_max;

-- Notifications (Web Push) : les abonnements de chaque téléphone, et les clés du serveur
create table if not exists config (cle text primary key, valeur text not null);
create table if not exists push_abos (
  endpoint    text primary key,
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  abo         jsonb not null,
  cree_le     timestamptz not null default now()
);
-- Stats : temps passé sur l'appli (ouverte et visible), par joueur et par jour (heure de Paris)
create table if not exists activite (
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  jour        date not null,
  secondes    integer not null default 0,
  primary key (joueur_id, jour)
);
-- dont le temps passé hors partie (menus) : sert à estimer ce qu'un bandeau de pub rapporterait
alter table activite add column if not exists secondes_menu integer not null default 0;
-- Avis et bugs envoyés depuis l'appli
create table if not exists avis (
  id          bigserial primary key,
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  type        text not null,
  texte       text not null,
  page        text,
  appareil    text,
  cree_le     timestamptz not null default now()
);

-- Profil : photo (petite image carrée), victoires en classé, et le résumé de chaque partie terminée
alter table joueurs add column if not exists photo bytea;
alter table joueurs add column if not exists photo_v integer not null default 0;
alter table joueurs add column if not exists victoires_classees integer not null default 0;
alter table participants add column if not exists resume jsonb;

-- Première partie (13/12) : aide pour un débutant, réglée par joueur dans la salle d'attente
alter table participants add column if not exists premiere boolean not null default false;

-- Défi du jour (15/12) : une partie imposée par jour, la même pour tous ; fabriquée une fois et gardée
create table if not exists defis (
  jour        date primary key,
  scenario    text not null,
  meta        jsonb not null,
  etat        jsonb not null,
  cree_le     timestamptz not null default now()
);
-- un seul essai par joueur et par jour : la ligne naît au lancement (score vide), le score arrive à la fin
create table if not exists defi_resultats (
  jour        date not null references defis(jour) on delete cascade,
  joueur_id   bigint not null references joueurs(id) on delete cascade,
  partie_id   bigint references parties(id) on delete set null,
  score       bigint,
  detail      jsonb,
  commence_le timestamptz not null default now(),
  fini_le     timestamptz,
  primary key (jour, joueur_id)
);
create index if not exists defi_resultats_joueur on defi_resultats (joueur_id, jour);
