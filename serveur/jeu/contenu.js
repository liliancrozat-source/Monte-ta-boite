const { flux } = require("./hasard");
// Contenu annuel : moments forts, affaires du quartier, innovations, partenariats, coups en douce, défis.
// Chaque élément est une petite mécanique : un réglage (curseur ou choix), un risque affiché, un résultat révélé.
// Tout le hasard vient du flux « h » fourni par le moteur : les probabilités affichées sont exactement celles tirées.

const D = require("./donnees");
const borne = (x, a, b) => Math.max(a, Math.min(b, x));
const arrondi = (x, pas) => Math.round(x / pas) * pas;
const euros = (n) => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\s/g, " ") + " €";
const pct = (x) => Math.round(x * 100) + " %";

// Échelle d'un commerce : sert à proportionner les montants (un séminaire ne pèse pas pareil pour un coiffeur et un casino).
const echelle = (ctx) => Math.max(.4, (ctx.dernier ? ctx.dernier.ca : 400000) / 500000);

const PRENOMS = ["Karim", "Léa", "Samuel", "Inès", "Hugo", "Chloé", "Yanis", "Manon", "Théo", "Sofia", "Nadia", "Lucas", "Emma", "Rayan", "Jade", "Malik", "Camille", "Bilal", "Zoé", "Enzo", "Lina", "Nathan", "Sarah", "Mehdi"];
const TRAITS = ["efficace", "caractériel", "fidèle", "rapide", "bavard", "perfectionniste", "toujours en retard", "adoré des clients", "ambitieux", "discret"];

