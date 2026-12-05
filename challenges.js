// ============================================================
//  DÉFIS ET PLANNING : tout se modifie ici.
//  max : nombre de validations possibles au total (null = illimité)
//  Ne change pas les "id" une fois l'événement commencé.
// ============================================================
export const CHALLENGES = [
  { id: 'c01', text: "Changer la couche de Charlie avec l'aide de Coste", pts: 5, max: 1 },
  { id: 'c02', text: 'Apprendre avec Ori, Adé ou Ju un pas de danse', pts: 5, max: 3 },
  { id: 'c03', text: 'Demander à Angie comment elle a failli mourir dans la forêt amazonienne', pts: 3, max: 1 },
  { id: 'c04', text: 'Expliquer à Nico la meilleure manière de tailler un prunier', pts: 3, max: 1 },
  { id: 'c05', text: "Trouver un sujet de conversation sur lequel May n'a rien à dire", pts: 5, max: 1 },
  { id: 'c06', text: "Battre Lola à un concours d'apnée", pts: 10, max: 1 },
  { id: 'c07', text: 'Apprendre à surfer (crawl) sur un matelas avec Ben', pts: 5, max: 1 },
  { id: 'c08', text: 'Lancer un débat politique avec Loïc', pts: 5, max: 1 },
  { id: 'c09', text: 'Se faire plaquer par Max ou Elo', pts: 5, max: 2 },
  { id: 'c10', text: "Battre Robin à l'un de ses jeux de société", pts: 5, max: 1 },
  { id: 'c11', text: "Faire le commis d'Hugo pendant au moins 5 min", pts: 5, max: 1 },
  { id: 'c12', text: 'Réussir à faire une connerie que même Alex ne serait pas capable de reproduire', pts: 10, max: 1 },
  { id: 'c13', text: 'Gagner un concours de squat contre AG', pts: 5, max: 1 },
  { id: 'c14', text: 'Ajouter un défi à la liste des défis', pts: 1, max: 1 },
  { id: 'c15', text: 'Ajouter une de vos musiques préférées à la liste de la soirée (1 pt par musique)', pts: 1, max: null },
  { id: 'c16', text: 'Faire grogner Aiko', pts: 10, max: 1 },
  { id: 'c17', text: 'Gagner une partie de billard en ne faisant que des trix', pts: 10, max: 2 },
  { id: 'c18', text: "Réussir à faire pleurer de rire quelqu'un", pts: 50, max: 1 },
  { id: 'c19', text: "Rendre service à quelqu'un pendant plus de 5 min", pts: 5, max: 3 },
  { id: 'c20', text: 'Se mettre en maillot et faire le tour de la maison par l\'extérieur', pts: 10, max: 1 },
  { id: 'c21', text: 'Trouver le Zenikanar dans la villa, puis le cacher à son tour', pts: 10, max: 1 },
];

// Trame de l'après-midi : affichage seulement (les points sont ajoutés à la main).
export const PLANNING = [
  { icon: '🔪', title: 'Le Killer', lines: ['Vainqueur : +100 pts'] },
  { icon: '⏱️', title: "Time's up (en équipe)", lines: ['🥇 +10 pts · 🥈 +7 pts · 🥉 +5 pts'] },
  { icon: '🤾', title: "Olémain, si le temps (en équipe)", lines: ['🥇 +10 pts · 🥈 +7 pts · 🥉 +5 pts'] },
  { icon: '👏', title: 'Jeu des positions à l\'applaudimètre (en équipe)', lines: ['🥇 +10 pts · 🥈 +7 pts · 🥉 +5 pts'] },
  { icon: '🍷', title: 'Test du vin (en équipe)', lines: ['Tout bon : +10 pts', 'Une erreur : +3 pts'] },
  { icon: '🧀', title: 'Test du fromage (en équipe)', lines: ['Tout bon : +10 pts', 'Une erreur : +3 pts'] },
  { icon: '👑', title: 'Meilleur costume de la soirée', lines: ['+50 pts'] },
];

export const RULES = 'Pour valider un défi : au moins 1 témoin, puis demander à AG ou Alex d\'ajouter les points.';

// Calcule l'état de chaque défi à partir des validations enregistrées.
export function challengeStatus(validations, people, custom = []) {
  const names = Object.fromEntries(people.map((p) => [p.id, p.name]));
  return [...CHALLENGES, ...custom].map((c) => {
    const vs = validations.filter((v) => v.challengeId === c.id);
    return {
      ...c,
      count: vs.length,
      full: c.max !== null && vs.length >= c.max,
      vals: vs,
      by: vs.map((v) => names[v.personId] || '?'),
    };
  });
}
