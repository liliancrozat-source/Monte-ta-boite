// Données du jeu : lieux, secteurs, règles, climats, profils, banques, conditions de victoire.
// Tous les chiffres sont des valeurs de jeu, à régler avec le simulateur (outils/simuler.js).

// ---------- Secteurs ----------
// bandes : fourchettes de prix par gamme ; base : clients/jour potentiels pour un commerce seul
// dans un quartier moyen, au milieu de gamme ; prod : clients/jour servis par salarié ;
// dens : clients/jour qu'un m² peut accueillir ; jours : jours d'ouverture par an ;
// vol : irrégularité de la demande d'une année sur l'autre ; fixe : coûts fixes annuels hors loyer.
const SECTEURS = {
  restaurant: { nom: "Restaurant", ic: "🍽️", unite: "le repas", bandes: { entree: [12, 18], milieu: [18, 30], premium: [30, 60] }, achats: .32, prod: 15, dens: 1, salaire: 36000, min: 50, base: 108, jours: 300, vol: .08, fixe: 15000, demarrage: 1 },
  boulangerie: { nom: "Boulangerie-café", ic: "🥐", unite: "le ticket", bandes: { entree: [3, 6], milieu: [6, 10], premium: [10, 16] }, achats: .30, prod: 60, dens: 4, salaire: 32000, min: 35, base: 215, jours: 310, vol: .04, fixe: 12000, demarrage: 1 },
  bar: { nom: "Bar", ic: "🍸", unite: "le verre", bandes: { entree: [6, 9], milieu: [9, 13], premium: [13, 20] }, achats: .25, prod: 40, dens: 2, salaire: 34000, min: 35, base: 165, jours: 300, vol: .15, fixe: 8000, demarrage: 1 },
  coiffeur: { nom: "Coiffeur", ic: "✂️", unite: "la coupe", bandes: { entree: [15, 25], milieu: [25, 45], premium: [45, 90] }, achats: .10, prod: 8, dens: .35, salaire: 30000, min: 35, base: 58, jours: 290, vol: .05, fixe: 5000, demarrage: 1 },
  vetements: { nom: "Boutique de vêtements", ic: "👕", unite: "le panier moyen", bandes: { entree: [15, 30], milieu: [30, 60], premium: [60, 140] }, achats: .50, prod: 14, dens: 1, salaire: 30000, min: 35, base: 53, jours: 300, vol: .12, fixe: 6000, demarrage: 1 },
  sport: { nom: "Salle de sport", ic: "🏋️", unite: "l'abonnement mensuel", bandes: { entree: [15, 25], milieu: [25, 45], premium: [45, 90] }, achats: .05, prod: 150, dens: 10, salaire: 30000, min: 90, base: 1800, jours: 0, mensuel: true, vol: .05, fixe: 15000, demarrage: .6 },
  boite: { nom: "Boîte de nuit", ic: "🪩", unite: "l'entrée avec une conso", bandes: { entree: [12, 18], milieu: [18, 28], premium: [28, 45] }, achats: .22, prod: 60, dens: 3, salaire: 34000, min: 120, base: 170, jours: 150, vol: .25, fixe: 40000, demarrage: 1 },
  // secteurs propres à une ville
  bateaux: { nom: "Location de bateaux", ic: "⛵", unite: "la demi-journée", bandes: { entree: [90, 150], milieu: [150, 250], premium: [250, 450] }, achats: .15, prod: 4, dens: 10, salaire: 32000, min: 35, base: 7, jours: 200, vol: .2, fixe: 25000, demarrage: 1, ville: "marseille" },
  casino: { nom: "Casino", ic: "🎰", unite: "la soirée d'un joueur", bandes: { entree: [40, 70], milieu: [70, 110], premium: [110, 180] }, achats: .6, prod: 20, dens: 1, salaire: 36000, min: 120, base: 22, jours: 360, vol: .1, fixe: 40000, demarrage: 1, ville: "nice" },
  tacos: { nom: "French tacos", ic: "🌯", unite: "le tacos", bandes: { entree: [6, 9], milieu: [9, 12], premium: [12, 16] }, achats: .35, prod: 50, dens: 3, salaire: 30000, min: 35, base: 150, jours: 340, vol: .04, fixe: 8000, demarrage: 1, ville: "lyon", premiumDur: true },
  brasserie: { nom: "Micro-brasserie", ic: "🍺", unite: "la pinte", bandes: { entree: [5, 8], milieu: [8, 12], premium: [12, 18] }, achats: .15, prod: 35, dens: 2, salaire: 33000, min: 60, base: 140, jours: 300, vol: .1, fixe: 22000, demarrage: 1, ville: "lille" },
};