// ======================= Moments forts =======================
// preparer(h, ctx) renvoie les paramètres affichés au joueur, dont le « controle » :
//   { type: "curseur", min, max, pas, defaut, unite }  ou  { type: "choix", options: [{ id, nom, detail }], defaut }
// risque(p, v) donne la probabilité affichée pour une valeur (le client la lit dans p.table, précalculée).
// resoudre(h, ctx, p, v) renvoie { mods, ok, titre, texte } ; mods s'ajoute aux calculs de l'année.
const MOMENTS = {
  // Bêta 2 : la dernière année, un repreneur fait une offre pour ta boîte
  repreneur: {
    poids: 0, si: () => false,   // jamais tiré au hasard : imposé la dernière année
    preparer: (h, ctx) => {
      const B2 = require("./beta2"), j = ctx.j;
      // Le repreneur achète surtout une réputation : une bonne note, un niveau et une clientèle fidèle se paient cher.
      // Une boîte bien tenue reçoit une offre bien au-dessus de sa valeur ; une boîte fragile, une offre en dessous.
      const base = Math.max(30000, B2.valeurHorsTreso(j));
      const pNote = Math.round((j.note - 3.5) * 25) / 100, pNiv = .12 * (B2.niveauDe(j) - 1), pFid = Math.round(((j.clientele || 1) - 1) * 40) / 100;
      const m = Math.max(.75, .95 + pNote + pNiv + pFid);
      const offre = arrondi(base * m, 1000);
      const pc = (x) => (x >= 0 ? "+" : "−") + Math.abs(Math.round(x * 100)) + " %";
      const detail = [`ta note ★${String(Math.round(j.note * 10) / 10).replace(".", ",")} : ${pc(pNote)}`, pNiv ? `ton niveau : ${pc(pNiv)}` : null, pFid ? `ta clientèle fidèle : ${pc(pFid)}` : null].filter(Boolean).join(", ");
      return { offre, _monte: h.proba(.55), titre: "Dernière année : un repreneur s'intéresse à ta boîte",
        texte: `Il te propose ${euros(offre)} pour ton fonds de commerce, soit ${pc(m - 1)} par rapport à ta valeur actuelle. Il paie ta réputation : ${detail}. Ta trésorerie reste à toi, et tu touches quand même le résultat de cette année.`,
        controle: { type: "choix", defaut: "garder", options: [
          { id: "vendre", nom: "Signer maintenant", detail: `${euros(offre)} assurés, quoi qu'il arrive cette année` },
          { id: "negocier", nom: "Faire monter le prix", detail: `55 % de chances qu'il monte à ${euros(offre * 1.15)}, sinon il part et tu gardes ta boîte` },
          { id: "garder", nom: "Garder ta boîte", detail: `Ta valeur se calcule sur ton résultat de cette année : si elle ressemble à la dernière, ta boîte vaudra environ ${euros(arrondi(base * .85, 1000))} à ${euros(arrondi(base * 1.15, 1000))}, plus ta trésorerie` }] } };
    },
    resoudre: (h, ctx, p, v) => {
      if (v === "vendre") { ctx.j.vente = p.offre; return { mods: {}, ok: true, titre: "Vendu", texte: `Ta boîte est vendue ${euros(p.offre)}.` }; }
      if (v === "negocier") {
        if (p._monte) { ctx.j.vente = arrondi(p.offre * 1.15, 1000); return { mods: {}, ok: true, titre: "Il a cédé !", texte: `Vendu ${euros(ctx.j.vente)}.` }; }
        return { mods: {}, ok: false, titre: "Il est parti", texte: "Pas de vente : ta valeur se calcule normalement." };
      }
      return { mods: {}, ok: true, titre: "Tu gardes ta boîte", texte: "Ta valeur se calcule sur ton année." };
    },
  },
  // ---------- Bêta 2 : de grosses opportunités, qui poussent souvent à emprunter ----------
  rachat: {
    poids: 2, si: (ctx) => ctx.etat.version >= 2 && ctx.an >= 2,
    preparer: (h, ctx) => { const prix = arrondi(45000 * echelle(ctx), 1000); return { prix, _reussite: h.proba(.7),
      titre: "Le commerce d'à côté ferme", texte: `Son patron part à la retraite et propose de te céder son fichier clients et sa recommandation, pour ${euros(prix)}.`,
      controle: { type: "choix", defaut: "rien", options: [
        { id: "tout", nom: "Racheter sa clientèle", detail: `${euros(prix)} · environ +12 % de clients pour de bon, si elle te suit (7 chances sur 10)` },
        { id: "moitie", nom: "Négocier la moitié", detail: `${euros(prix / 2)} · +5 % de clients pour de bon` },
        { id: "rien", nom: "Laisser filer", detail: "0 € · ses clients iront où ils veulent" }] } }; },
    resoudre: (h, ctx, p, v) => {
      if (v === "rien") return { mods: {}, ok: true, titre: "Tu as laissé filer", texte: "Ses clients se sont dispersés dans le quartier." };
      if (v === "moitie") { ctx.j.bonusClients = (ctx.j.bonusClients || 1) * 1.05; return { mods: { cout: p.prix / 2 }, ok: true, titre: "Marché conclu à moitié", texte: "Une partie de ses habitués vient chez toi." }; }
      ctx.j.bonusClients = (ctx.j.bonusClients || 1) * (p._reussite ? 1.12 : 1.04);
      return { mods: { cout: p.prix }, ok: p._reussite, titre: p._reussite ? "Sa clientèle t'a suivi" : "La moitié de ses clients a filé", texte: p._reussite ? "+12 % de clients, pour de bon." : "Seulement +4 % : beaucoup n'ont pas suivi." };
    },
  },
  murs: {
    poids: 1.5, si: (ctx) => ctx.etat.version >= 2 && ctx.an >= 2 && !ctx.j.mursAchetes,
    preparer: (h, ctx) => { const loyer = ctx.j.local.loyerMois * 12, prix = arrondi(loyer * 7, 1000); return { prix, loyer, _hausse: h.proba(.5),
      titre: "Ton propriétaire vend les murs", texte: `Il te les propose en premier : ${euros(prix)}, soit environ 7 ans de loyer. Après, plus de loyer pour ta boutique principale.`,
      controle: { type: "choix", defaut: "non", options: [
        { id: "oui", nom: "Acheter les murs", detail: `${euros(prix)} · plus de loyer (${euros(loyer)} par an d'économie)` },
        { id: "non", nom: "Rester locataire", detail: "0 € · mais le nouveau propriétaire pourrait augmenter le loyer (1 chance sur 2)" }] } }; },
    resoudre: (h, ctx, p, v) => {
      if (v === "oui") { ctx.j.mursAchetes = true; ctx.j.loyerMult = 0; ctx.j.paye = (ctx.j.paye || 0) + p.prix; return { mods: { cout: p.prix }, ok: true, titre: "Tu es chez toi", texte: `Plus de loyer : ${euros(p.loyer)} d'économie par an.` }; }
      if (p._hausse) { ctx.j.loyerMult = (ctx.j.loyerMult || 1) * 1.15; return { mods: {}, ok: false, titre: "Loyer en hausse", texte: "Le nouveau propriétaire augmente ton loyer de 15 %." }; }
      return { mods: {}, ok: true, titre: "Rien ne change", texte: "Le nouveau propriétaire garde le même loyer." };
    },
  },
  exclusivite: {
    poids: 1.5, si: (ctx) => ctx.etat.version >= 2,
    preparer: (h, ctx) => { const avance = arrondi(25000 * echelle(ctx), 1000); return { avance, _faillite: h.proba(.15),
      titre: "Un fournisseur veut l'exclusivité", texte: `Il te fait −8 % sur tes achats pour le reste de la partie, contre une avance de ${euros(avance)}. Il est nouveau sur le marché…`,
      controle: { type: "choix", defaut: "non", options: [
        { id: "oui", nom: "Signer", detail: `${euros(avance)} d'avance · achats −8 % pour de bon (15 % de risque qu'il fasse faillite et garde l'avance)` },
        { id: "non", nom: "Refuser", detail: "0 € · tu gardes tes fournisseurs" }] } }; },
    resoudre: (h, ctx, p, v) => {
      if (v === "non") return { mods: {}, ok: true, titre: "Tu as refusé", texte: "Tes fournisseurs habituels restent." };
      if (p._faillite) return { mods: { cout: p.avance }, ok: false, titre: "Il a fait faillite", texte: "L'avance est perdue." };
      ctx.j.achatsMult = (ctx.j.achatsMult || 1) * .92;
      return { mods: { cout: p.avance }, ok: true, titre: "Contrat signé", texte: "Tes achats coûtent 8 % de moins pour le reste de la partie." };
    },
  },
  augmentation: {
    si: (ctx) => ctx.j.equipe && ctx.j.equipe.length > 0,
    preparer: (h, ctx) => {
      const p = h.choisir(ctx.j.equipe);
      const demande = arrondi(h.entre(120, 300), 10);
      return { qui: p.nom, trait: p.trait, demande, titre: `${p.nom} veut une augmentation`,
        texte: `${p.nom} (${p.trait}) demande ${euros(demande)} de plus par mois. Tu peux lui en donner moins.`,
        controle: { type: "curseur", min: 0, max: demande, pas: 10, defaut: demande, unite: "€ par mois" } };
    },
    risque: (p, v) => borne(.05 + (1 - v / p.demande) * .75, .05, .8),
    info: (p, v) => `Risque de départ : ${pct(MOMENTS.augmentation.risque(p, v))}. Remplacement : environ 4 000 € et 2 mois en sous-effectif.`,
    resoudre: (h, ctx, p, v) => {
      ctx.j.surcoutSalaires = (ctx.j.surcoutSalaires || 0) + v * 12 * 1.45;
      if (h.proba(MOMENTS.augmentation.risque(p, v))) {
        remplacer(h, ctx.j, p.qui);
        return { mods: { cout: 4000, capacite: .92 }, ok: false, titre: `${p.qui} démissionne`, texte: "Recrutement d'un remplaçant : 4 000 € et deux mois en sous-effectif." };
      }
      return { mods: {}, ok: true, titre: `${p.qui} reste`, texte: v < p.demande ? "Il râle un peu, mais il signe." : "Ravi, et toute l'équipe l'a su." };
    },
  },

  voisins: {
    secteurs: ["bar", "boite", "tacos", "brasserie", "restaurant"],
    preparer: () => ({ titre: "Les voisins se plaignent du bruit", texte: "Une pétition circule dans l'immeuble. À quelle heure tu fermes cette année ?",
      controle: { type: "curseur", min: 22, max: 26, pas: 1, defaut: 23, unite: "heure" } }),
    risque: (p, v) => [0, .05, .15, .3, .5][v - 22],
    info: (p, v) => `${v > 22 ? "+" + (v - 22) * 4 + " % de chiffre d'affaires. " : ""}Risque de fermeture administrative d'un mois : ${pct([0, .05, .15, .3, .5][v - 22])}.`,
    resoudre: (h, ctx, p, v) => {
      const ca = 1 + (v - 22) * .04;
      if (h.proba(MOMENTS.voisins.risque(p, v))) return { mods: { ca: ca * 11 / 12 }, ok: false, titre: "Fermeture administrative", texte: "La préfecture te ferme un mois. Les voisins sablent le champagne." };
      return { mods: { ca }, ok: true, titre: "Les voisins se calment", texte: v >= 25 ? "Tu as joué gros et ça passe." : "La pétition n'a rien donné." };
    },
  },

  commande: {
    secteurs: ["restaurant", "boulangerie", "tacos", "brasserie", "bar", "boite"],
    preparer: (h, ctx) => {
      const unites = arrondi(600 * echelle(ctx), 50), cout = ctx.j.prix * (ctx.s.achats + .25);
      const _rival = cout * h.entre(1.15, 1.6);
      return { unites, cout, _rival, titre: `Une grosse commande : ${unites} couverts`,
        texte: `Une entreprise organise un séminaire. Tu es en concurrence avec un autre commerce : le moins cher l'emporte. Ton coût est d'environ ${euros(cout)} par couvert.`,
        controle: { type: "curseur", min: Math.floor(cout * .8), max: Math.ceil(ctx.j.prix * 1.6), pas: 1, defaut: Math.round(ctx.j.prix), unite: "€ par couvert" } };
    },
    info: (p, v) => `Marge totale si tu gagnes : ${euros((v - p.cout) * p.unites)}. Tu ne connais pas le prix de l'autre.`,
    resoudre: (h, ctx, p, v) => {
      if (v < p._rival) { const g = (v - p.cout) * p.unites; return { mods: { extra: g }, ok: g >= 0, titre: g >= 0 ? "Contrat signé" : "Contrat signé… à perte", texte: `L'autre proposait ${euros(p._rival)}. Tu ${g >= 0 ? "gagnes" : "perds"} ${euros(Math.abs(g))}.` }; }
      return { mods: {}, ok: false, titre: "Contrat perdu", texte: `L'autre a proposé ${euros(p._rival)} par couvert.` };
    },
  },

  clim: {
    preparer: (h, ctx) => ({ retour: !!ctx.j.climFragile, titre: ctx.j.climFragile ? "La clim réparée a relâché" : "La clim lâche en pleine canicule",
      texte: ctx.j.climFragile ? "La réparation de l'an dernier n'a pas tenu. Cette fois, tu fais quoi ?" : "Il fait 38 °C, la salle est un four.",
      controle: { type: "choix", defaut: "reparer", options: [
        { id: "reparer", nom: "Réparer", detail: "800 € · 40 % de risque qu'elle relâche l'an prochain" },
        { id: "remplacer", nom: "Remplacer", detail: "6 000 € · tranquille pour des années" },
        { id: "rien", nom: "Ne rien faire", detail: "0 € · tu perds des clients tout l'été" }] } }),
    resoudre: (h, ctx, p, v) => {
      ctx.j.climFragile = false;
      if (v === "reparer") { ctx.j.climFragile = true; return { mods: { cout: 800 }, ok: true, titre: "Réparée", texte: "Ça tient… pour l'instant." }; }
      if (v === "remplacer") return { mods: { cout: 6000 }, ok: true, titre: "Clim neuve", texte: "Les clients restent, même en plein cagnard." };
      return { mods: { clients: .93 }, ok: false, titre: "Été difficile", texte: "Tu as perdu environ 7 % de clients sur l'année." };
    },
  },

  critique: {
    secteurs: ["restaurant", "bar", "boulangerie", "tacos", "brasserie", "boite", "casino"],
    preparer: (h, ctx) => ({ _critique: h.proba(1 / 3), titre: "Un client suspect",
      texte: "Il prend des notes, photographie tout, pose plein de questions. Peut-être un critique… ou juste un client bizarre. Combien tu mises pour le chouchouter ?",
      controle: { type: "curseur", min: 0, max: 3000, pas: 100, defaut: 0, unite: "€" } }),
    info: () => "Une chance sur trois que ce soit un vrai critique. Si oui, plus tu as misé, meilleur sera l'article.",
    resoudre: (h, ctx, p, v) => {
      if (p._critique) { const dn = v / 3000 * .35 - .1; return { mods: { cout: v, note: dn }, ok: dn > 0, titre: "C'était un critique !", texte: dn > 0 ? "Super article : ta note grimpe." : "Il t'a trouvé radin. Article tiède." }; }
      return { mods: { cout: v }, ok: v === 0, titre: "Juste un client bizarre", texte: v ? `Reparti ravi. ${euros(v)} envolés.` : "Tu as bien fait de ne rien miser." };
    },
  },

  tournage: {
    preparer: (h, ctx) => { const base = arrondi(4000 * echelle(ctx), 500); return { base, _accepte: h.proba(.5), titre: "Un tournage de film",
      texte: "Une production veut privatiser ton local un samedi entier pour une scène.",
      controle: { type: "choix", defaut: "refuser", options: [
        { id: "accepter", nom: "Accepter", detail: `+${euros(base)} · fermé ce samedi-là` },
        { id: "negocier", nom: `Négocier à ${euros(base * 2)}`, detail: "Une chance sur deux qu'ils aillent ailleurs" },
        { id: "refuser", nom: "Refuser", detail: "Ton samedi habituel" }] } }; },
    resoudre: (h, ctx, p, v) => {
      if (v === "accepter") return { mods: { extra: p.base }, ok: true, titre: "Moteur, action !", texte: `${euros(p.base)} encaissés.` };
      if (v === "negocier") return p._accepte ? { mods: { extra: p.base * 2 }, ok: true, titre: `Ils acceptent ${euros(p.base * 2)}`, texte: "Belle négo." } : { mods: {}, ok: false, titre: "Ils sont partis tourner ailleurs", texte: "Chez un concurrent, évidemment." };
      return { mods: {}, ok: true, titre: "Samedi normal", texte: "Rien de spécial." };
    },
  },

  fournisseur: {
    preparer: (h, ctx) => ({ _hausse: h.proba(.5), titre: "Ton fournisseur propose un contrat",
      texte: "Prix bloqué pendant 2 ans, ou tu restes au prix du marché, qui peut baisser ou flamber.",
      controle: { type: "choix", defaut: "fixe", options: [
        { id: "fixe", nom: "Prix fixe 2 ans", detail: "Achats +3 % cette année et l'an prochain, quoi qu'il arrive" },
        { id: "variable", nom: "Prix du marché", detail: "Une chance sur deux : −10 % ou +15 % sur tes achats" }] } }),
    resoudre: (h, ctx, p, v) => {
      if (v === "fixe") { ctx.j.achatsSuivant = 1.03; return { mods: { achats: 1.03 }, ok: true, titre: "Prix bloqué", texte: p._hausse ? "Bien vu : le marché a flambé de 15 %." : "Dommage : le marché a baissé de 10 %." }; }
      const m = p._hausse ? 1.15 : .9; ctx.j.achatsSuivant = m;
      return { mods: { achats: m }, ok: !p._hausse, titre: p._hausse ? "Le marché flambe" : "Le marché baisse", texte: p._hausse ? "Tes achats prennent 15 %, cette année et la suivante." : "Tes achats baissent de 10 %." };
    },
  },

  collection: {
    secteurs: ["vetements"],
    preparer: (h, ctx) => ({ _demande: h.entre(.75, 1.25), titre: "La nouvelle collection",
      texte: "Combien de pièces tu commandes, par rapport à ce que tu as vendu l'an dernier ? Trop peu, rupture. Trop, invendus bradés.",
      controle: { type: "curseur", min: 50, max: 150, pas: 5, defaut: 100, unite: "%" } }),
    info: () => "La demande réelle sera entre 75 % et 125 % de l'an dernier.",
    resoudre: (h, ctx, p, v) => {
      const stock = v / 100, dem = p._demande;
      if (stock < dem) return { mods: { ca: stock / dem }, ok: stock / dem > .93, titre: "Rupture de stock", texte: `La demande était de ${Math.round(dem * 100)} % : tu as raté ${Math.round((1 - stock / dem) * 100)} % des ventes.` };
      const invendus = (stock - dem) * (ctx.dernier ? ctx.dernier.achats : 150000);
      return { mods: { cout: invendus * .5 }, ok: stock - dem < .08, titre: stock - dem < .08 ? "Bien dosé" : "Invendus", texte: `La demande était de ${Math.round(dem * 100)} %. ${stock - dem >= .08 ? "Tes invendus bradés te coûtent " + euros(invendus * .5) + "." : "Presque rien à brader."}` };
    },
  },

  banque: {
    si: (ctx) => ctx.j.treso < ctx.etat.contexte.budget * .15 || ctx.j.dette > ctx.etat.contexte.budget * 2,
    poids: 3,
    preparer: () => ({ titre: "Ta banque s'inquiète", texte: "Ta conseillère a vu tes comptes. Elle te propose un rendez-vous.",
      controle: { type: "choix", defaut: "rien", options: [
        { id: "renegocier", nom: "Renégocier ta dette", detail: "2 000 € de frais, tes intérêts baissent pour la suite" },
        { id: "rassurer", nom: "La rassurer avec un plan", detail: "Une chance sur deux qu'elle te prête 20 000 € de plus" },
        { id: "rien", nom: "Ne pas y aller", detail: "Elle réduit ce qu'elle peut te prêter" }] } }),
    resoudre: (h, ctx, p, v) => {
      if (v === "renegocier") { ctx.j.remiseTaux = (ctx.j.remiseTaux || 0) + .01; return { mods: { cout: 2000 }, ok: true, titre: "Dette renégociée", texte: "Un point d'intérêt en moins pour la suite." }; }
      if (v === "rassurer") { if (h.proba(.5)) { ctx.j.pretMax += 20000; return { mods: {}, ok: true, titre: "Elle te suit", texte: "20 000 € de prêt possible en plus." }; } return { mods: {}, ok: false, titre: "Elle n'est pas convaincue", texte: "Rien de plus pour l'instant." }; }
      ctx.j.pretMax = Math.max(0, ctx.j.pretMax - 20000);
      return { mods: {}, ok: false, titre: "Ta banque se méfie", texte: "Elle te prêtera 20 000 € de moins." };
    },
  },

  // ---------- Moments propres à un secteur ----------
  chef: {
    secteurs: ["restaurant"],
    preparer: () => ({ titre: "Ton chef veut créer sa propre carte", texte: "Il a des idées plein la tête. Combien de plats tu le laisses changer ?",
      controle: { type: "curseur", min: 0, max: 10, pas: 1, defaut: 0, unite: "plats" } }),
    risque: (p, v) => v * .06,
    info: (p, v) => v ? `Chance que ça marche : ${pct(1 - v * .06)}. Si oui : environ +${v} % de clients et la note monte. Si ça rate : −${(v * 1.5).toFixed(0)} % de clients.` : "Tu gardes ta carte. Le chef boude un peu.",
    resoudre: (h, ctx, p, v) => {
      if (!v) return { mods: { note: -.03 }, ok: true, titre: "Carte inchangée", texte: "Le chef boude, mais les habitués sont rassurés." };
      if (h.proba(MOMENTS.chef.risque(p, v))) return { mods: { clients: 1 - v * .015, note: -.1 }, ok: false, titre: "Les nouveaux plats font un flop", texte: "Les clients réclament les anciens." };
      return { mods: { clients: 1 + v * .01, note: v * .03 }, ok: true, titre: "La nouvelle carte cartonne", texte: "Le bouche-à-oreille fait le reste." };
    },
  },

  farine: {
    secteurs: ["boulangerie"],
    preparer: (h, ctx) => ({ base: ctx.dernier ? ctx.dernier.ca : 450000, titre: "Le prix de la farine explose",
      texte: "Tes achats prennent 12 % cette année. De combien tu montes tes prix pour compenser ?",
      controle: { type: "curseur", min: 0, max: 20, pas: 1, defaut: 0, unite: "%" } }),
    info: (p, v) => { const x = v / 100, effet = p.base * ((1 + x) * (1 - .7 * x) - 1) - p.base * .3 * .12 * (1 - .7 * x); return `Effet estimé sur ton année : ${effet >= 0 ? "+" : "−"}${euros(Math.abs(effet))}${v > 10 ? ". Au-delà de 10 %, les clients râlent." : "."}`; },
    resoudre: (h, ctx, p, v) => {
      const x = v / 100;
      return { mods: { achats: 1.12, ca: (1 + x) * (1 - .7 * x), note: v > 10 ? -.05 : 0 }, ok: v >= 4 && v <= 10, titre: v ? `Baguette +${v} %` : "Prix inchangés",
        texte: v > 10 ? "Les clients râlent, quelques-uns partent chez le concurrent." : v ? "La hausse passe sans trop de bruit." : "Tu absorbes la hausse : tes marges trinquent." };
    },
  },

  match: {
    secteurs: ["bar", "brasserie"],
    preparer: (h, ctx) => ({ _plein: h.proba(.6), gain: arrondi(1800 * echelle(ctx), 100), titre: "Match de Coupe du monde un soir de semaine",
      texte: "Tu installes des écrans géants. Combien d'extras tu prends pour la soirée ?",
      controle: { type: "curseur", min: 0, max: 6, pas: 1, defaut: 0, unite: "extras" } }),
    info: (p, v) => `${euros(v * 600)} d'extras. 60 % de chances que le match fasse le plein, sinon la salle sera à moitié vide.`,
    resoudre: (h, ctx, p, v) => {
      const besoin = p._plein ? 5 : 1, servis = Math.min(besoin, v + 1), g = servis * p.gain;
      return { mods: { extra: g, cout: v * 600 }, ok: g > v * 600, titre: p._plein ? "La salle est pleine !" : "Match peu suivi",
        texte: `Tu encaisses ${euros(g)} de plus${v + 1 < besoin ? ", mais les gens attendaient 20 minutes au comptoir" : v + 1 > besoin + 1 ? ", avec des extras qui regardaient le match" : ""}.` };
    },
  },

  shooting: {
    secteurs: ["coiffeur"],
    preparer: (h, ctx) => ({ _audience: h.choisir([.2, .2, 1, 1, 2]), titre: "Un influenceur propose un shooting",
      texte: "Il publie sur son compte si tu offres des coupes à son équipe. Combien de coupes tu offres ?",
      controle: { type: "curseur", min: 0, max: 30, pas: 2, defaut: 0, unite: "coupes" } }),
    info: (p, v) => `Coût : environ ${euros(v * 35)}. Plus tu offres, plus il en parle. Son audience réelle est une surprise.`,
    resoudre: (h, ctx, p, v) => {
      if (!v) return { mods: {}, ok: true, titre: "Pas de shooting", texte: "Il est allé chez le salon d'en face." };
      const bonus = p._audience * Math.sqrt(v / 30) * .1;
      return { mods: { cout: v * ctx.j.prix, clients: 1 + bonus }, ok: bonus * 100 > 2, titre: p._audience >= 2 ? "La publication explose" : p._audience >= 1 ? "Belle visibilité" : "Son audience était surtout des robots",
        texte: `Environ +${Math.round(bonus * 100)} % de clients cette année.` };
    },
  },

  collab: {
    secteurs: ["vetements"],
    preparer: (h, ctx) => ({ _succes: h.proba(.55), titre: "Une marque te propose une collab exclusive",
      texte: "Elle veut une partie de ton magasin pour ses pièces. Quelle part de ton stock tu lui réserves ?",
      controle: { type: "curseur", min: 0, max: 50, pas: 5, defaut: 0, unite: "%" } }),
    info: (p, v) => `55 % de chances que la collab cartonne : +${Math.round(v / 2)} % de chiffre d'affaires. Sinon : −${Math.round(v * .3)} %.`,
    resoudre: (h, ctx, p, v) => {
      if (!v) return { mods: {}, ok: true, titre: "Collab refusée", texte: "La marque est partie chez un concurrent." };
      return p._succes ? { mods: { ca: 1 + v / 200, note: .05 }, ok: true, titre: "La collab cartonne", texte: "Files d'attente le jour du lancement." }
        : { mods: { ca: 1 - v * .003 }, ok: false, titre: "La collab fait un flop", texte: "Les pièces restent sur les cintres." };
    },
  },

  lowcost: {
    secteurs: ["sport"],
    preparer: (h, ctx) => ({ _force: h.entre(.6, 1), titre: "Une chaîne low cost ouvre à côté",
      texte: "Abonnement à 19,99 €, ouverte 24 h sur 24. Comment tu réagis ?",
      controle: { type: "choix", defaut: "rien", options: [
        { id: "prix", nom: "Baisser tes prix de 15 %", detail: "Tu gardes presque tous tes abonnés, mais tu gagnes moins sur chacun" },
        { id: "cours", nom: "Lancer des cours collectifs", detail: "8 000 € · tu te démarques, tu en perds un peu" },
        { id: "rien", nom: "Ne rien changer", detail: "Tu perds jusqu'à 15 % d'abonnés" }] } }),
    resoudre: (h, ctx, p, v) => {
      if (v === "prix") return { mods: { ca: .85, clients: 1 - .03 * p._force }, ok: true, titre: "Tu tiens tes abonnés", texte: "Mais ta marge prend un coup." };
      if (v === "cours") return { mods: { cout: 8000, clients: 1 - .06 * p._force, note: .1 }, ok: true, titre: "Les cours font la différence", texte: `Tu perds environ ${Math.round(6 * p._force)} % d'abonnés, ceux qui restent sont fidèles.` };
      return { mods: { clients: 1 - .15 * p._force }, ok: p._force < .7, titre: p._force < .7 ? "La chaîne fait moins de dégâts que prévu" : "Hémorragie d'abonnés", texte: `Tu perds environ ${Math.round(15 * p._force)} % d'abonnés.` };
    },
  },

  dj: {
    secteurs: ["boite"],
    preparer: (h, ctx) => ({ _exigence: arrondi(h.entre(6000, 16000), 1000), _pleine: h.proba(.7), gain: arrondi(28000 * echelle(ctx), 1000), titre: "Un DJ star est de passage",
      texte: "Son agent attend ton offre pour une soirée. Combien tu lui proposes ?",
      controle: { type: "curseur", min: 0, max: 20000, pas: 1000, defaut: 0, unite: "€" } }),
    info: () => "Il vient si ton offre atteint son prix, que tu ne connais pas (entre 6 000 et 16 000 €). S'il vient, 70 % de chances que la soirée soit pleine.",
    resoudre: (h, ctx, p, v) => {
      if (v < p._exigence) return { mods: {}, ok: v === 0, titre: "Il ne viendra pas", texte: `Il voulait ${euros(p._exigence)}.` };
      const g = p._pleine ? p.gain : p.gain * .35;
      return { mods: { cout: v, extra: g }, ok: g > v, titre: p._pleine ? "Soirée mythique" : "Il est venu… pour une salle à moitié vide", texte: `Il voulait ${euros(p._exigence)}. La soirée rapporte ${euros(g)}.` };
    },
  },

  meteo: {
    secteurs: ["bateaux"],
    preparer: (h) => ({ _pourri: h.proba(.6), titre: "La météo annonce un été pourri",
      texte: "Les prévisions sont mauvaises. Combien de bateaux tu sors de l'eau pour réduire tes frais ?",
      controle: { type: "curseur", min: 0, max: 50, pas: 10, defaut: 0, unite: "% de la flotte" } }),
    info: (p, v) => `Les prévisions se trompent 4 fois sur 10. Chaque bateau à terre réduit tes frais, mais aussi ce que tu peux louer.`,
    resoudre: (h, ctx, p, v) => {
      const x = v / 100;
      return { mods: { capacite: 1 - x * .9, cout: -x * (ctx.s.fixe + ctx.j.salaries * ctx.s.salaire * .3), clients: p._pourri ? .7 : 1 }, ok: p._pourri ? v >= 20 : v <= 10,
        titre: p._pourri ? "Été pourri, comme annoncé" : "Finalement, grand soleil", texte: p._pourri ? "Les touristes sont restés à l'hôtel." : v ? "Tes bateaux à terre te manquent cruellement." : "Tu as bien fait de ne pas paniquer." };
    },
  },

  tableprivee: {
    secteurs: ["casino"],
    preparer: (h, ctx) => ({ _gagne: h.proba(.55), titre: "Un gros joueur veut une table privée", texte: "Il joue très gros. Quel plafond de mises tu acceptes ?",
      controle: { type: "curseur", min: 0, max: 100000, pas: 5000, defaut: 0, unite: "€" } }),
    info: (p, v) => v ? `55 % de chances de gagner ${euros(v * .3)}, 45 % de perdre ${euros(v * .25)}.` : "Pas de table privée.",
    resoudre: (h, ctx, p, v) => {
      if (!v) return { mods: {}, ok: true, titre: "Pas de table privée", texte: "Il est parti jouer à Monaco." };
      return p._gagne ? { mods: { extra: v * .3 }, ok: true, titre: "La maison gagne", texte: `+${euros(v * .3)}.` } : { mods: { extra: -v * .25 }, ok: false, titre: "Il fait sauter la banque", texte: `−${euros(v * .25)}.` };
    },
  },

  livreur: {
    secteurs: ["tacos"],
    preparer: (h, ctx) => ({ base: (ctx.dernier ? ctx.dernier.ca : 600000) * .15, achats: ctx.s.achats, titre: "Un livreur propose l'exclusivité de nuit",
      texte: "Il livre tous tes tacos après minuit, seulement les tiens. Quelle commission tu lui laisses ?",
      controle: { type: "curseur", min: 15, max: 40, pas: 1, defaut: 25, unite: "%" } }),
    risque: (p, v) => 1 - (v - 15) / 25,
    info: (p, v) => `Chance qu'il accepte : ${pct((v - 15) / 25)}. S'il accepte : environ +${euros(p.base * (1 - p.achats - v / 100))} de marge.`,
    resoudre: (h, ctx, p, v) => {
      if (h.proba((v - 15) / 25)) { const g = p.base * (1 - p.achats - v / 100); return { mods: { extra: g }, ok: true, titre: "Il signe", texte: `Les tacos de minuit te rapportent ${euros(g)} de marge.` }; }
      return { mods: { clients: .97 }, ok: false, titre: "Il signe avec le concurrent", texte: "Il livre maintenant les tacos d'en face." };
    },
  },

  caviste: {
    secteurs: ["brasserie"],
    preparer: (h) => ({ _paye: h.proba(.85), titre: "Un caviste veut tes bières", texte: "Il t'achète jusqu'à 1 000 bouteilles. Combien tu en brasses en plus ?",
      controle: { type: "curseur", min: 0, max: 1000, pas: 100, defaut: 0, unite: "bouteilles" } }),
    info: (p, v) => `Il paie 7 € la bouteille, soit ${euros(v * 7)}. 85 % de chances qu'il paie bien. Chaque centaine de bouteilles réduit d'1 % ta capacité au bar.`,
    resoudre: (h, ctx, p, v) => {
      const mods = { capacite: 1 - v / 1000 * .1, cout: v * 1.5 };
      if (!v) return { mods: {}, ok: true, titre: "Pas de bouteilles", texte: "Tu gardes toute ta bière pour ton bar." };
      if (p._paye) return { mods: { ...mods, extra: v * 7 }, ok: true, titre: "Le caviste paie", texte: `${euros(v * 7)} encaissés, et ta bière arrive chez les cavistes.` };
      return { mods, ok: false, titre: "Le caviste ne paie pas", texte: "Il a déposé le bilan. Tes bouteilles sont perdues." };
    },
  },

  // ---------- Moments pour tous ----------
  quatrejours: {
    si: (ctx) => ctx.j.salaries >= 2,
    preparer: (h, ctx) => ({ n: ctx.j.salaries, titre: "La semaine de 4 jours", texte: "Une partie de l'équipe demande à passer à 4 jours, sans baisse de salaire. Pour combien de salariés tu acceptes ?",
      controle: { type: "curseur", min: 0, max: ctx.j.salaries, pas: 1, defaut: 0, unite: "salariés" } }),
    info: (p, v) => `${v ? "Capacité : −" + Math.round(10 * v / p.n) + " %." : "Capacité inchangée."} ${p.n - v ? "Ceux à qui tu refuses ont chacun 8 % de risque de partir." : "Personne ne risque de partir."}`,
    resoudre: (h, ctx, p, v) => {
      let partis = 0; for (let k = 0; k < p.n - v; k++) if (h.proba(.08)) partis++;
      return { mods: { capacite: (1 - .1 * v / p.n) * Math.pow(.97, partis), note: .05 * v / p.n, cout: partis * 4000 }, ok: partis === 0,
        titre: partis ? `${partis} départ${partis > 1 ? "s" : ""}` : v ? "L'équipe est ravie" : "Personne ne part", texte: partis ? `Recrutements : ${euros(partis * 4000)}.` : v ? "Les clients sentent la bonne ambiance." : "Mais l'ambiance est tendue." };
    },
  },

  urssaf: {
    preparer: (h, ctx) => ({ _chance: ctx.premier && ctx.etat.version >= 2 ? .75 : .5, _controle: h.proba(ctx.premier && ctx.etat.version >= 2 ? .75 : .5), redressement: arrondi(15000 * echelle(ctx), 500), titre: "Rumeur de contrôle URSSAF",
      texte: "Plusieurs commerces du quartier ont été contrôlés. Combien tu dépenses chez ton comptable pour être prêt ?",
      controle: { type: "curseur", min: 0, max: 5000, pas: 500, defaut: 0, unite: "€" } }),
    info: (p, v) => `${p._chance > .5 ? "Tu es 1er : 3 chances sur 4" : "Une chance sur deux"} d'être contrôlé. Redressement estimé : ${euros(p.redressement * (1 - v / 5000 * .8))}.`,
    resoudre: (h, ctx, p, v) => {
      if (!p._controle) return { mods: { cout: v }, ok: v === 0, titre: "Pas de contrôle", texte: v ? `${euros(v)} de précautions pour rien… cette fois.` : "Ouf." };
      const r = p.redressement * (1 - v / 5000 * .8);
      return { mods: { cout: v + r }, ok: v >= 2500, titre: "Contrôlé", texte: `Redressement : ${euros(r)}.` };
    },
  },

  evenement: {
    // le grand événement de la ville : une fois par partie, la même année pour tout le monde
    si: (ctx) => ctx.an === ctx.etat.anneeEvenement,
    poids: 100,
    preparer: (h, ctx) => {
      const ev = evenementDe(ctx.etat);
      if (ev.negatif) return { ev, negatif: true, titre: `${ev.ic} ${ev.nom}`, texte: `${ev.desc} Comment tu encaisses le coup ?`,
        controle: { type: "choix", defaut: "dos", options: [
          { id: "dos", nom: "Faire le dos rond", detail: "Rien à payer, −15 % de clients cette année" },
          { id: "livraison", nom: "Lancer la livraison", detail: "6 000 €, la perte tombe à −5 %" },
          { id: "renover", nom: "En profiter pour rénover", detail: "15 000 €, −20 % cette année, mais rénovation durable" }] } };
      const m = (ev.pour || {})[ctx.j.secteur] || 1;
      return { ev, _besoin: h.choisir([1, 1, 1, 4, 4, 4, 4, 4, 7, 7]), gain: arrondi(2600 * echelle(ctx) * m, 100), titre: `${ev.ic} ${ev.nom}`,
        texte: `${ev.desc} Combien d'extras tu prends ? Personne ne sait à l'avance si la foule passera chez toi.`,
        controle: { type: "curseur", min: 0, max: 8, pas: 1, defaut: 0, unite: "extras" } };
    },
    info: (p, v) => p.negatif ? "" : `${euros(v * 900)} de salaires. Affluence : 30 % faible, 50 % forte, 20 % énorme.`,
    resoudre: (h, ctx, p, v) => {
      if (p.negatif) {
        if (v === "livraison") return { mods: { clients: .95, cout: 6000 }, ok: true, titre: "La livraison sauve les meubles", texte: "Tu limites la casse à −5 % de clients." };
        if (v === "renover") { ctx.j.renov += 1; return { mods: { clients: .8, cout: 15000 }, ok: true, titre: "Rénové pour la réouverture", texte: "Année difficile, mais ta salle attirera plus de monde ensuite." }; }
        return { mods: { clients: .85 }, ok: false, titre: "Une année à serrer les dents", texte: "−15 % de clients pendant les travaux." };
      }
      const servis = Math.min(p._besoin, v + 1), g = servis * p.gain;
      const nom = p._besoin === 1 ? "faible" : p._besoin === 4 ? "forte" : "énorme";
      return { mods: { extra: g, cout: v * 900 }, ok: g > v * 900, titre: `Affluence ${nom}`, texte: `Tu encaisses ${euros(g)} de plus${v + 1 < p._besoin ? ", mais tu as refusé du monde" : v > p._besoin ? ", avec des extras qui se tournaient les pouces" : ""}.` };
    },
  },
};

