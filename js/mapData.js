/**
 * Données géopolitiques d'Age of Conflicts
 * 24 pays/territoires répartis sur 5 régions, avec tracés SVG stylisés (viewBox 0 0 1200 620),
 * liaisons terrestres et maritimes symétriques, et spécialités de ressources.
 */

export const MAP_VIEWBOX = { width: 1200, height: 620 };

export const REGIONS = {
  americas: { name: 'Amériques', color: '#38bdf8' },
  europe: { name: 'Europe', color: '#60a5fa' },
  africa: { name: 'Afrique', color: '#f59e0b' },
  middle_east: { name: 'Moyen-Orient', color: '#fb923c' },
  asia_pacific: { name: 'Asie-Pacifique', color: '#34d399' }
};

export const NATION_COLORS = [
  '#e05a47', // Cramoisi impérial
  '#3b82f6', // Bleu atlantique
  '#10b981', // Émeraude
  '#f59e0b', // Or solaire
  '#06b6d4', // Cyan maritime
  '#ec4899', // Carmin royal
  '#84cc16', // Olive tactique
  '#f97316', // Cuivre
  '#14b8a6', // Sarcelle
  '#eab308', // Ambre
  '#6366f1', // Indigo
  '#ef4444'  // Rouge conflit
];

export const NATION_FLAGS = [
  '🦅', '🦁', '🐉', '🐻', '🐺', '⚔️', '🛡️', '👑', '⚓', '🔥', '🌟', '⚡',
  '🇫🇷', '🇺🇸', '🇩🇪', '🇬🇧', '🇯🇵', '🇧🇷', '🇪🇬', '🇮🇳', '🇨🇦', '🇦🇺', '🇹🇷', '🇿🇦'
];

export const BUILDINGS = {
  power_plant: {
    id: 'power_plant',
    col: 'power_plant_lvl',
    name: 'Centrale Énergétique',
    short: 'Centrale',
    icon: '⚡',
    desc: '+8 Énergie / min par niveau',
    baseCost: { materials: 45, gold: 50, energy: 0 },
    maxLevel: 5
  },
  farm: {
    id: 'farm',
    col: 'farm_lvl',
    name: 'Exploitation Agricole',
    short: 'Ferme',
    icon: '🌾',
    desc: '+9 Nourriture / min par niveau',
    baseCost: { materials: 35, gold: 40, energy: 10 },
    maxLevel: 5
  },
  factory: {
    id: 'factory',
    col: 'factory_lvl',
    name: 'Complexe Industriel',
    short: 'Usine',
    icon: '🧱',
    desc: '+8 Matériaux / min et +6 Or / min par niveau',
    baseCost: { materials: 50, gold: 60, energy: 20 },
    maxLevel: 5
  },
  fort: {
    id: 'fort',
    col: 'fort_lvl',
    name: 'Forteresse Stratégique',
    short: 'Forteresse',
    icon: '🛡️',
    desc: '+25% défense de garnison par niveau',
    baseCost: { materials: 70, gold: 60, energy: 15 },
    maxLevel: 5
  },
  barracks: {
    id: 'barracks',
    col: 'barracks_lvl',
    name: 'Base Militaire',
    short: 'Caserne',
    icon: '🪖',
    desc: '-10% coût de recrutement par niveau (max -50%)',
    baseCost: { materials: 60, gold: 75, energy: 15 },
    maxLevel: 5
  }
};