// ---------- Lieux ----------
// loyer : €/m²/mois ; affluence, pouvoir (d'achat), touristes : multiplicateurs autour de 1 ;
// gouts : attirance propre à chaque secteur (tirée à ±25 % autour de cette base à chaque partie).
const LIEUX = {
  marais: { nom: "Le Marais", ville: "paris", loyer: 80, affluence: 1.1, pouvoir: 1.15, touristes: 1.2, desc: "Boutiques, bars et touristes toute l'année", gouts: { vetements: 1.3, bar: 1.25, restaurant: 1.05, sport: .9, boite: .8 } },
  champs: { nom: "Champs-Élysées", ville: "paris", loyer: 120, affluence: 1.3, pouvoir: 1.35, touristes: 1.4, desc: "Loyers très chers, clientèle aisée et internationale", gouts: { vetements: 1.2, restaurant: 1.15, boite: 1.2, coiffeur: .9, boulangerie: .85 } },
  montmartre: { nom: "Montmartre", ville: "paris", loyer: 55, affluence: 1.05, pouvoir: .95, touristes: 1.4, desc: "Village touristique, très creux hors saison", gouts: { restaurant: 1.25, bar: 1.1, boulangerie: 1.1, sport: .8 } },
  chatelet: { nom: "Châtelet-Les Halles", ville: "paris", loyer: 80, affluence: 1.35, pouvoir: .85, touristes: 1, desc: "Énorme passage, clients pressés et peu fidèles", gouts: { boulangerie: 1.25, vetements: 1.1, restaurant: .95, coiffeur: .9 } },
  canal: { nom: "Canal Saint-Martin", ville: "paris", loyer: 55, affluence: .9, pouvoir: 1.1, touristes: .7, desc: "Clientèle locale aisée et fidèle, peu de touristes", gouts: { bar: 1.3, restaurant: 1.1, coiffeur: 1.1, sport: 1.1, boite: .7 } },
  barbes: { nom: "Barbès", ville: "paris", loyer: 45, affluence: 1.15, pouvoir: .7, touristes: .6, desc: "Loyers bas, énorme volume, petits budgets", gouts: { boulangerie: 1.2, coiffeur: 1.25, vetements: 1.1, bar: .85 } },
  vieuxport: { nom: "Vieux-Port, Marseille", ville: "marseille", loyer: 50, affluence: 1, pouvoir: .9, touristes: 1.3, saison: true, desc: "Croisiéristes en masse l'été, très creux l'hiver", gouts: { bateaux: 1.3, restaurant: 1.15, bar: 1.1 } },
  promenade: { nom: "Promenade des Anglais, Nice", ville: "nice", loyer: 85, affluence: 1, pouvoir: 1.25, touristes: 1.3, saison: true, desc: "Le plus saisonnier, clientèle aisée, loyers très chers", gouts: { casino: 1.2, restaurant: 1.1, boite: .8 } },
  presquile: { nom: "Presqu'île, Lyon", ville: "lyon", loyer: 55, affluence: 1.05, pouvoir: 1, touristes: .9, desc: "Capitale de la gastronomie, beaucoup d'étudiants", gouts: { restaurant: 1.3, tacos: 1.2, bar: 1.05 } },
  vieuxlille: { nom: "Vieux-Lille", ville: "lille", loyer: 45, affluence: .95, pouvoir: .95, touristes: .8, desc: "Clientèle fidèle, hiver fort, gros week-ends", gouts: { brasserie: 1.3, bar: 1.15, boulangerie: 1.05 } },
};
const LIEUX_PARIS = ["marais", "champs", "montmartre", "chatelet", "canal", "barbes"];
const SECTEURS_COMMUNS = ["restaurant", "boulangerie", "bar", "coiffeur", "vetements", "sport", "boite"];
const secteursDuLieu = (lieu) => SECTEURS_COMMUNS.concat(Object.keys(SECTEURS).filter((s) => SECTEURS[s].ville && SECTEURS[s].ville === LIEUX[lieu].ville));