// Remplace un salarié qui part par un nouveau venu.
function remplacer(h, j, nom) {
  const pris = new Set(j.equipe.map((p) => p.nom));
  const i = j.equipe.findIndex((p) => p.nom === nom);
  const nouveau = { nom: h.choisir(PRENOMS.filter((n) => !pris.has(n))) || "Alex", trait: h.choisir(TRAITS), neuf: true };
  if (i >= 0) j.equipe[i] = nouveau; else j.equipe.push(nouveau);
}
// L'équipe nommée suit le nombre de salariés.
function ajusterEquipe(h, j) {
  j.equipe = j.equipe || [];
  j.equipe.forEach((p) => (p.neuf = false));
  while (j.equipe.length < j.salaries) { const pris = new Set(j.equipe.map((p) => p.nom)); j.equipe.push({ nom: h.choisir(PRENOMS.filter((n) => !pris.has(n))) || "Alex", trait: h.choisir(TRAITS), neuf: true }); }
  if (j.equipe.length > j.salaries) j.equipe.length = j.salaries;
}

const EVENEMENTS_VILLE = {
  paris: [{ id: "fashion", ic: "👗", nom: "Fashion Week", desc: "Le quartier déborde pendant une semaine." },
    { id: "nuitblanche", ic: "🌙", nom: "Nuit Blanche", desc: "Toute la ville dehors jusqu'au matin : bars, restos et boîtes en profitent le plus.", pour: { bar: 1.4, restaurant: 1.2, boite: 1.5, tacos: 1.3, coiffeur: .3, sport: .3, vetements: .6 } }],
  lyon: [{ id: "lumieres", ic: "🕯️", nom: "Fête des Lumières", desc: "Des millions de visiteurs sur 4 soirs." },
    { id: "tram", negatif: true, ic: "🚧", nom: "Les travaux du tram", desc: "Ta rue est éventrée pour un an : beaucoup moins de passage." }],
  lille: [{ id: "braderie", ic: "🛍️", nom: "Braderie de Lille", desc: "Le plus grand marché aux puces d'Europe, tout le week-end." },
    { id: "noel", ic: "🎄", nom: "Marché de Noël", desc: "Des semaines de foule : restauration, brasserie et boutiques en profitent le plus.", pour: { restaurant: 1.3, brasserie: 1.4, vetements: 1.3, boulangerie: 1.2, sport: .4, coiffeur: .5 } }],
  nice: [{ id: "carnaval", ic: "🎭", nom: "Carnaval de Nice", desc: "Deux semaines de défilés devant ta porte." },
    { id: "jazz", ic: "🎷", nom: "Nice Jazz Festival", desc: "Une semaine de concerts : les sorties du soir explosent.", pour: { bar: 1.4, restaurant: 1.3, casino: 1.3, boite: 1.2, coiffeur: .4, sport: .4 } }],
  marseille: [{ id: "croisieres", ic: "🚢", nom: "Saison des croisières", desc: "Des paquebots géants accostent chaque matin." },
    { id: "velodrome", ic: "⚽", nom: "Match au Vélodrome", desc: "Soir de grand match : bars et tacos pleins, les boutiques ferment plus tôt.", pour: { bar: 1.6, tacos: 1.6, brasserie: 1.4, restaurant: 1, vetements: .2, coiffeur: .2, sport: .5 } }],
};
const evenementDe = (etat) => { const l = EVENEMENTS_VILLE[D.LIEUX[etat.contexte.lieu].ville]; return l[Math.floor(flux(etat.graine, "evenement-ville").nombre() * l.length)]; };