export const TERRITORIES = [
  // ===== AMÉRIQUES (5) =====
  {
    id: 'canada',
    name: 'Confédération Boréale',
    flag: '🇨🇦',
    region: 'americas',
    specialty: 'materials',
    cx: 215, cy: 135,
    yields: { energy: 10, food: 8, materials: 16, gold: 10 },
    neighbors: ['usa', 'greenland', 'siberia'],
    path: 'M 75,85 L 155,58 L 255,62 L 325,95 L 332,155 L 285,172 L 152,175 L 92,152 Z'
  },
  {
    id: 'greenland',
    name: 'Terres Arctiques',
    flag: '❄️',
    region: 'americas',
    specialty: 'energy',
    cx: 412, cy: 88,
    yields: { energy: 14, food: 5, materials: 12, gold: 9 },
    neighbors: ['canada', 'uk', 'nordic'],
    path: 'M 358,48 L 448,38 L 478,78 L 442,135 L 385,126 L 352,92 Z'
  },
  {
    id: 'usa',
    name: 'Union Atlantique',
    flag: '🇺🇸',
    region: 'americas',
    specialty: 'gold',
    cx: 205, cy: 230,
    yields: { energy: 13, food: 13, materials: 13, gold: 16 },
    neighbors: ['canada', 'mexico', 'uk', 'west_europe', 'japan'],
    path: 'M 92,152 L 152,175 L 285,172 L 320,210 L 298,268 L 245,284 L 145,274 L 98,236 Z'
  },
  {
    id: 'mexico',
    name: 'Fédération Centrale',
    flag: '🇲🇽',
    region: 'americas',
    specialty: 'food',
    cx: 210, cy: 325,
    yields: { energy: 10, food: 15, materials: 10, gold: 10 },
    neighbors: ['usa', 'brazil', 'andes'],
    path: 'M 145,274 L 245,284 L 268,318 L 282,364 L 242,374 L 185,346 L 142,308 Z'
  },
  {
    id: 'brazil',
    name: 'République Amazonienne',
    flag: '🇧🇷',
    region: 'americas',
    specialty: 'food',
    cx: 356, cy: 432,
    yields: { energy: 11, food: 18, materials: 12, gold: 11 },
    neighbors: ['mexico', 'andes', 'west_africa'],
    path: 'M 282,364 L 352,362 L 424,405 L 408,488 L 348,522 L 312,478 L 298,415 Z'
  },
  {
    id: 'andes',
    name: 'Pacte des Andes',
    flag: '🇦🇷',
    region: 'americas',
    specialty: 'materials',
    cx: 294, cy: 492,
    yields: { energy: 9, food: 11, materials: 15, gold: 10 },
    neighbors: ['mexico', 'brazil'],
    path: 'M 242,374 L 282,364 L 298,415 L 312,478 L 348,522 L 316,584 L 274,578 L 254,485 L 245,412 Z'
  },

  // ===== EUROPE (5) =====
  {
    id: 'uk',
    name: 'Couronne Maritime',
    flag: '🇬🇧',
    region: 'europe',
    specialty: 'gold',
    cx: 515, cy: 174,
    yields: { energy: 10, food: 10, materials: 11, gold: 16 },
    neighbors: ['greenland', 'usa', 'west_europe', 'nordic'],
    path: 'M 494,142 L 532,138 L 542,196 L 496,204 L 486,174 Z'
  },
  {
    id: 'nordic',
    name: 'Ligue Nordique',
    flag: '🇸🇪',
    region: 'europe',
    specialty: 'energy',
    cx: 608, cy: 118,
    yields: { energy: 16, food: 8, materials: 14, gold: 11 },
    neighbors: ['greenland', 'uk', 'central_europe', 'russia'],
    path: 'M 556,92 L 628,62 L 668,94 L 656,154 L 598,162 L 560,136 Z'
  },
  {
    id: 'west_europe',
    name: 'République d’Occident',
    flag: '🇫🇷',
    region: 'europe',
    specialty: 'gold',
    cx: 545, cy: 244,
    yields: { energy: 11, food: 13, materials: 12, gold: 15 },
    neighbors: ['usa', 'uk', 'central_europe', 'mediterranean', 'north_africa'],
    path: 'M 496,214 L 568,204 L 584,264 L 534,284 L 492,268 Z'
  },
  {
    id: 'central_europe',
    name: 'Empire Central',
    flag: '🇩🇪',
    region: 'europe',
    specialty: 'materials',
    cx: 626, cy: 210,
    yields: { energy: 11, food: 11, materials: 17, gold: 13 },
    neighbors: ['nordic', 'west_europe', 'mediterranean', 'russia', 'anatolia'],
    path: 'M 568,204 L 598,162 L 664,166 L 682,232 L 632,248 L 584,264 Z'
  },
  {
    id: 'mediterranean',
    name: 'Ligue Méditerranéenne',
    flag: '🇮🇹',
    region: 'europe',
    specialty: 'food',
    cx: 608, cy: 282,
    yields: { energy: 9, food: 15, materials: 10, gold: 13 },
    neighbors: ['west_europe', 'central_europe', 'anatolia', 'north_africa', 'egypt'],
    path: 'M 534,284 L 584,264 L 632,248 L 664,274 L 642,306 L 566,304 Z'
  },

  // ===== AFRIQUE (4) =====
  {
    id: 'north_africa',
    name: 'Union du Maghreb',
    flag: '🇲🇦',
    region: 'africa',
    specialty: 'energy',
    cx: 554, cy: 354,
    yields: { energy: 15, food: 9, materials: 11, gold: 10 },
    neighbors: ['west_europe', 'mediterranean', 'egypt', 'west_africa'],
    path: 'M 484,322 L 584,314 L 614,332 L 612,388 L 526,392 L 478,366 Z'
  },
  {
    id: 'west_africa',
    name: 'Coalition Atlantique Sud',
    flag: '🇳🇬',
    region: 'africa',
    specialty: 'materials',
    cx: 548, cy: 444,
    yields: { energy: 13, food: 12, materials: 15, gold: 10 },
    neighbors: ['brazil', 'north_africa', 'egypt', 'east_africa', 'south_africa'],
    path: 'M 478,366 L 526,392 L 612,388 L 622,474 L 568,494 L 502,464 L 476,416 Z'
  },
  {
    id: 'east_africa',
    name: 'Fédération du Rift',
    flag: '🇰🇪',
    region: 'africa',
    specialty: 'food',
    cx: 668, cy: 452,
    yields: { energy: 10, food: 16, materials: 11, gold: 9 },
    neighbors: ['egypt', 'arabia', 'west_africa', 'south_africa', 'india'],
    path: 'M 612,388 L 686,392 L 722,442 L 696,506 L 622,494 L 622,474 Z'
  },
  {
    id: 'south_africa',
    name: 'Dominion Austral',
    flag: '🇿🇦',
    region: 'africa',
    specialty: 'gold',
    cx: 626, cy: 544,
    yields: { energy: 10, food: 10, materials: 14, gold: 16 },
    neighbors: ['west_africa', 'east_africa', 'australia'],
    path: 'M 568,494 L 622,494 L 696,506 L 664,586 L 596,584 L 566,536 Z'
  },

  // ===== MOYEN-ORIENT (3) =====
  {
    id: 'anatolia',
    name: 'Bastion d’Anatolie',
    flag: '🇹🇷',
    region: 'middle_east',
    specialty: 'materials',
    cx: 706, cy: 266,
    yields: { energy: 11, food: 12, materials: 14, gold: 12 },
    neighbors: ['central_europe', 'mediterranean', 'russia', 'egypt', 'arabia', 'persia'],
    path: 'M 664,232 L 748,236 L 762,286 L 678,292 L 664,274 Z'
  },
  {
    id: 'egypt',
    name: 'Royaume du Nil',
    flag: '🇪🇬',
    region: 'middle_east',
    specialty: 'food',
    cx: 654, cy: 350,
    yields: { energy: 11, food: 16, materials: 10, gold: 12 },
    neighbors: ['mediterranean', 'north_africa', 'west_africa', 'east_africa', 'anatolia', 'arabia'],
    path: 'M 614,316 L 686,312 L 694,392 L 612,388 Z'
  },
  {
    id: 'arabia',
    name: 'Émirats du Golfe',
    flag: '🇸🇦',
    region: 'middle_east',
    specialty: 'energy',
    cx: 744, cy: 354,
    yields: { energy: 20, food: 6, materials: 10, gold: 15 },
    neighbors: ['anatolia', 'egypt', 'east_africa', 'persia', 'india'],
    path: 'M 686,312 L 762,286 L 806,336 L 784,404 L 714,396 L 694,392 Z'
  },
  {
    id: 'persia',
    name: 'Plateau de Perse',
    flag: '🇮🇷',
    region: 'middle_east',
    specialty: 'energy',
    cx: 814, cy: 282,
    yields: { energy: 17, food: 9, materials: 13, gold: 11 },
    neighbors: ['anatolia', 'arabia', 'russia', 'central_asia', 'india'],
    path: 'M 748,236 L 844,232 L 866,296 L 806,336 L 762,286 Z'
  },

  // ===== ASIE-PACIFIQUE (5) =====
  {
    id: 'russia',
    name: 'Fédération de l’Oural',
    flag: '🇷🇺',
    region: 'asia_pacific',
    specialty: 'energy',
    cx: 762, cy: 146,
    yields: { energy: 17, food: 9, materials: 16, gold: 10 },
    neighbors: ['nordic', 'central_europe', 'anatolia', 'persia', 'central_asia', 'siberia'],
    path: 'M 668,94 L 846,66 L 864,174 L 784,194 L 682,232 L 664,166 Z'
  },
  {
    id: 'siberia',
    name: 'Territoires de Sibérie',
    flag: '🐻',
    region: 'asia_pacific',
    specialty: 'materials',
    cx: 966, cy: 126,
    yields: { energy: 15, food: 7, materials: 18, gold: 9 },
    neighbors: ['russia', 'central_asia', 'china', 'japan', 'canada'],
    path: 'M 846,66 L 1068,68 L 1112,134 L 1044,186 L 864,174 Z'
  },
  {
    id: 'central_asia',
    name: 'Steppes Centrales',
    flag: '🇰🇿',
    region: 'asia_pacific',
    specialty: 'materials',
    cx: 862, cy: 214,
    yields: { energy: 13, food: 10, materials: 15, gold: 9 },
    neighbors: ['russia', 'siberia', 'persia', 'india', 'china'],
    path: 'M 784,194 L 864,174 L 938,186 L 928,244 L 844,232 Z'
  },
  {
    id: 'india',
    name: 'Union du Gange',
    flag: '🇮🇳',
    region: 'asia_pacific',
    specialty: 'food',
    cx: 888, cy: 348,
    yields: { energy: 10, food: 19, materials: 12, gold: 13 },
    neighbors: ['persia', 'arabia', 'east_africa', 'central_asia', 'china', 'se_asia'],
    path: 'M 844,296 L 928,286 L 948,342 L 896,426 L 856,374 Z'
  },
  {
    id: 'china',
    name: 'Dynastie du Dragon',
    flag: '🇨🇳',
    region: 'asia_pacific',
    specialty: 'materials',
    cx: 1002, cy: 256,
    yields: { energy: 12, food: 15, materials: 18, gold: 14 },
    neighbors: ['siberia', 'central_asia', 'india', 'se_asia', 'japan'],
    path: 'M 938,186 L 1044,186 L 1078,246 L 1054,314 L 948,322 L 928,244 Z'
  },
  {
    id: 'se_asia',
    name: 'Archipel du Sud-Est',
    flag: '🇸🇬',
    region: 'asia_pacific',
    specialty: 'food',
    cx: 1018, cy: 386,
    yields: { energy: 11, food: 16, materials: 11, gold: 14 },
    neighbors: ['india', 'china', 'japan', 'australia'],
    path: 'M 948,322 L 1054,314 L 1082,392 L 1046,436 L 968,424 L 952,368 Z'
  },
  {
    id: 'japan',
    name: 'Empire du Levant',
    flag: '🇯🇵',
    region: 'asia_pacific',
    specialty: 'gold',
    cx: 1130, cy: 248,
    yields: { energy: 11, food: 10, materials: 14, gold: 18 },
    neighbors: ['siberia', 'china', 'se_asia', 'usa'],
    path: 'M 1106,198 L 1148,202 L 1158,266 L 1126,304 L 1098,274 Z'
  },
  {
    id: 'australia',
    name: 'Fédération Océanienne',
    flag: '🇦🇺',
    region: 'asia_pacific',
    specialty: 'materials',
    cx: 1074, cy: 526,
    yields: { energy: 14, food: 12, materials: 16, gold: 13 },
    neighbors: ['se_asia', 'south_africa'],
    path: 'M 992,478 L 1126,468 L 1162,534 L 1122,584 L 1014,578 L 982,532 Z'
  }
];

/**
 * Liaisons maritimes affichées en pointillés sur la carte pour la lisibilité tactique.
 */
export const SEA_LANES = [
  ['canada', 'greenland'],
  ['greenland', 'uk'],
  ['greenland', 'nordic'],
  ['usa', 'uk'],
  ['usa', 'west_europe'],
  ['brazil', 'west_africa'],
  ['west_europe', 'north_africa'],
  ['mediterranean', 'north_africa'],
  ['mediterranean', 'egypt'],
  ['east_africa', 'india'],
  ['arabia', 'india'],
  ['south_africa', 'australia'],
  ['se_asia', 'australia'],
  ['china', 'japan'],
  ['siberia', 'japan'],
  ['se_asia', 'japan']
];

export const TERRITORY_MAP = Object.fromEntries(TERRITORIES.map(t => [t.id, t]));