// ---------- Règles du quartier (une par partie) ----------
// effets lus par le moteur : loyer, affluence, impotAnnees, affluenceDes, pouvoirParAn, sensPrix, marketing, smicDes, horaires, secteurs
const REGLES = [
  { id: "pietonne", ic: "🚶", nom: "Rue piétonne", desc: "Beaucoup plus de passage, mais livraisons plus chères", effets: { affluence: 1.15, fixe: 4000 } },
  { id: "logement", ic: "🏠", nom: "Crise du logement", desc: "Loyers +30 % pour tout le monde", effets: { loyer: 1.3 } },
  { id: "franche", ic: "🧾", nom: "Zone franche", desc: "Pas d'impôt les 2 premiers exercices", effets: { sansImpot: 2 } },
  { id: "travaux", ic: "🚧", nom: "Travaux interminables", desc: "Passage −15 % toute la partie, loyers en baisse", effets: { affluence: .85, loyer: .85 } },
  { id: "etudiant", ic: "🎓", nom: "Quartier étudiant", desc: "Beaucoup de clients, très sensibles au prix", effets: { affluence: 1.12, sensPrix: 1.5 } },
  { id: "couvrefeu", ic: "🔇", nom: "Couvre-feu sonore", desc: "Bars et boîtes ferment à minuit", effets: { secteurs: { bar: .85, boite: .75 } } },
  { id: "mode", ic: "📱", nom: "Quartier à la mode", desc: "Le marketing rapporte deux fois plus", effets: { marketing: 2 } },
  { id: "marche", ic: "🥕", nom: "Marché hebdomadaire", desc: "Restauration boostée, boutiques concurrencées", effets: { secteurs: { restaurant: 1.1, boulangerie: 1.1, vetements: .9 } } },
  { id: "vieillissant", ic: "👵", nom: "Quartier vieillissant", desc: "Clients fidèles mais moins nombreux, la qualité compte plus", effets: { affluence: .9, qualite: 1.5 } },
  { id: "embourgeoise", ic: "💎", nom: "Quartier qui s'embourgeoise", desc: "Le pouvoir d'achat monte chaque année", effets: { pouvoirParAn: .04 } },
];

// ---------- Climat économique (une carte par partie) ----------
const CLIMATS = [
  { id: "croissance", ic: "📈", nom: "Croissance", desc: "Les clients dépensent plus, le haut de gamme a la cote", effets: { pouvoir: 1.1, premium: 1.15 } },
  { id: "crise", ic: "📉", nom: "Crise", desc: "Budgets serrés, le pas cher et le fait-maison ont la cote", effets: { pouvoir: .88, entree: 1.15, premium: .85 } },
  { id: "inflation", ic: "🔥", nom: "Inflation", desc: "Tous les coûts +8 %, les clients acceptent des prix plus hauts", effets: { couts: 1.08, prixAccepte: 1.08 } },
  { id: "touristes", ic: "✈️", nom: "Retour des touristes", desc: "Affluence en hausse, surtout dans les quartiers touristiques", effets: { touristes: 1.2 } },
  { id: "morosite", ic: "🧘", nom: "Morosité", desc: "Consommation en baisse, mais le sport et le bien-être cartonnent", effets: { affluence: .93, secteurs: { sport: 1.25, coiffeur: 1.1 } } },
];

// ---------- Banques et budgets ----------
const BANQUES = [
  { id: "genereuse", nom: "généreuse", fois: 3, taux: .03 },
  { id: "normale", nom: "normale", fois: 2, taux: .045 },
  { id: "frileuse", nom: "frileuse", fois: 1, taux: .065 },
];
const BUDGETS = [
  { montant: 30000, nom: "Tout petit budget" },
  { montant: 60000, nom: "Budget serré" },
  { montant: 100000, nom: "Budget classique" },
  { montant: 150000, nom: "Budget confortable" },
  { montant: 300000, nom: "Gros budget" },
];