// ======================= Affaires du quartier =======================
// Tout le monde joue la même affaire, chacun en secret, avec un curseur.
// gain(ctxs, valeurs, i) : ce que gagne le joueur i ; le moteur cherche ensuite le meilleur choix
// possible pour chacun (les autres choix étant connus) afin d'afficher la part du gain captée.
const AFFAIRES = {
  appel: {
    nom: "Appel d'offres de la mairie",
    preparer: (h, ctxs) => {
      const unites = arrondi(h.entre(2000, 4000), 100);
      const couts = ctxs.map((c) => { const plein = c.dernier ? c.dernier.remplissage : .7; return Math.round(c.j.prix * (c.s.achats + .2) * (1 + Math.max(0, plein - .8) * 1.5)); });
      return { unites, couts, texte: `La mairie cherche un prestataire pour ${unites} repas, coffrets ou prestations. Offres sous enveloppe : la moins chère l'emporte. Tu gagnes ta marge, pas le contrat.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: Math.floor(couts[i] * .7), max: Math.ceil(couts[i] * 2.5), pas: 1, defaut: Math.round(couts[i] * 1.5), unite: "€ l'unité", aide: `Ton coût : ${euros(couts[i])} l'unité${c.dernier && c.dernier.remplissage > .8 ? " (tu es presque plein, ça te coûte plus cher)" : ""}.` })) };
    },
    gain: (p, v, i) => { const min = Math.min(...v); const gagnants = v.map((x, k) => x === min ? k : -1).filter((k) => k >= 0); return gagnants[0] === i ? (v[i] - p.couts[i]) * p.unites : 0; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  soldes: {
    nom: "Les soldes du quartier",
    preparer: (h, ctxs) => ({ texte: "Le quartier organise ses soldes. Choisis ta remise : les clients vont vers les plus grosses, surtout dans ton secteur. Si tout le monde casse ses prix, tout le monde perd sa marge.",
      base: ctxs.map((c) => (c.dernier ? c.dernier.ca : 300000) * .25 * (1 - c.s.achats)), achats: ctxs.map((c) => c.s.achats), secteurs: ctxs.map((c) => c.j.secteur),
      controles: ctxs.map(() => ({ type: "curseur", min: 0, max: 50, pas: 5, defaut: 0, unite: "%" })) }),
    gain: (p, v, i) => {
      const r = v[i] / 100, autres = v.filter((_, k) => k !== i).map((x, k) => ({ r: x / 100, meme: p.secteurs[k >= i ? k + 1 : k] === p.secteurs[i] }));
      const pression = autres.reduce((a, o) => a + o.r * (o.meme ? 1 : .35), 0) / Math.max(1, autres.length);
      const volume = Math.max(.4, 1 + 2.2 * r - 1.6 * pression);
      const margeUnitaire = (1 - r - p.achats[i]) / (1 - p.achats[i]);
      return p.base[i] * (volume * margeUnitaire - (1 - .9 * pression));
    },
    detail: (p, v) => v.map((x) => x + " %"),
  },
  cagnotte: {
    nom: "La cagnotte du quartier",
    preparer: (h, ctxs) => {
      const interet = { bar: 1.5, restaurant: 1.3, boite: 1.4, tacos: 1.3, brasserie: 1.5, boulangerie: 1, vetements: 1.1, coiffeur: .3, sport: .3, casino: 1.2, bateaux: .8 };
      const gains = ctxs.map((c) => arrondi((c.dernier ? c.dernier.ca : 300000) * .03 * (interet[c.j.secteur] || 1), 500));
      const seuil = arrondi(gains.reduce((a, b) => a + b, 0) * h.entre(.45, .7), 1000);
      const nom = h.choisir(["les illuminations de Noël", "la Fête de la musique", "le marché nocturne"]);
      return { seuil, gains, nom, texte: `Le quartier cotise pour ${nom}. Seuil à atteindre : ${euros(seuil)}. Si c'est atteint, tout le quartier en profite, et les cotisants un peu plus. Si c'est raté, chacun est remboursé.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: arrondi(seuil * .8, 500), pas: 500, defaut: 0, unite: "€", aide: `Si le seuil est atteint, tu gagnes environ ${euros(gains[i])}, plus un bonus si tu as cotisé.` })) };
    },
    gain: (p, v, i) => { const total = v.reduce((a, b) => a + b, 0); if (total < p.seuil) return 0; return p.gains[i] * (1 + .4 * v[i] / total) - v[i]; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  penurie: {
    nom: "La pénurie",
    preparer: (h, ctxs) => {
      const besoins = ctxs.map((c) => arrondi((c.dernier ? c.dernier.achats : 100000) * .2, 500));
      const stock = besoins.reduce((a, b) => a + b, 0) * h.entre(.65, .9);
      const nom = h.choisir(["Grève des livreurs", "Rupture chez le grossiste", "Pénurie de matière première"]);
      return { besoins, stock, nom, texte: `${nom} : le stock disponible est limité. Réserve ce qu'il te faut. Si le total demandé dépasse le stock, tout le monde est servi au prorata, et plus cher.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: besoins[i] * 2, pas: 500, defaut: besoins[i], unite: "€ de marchandise", aide: `Ton besoin habituel : ${euros(besoins[i])}. Chaque euro manquant te fait perdre environ 1,5 € de ventes.` })) };
    },
    gain: (p, v, i) => {
      const total = v.reduce((a, b) => a + b, 0), ratio = total > p.stock ? p.stock / total : 1;
      const recu = v[i] * ratio, surcout = total > p.stock ? .5 * (total / p.stock - 1) : 0;
      const manque = Math.max(0, p.besoins[i] - recu), surplus = Math.max(0, recu - p.besoins[i]);
      return -manque * 1.5 - recu * surcout - surplus * .6;
    },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  fonds: {
    nom: "Un concurrent vend son fonds",
    preparer: (h, ctxs) => {
      const secteur = h.choisir(ctxs.map((c) => c.j.secteur));
      const valeurs = ctxs.map((c) => arrondi((c.dernier ? c.dernier.ca : 300000) * (c.j.secteur === secteur ? .25 : .07), 1000));
      return { secteur, valeurs, texte: `${/^(boutique|salle|boîte|boulangerie|location|micro)/i.test(D.SECTEURS[secteur].nom) ? "Une" : "Un"} ${D.SECTEURS[secteur].nom.toLowerCase()} du quartier ferme et vend sa clientèle. Offres sous enveloppe, le plus offrant l'emporte. Sa clientèle vaut bien plus pour quelqu'un du même secteur.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: valeurs[i] * 2, pas: 1000, defaut: 0, unite: "€", aide: `Pour toi, sa clientèle vaut environ ${euros(valeurs[i])} sur la suite de la partie.` })) };
    },
    gain: (p, v, i) => { const max = Math.max(...v); return max > 0 && v.indexOf(max) === i ? p.valeurs[i] - v[i] : 0; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  stands: {
    nom: "Les stands du salon",
    preparer: (h, ctxs) => {
      const places = Math.max(1, ctxs.length - 1);
      const valeurs = ctxs.map((c) => arrondi((c.dernier ? c.dernier.ca : 300000) * .045, 500));
      return { places, valeurs, texte: `Le quartier organise un salon, mais il n'y a que ${places} stand${places > 1 ? "s" : ""} pour ${ctxs.length} commerces. Offres sous enveloppe : les plus offrants ont un stand et paient leur offre. Le dernier n'a rien.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: arrondi(valeurs[i] * 1.5, 500), pas: 500, defaut: 0, unite: "€", aide: `Un stand te rapporterait environ ${euros(valeurs[i])}.` })) };
    },
    gain: (p, v, i) => { const ordre = v.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, p.places).map((x) => x[1]); return ordre.includes(i) ? p.valeurs[i] - v[i] : 0; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  horaires: {
    nom: "La guerre des horaires",
    preparer: (h, ctxs) => {
      const pots = [0, 1, 2, 3, 4, 5].map((k) => arrondi(ctxs.reduce((a, c) => a + (c.dernier ? c.dernier.ca : 300000), 0) * .012 * (1 - k / 7), 100));
      const couts = ctxs.map((c) => arrondi(Math.max(1, c.j.salaries) * D.SECTEURS[c.j.secteur].salaire * .02, 100));
      return { pots, couts, texte: "Le quartier veut animer ses soirées. Chacun choisit jusqu'à quelle heure il reste ouvert après 20 h. Les clients de fin de soirée se partagent entre ceux qui sont encore ouverts. Chaque heure en plus coûte des salaires.",
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: 6, pas: 1, defaut: 0, unite: "h après 20 h", aide: `Chaque heure en plus : ${euros(couts[i])} de salaires. La première heure est la plus rentable, la dernière la moins.` })) };
    },
    gain: (p, v, i) => { let g = 0; for (let k = 0; k < v[i]; k++) g += p.pots[k] / v.filter((x) => x > k).length; return g - v[i] * p.couts[i]; },
    detail: (p, v) => v.map((x) => x ? "ferme à " + (20 + x) % 24 + " h" : "ferme à 20 h"),
  },
  groupe: {
    nom: "L'achat groupé",
    preparer: (h, ctxs) => {
      const besoins = ctxs.map((c) => arrondi((c.dernier ? c.dernier.achats : 100000) * .25, 500));
      const seuil = arrondi(besoins.reduce((a, b) => a + b, 0) * h.entre(.6, .9), 1000);
      return { besoins, seuil, texte: `Un grossiste fait −15 % si le quartier lui commande au moins ${euros(seuil)} au total. Seuls ceux qui ont commandé en profitent. Si le seuil n'est pas atteint, tu paies plein pot, et ce que tu as commandé en trop te reste sur les bras.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: besoins[i] * 2, pas: 500, defaut: 0, unite: "€ de commande", aide: `Ton besoin sur la période : ${euros(besoins[i])}.` })) };
    },
    gain: (p, v, i) => { const total = v.reduce((a, b) => a + b, 0), trop = Math.max(0, v[i] - p.besoins[i]); return total >= p.seuil ? .15 * Math.min(v[i], p.besoins[i]) - .3 * trop : -.45 * trop; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  guide: {
    nom: "Le passage du guide",
    preparer: (h, ctxs) => {
      const valeurs = ctxs.map((c) => arrondi((c.dernier ? c.dernier.ca : 300000) * .06, 500));
      const nom = h.choisir(["un guide gastronomique célèbre", "une émission de télé locale", "un blog suivi par toute la ville"]);
      return { valeurs, nom, texte: `${nom.charAt(0).toUpperCase() + nom.slice(1)} ne mettra en avant qu'un seul commerce du quartier. Chacun choisit ce qu'il dépense pour se faire remarquer. Seul le plus gros investisseur est choisi, mais tout le monde paie ce qu'il a dépensé.`,
        controles: ctxs.map((c, i) => ({ type: "curseur", min: 0, max: arrondi(valeurs[i] * 1.2, 500), pas: 500, defaut: 0, unite: "€", aide: `Être choisi te rapporterait environ ${euros(valeurs[i])}.` })) };
    },
    gain: (p, v, i) => { const max = Math.max(...v); return (max > 0 && v.indexOf(max) === i ? p.valeurs[i] : 0) - v[i]; },
    detail: (p, v) => v.map((x) => euros(x)),
  },
  noel: {
    nom: "Le marché de Noël",
    preparer: (h, ctxs) => {
      const bases = ctxs.map((c) => arrondi((c.dernier ? c.dernier.ca : 300000) * .03, 500));
      const poids = { entree: 3, allee: 2, fond: 1.2 }, loyers = { entree: 3000, allee: 1500, fond: 500 };
      return { bases, poids, loyers, texte: "Le marché de Noël ouvre et chaque commerce y tient un chalet. Trois emplacements : l'entrée, l'allée centrale ou le fond. Plus vous êtes nombreux au même endroit, plus vous vous partagez les clients.",
        controles: ctxs.map(() => ({ type: "choix", defaut: "allee", options: [
          { id: "entree", nom: "L'entrée", detail: "Énorme passage, chalet à 3 000 €" },
          { id: "allee", nom: "L'allée centrale", detail: "Bon passage, chalet à 1 500 €" },
          { id: "fond", nom: "Le fond", detail: "Peu de passage, chalet à 500 €" }] })) };
    },
    gain: (p, v, i) => p.bases[i] * p.poids[v[i]] / v.filter((x) => x === v[i]).length - p.loyers[v[i]],
    detail: (p, v) => v.map((x) => ({ entree: "l'entrée", allee: "l'allée", fond: "le fond" })[x]),
  },
};

