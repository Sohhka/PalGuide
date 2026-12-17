// Effigies (statues de Pal) et notes de la carte : progression lue dans la save + coches manuelles.
//
// Ce que la save du joueur (RecordData) permet de savoir :
//  - effigies : le nombre ramassé PAR TYPE (RelicObtainForInstanceFlagByType, 12 types). Les clés sont des
//    identifiants d'instance du niveau, sans position connue : on ne peut pas dire LESQUELLES. Le joueur les
//    coche donc lui-même ; un type entièrement ramassé est coché d'office ;
//  - notes : les identifiants des notes lues (« Day5 », « VikingBoss1 »), retrouvés exactement sur la carte
//    (clé `k` de map.json, tirée de l'image de la page paldb de chaque note).
import mapData from '../data/map.json'
import type { MapId } from '../data'
import { playerOf } from './savedata'
import type { ImportedSave, PlayerProgress } from './types'

export interface RelicType {
  /** objet du jeu (Relic_02 = Statue de Pengullet) */
  item: string
  /** type dans la save (EPalRelicType::SwimSpeed) */
  type: string
  /** bonus obtenu en l'offrant à une statue de puissance */
  bonus: string
}

/**
 * Correspondance objet <-> type de la save, vérifiée deux fois : l'ordre des types dans la save suit le
 * numéro de l'objet (Relic, Relic_01…), et la page « Statue de puissance » de paldb associe chaque statue à
 * son bonus. La Statue de Mimog (Relic_12, vitesse de déplacement) s'obtient en capturant : pas sur la carte.
 */
export const RELIC_TYPES: RelicType[] = [
  { item: 'Relic', type: 'CapturePower', bonus: 'Taux de capture' },
  { item: 'Relic_01', type: 'HungerReduction', bonus: 'Satiété' },
  { item: 'Relic_02', type: 'SwimSpeed', bonus: 'Nage' },
  { item: 'Relic_03', type: 'FoodDecayReduction', bonus: 'Conservation des aliments' },
  { item: 'Relic_04', type: 'JumpPower', bonus: 'Saut' },
  { item: 'Relic_05', type: 'GliderSpeed', bonus: 'Vol plané' },
  { item: 'Relic_06', type: 'ClimbSpeed', bonus: 'Escalade' },
  { item: 'Relic_07', type: 'StatusAilmentResist', bonus: 'Résistance aux altérations' },
  { item: 'Relic_08', type: 'StaminaReduction', bonus: 'Endurance' },
  { item: 'Relic_09', type: 'SphereHoming', bonus: 'Précision des sphères' },
  { item: 'Relic_10', type: 'ExpBonus', bonus: "Gain d'EXP" },
  { item: 'Relic_11', type: 'RainbowPassiveRate', bonus: 'Porte-bonheur irisé' },
]
export const RELIC_BY_ITEM = new Map(RELIC_TYPES.map((r) => [r.item, r]))

export interface CollectPoi {
  fx: number
  fy: number
  n?: string
  /** effigie : objet du jeu (Relic_02) */
  t?: string
  /** note : identifiant dans la save (Day5) */
  k?: string
  /** identifiant stable (coordonnées monde arrondies) */
  i?: string
}
interface RawMap { id: MapId; poi: Record<string, CollectPoi[]> }
const MAPS = (mapData as unknown as { maps: RawMap[] }).maps

/** Identifiant stable d'un point (pour les coches manuelles). */
export const pointId = (cat: 'effigy' | 'note', p: CollectPoi) => `${cat}:${p.k ?? p.i ?? `${p.fx},${p.fy}`}`

/** Nombre de statues de chaque type, sur les deux cartes. */
export const RELIC_TOTALS: Record<string, number> = {}
/** Nom français de chaque statue (« Statue de Pengullet »). */
export const RELIC_NAMES: Record<string, string> = {}
for (const m of MAPS) {
  for (const e of m.poi.effigy ?? []) {
    if (!e.t) continue
    RELIC_TOTALS[e.t] = (RELIC_TOTALS[e.t] ?? 0) + 1
    if (e.n && !RELIC_NAMES[e.t]) RELIC_NAMES[e.t] = e.n
  }
}
export const RELIC_TOTAL = Object.values(RELIC_TOTALS).reduce((a, b) => a + b, 0)
const NOTE_KEYS = new Set(MAPS.flatMap((m) => (m.poi.note ?? []).map((n) => n.k).filter((k): k is string => !!k)))
export const NOTE_TOTAL = MAPS.reduce((n, m) => n + (m.poi.note?.length ?? 0), 0)

export const relicIcon = (item: string) => `img/items/T_itemicon_${item}.webp`

/** Portée des coches manuelles : une liste par monde et par joueur (« local » sans save importée). */
export function checkScope(save: ImportedSave | null, uid?: string | null): string {
  if (!save) return 'local'
  return `${save.world}|${playerOf(save, uid)?.uid ?? ''}`
}

export interface CollectProgress {
  /** effigies par type lues dans la save (import v1.2+) */
  relicsKnown: boolean
  /** notes lues dans la save (import v1.2+) */
  notesKnown: boolean
  /** objet -> nombre de statues ramassées */
  relicsByItem: Record<string, number>
  /** total ramassé, tous types confondus */
  relicCount: number
  /** types dont toutes les statues de la carte sont ramassées */
  completeItems: Set<string>
  /** notes lues présentes sur la carte */
  notes: Set<string>
}

export function collectProgress(progress: PlayerProgress | null | undefined): CollectProgress {
  const byType = progress?.relicsByType
  const relicsByItem: Record<string, number> = {}
  const completeItems = new Set<string>()
  if (byType) {
    for (const r of RELIC_TYPES) {
      const n = byType[r.type] ?? 0
      relicsByItem[r.item] = n
      if (RELIC_TOTALS[r.item] && n >= RELIC_TOTALS[r.item]) completeItems.add(r.item)
    }
  }
  return {
    relicsKnown: !!byType,
    notesKnown: Array.isArray(progress?.noteKeys),
    relicsByItem,
    relicCount: progress?.relics ?? 0,
    completeItems,
    notes: new Set((progress?.noteKeys ?? []).filter((k) => NOTE_KEYS.has(k))),
  }
}
