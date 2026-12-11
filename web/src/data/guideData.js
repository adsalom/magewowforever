// Datos verificados de WoW Forever (QuestieDB, ForeverDungeonJournal, OneForAll)
// Para Mago Skyborne (Alianza - High Order) de nivel 1 a 60

export const DEFAULT_ALBUREOS_SNAPSHOT = {
  v: 1,
  k: 'albureos',
  n: 'Albureos Ironwill',
  r: 'Skyborne',
  c: 'MAGE',
  f: 'Alliance',
  lv: 19,
  xp: 0,
  g: 0,
  m: 1424,
  z: 'Laderas de Trabalomas',
  sz: 'Campos de Trabalomas',
  x: 39.61,
  y: 33.89,
  t: 1797018943,
  ley: false,
  q: [1198, 1275, 353, 391, 98197, 484, 470, 1921],
  d: [92461, 92481, 96646, 94946],
  s: ['cone', 'counter'], // demo inicial antes de /clow guia real
  source: 'snapshot-local'
};

export const QUEST_TITLES = {
  // Zephras & Camping
  92461: 'Harmony in Balance',
  92481: 'A Student of the Arcane',
  96646: 'Camping 101: Cooking',
  94946: 'The Magical City of Dalaran',
  // Cozy Sleeping Bag
  79008: '... and that note you found',
  79192: 'Stepping Stones',
  79980: 'Scramble',
  79974: 'Wet Job',
  79975: "Eagle's Fist",
  79976: 'This Must Be The Place',
  // Clase Mago
  1921: 'Recolección de materiales',
  1951: 'Rituals of Power',
  1952: "Mage's Wand",
  // Quests sueltas de Albureos
  353: 'Una entrega a Pico Tormenta',
  484: 'Piel de crocolisco joven',
  470: 'Abriéndose paso entre los mocos',
  98197: 'Botín de guerra',
  // Mazmorras
  96395: 'An Ancient Grudge',
  96394: 'The Restless Dead',
  98423: 'The Treaty of Understanding',
  95250: 'Abominable Creatures',
  95189: 'Crest of Lordaeron',
  214: 'Red Silk Bandanas',
  168: 'Collecting Memories',
  92753: 'Destruction in Deadmines',
  167: 'Oh Brother...',
  2040: 'Underground Assault',
  166: 'The Defias Brotherhood',
  971: 'Knowledge in the Deeps',
  3765: 'The Corruption Abroad',
  1275: 'Investigaciones acerca de la corrupción',
  1198: 'Buscando a Thaelrid',
  1199: 'Twilight Falls',
  1200: 'Blackfathom Villainy',
  386: 'What Comes Around...',
  387: 'Quell the Uprising',
  378: 'The Fury Runs Deep',
  391: 'El motín de Las Mazmorras',
  98815: 'Highland Hides',
  95772: 'Songblade Search',
  95809: 'Heartwoven',
  95795: 'Fallen in the Fen',
  92456: 'A Green Sample',
  92489: 'Power Overwhelming',
  92457: 'Starving Arcane',
  92458: 'Heart of Disruption',
  2922: "Save Techbot's Brain!",
  2924: 'Gyrodrillmatic Excavationators',
  2930: 'Essential Artificials',
  2929: 'Data Rescue',
  2843: 'The Grand Betrayal',
  1050: 'Mythology of the Titans',
  96800: 'Past Due',
  1053: 'In the Name of the Light',
  79946: 'A Brother In Need',
  95788: 'Magics of the Drowned City',
  95799: "Findings for the Explorer's League",
  95798: 'The Web of Magic',
  97130: 'Ancient Gurubashi Secrets',
  95789: 'Shady Saltseers',
  95791: 'The Saltseer Captain',
  3525: 'Extinguishing the Idol',
  6626: 'A Host of Evil',
  3636: 'Bring the Light',
  94982: 'Eye of Mugg',
  94983: 'Twilight Mementos',
  94984: 'Tome of Twilight',
  96771: 'Vengeance of the Highborne',
  94981: 'Key Ingredients',
  94998: 'Curios of Curiosity',
  2398: 'The Lost Dwarves',
  2240: 'The Hidden Chamber',
  707: 'Ironband Wants You!',
  704: "Agmond's Fate",
  2770: "Gahz'rilla",
  2846: "Tabetha's Task",
  2768: 'Divino-matic Rod',
  2864: "Tran'rek",
  7067: "The Pariah's Instructions",
  7041: 'Vyletongue Corruption',
  7044: 'Legends of Maraudon',
  7046: 'The Scepter of Celebras',
  96772: "The Dragon's Journal",
  1475: "Into The Temple of Atal'Hakkar",
  3446: 'Into the Depths',
  1446: "Jammal'an the Prophet",
  3528: 'The God Hakkar',
  3373: 'The Essence of Eranikus',
  3802: 'Dark Iron Legacy',
  4123: 'The Heart of the Mountain',
  4136: 'Ribbly Screwspigot',
  97173: 'Blackmaw Magic',
  92344: 'Get to the Roots of It',
  7441: "Pusillin and the Elder Azj'Tordin",
  7488: "Lethtendris's Web",
  7463: 'Arcane Refreshment',
  7461: 'The Madness Within',
  5081: "Maxwell's Mission",
  4743: 'Seal of Ascension',
  5102: "General Drakkisath's Demise",
  5505: 'The Key to Scholomance',
  5382: 'Doctor Theolen Krastinov',
  5466: 'The Lich, Ras Frostwhisper',
  5343: 'Barov Family Fortune',
  5251: 'The Archivist',
  5263: 'Above and Beyond',
  5213: 'The Active Agent'
};

