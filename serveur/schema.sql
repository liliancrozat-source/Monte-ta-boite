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
