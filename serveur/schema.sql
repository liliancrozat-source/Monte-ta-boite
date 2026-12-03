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