// ======================= Innovations par secteur =======================
// [id, nom, coût, effet, risque d'échec]
const INNOVATIONS = {
  restaurant: [["livraison", "Livraison à domicile", 10000, { ca: 1.12 }, .25], ["brunch", "Brunch du dimanche", 5000, { clients: 1.08 }, .2], ["privatisation", "Privatisation pour les événements", 9000, { ca: 1.1 }, .25]],
  boulangerie: [["snacking", "Formules du midi", 6000, { ca: 1.1 }, .2], ["commandes", "Commandes en ligne", 8000, { clients: 1.07 }, .2], ["gateaux", "Gâteaux sur commande", 5000, { ca: 1.08 }, .2]],
  bar: [["quiz", "Soirées quiz le mardi", 8000, { clients: 1.1 }, .25], ["emporter", "Cocktails à emporter", 6000, { ca: 1.07 }, .2], ["chauffee", "Terrasse chauffée l'hiver", 9000, { clients: 1.1 }, .2]],
  coiffeur: [["produits", "Vente de produits", 5000, { ca: 1.1 }, .2], ["barbier", "Coin barbier", 7000, { clients: 1.1 }, .25], ["rdv", "Prise de rendez-vous en ligne", 4000, { clients: 1.07 }, .15]],
  vetements: [["eshop", "Site de vente en ligne", 15000, { ca: 1.2 }, .3], ["retouches", "Atelier retouches", 4000, { clients: 1.06 }, .15], ["capsule", "Collection capsule avec un créateur", 12000, { ca: 1.14 }, .3]],
  sport: [["cours", "Cours en ligne", 10000, { ca: 1.12 }, .25], ["coaching", "Coaching personnalisé", 6000, { ca: 1.08 }, .2], ["pleinair", "Cours collectifs en plein air", 5000, { clients: 1.08 }, .2]],
  boite: [["djs", "Soirées avec DJ connus", 20000, { clients: 1.15 }, .35], ["vip", "Carré VIP", 12000, { ca: 1.1 }, .25], ["etudiants", "Soirées étudiantes en semaine", 8000, { clients: 1.1 }, .25]],
  bateaux: [["coucher", "Sorties coucher de soleil", 8000, { ca: 1.12 }, .2], ["permis", "Stages de permis bateau", 10000, { clients: 1.1 }, .25], ["paddle", "Location de paddles et kayaks", 7000, { clients: 1.08 }, .2]],
  casino: [["poker", "Tournois de poker", 15000, { clients: 1.1 }, .25], ["spectacles", "Soirées spectacle", 20000, { ca: 1.12 }, .3], ["panoramique", "Restaurant panoramique", 25000, { ca: 1.14 }, .3]],
  tacos: [["livraison", "Livraison la nuit", 7000, { ca: 1.12 }, .2], ["geant", "Le tacos géant à partager", 3000, { clients: 1.06 }, .15], ["sauce", "Sauce maison vendue en supermarché", 10000, { ca: 1.12 }, .3]],
  brasserie: [["visites", "Visites de la brasserie", 5000, { clients: 1.08 }, .15], ["cavistes", "Vente aux cavistes", 12000, { ca: 1.15 }, .3], ["festival", "Festival de la bière", 8000, { clients: 1.12 }, .25]],
};