export const KEY_SPELLS = [
  {
    key: 'blink',
    name: 'Blink (Traslación)',
    level: 20,
    icon: 'spell_arcane_blink',
    type: 'Movilidad',
    note: 'Imprescindible para escapar de melés, cruzar agua y ahorrar tiempo corriendo.'
  },
  {
    key: 'blizzard',
    name: 'Blizzard (Ventisca)',
    level: 20,
    icon: 'spell_frost_icestorm',
    type: 'AoE Escarcha',
    note: 'Junto al talento Ventisca Mejorada ralentiza grupos enteros de enemigos.'
  },
  {
    key: 'evocation',
    name: 'Evocation (Evocación)',
    level: 20,
    icon: 'spell_nature_purge',
    type: 'Maná',
    note: 'Recupera casi todo el maná en combate o entre pulls en pocos segundos.'
  },
  {
    key: 'tp_sw',
    name: 'Teleport: Stormwind / Ironforge',
    level: 20,
    icon: 'spell_arcane_teleportstormwind',
    type: 'Viaje',
    note: 'Ahorra horas de barcos y grifos. Compra Runas de Teletransporte en el vendedor.'
  },
  {
    key: 'cone',
    name: 'Cone of Cold (Cono de frío)',
    level: 26,
    icon: 'spell_frost_glacier',
    type: 'Control / Daño',
    note: 'Ralentiza en cono frontal y remata combos con Nova de Escarcha.'
  },
  {
    key: 'icelance',
    name: 'Ice Lance (Lanza de hielo)',
    level: 28,
    icon: 'spell_frost_frostblast',
    type: 'Combo Escarcha',
    note: 'Instantáneo: lanza justo después de congelar con Frostbite o Frost Nova para daño masivo.'
  },
  {
    key: 'tp_dar',
    name: 'Teleport: Darnassus',
    level: 30,
    icon: 'spell_arcane_teleportdarnassus',
    type: 'Viaje Kalimdor',
    note: 'Acceso rápido a Kalimdor para Blackfathom, Desolace, Maraudon, Felwood y Un\'Goro.'
  },
  {
    key: 'frostfire',
    name: 'Frostfire Bolt (Descarga de Pirofrío)',
    level: 40,
    icon: 'spell_fire_fireball02',
    type: 'Nuke WoW Forever',
    note: 'Entrenable desde nivel 40 en Forever; aprovecha bonos de Escarcha y Fuego.'
  },
  {
    key: 'pt_sw',
    name: 'Portal: Stormwind / Ironforge',
    level: 40,
    icon: 'spell_arcane_portalstormwind',
    type: 'Grupo',
    note: 'Te permite mover a todo tu grupo al salir de mazmorras.'
  },
  {
    key: 'icebar',
    name: 'Ice Barrier (Barrera de hielo)',
    level: 40,
    icon: 'spell_frost_chillingarmor',
    type: 'Supervivencia',
    note: 'Escudo de Escarcha obligatorio para que no te interrumpan los casteos.'
  },
  {
    key: 'tp_dal',
    name: 'Teleport: Dalaran',
    level: 50,
    icon: 'spell_arcane_teleportdalaran',
    type: 'Viaje Forever',
    note: 'Teletransporte directo a Dalaran (Montañas de Alterac) a partir de Nv 50.'
  }
];

export const SPECIAL_CHAINS = [
  {
    id: 'camping',
    name: 'Camping 101 (Descanso y Fogata)',
    minLevel: 6,
    icon: 'spell_fire_fire',
    zone: 'Zephras Isle — Shen\'dar Village (41.7, 44.8)',
    reward: 'Habilidad Camping',
    summary: 'Habla con Raan Wildwind en Shen\'dar Village para completar "The Great Outdoors" y "Camping 101: Cooking".',
    steps: [
      { questId: 96646, label: 'Camping 101: Cooking — Raan Wildwind (Zephras Isle 41.7, 44.8)' }
    ]
  },
  {
    id: 'sleeping-bag',
    name: 'Cozy Sleeping Bag (+3% XP y Descanso portátil)',
    minLevel: 14,
    icon: 'inv_misc_bag_08',
    zone: 'Westfall → Barrens → Stonetalon → Loch Modan → Hillsbrad',
    reward: 'Cozy Sleeping Bag + Student Fodder',
    summary: 'Objeto obligatorio desde nivel 14+. Te da +1% XP por minuto descansando (hasta +3%) y te permite generar XP descansada en cualquier lugar.',
    steps: [
      { questId: 79008, label: '1. ... and that note you found — Westfall, Alexston Farmstead (37.3, 50.6)' },
      { questId: 79192, label: '2. Stepping Stones — Tablón en torre quemada al sur de Camp Taurajo, Barrens (46.4, 73.8)' },
      { questId: 79980, label: '3. Scramble — Campamento abandonado en Sierra Espolón (40.8, 52.6)' },
      { questId: 79974, label: '4. Wet Job — Montículo al norte bajo el risco, Sierra Espolón (39.6, 49.9)' },
      { questId: 79975, label: '5. Eagle\'s Fist — Figurilla en las cabezas de la Presa de Loch Modan (49.4, 12.9)' },
      { questId: 79976, label: '6. This Must Be The Place — Bolsa colgando en Muralla de Thoradin, Trabalomas (85.7, 52.2)' }
    ]
  },
  {
    id: 'mage-wand',
    name: 'Cadena de Clase: Varita del Mago',
    minLevel: 30,
    icon: 'inv_wand_07',
    zone: 'Las Mil Agujas → Marjal Revolcafango → Monasterio Escarlata',
    reward: 'Equipo de Mago / Varita de clase',
    summary: 'A nivel 30 visita a Magus Tirth en Shimmering Flats (78.3, 75.7) y luego a Tabetha en Marjal (46.1, 57.1).',
    steps: [
      { questId: 1951, label: '1. Rituals of Power — Magus Tirth, Thousand Needles (78.3, 75.7)' },
      { questId: 1952, label: '2. Mage\'s Wand — Tabetha, Dustwallow Marsh (46.1, 57.1)' }
    ]
  }
];

