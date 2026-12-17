export type ElementKey =
  | 'Normal'
  | 'Fire'
  | 'Water'
  | 'Leaf'
  | 'Electricity'
  | 'Ice'
  | 'Earth'
  | 'Dark'
  | 'Dragon'

export interface ElementInfo {
  key: string
  name: string
  color: string
  iconUrl: string | null
}

export interface ActiveSkill {
  level: number | null
  key: string
  name: string | null
  element: string | null
  power: number | null
  cooldown: number | null
  rangeMin: number | null
  rangeMax: number | null
  hasSkillFruit: boolean
  canInherit: boolean | null
}

export interface PartnerEffect {
  key: string
  value: number
}

export interface PartnerSkill {
  title: string
  description: string
  noStack: boolean
  effects: PartnerEffect[]
  maxRank: number | null
  iconUrl: string | null
}

export interface Drop {
  item: string | null
  name: string
  iconUrl: string | null
  quantity: string | null
  rate: string | null
  levelGate: number | null
}

export interface PalStats {
  hp: number
  meleeAttack: number
  shotAttack: number
  defense: number
  stamina: number
  craftSpeed: number
  food: number
}

export interface PalSpeeds {
  walk: number
  run: number
  rideSprint: number
  transport: number
}

export interface Pal {
  id: number
  dex: number | null
  variant: boolean
  key: string
  name: string
  nameEn: string
  elements: string[]
  rarity: number
  size: string
  genus: string | null
  genusKey: string | null
  nocturnal: boolean
  predator: boolean
  price: number
  minLevel: number | null
  maxLevel: number | null
  maleProbability: number
  breedingPower: number
  breedingPriority: number
  stats: PalStats
  speeds: PalSpeeds
  work: Record<string, number>
  captureRateCorrect: number
  partnerSkill: PartnerSkill | null
  activeSkills: ActiveSkill[]
  guaranteedPassives: string[]
  drops: Drop[]
  description: string | null
  iconUrl: string
  /** Pal unique (un seul exemplaire, ne se reproduit pas), ex. Astralym */
  unique?: boolean
  /** comment l'obtenir quand ce n'est ni par capture ni par reproduction */
  obtain?: string
}

export interface PassiveInfo {
  name: string
  description: string | null
  rank: number
  standard?: boolean
  inheritable?: boolean
}

export interface Meta {
  gameVersion: string
  dbVersion: string
  generatedAt: string
  palCount: number
  breedingPairs: number
  sources: string[]
}

export type RarityTier = 'common' | 'rare' | 'epic' | 'legendary'

/** emplacement d'un Pal ; « global » = Boîte à Pals globale (partagée par tous les mondes du compte) */
export type PalLocation = 'party' | 'palbox' | 'base' | 'global'

export interface ImportedPal {
  instanceId: string | null
  /** identifiant exact dans la save (ex. GYM_ElecPanda_Otomo) ; absent des imports anciens */
  characterId?: string
  species: string
  palKey: string | null // clé PalGuide résolue (null = humain/inconnu)
  isBoss: boolean
  gender: 'male' | 'female' | null
  level: number
  stars: number // rang de condensation 0..4 (0 si save importée avant cette version)
  nickname: string | null
  iv: { hp: number; melee: number; shot: number; defense: number }
  souls?: { hp: number; atk: number; def: number; work: number } // âmes (Statue du Pouvoir), 0..20
  trust?: number // Confiance (FriendshipPoint) : 0..200000, cf. TRUST_THRESHOLDS
  passives: string[]
  activeSkills?: string[] // compétences actives équipées (assets, ex. "PowerBall")
  location: PalLocation
  ownerUid: string | null
  /** Boîte à Pals globale : case (0..959) et date d'obtention (ms) */
  slot?: number
  ownedAt?: number
  /** PNJ unique (boss de tour humain), conservé pour les humains de la Boîte à Pals globale */
  uniqueNpcId?: string | null
}

/** Boîte à Pals globale (GlobalPalStorage.sav), lue à côté du monde importé. */
export interface GlobalBox {
  /** nombre de cases (960 en 1.0) */
  slots: number
  /** Pals (espèce reconnue) */
  pals: ImportedPal[]
  /** humains rangés dans la boîte (possible depuis la 1.1) : palKey = null */
  humans: ImportedPal[]
}

export interface SaveBase {
  x: number
  y: number
  z: number
  group: string | null // GUID de la guilde propriétaire
}

export interface SavePlayer {
  uid: string
  name: string
  palCount: number
  fastTravel?: string[] // GUIDs (minuscule, sans tiret) des points de voyage rapide débloqués
  // --- champs éditables (Phase 2) ---
  instanceId?: string | null // InstanceId de l'entrée joueur dans CharacterSaveParameterMap
  level?: number
  exp?: number
  statusPoints?: Record<string, number> // clé = nom japonais on-disk -> points alloués
  techPoint?: number | null
  bossTechPoint?: number | null
  /** technologies débloquées (UnlockedRecipeTechnologyNames) ; absent des imports antérieurs à la v1.2 */
  techUnlocked?: string[] | null
  palboxId?: string | null // GUID du conteneur boîte à Pals (pour créer des Pals)
  progress?: PlayerProgress | null // absent des imports antérieurs à la v1.1.0
}

/** Progression d'un joueur, lue dans sa save (RecordData + missions). */
export interface PlayerProgress {
  /** victoires contre les boss de tour : "GrassBoss_Normal" -> nombre */
  towerBoss: Record<string, number>
  questsDone: string[]
  questsActive: string[]
  /** clés internes des espèces enregistrées au Paldex (casse variable selon la version) */
  paldeck: string[]
  captures: Record<string, number>
  captureBonus: Record<string, number>
  /** effigies ramassées, tous types confondus */
  relics: number
  /** effigies par type de bonus (« CapturePower », « SwimSpeed »…) ; absent des imports antérieurs à la v1.2 */
  relicsByType?: Record<string, number>
  notes: number
  /** identifiants des notes lues (« Day5 », « VikingBoss1 »…) ; absent des imports antérieurs à la v1.2 */
  noteKeys?: string[]
  alphas: number
  areas: number
  fish: number
  dungeons: number
  oilrigs: number
  camps: number
  treasures: number
  mutations: number
  awakenings: number
  gameCleared: boolean
}

/** Boss de tour recruté (humain ou duo) trouvé dans la save. */
export interface SaveRecruit {
  bossKey: string // ex. GrassBoss
  kind: 'human' | 'duo'
  characterId: string
  ownerUid: string | null
  level: number
  location: PalLocation
}

export interface ImportedSave {
  world: string
  importedAt: number
  players: SavePlayer[]
  pals: ImportedPal[]
  bases?: SaveBase[]
  /** boss de tour recrutés (humains filtrés de `pals` + duos), absent des imports anciens */
  recruits?: SaveRecruit[]
  /** chemin du Level.sav source (pour l'éditeur ; app de bureau uniquement) */
  levelPath?: string
  /** Boîte à Pals globale : null = fichier absent, undefined = import antérieur à la v1.2 */
  globalBox?: GlobalBox | null
  /** message si la Boîte à Pals globale existe mais n'a pas pu être lue */
  globalBoxError?: string
}