// ======================= Partenariats =======================
// Paires de secteurs complémentaires : les deux gagnent des clients pendant 3 ans.
// Chaque secteur commun a exactement 2 partenaires possibles (un cycle) : personne n'est avantagé.
// Les secteurs propres à une ville en ont 2 aussi.
const PARTENARIATS = [
  ["restaurant", "bar", "Dîner + dernier verre"], ["bar", "boite", "Before + soirée"], ["boite", "vetements", "La tenue de soirée"],
  ["vetements", "coiffeur", "Nouvelle coupe, nouveau look"], ["coiffeur", "sport", "Prendre soin de soi"], ["sport", "boulangerie", "Le petit-déj d'après séance"],
  ["boulangerie", "restaurant", "Le pain du chef"],
  ["tacos", "bar", "La faim de fin de soirée"], ["tacos", "boite", "Le tacos de 4 h du matin"],
  ["brasserie", "restaurant", "La bière maison au menu"], ["brasserie", "bar", "La pression du voisin"],
  ["bateaux", "restaurant", "Sortie en mer + dîner"], ["bateaux", "sport", "Le paddle du dimanche"],
  ["casino", "restaurant", "Dîner + soirée au casino"], ["casino", "boite", "Après le casino, la piste"],
];
const partenariat = (a, b) => PARTENARIATS.find((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));