export const DUNGEONS = [
  {
    id: 'hall-of-thanes',
    name: 'Hall of Thanes',
    minLevel: 13,
    maxLevel: 20,
    location: 'Debajo de Forjaz (Dun Morogh)',
    icon: 'inv_hammer_04',
    isCustom: true,
    quests: [
      { id: 96394, name: 'The Restless Dead', pickup: 'Thom Filch, puente/bóveda de Forjaz' },
      { id: 96395, name: 'An Ancient Grudge', pickup: 'Ghostly Attendant, dentro tras la 1.ª sala' },
      { id: 98423, name: 'The Treaty of Understanding', pickup: 'Tablilla de piedra en sala de Durgen' }
    ],
    loot: [
      { name: 'Golemheart Stave', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_13', note: 'Bastón azul brutal para Nv 15–20.' },
      { name: 'Fang of Magmatus', slot: 'Daga 1M', quality: 3, icon: 'inv_weapon_shortblade_14', note: 'Daga azul de lanzador.' },
      { name: 'Robes of the Disgraced Thane', slot: 'Pecho Tela', quality: 3, icon: 'inv_chest_cloth_17', note: 'Túnica azul de intelecto/poder.' }
    ]
  },
  {
    id: 'ruins-of-lordaeron',
    name: 'Ruins of Lordaeron',
    minLevel: 15,
    maxLevel: 22,
    location: 'Claros de Tirisfal (Ruinas de Lordaeron)',
    icon: 'inv_misc_bone_humanskull_01',
    isCustom: true,
    quests: [
      { id: 95250, name: 'Abominable Creatures', pickup: 'Enlace Alianza de Ruinas' },
      { id: 95189, name: 'Crest of Lordaeron', pickup: 'Objeto dentro de la mazmorra' }
    ],
    loot: [
      { name: 'Segmented Spider Leg', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_10', note: 'Bastón azul de la nueva mazmorra.' },
      { name: "Rotmender's Leggings", slot: 'Piernas Tela', quality: 3, icon: 'inv_chest_cloth_03', note: 'Pantalones azules de tela.' }
    ]
  },
  {
    id: 'deadmines',
    name: 'Las Minas de la Muerte (Deadmines)',
    minLevel: 17,
    maxLevel: 26,
    location: 'Páramos de Poniente (Moonbrook)',
    icon: 'inv_sword_04',
    isCustom: false,
    quests: [
      { id: 166, name: 'The Defias Brotherhood', pickup: 'Gryan Stoutmantle, Sentinel Hill (Westfall)' },
      { id: 214, name: 'Red Silk Bandanas', pickup: 'Scout Riell, torre de Sentinel Hill' },
      { id: 168, name: 'Collecting Memories', pickup: 'Wilder Thistlenettle, Distrito de los Enanos (SW)' },
      { id: 167, name: 'Oh Brother...', pickup: 'Wilder Thistlenettle, Ventormenta' },
      { id: 2040, name: 'Underground Assault', pickup: 'Shoni the Shilent, Distrito de los Enanos (SW)' },
      { id: 92753, name: 'Destruction in Deadmines', pickup: 'Sprite Jumpsprocket (Explosivos)' }
    ],
    loot: [
      { name: 'Staff of Westfall', slot: 'Bastón 2M (Recompensa quest)', quality: 3, icon: 'inv_staff_11', note: 'Recompensa obligatoria al terminar The Defias Brotherhood.' },
      { name: 'Cookie\'s Stirring Rod', slot: 'Varita', quality: 3, icon: 'inv_wand_04', note: 'Varita rápida excelente hasta nivel 30.' },
      { name: 'Gold-flecked Gloves', slot: 'Manos Tela', quality: 3, icon: 'inv_gauntlets_14', note: 'Guantes azules con Intelecto.' }
    ]
  },
  {
    id: 'stockade',
    name: 'Las Mazmorras (The Stockade)',
    minLevel: 24,
    maxLevel: 32,
    location: 'Ventormenta',
    icon: 'inv_misc_key_03',
    isCustom: false,
    quests: [
      { id: 391, name: 'El motín de Las Mazmorras', pickup: 'Alcaide Thelwater, entrada Stockade' },
      { id: 387, name: 'Quell the Uprising', pickup: 'Concejal Millstipe, Villa Oscura (Duskwood)' },
      { id: 386, name: 'What Comes Around...', pickup: 'Guardia Berton, Villa del Lago (Redridge)' },
      { id: 378, name: 'The Fury Runs Deep', pickup: 'Nikova Raskol, Casco Antiguo (Ventormenta)' }
    ],
    loot: [
      { name: "Kam's Walking Stick", slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_06', note: 'Drop azul de Kam Deepfury.' },
      { name: 'Bridgebreaker Bindings', slot: 'Muñecas Tela', quality: 3, icon: 'inv_belt_04', note: 'Brazales azules nuevos de Forever.' }
    ]
  },
  {
    id: 'blackfathom-deeps',
    name: 'Cavernas de Brazanegra (BFD)',
    minLevel: 24,
    maxLevel: 32,
    location: 'Vallefresno (Costa noroeste)',
    icon: 'inv_misc_gem_pearl_04',
    isCustom: false,
    quests: [
      { id: 1198, name: 'Buscando a Thaelrid', pickup: 'Darnassus (Terrace of Craftsmen)' },
      { id: 1200, name: 'Blackfathom Villainy', pickup: 'Thaelrid, dentro de BFD (tras completar 1198)' },
      { id: 1275, name: 'Investigaciones acerca de la corrupción', pickup: 'Auberdine (Costa Oscura)' },
      { id: 1199, name: 'Twilight Falls', pickup: 'Argent Guard Manados, Darnassus' },
      { id: 971, name: 'Knowledge in the Deeps', pickup: 'Gerrig Bonegrip, Forjaz' }
    ],
    loot: [
      { name: 'Rod of the Sleepwalker', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_14', note: 'Uno de los mejores bastones del tramo 25–35.' },
      { name: 'Gravestone Scepter', slot: 'Varita (Recompensa quest)', quality: 3, icon: 'inv_wand_06', note: 'Recompensa de Blackfathom Villainy: la mejor varita hasta Nv 40+.' },
      { name: "Ghamoo-ra's Bind", slot: 'Cintura Tela', quality: 3, icon: 'inv_belt_04', note: 'Cinturón azul de tela.' }
    ]
  },
  {
    id: 'excavation-wetlands',
    name: 'Excavation Site: Wetlands',
    minLevel: 26,
    maxLevel: 33,
    location: 'Los Humedales (Wetlands)',
    icon: 'inv_pick_02',
    isCustom: true,
    quests: [
      { id: 98815, name: 'Highland Hides', pickup: 'James Halloran, Puerto de Menethil' },
      { id: 95772, name: 'Songblade Search', pickup: 'James Halloran, Puerto de Menethil' },
      { id: 95809, name: 'Heartwoven', pickup: 'Rethiel the Greenwarden, Wetlands' },
      { id: 95795, name: 'Fallen in the Fen', pickup: 'Daewyn Songblade, dentro de la mazmorra' }
    ],
    loot: [
      { name: 'Glinteye Slippers', slot: 'Pies Tela', quality: 3, icon: 'inv_boots_05', note: 'Botas azules de tela.' },
      { name: 'Ring of Power Regulation', slot: 'Anillo', quality: 3, icon: 'inv_jewelry_ring_03', note: 'Anillo azul para caster.' }
    ]
  },
  {
    id: 'city-of-dalaran',
    name: 'City of Dalaran',
    minLevel: 28,
    maxLevel: 35,
    location: 'Montañas de Alterac (Cráter de Dalaran)',
    icon: 'spell_arcane_arcane01',
    isCustom: true,
    quests: [
      { id: 92456, name: 'A Green Sample', pickup: 'Shylamiir, Ciudad de Ventormenta' },
      { id: 92489, name: 'Power Overwhelming', pickup: 'High Sorcerer Andromath, Ventormenta' },
      { id: 92457, name: 'Starving Arcane', pickup: 'Imagen de Modera, Lago Lordamere' },
      { id: 92458, name: 'Heart of Disruption', pickup: 'Imagen de Modera, Lago Lordamere' }
    ],
    loot: [
      { name: 'Spine of the Devourer', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_15', note: 'Bastón azul épico en pinta de Nv 30+.' },
      { name: "Violet Sorcerer's Robes", slot: 'Pecho Tela', quality: 3, icon: 'inv_chest_cloth_21', note: 'Túnica azul temática de Dalaran.' },
      { name: 'Drape of Shifting Energy', slot: 'Capa', quality: 3, icon: 'inv_misc_cape_18', note: 'Capa azul con daño mágico.' }
    ]
  },
  {
    id: 'gnomeregan',
    name: 'Gnomeregan',
    minLevel: 29,
    maxLevel: 38,
    location: 'Dun Morogh',
    icon: 'inv_gizmo_02',
    isCustom: false,
    quests: [
      { id: 2922, name: "Save Techbot's Brain!", pickup: 'Tinkmaster Overspark, Forjaz' },
      { id: 2924, name: 'Gyrodrillmatic Excavationators', pickup: 'Shoni the Shilent, Ventormenta' },
      { id: 2930, name: 'Essential Artificials', pickup: 'Klockmort Spannerspan, Forjaz' },
      { id: 2929, name: 'Data Rescue', pickup: 'Master Mechanic Castpipe, Forjaz' },
      { id: 2843, name: 'The Grand Betrayal', pickup: 'Mekkatorque, Forjaz' }
    ],
    loot: [
      { name: 'Hydrocane', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_08', note: 'Bastón azul + respiración acuática.' },
      { name: 'Electrocutioner Lagnut', slot: 'Anillo', quality: 3, icon: 'inv_jewelry_ring_14', note: 'Anillo azul de intelecto.' }
    ]
  },
  {
    id: 'scarlet-monastery',
    name: 'Monasterio Escarlata (GY / Lib / Arm / Cath)',
    minLevel: 30,
    maxLevel: 46,
    location: 'Claros de Tirisfal',
    icon: 'inv_misc_book_09',
    isCustom: false,
    quests: [
      { id: 1050, name: 'Mythology of the Titans', pickup: 'Librarian Mae Paledust, Forjaz (Library)' },
      { id: 96800, name: 'Past Due', pickup: 'Magus Olvek, Dalaran (Library)' },
      { id: 1053, name: 'In the Name of the Light', pickup: 'Raleigh the Devout, Costasur (Lib/Arm/Cath)' },
      { id: 79946, name: 'A Brother In Need', pickup: 'Katherine the Pure, Catedral Ventormenta' }
    ],
    loot: [
      { name: 'Illusionary Rod', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_20', note: 'Bastón legendario de leveler en Library.' },
      { name: 'Hypnotic Blade', slot: 'Daga 1M', quality: 3, icon: 'inv_weapon_shortblade_05', note: 'Daga azul de Arcanist Doan.' },
      { name: "Whitemane's Chapeau", slot: 'Cabeza Tela', quality: 3, icon: 'inv_helmet_30', note: 'Sombrero azul en Cathedral.' },
      { name: 'Necrotic Wand', slot: 'Varita', quality: 3, icon: 'inv_wand_05', note: 'Varita azul de Graveyard.' }
    ]
  },
  {
    id: 'drowned-city',
    name: 'The Drowned City',
    minLevel: 35,
    maxLevel: 42,
    location: 'Vega de Tuercespina',
    icon: 'spell_frost_summonwaterelemental',
    isCustom: true,
    quests: [
      { id: 95788, name: 'Magics of the Drowned City', pickup: 'Loremaster Dibbs, Costasur' },
      { id: 95799, name: "Findings for the Explorer's League", pickup: 'Loremaster Dibbs, Costasur' },
      { id: 95798, name: 'The Web of Magic', pickup: 'Loremaster Dibbs, Costasur' },
      { id: 97130, name: 'Ancient Gurubashi Secrets', pickup: 'Archmage Timear, Dalaran' },
      { id: 95789, name: 'Shady Saltseers', pickup: 'Krazek, Bahía del Botín' }
    ],
    loot: [
      { name: 'Touch of the Depths', slot: 'Varita', quality: 3, icon: 'inv_wand_08', note: 'Varita azul nueva de WoW Forever.' },
      { name: "Flamestarter's Signet", slot: 'Anillo', quality: 3, icon: 'inv_jewelry_ring_03', note: 'Anillo azul de daño mágico.' },
      { name: 'Tidebound Dagger', slot: 'Daga 1M', quality: 3, icon: 'inv_weapon_shortblade_14', note: 'Daga de caster.' }
    ]
  },
  {
    id: 'krol-dok',
    name: "Krol'dok Stronghold",
    minLevel: 40,
    maxLevel: 47,
    location: 'Riverglades (Zona custom Forever)',
    icon: 'inv_misc_key_13',
    isCustom: true,
    quests: [
      { id: 94982, name: 'Eye of Mugg', pickup: 'Commander Demar Brant, Farholde Keep (Riverglades)' },
      { id: 94983, name: 'Twilight Mementos', pickup: 'Sergeant Riftan, Riverglades' },
      { id: 94984, name: 'Tome of Twilight', pickup: 'Ashe Amberhall, Farholde Keep' },
      { id: 94981, name: 'Key Ingredients', pickup: 'Alphonse Dumas, Farholde Keep' },
      { id: 96771, name: 'Vengeance of the Highborne', pickup: 'Ranath Nightstride, posada de Dalaran' }
    ],
    loot: [
      { name: 'Shadowlight Athame', slot: 'Daga 1M', quality: 3, icon: 'inv_weapon_shortblade_05', note: 'Daga azul de Krol\'dok.' },
      { name: "Shadecaster's Leggings", slot: 'Piernas Tela', quality: 3, icon: 'inv_chest_cloth_25', note: 'Pantalones azules de tela.' }
    ]
  },
  {
    id: 'uldaman',
    name: 'Uldaman',
    minLevel: 41,
    maxLevel: 51,
    location: 'Tierras Inhóspitas (Badlands)',
    icon: 'inv_misc_platnumdisks',
    isCustom: false,
    quests: [
      { id: 2398, name: 'The Lost Dwarves', pickup: 'Prospector Stormpike, Forjaz' },
      { id: 2240, name: 'The Hidden Chamber', pickup: 'Prospector Stormpike, Forjaz' },
      { id: 707, name: 'Ironband Wants You!', pickup: 'Prospector Ironband, Loch Modan' },
      { id: 704, name: "Agmond's Fate", pickup: 'Prospector Stormpike, Forjaz' }
    ],
    loot: [
      { name: 'White Obsidian Wand', slot: 'Varita', quality: 3, icon: 'inv_wand_09', note: 'Varita azul nueva de Uldaman en Forever.' },
      { name: 'Sandstorm Staff', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_21', note: 'Bastón azul de la versión Forever.' }
    ]
  },
  {
    id: 'zul-farrak',
    name: "Zul'Farrak",
    minLevel: 44,
    maxLevel: 54,
    location: 'Tanaris',
    icon: 'inv_misc_head_troll_01',
    isCustom: false,
    quests: [
      { id: 2770, name: "Gahz'rilla", pickup: 'Wizzle Brassbolts, Shimmering Flats (o Klockmort en Forjaz)' },
      { id: 2846, name: "Tabetha's Task", pickup: 'Instructor de Mago → Tabetha (Marjal)' },
      { id: 2768, name: 'Divino-matic Rod', pickup: 'Ingeniero Bilgewhizzle, Gadgetzan' },
      { id: 2864, name: "Tran'rek", pickup: 'Krazek, Bahía del Botín' }
    ],
    loot: [
      { name: 'Peacekeeper Wand', slot: 'Varita', quality: 3, icon: 'inv_wand_10', note: 'Varita azul nueva de Zul\'Farrak.' },
      { name: "Zum'rah's Vexing Cane", slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_25', note: 'Bastón azul clásico con poder de hechizos.' }
    ]
  },
  {
    id: 'maraudon',
    name: 'Maraudon',
    minLevel: 46,
    maxLevel: 55,
    location: 'Desolace',
    icon: 'inv_misc_gem_amethyst_02',
    isCustom: false,
    quests: [
      { id: 7067, name: "The Pariah's Instructions", pickup: 'Centauro Paria, sur de Desolace' },
      { id: 7041, name: 'Vyletongue Corruption', pickup: 'Talendria, Punta de Nijel (Desolace)' },
      { id: 7044, name: 'Legends of Maraudon', pickup: 'Cavindra, entrada naranja' },
      { id: 7046, name: 'The Scepter of Celebras', pickup: 'Celebras el Redimido, dentro' }
    ],
    loot: [
      { name: 'Noxious Shooter', slot: 'Varita', quality: 3, icon: 'inv_wand_11', note: 'Varita azul de Noxxion.' },
      { name: 'Heart of Noxxion', slot: 'Abalorio', quality: 3, icon: 'inv_jewelry_talisman_07', note: 'Trinket útil de supervivencia.' }
    ]
  },
  {
    id: 'alcaz-prison',
    name: 'Alcaz Prison',
    minLevel: 48,
    maxLevel: 55,
    location: 'Marjal Revolcafango (Isla Alcaz)',
    icon: 'inv_misc_key_14',
    isCustom: true,
    quests: [
      { id: 96772, name: "The Dragon's Journal", pickup: "Archmage Lan'dalock, Dalaran" }
    ],
    loot: [
      { name: 'Beastbond Robe', slot: 'Pecho Tela', quality: 3, icon: 'inv_chest_cloth_17', note: 'Túnica azul de Alcaz Prison.' },
      { name: 'Cloak of the Tidemistress', slot: 'Capa', quality: 3, icon: 'inv_misc_cape_18', note: 'Capa azul.' }
    ]
  },
  {
    id: 'sunken-temple',
    name: 'Templo Sumergido (Sunken Temple)',
    minLevel: 50,
    maxLevel: 60,
    location: 'Pantano de las Penas',
    icon: 'inv_misc_head_troll_01',
    isCustom: false,
    quests: [
      { id: 1475, name: "Into The Temple of Atal'Hakkar", pickup: 'Brohann Caskbelly, Ventormenta' },
      { id: 3446, name: 'Into the Depths', pickup: 'Marvon Rivetseeker, Tanaris' },
      { id: 1446, name: "Jammal'an the Prophet", pickup: "Exiliado Atal'ai, Tierras del Interior" },
      { id: 3528, name: 'The God Hakkar', pickup: "Yeh'kinya, Tanaris" },
      { id: 3373, name: 'The Essence of Eranikus', pickup: 'Drop de Sombra de Eranikus dentro' }
    ],
    loot: [
      { name: "Atal'ai Prophet Set", slot: 'Tela Azul', quality: 3, icon: 'inv_chest_cloth_21', note: 'Pecho, piernas y guantes para caster.' }
    ]
  },
  {
    id: 'blackrock-depths',
    name: 'Profundidades de Roca Negra (BRD)',
    minLevel: 52,
    maxLevel: 60,
    location: 'Montaña Roca Negra',
    icon: 'inv_hammer_unique_sulfuras',
    isCustom: false,
    quests: [
      { id: 3802, name: 'Dark Iron Legacy', pickup: 'Franclorn Forgewright (fantasma, Montaña Roca Negra)' },
      { id: 4123, name: 'The Heart of the Mountain', pickup: 'Maxwort Uberglint, Estepas Ardientes' },
      { id: 4136, name: 'Ribbly Screwspigot', pickup: 'Yorba Screwspigot, Puerto Bonvapor' }
    ],
    loot: [
      { name: "Ban'thok Sash", slot: 'Cintura Tela', quality: 3, icon: 'inv_belt_04', note: 'Pre-BiS clásico con Hit mágico.' },
      { name: 'Spritecaster Cape', slot: 'Capa', quality: 3, icon: 'inv_misc_cape_18', note: 'Capa pre-BiS de daño.' }
    ]
  },
  {
    id: 'blackmaw-hold',
    name: 'Blackmaw Hold',
    minLevel: 55,
    maxLevel: 60,
    location: 'Azshara',
    icon: 'inv_misc_monsterclaw_04',
    isCustom: true,
    quests: [
      { id: 97173, name: 'Blackmaw Magic', pickup: 'Archmage Timear, Dalaran (15.4, 74.0)' },
      { id: 92344, name: 'Get to the Roots of It', pickup: 'Mathrengyl Bearwalker, Darnassus' }
    ],
    loot: [
      { name: 'Staff of Sorrow', slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_29', note: 'Bastón azul nivel 60 de Forever.' },
      { name: 'Flamebreak Talisman', slot: 'Abalorio', quality: 3, icon: 'inv_jewelry_talisman_07', note: 'Trinket de Blackmaw Hold.' }
    ]
  },
  {
    id: 'endgame-58-60',
    name: 'Scholomance / Stratholme / Dire Maul / LBRS',
    minLevel: 56,
    maxLevel: 60,
    location: 'Plaguelands / Feralas / Roca Negra / Un\'Goro (Shaper\'s Terrace)',
    icon: 'inv_misc_bone_elfskull_01',
    isCustom: false,
    quests: [
      { id: 7463, name: 'Arcane Refreshment', pickup: 'Lorekeeper Lydros, Dire Maul (Agua Rango 7)' },
      { id: 5505, name: 'The Key to Scholomance', pickup: 'Alchemist Arbington, Camp. del Orvallo' },
      { id: 5251, name: 'The Archivist', pickup: "Duke Zverenhoff, Capilla de la Esperanza" },
      { id: 5263, name: 'Above and Beyond', pickup: "Duke Zverenhoff, Capilla de la Esperanza" },
      { id: 5081, name: "Maxwell's Mission", pickup: "Marshal Maxwell, Vigilia de Morgan (LBRS)" }
    ],
    loot: [
      { name: "Skul's Ghastly Touch", slot: 'Varita', quality: 3, icon: 'inv_wand_12', note: 'Varita pre-BiS de Stratholme.' },
      { name: "Nanaya's Control Spire", slot: 'Bastón 2M', quality: 3, icon: 'inv_staff_30', note: "Bastón azul en Shaper's Terrace (Un'Goro 58-60)." },
      { name: "Lethtendris's Wand", slot: 'Varita', quality: 3, icon: 'inv_wand_07', note: 'Varita pre-BiS de Dire Maul East.' }
    ]
  }
];

export const ROUTE_STEPS = [
  {
    id: 'step-1',
    order: 1,
    minLevel: 1,
    maxLevel: 13,
    title: 'Zephras Isle: Inicio Skyborne',
    zone: 'Zephras Isle',
    icon: 'ability_hunter_pet_owl',
    travel: 'Al terminar la trama de Valanaar, sube al dirigible de Valanaar Skydocks rumbo a Dalaran (Montañas de Alterac) y baja a Costasur → barco a Menethil → Forjaz / Ventormenta.',
    leylineTip: 'Toca la primera Línea Ley en Thendal Grove (43.3, 24.9) con "Reading the Leylines" para llevar siempre +100% regeneración de maná.',
    objectives: [
      { id: 'z-1', text: 'Thendal Grove / Village (Nv 1–5): haz todo + misión de Mago "A Student of the Arcane".', questId: 92481 },
      { id: 'z-2', text: 'Shen\'dar Village (Nv 6–8): desbloquea Camping con Raan Wildwind (41.7, 44.8).', questId: 96646 },
      { id: 'z-3', text: 'Falaath Village y Windfield Orchard (Nv 8–10): limpia todas las cadenas del centro/sur.' },
      { id: 'z-4', text: 'Valanaar y Sanctum of Storms (Nv 10–13): termina "The Magical City of Dalaran" y sal en dirigible.', questId: 94946 }
    ],
    dungeons: [],
    gear: [
      { name: 'Conjure Water / Food', slot: 'Hechizos Nv 4/6', quality: 2, icon: 'inv_drink_07', note: 'Nunca gastes cobre comprando agua o comida.' }
    ]
  },
  {
    id: 'step-2',
    order: 2,
    minLevel: 13,
    maxLevel: 18,
    title: 'Páramos de Poniente y Loch Modan',
    zone: 'Westfall / Loch Modan / Dun Morogh',
    icon: 'inv_hammer_04',
    travel: 'Fija tu Piedra de Hogar en Ventormenta (o Thelsamar). Usa el Tranvía Subterráneo para ir y venir entre Ventormenta y Forjaz en 1 minuto.',
    leylineTip: 'Tienes Líneas Ley en Westfall (ej. 51.3, 22.4 y 46.3, 59.0) y Loch Modan (49.3, 25.0 y 58.9, 36.7).',
    objectives: [
      { id: 'w-1', text: 'Limpia Páramos de Poniente (Westfall) avanzando la cadena de la Hermandad Defias.' },
      { id: 'w-2', text: 'Nv 14+: en Westfall (37.3, 50.6) coge "... and that note you found" para el Cozy Sleeping Bag.', questId: 79008 },
      { id: 'w-3', text: 'Entra 1 vez a Hall of Thanes (Nv 13–20, bajo Forjaz) con sus 3–5 misiones Alianza.', questId: 96394 },
      { id: 'w-4', text: 'Remata hasta nivel 18 limpiando Loch Modan (Thelsamar / Presa).' }
    ],
    dungeons: ['hall-of-thanes', 'ruins-of-lordaeron'],
    gear: [
      { name: 'Golemheart Stave', slot: 'Bastón 2M · Hall of Thanes', quality: 3, icon: 'inv_staff_13', note: 'Mejor bastón temprano si sacas grupo para Hall of Thanes.' }
    ]
  },
  {
    id: 'step-3',
    order: 3,
    minLevel: 18,
    maxLevel: 23,
    title: 'Minas de la Muerte, Nv 20 Frost y Crestagrana',
    zone: 'Deadmines / Redridge Mountains',
    icon: 'spell_frost_frostbolt02',
    travel: 'Al llegar a nivel 20 aprende Teleport: Stormwind / Ironforge en tu instructor para moverte sin caminar de vuelta.',
    leylineTip: 'En Redridge tienes Líneas Ley en 30.9, 46.1 y 19.5, 51.7.',
    objectives: [
      { id: 'd-1', text: 'Completa Las Minas de la Muerte (Deadmines) con todas sus misiones.', questId: 166 },
      { id: 'd-2', text: 'Nv 20 OBLIGATORIO: entrena Blink, Blizzard, Evocation y Teleport: SW/IF.', spellKey: 'blink' },
      { id: 'd-3', text: 'Nv 20: cambia talentos a Escarcha (Improved Frostbolt → Ice Shards → Frostbite → Shatter).' },
      { id: 'd-4', text: 'Limpia Montañas Crestagrana (Villa del Lago) hasta nivel 23.' }
    ],
    dungeons: ['deadmines', 'ruins-of-lordaeron'],
    gear: [
      { name: 'Staff of Westfall', slot: 'Bastón 2M · Quest Deadmines', quality: 3, icon: 'inv_staff_11', note: 'Premio seguro al entregar The Defias Brotherhood.' },
      { name: "Cookie's Stirring Rod", slot: 'Varita · Deadmines', quality: 3, icon: 'inv_wand_04', note: 'Varita azul rápida para rematar mobs.' }
    ]
  },
  {
    id: 'step-4',
    order: 4,
    minLevel: 23,
    maxLevel: 28,
    title: 'Ocaso, Stockade, Brazanegra y Humedales',
    zone: 'Duskwood / Wetlands / Ashenvale',
    icon: 'inv_misc_key_03',
    travel: 'Para ir a Cavernas de Brazanegra (BFD), usa el barco directo Puerto de Ventormenta → Auberdine y baja por Costa Oscura a Vallefresno.',
    leylineTip: 'En Duskwood hay Líneas Ley cerca de Villa Oscura (72.5, 30.6) y Cementerio (18.7, 57.2); en Humedales en 47.6, 48.6.',
    objectives: [
      { id: 'o-1', text: 'Limpia Bosque del Ocaso (Villa Oscura): Stitches, Morbent Fel y Mor\'Ladim.' },
      { id: 'o-2', text: 'Nv 24–26: entra 1 vez a Las Mazmorras (The Stockade) con todas sus misiones.', questId: 391 },
      { id: 'o-3', text: 'Nv 24–27: entra 1 vez a Cavernas de Brazanegra (BFD) por la varita Gravestone Scepter.', questId: 1200 },
      { id: 'o-4', text: 'Haz Los Humedales (Puerto de Menethil) y entra 1 vez a Excavation Site: Wetlands.', questId: 95772 }
    ],
    dungeons: ['stockade', 'blackfathom-deeps', 'excavation-wetlands'],
    gear: [
      { name: 'Gravestone Scepter', slot: 'Varita · Quest BFD', quality: 3, icon: 'inv_wand_06', note: 'Imprescindible: mejor varita del 25 al 40.' },
      { name: 'Rod of the Sleepwalker', slot: 'Bastón 2M · BFD', quality: 3, icon: 'inv_staff_14', note: 'Bastón azul top de Brazanegra.' }
    ]
  },
  {
    id: 'step-5',
    order: 5,
    minLevel: 28,
    maxLevel: 34,
    title: 'Dalaran, Gnomeregan, Trabalomas y Arathi',
    zone: 'Hillsbrad / Alterac / Arathi Highlands',
    icon: 'spell_arcane_arcane01',
    travel: 'Barco Puerto de Menethil → Costasur (Southshore). Desde Costasur estás a un paso de Dalaran (Alterac) y de Arathi.',
    leylineTip: 'Aprovecha las Líneas Ley de Trabalomas (64.4, 60.9) y Arathi (48.0, 60.5) para farmear sin beber.',
    objectives: [
      { id: 'a-1', text: 'Nv 28+: entrena Ice Lance (combo Frostbite/Nova + Ice Lance).', spellKey: 'icelance' },
      { id: 'a-2', text: 'Entra 1 vez a City of Dalaran (Nv 28–35) y Gnomeregan (Nv 29–38) con sus misiones.', questId: 92456 },
      { id: 'a-3', text: 'Nv 30: entrena Teleport: Darnassus y haz la cadena de clase "Rituals of Power → Mage\'s Wand".', questId: 1952 },
      { id: 'a-4', text: 'Limpia Tierras Altas de Arathi (Refugio de la Zaga) y cierra el Cozy Sleeping Bag en Muralla de Thoradin (85.7, 52.2).', questId: 79976 }
    ],
    dungeons: ['city-of-dalaran', 'gnomeregan'],
    gear: [
      { name: 'Spine of the Devourer', slot: 'Bastón 2M · City of Dalaran', quality: 3, icon: 'inv_staff_15', note: 'Bastón azul de la nueva mazmorra de Dalaran.' },
      { name: "Violet Sorcerer's Robes", slot: 'Pecho Tela · City of Dalaran', quality: 3, icon: 'inv_chest_cloth_21', note: 'Túnica azul de Dalaran.' }
    ]
  },
  {
    id: 'step-6',
    order: 6,
    minLevel: 34,
    maxLevel: 40,
    title: 'Vega de Tuercespina (Norte) + Monasterio Escarlata',
    zone: 'Stranglethorn Vale / Tirisfal',
    icon: 'inv_misc_book_09',
    travel: 'Baja desde Bosque del Ocaso al norte de Vega de Tuercespina (Campamento Rebelde y Nesingwary). Para SM, vuela a Costasur y sube por Trabalomas/Tirisfal.',
    leylineTip: 'En Tuercespina norte tienes Líneas Ley en 30.2, 9.5 y 37.9, 18.1.',
    objectives: [
      { id: 's-1', text: 'Cacerías de Nesingwary en STV norte: tigres, panteras y raptores (XP rápida).' },
      { id: 's-2', text: 'Haz Monasterio Escarlata (Library + Armory + Cathedral) con sus misiones.', questId: 1053 },
      { id: 's-3', text: 'Entra 1 vez a The Drowned City (Nv 35–42, Tuercespina) con misiones de Costasur/Bahía del Botín.', questId: 95788 }
    ],
    dungeons: ['scarlet-monastery', 'drowned-city'],
    gear: [
      { name: 'Illusionary Rod', slot: 'Bastón 2M · SM Library', quality: 3, icon: 'inv_staff_20', note: 'El rey de los bastones al nivel 34–45.' },
      { name: 'Touch of the Depths', slot: 'Varita · The Drowned City', quality: 3, icon: 'inv_wand_08', note: 'Varita azul nueva de Tuercespina.' },
      { name: "Whitemane's Chapeau", slot: 'Cabeza Tela · SM Cathedral', quality: 3, icon: 'inv_helmet_30', note: 'Casco azul de Intelecto/Espíritu.' }
    ]
  },
  {
    id: 'step-7',
    order: 7,
    minLevel: 40,
    maxLevel: 45,
    title: 'Montura + Riverglades (Forever) + Inhóspitas',
    zone: 'Riverglades / Badlands / STV Sur',
    icon: 'ability_mount_ridinghorse',
    travel: 'Para llegar a Riverglades sin rodeos: ve a Puerto Bonvapor (Tanaris) y coge el barco directo a Powderfuse Port (Riverglades). Allí activa el vuelo de Farholde Keep.',
    leylineTip: 'En Riverglades tienes Líneas Ley en 30.4, 66.3 · 29.5, 44.3 · 45.3, 54.6 · 72.3, 67.7.',
    objectives: [
      { id: 'r-1', text: 'Nv 40 OBLIGATORIO: compra montura y entrena Portal: SW/IF + Frostfire Bolt + Ice Barrier.', spellKey: 'frostfire' },
      { id: 'r-2', text: 'Limpia Riverglades (Farholde Keep, Powderfuse Port, Meadowsbrook).' },
      { id: 'r-3', text: "Entra 1 vez a Krol'dok Stronghold (Nv 40–47, en Riverglades) con sus 5 misiones.", questId: 94982 },
      { id: 'r-4', text: 'Haz Tierras Inhóspitas (Badlands) + Uldaman (Nv 41–51) y remata Bahía del Botín.', questId: 2398 }
    ],
    dungeons: ['krol-dok', 'uldaman'],
    gear: [
      { name: 'White Obsidian Wand', slot: 'Varita · Uldaman', quality: 3, icon: 'inv_wand_09', note: 'Gran mejora de varita en Uldaman.' },
      { name: 'Shadowlight Athame', slot: 'Daga 1M · Krol\'dok Stronghold', quality: 3, icon: 'inv_weapon_shortblade_05', note: 'Daga azul de Riverglades.' }
    ]
  },
  {
    id: 'step-8',
    order: 8,
    minLevel: 45,
    maxLevel: 50,
    title: "Tanaris, Zul'Farrak, Hinterlands y Feralas",
    zone: 'Tanaris / The Hinterlands / Feralas',
    icon: 'inv_misc_head_troll_01',
    travel: 'Barco Powderfuse Port → Puerto Bonvapor (Tanaris). Para Feralas usa Teleport: Darnassus → vuelo a Bastión Plumaluna.',
    leylineTip: 'En Tanaris hay muchas Líneas Ley alrededor de Gadgetzan (55.2, 34.8 y 60.5, 50.6).',
    objectives: [
      { id: 't-1', text: 'Haz todas las misiones de Gadgetzan y Puerto Bonvapor en Tanaris.' },
      { id: 't-2', text: "Nv 45–49: haz Zul'Farrak con TODAS sus misiones (Gahz'rilla, Tabetha, Divino-matic).", questId: 2770 },
      { id: 't-3', text: 'Limpia Tierras del Interior (Pico Nidal) y Feralas (Bastión Plumaluna).' },
      { id: 't-4', text: 'Nv 48–50: entra a Maraudon y/o Alcaz Prison (Marjal Revolcafango).', questId: 7046 }
    ],
    dungeons: ['zul-farrak', 'maraudon', 'alcaz-prison'],
    gear: [
      { name: 'Peacekeeper Wand', slot: 'Varita · Zul\'Farrak', quality: 3, icon: 'inv_wand_10', note: 'Varita azul top de Zul\'Farrak.' },
      { name: "Zum'rah's Vexing Cane", slot: 'Bastón 2M · Zul\'Farrak', quality: 3, icon: 'inv_staff_25', note: 'Bastón de poder mágico.' },
      { name: 'Noxious Shooter', slot: 'Varita · Maraudon', quality: 3, icon: 'inv_wand_11', note: 'Varita azul para nivel 48–55.' }
    ]
  },
  {
    id: 'step-9',
    order: 9,
    minLevel: 50,
    maxLevel: 55,
    title: "Un'Goro, Frondavil y Templo Sumergido",
    zone: "Un'Goro Crater / Felwood / Searing Gorge",
    icon: 'inv_misc_gem_crystal_02',
    travel: 'Desde Tanaris oeste entras directo a Un\'Goro. Para Felwood usa Teleport: Darnassus → Costa Oscura → Vallefresno norte.',
    leylineTip: 'Usa Garganta de Fuego (Searing Gorge) desde Nv 48–51 como puente rápido si te falta XP antes de Un\'Goro.',
    objectives: [
      { id: 'u-1', text: 'Nv 50: aprende Teleport: Dalaran en tu instructor.', spellKey: 'tp_dal' },
      { id: 'u-2', text: "Haz la vuelta completa al Cráter de Un'Goro desde el Refugio de Marshal." },
      { id: 'u-3', text: 'Limpia Frondavil (Felwood) de sur a norte (deja abierto el túnel a Winterspring).' },
      { id: 'u-4', text: 'Entra 1 vez a Templo Sumergido (50–60) con todas sus misiones y empieza BRD al 53.', questId: 1475 }
    ],
    dungeons: ['sunken-temple', 'blackrock-depths'],
    gear: [
      { name: "Ban'thok Sash", slot: 'Cintura Tela · BRD', quality: 3, icon: 'inv_belt_04', note: 'Pieza Pre-BiS obligatoria en Arena de BRD.' }
    ]
  },
  {
    id: 'step-10',
    order: 10,
    minLevel: 55,
    maxLevel: 60,
    title: 'Plaguelands, Cuna del Invierno y Pre-BiS 60',
    zone: 'Western & Eastern Plaguelands / Winterspring',
    icon: 'inv_misc_bone_elfskull_01',
    travel: 'Usa Teleport: Ironforge → vuelo a Campamento del Orvallo (WPL). Para Winterspring cruza el túnel norte de Felwood hasta Vista Eterna.',
    leylineTip: 'En Cuna del Invierno tienes Línea Ley en 50.4, 19.3 y en WPL en 44.9, 82.1 y 55.8, 69.7.',
    objectives: [
      { id: 'e-1', text: 'Western Plaguelands (55–57): calderos de Campamento del Orvallo y Andorhal.' },
      { id: 'e-2', text: 'Winterspring + Eastern Plaguelands (57–60): Vista Eterna, Pamela Redpath y Tirion.' },
      { id: 'e-3', text: 'Dire Maul East (Lorekeeper Lydros): consigue Agua Conjurable Rango 7.', questId: 7463 },
      { id: 'e-4', text: 'Cierra al 60 haciendo Blackmaw Hold, Shaper\'s Terrace, Scholomance y Stratholme.', questId: 5263 }
    ],
    dungeons: ['blackrock-depths', 'blackmaw-hold', 'endgame-58-60'],
    gear: [
      { name: "Skul's Ghastly Touch", slot: 'Varita · Stratholme', quality: 3, icon: 'inv_wand_12', note: 'Varita Pre-BiS de nivel 60.' },
      { name: "Nanaya's Control Spire", slot: 'Bastón 2M · Shaper\'s Terrace', quality: 3, icon: 'inv_staff_30', note: 'Bastón azul endgame de Un\'Goro.' },
      { name: 'Staff of Sorrow', slot: 'Bastón 2M · Blackmaw Hold', quality: 3, icon: 'inv_staff_29', note: 'Bastón azul endgame de Azshara.' }
    ]
  }
];