// ---------- Profils d'entrepreneur ----------
const PROFILS = [
  { id: "heritier", nom: "L'héritier", force: "Trésorerie de départ +50 %", faiblesse: "Salariés moins productifs les 2 premiers exercices", effets: { treso: 1.5, prodDebut: .85 } },
  { id: "banquier", nom: "L'ancien banquier", force: "Emprunte plus, à taux bas", faiblesse: "Salaires +10 %", effets: { pretFois: 1, taux: -.01, salaires: 1.1 } },
  { id: "artisan", nom: "L'artisan passionné", force: "Qualité supérieure, prix plus hauts acceptés", faiblesse: "Coûts fixes +10 %", effets: { prixAccepte: 1.08, qualite: .05, fixe: 1.1 } },
  { id: "influenceur", nom: "L'influenceur", force: "Marketing deux fois plus efficace", faiblesse: "Les crises lui coûtent double", effets: { marketing: 2, crises: 2 } },
  { id: "negociateur", nom: "Le négociateur", force: "Loyer et achats −10 %", faiblesse: "Qualité perçue plus faible", effets: { loyer: .9, achats: .9, qualite: -.04 } },
  { id: "manager", nom: "Le manager né", force: "Salariés plus productifs", faiblesse: "Marketing −30 %", effets: { prod: 1.12, marketing: .7 } },
  { id: "enfant", nom: "L'enfant du quartier", force: "Étude de marché précise, clients fidèles", faiblesse: "Attire peu les touristes", effets: { etudePrecise: true, fidelite: .05, touristes: .8 } },
  { id: "flambeur", nom: "Le flambeur", force: "Les paris risqués rapportent plus", faiblesse: "Taux d'emprunt plus élevé", effets: { paris: 1.3, taux: .015 } },
  { id: "comptable", nom: "L'ancien comptable", force: "Impôts −15 %, voit son bilan à l'avance", faiblesse: "Plafond d'emprunt réduit", effets: { impot: .85, prevision: true, pretFois: -1 } },
  { id: "toucheatout", nom: "Le touche-à-tout", force: "Peut changer de secteur une fois", faiblesse: "Trésorerie de départ −20 %", effets: { treso: .8, changeSecteur: 1 } },
];

// ---------- Conditions de victoire ----------
const VICTOIRES = {
  riche: { nom: "Le plus riche", desc: "Le plus de trésorerie nette à la fin", classe: true },
  valeur: { nom: "La plus forte valeur d'entreprise", desc: "Trésorerie nette, plus 3 fois le résultat de la dernière année, plus ce que valent tes boutiques", classe: true, beta2: true },
  revente: { nom: "La plus forte valeur de revente", desc: "Trésorerie nette plus 3 fois le résultat moyen des 2 dernières années", classe: true },
  grosse: { nom: "La plus grosse entreprise", desc: "Le plus gros chiffre d'affaires cumulé", classe: false },
  reputation: { nom: "La meilleure réputation", desc: "La meilleure note des clients à la fin", classe: false },
};

// ---------- Actions de l'année ----------
const ACTIONS = {
  rien: { nom: "Ne rien faire", cout: 0 },
  insta: { nom: "Campagne Instagram", cout: 5000, clients: 1.08 },
  formation: { nom: "Former l'équipe", cout: 3000, note: .1 },
  renov: { nom: "Rénover la salle", cout: 15000, durable: 1.04 },
};

const GAMMES = { entree: "Entrée de gamme", milieu: "Milieu de gamme", premium: "Premium" };

// Constantes générales
const REGLAGES = {
  impot: .2,
  decouvert: 15000,            // découvert autorisé
  agios: .08,                  // coût du découvert
  dureePret: 5,                // années de remboursement des emprunts bancaires
  indemnite: 3000,             // coût d'un licenciement
  changementGamme: 8000,
  elasticite: 1.2,             // sensibilité des clients au prix
  noteDepart: 3.8,
};

module.exports = { SECTEURS, LIEUX, LIEUX_PARIS, SECTEURS_COMMUNS, secteursDuLieu, REGLES, CLIMATS, BANQUES, BUDGETS, PROFILS, VICTOIRES, ACTIONS, GAMMES, REGLAGES };