// ======================= Coups en douce =======================
const COUPS = {
  avis: { nom: "Campagne de faux avis", prix: 5000, risque: .15, effet: "Sa note des clients chute." },
  signalement: { nom: "Le signaler aux contrôles", prix: 8000, risque: .2, effet: "Contrôle surprise : amende et fermeture deux semaines." },
  debauchage: { nom: "Débaucher un de ses salariés", prix: 10000, risque: .25, effet: "Tu lui prends un salarié, qui rejoint ton équipe." },
};
const RECIDIVE = .1, AVOCAT = { prix: 4000, bonus: .35 };

// ======================= Défis personnels =======================
// test(b, c, x) : b = bilan du joueur, c = défi tiré, x = { bilans, classement, id }
const DEFIS = [
  { id: "clients", texte: (c) => `Dépasse ${c.cible} clients par jour`, cible: (ctx) => Math.round((ctx.dernier ? ctx.dernier.clients : 50) * 1.1), test: (b, c) => b.clients >= c.cible },
  { id: "treso", texte: (c) => `Termine l'année avec plus de ${euros(c.cible)} en caisse`, cible: (ctx) => arrondi(ctx.j.treso + 25000, 5000), test: (b, c) => b.treso >= c.cible },
  { id: "refus", texte: () => "Ne refuse aucun client de l'année", cible: () => 0, test: (b) => b.refuses < 1 },
  { id: "note", texte: (c) => `Atteins une note de ${String(c.cible).replace(".", ",")}`, cible: (ctx) => Math.min(5, Math.round((ctx.j.note + .2) * 10) / 10), test: (b, c) => b.note >= c.cible },
  { id: "resultat", texte: (c) => `Fais un résultat d'au moins ${euros(c.cible)}`, si: (ctx) => ctx.dernier, cible: (ctx) => arrondi(Math.max(10000, ctx.dernier.resultat * 1.1), 5000), test: (b, c) => b.resultat >= c.cible },
  { id: "ca", texte: (c) => `Fais au moins ${euros(c.cible)} de chiffre d'affaires`, si: (ctx) => ctx.dernier, cible: (ctx) => arrondi(ctx.dernier.ca * 1.08, 5000), test: (b, c) => b.ca >= c.cible },
  { id: "plein", texte: () => "Remplis ta salle à au moins 90 %", cible: () => .9, test: (b) => b.remplissage >= .9 },
  { id: "progres", texte: (c) => `Fais mieux que ton résultat de l'an dernier (${euros(c.cible)})`, si: (ctx) => ctx.dernier, cible: (ctx) => Math.round(ctx.dernier.resultat), test: (b, c) => b.resultat > c.cible },
  { id: "duel", texte: (c) => `Duel : fais un meilleur résultat que ${c.nom}`, si: (ctx) => Object.keys(ctx.etat.joueurs).length >= 2,
    cible: (ctx, h) => { const autres = Object.values(ctx.etat.joueurs).filter((x) => x.id !== ctx.j.id); const a = h ? h.choisir(autres) : autres[0]; return a.id; },
    nom: (ctx, id) => ctx.etat.joueurs[id].nom, test: (b, c, x) => b.resultat > x.bilans[c.cible].resultat },
  { id: "top2", texte: () => "Finis l'année dans le top 2 du classement", si: (ctx) => Object.keys(ctx.etat.joueurs).length >= 3, cible: () => 2, test: (b, c, x) => x.classement.indexOf(x.id) < 2 },
  { id: "marge", texte: (c) => `Garde une marge d'au moins ${Math.round(c.cible * 100)} % (résultat sur chiffre d'affaires)`, si: (ctx) => ctx.dernier && ctx.dernier.ca > 0, cible: (ctx) => Math.max(.04, Math.round(Math.max(0, ctx.dernier.resultat / ctx.dernier.ca) * 100 + 2) / 100), test: (b, c) => b.ca > 0 && b.resultat / b.ca >= c.cible },
  { id: "salaires", texte: (c) => `Garde tes salaires sous ${Math.round(c.cible * 100)} % de ton chiffre d'affaires`, si: (ctx) => ctx.dernier && ctx.dernier.ca > 0, cible: (ctx) => Math.round(Math.max(.1, ctx.dernier.salaires / ctx.dernier.ca - .02) * 100) / 100, test: (b, c) => b.ca > 0 && b.salaires / b.ca <= c.cible },
];
const BONUS_DEFI = 5000;

module.exports = { evenementDe, MOMENTS, AFFAIRES, INNOVATIONS, PARTENARIATS, partenariat, COUPS, RECIDIVE, AVOCAT, DEFIS, BONUS_DEFI, EVENEMENTS_VILLE, PRENOMS, TRAITS, ajusterEquipe, remplacer, euros };
