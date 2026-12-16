import type { Pal, ElementInfo, PassiveInfo, Meta } from '../lib/types'
import palsData from './pals.json'
import elementsData from './elements.json'
import passivesData from './passives.json'
import workData from './work.json'
import metaData from './meta.json'
import schematicsData from './schematics.json'

export const pals = palsData as unknown as Pal[]

// ---- Plans (schematics) d'armes/armures lâchés par des boss/Pals ----
export interface SchematicDropper {
  /** nom d'affichage du droppeur (souvent un boss, ex. « Tyran du Purgatoire Blazamut ») */
  name: string
  /** clé du Pal de base correspondant (pour l'icône/la fiche), null pour un raid boss sans Pal de base */
  palKey: string | null
}
export interface Schematic {
  slug: string
  name: string
  icon: string | null
  /** rareté 0-4 (Commun→Légendaire), null si inconnue */
  rarity: number | null
  droppers: SchematicDropper[]
  /** aussi trouvable dans un coffre au trésor */
  treasureBox: boolean
}
export const schematics = schematicsData as unknown as Schematic[]
export const elements = elementsData as ElementInfo[]
export const passives = passivesData as Record<string, PassiveInfo>
export const meta = metaData as Meta
export const workLabels = (workData as { labels: Record<string, string> }).labels
export const workIcons = (workData as { icons: Record<string, string> }).icons

// ---- Index rapides ----
export const palByKey = new Map<string, Pal>(pals.map((p) => [p.key, p]))
export const palById = new Map<number, Pal>(pals.map((p) => [p.id, p]))
export const elementByKey = new Map<string, ElementInfo>(elements.map((e) => [e.key, e]))

export const palsSortedByDex = [...pals].sort(
  (a, b) => (a.dex ?? 9999) - (b.dex ?? 9999) || a.name.localeCompare(b.name),
)

// Passifs « standard » (breedables/affichés en jeu), pour le planificateur de talents.
export interface PassiveOption extends PassiveInfo {
  key: string
}
export const standardPassives: PassiveOption[] = Object.entries(passives)
  .filter(([, v]) => v.standard)
  .map(([key, v]) => ({ key, ...v }))
  .sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name))

// ---- Graphe de reproduction : chargé à la demande (fichier volumineux) ----
export interface BreedingGraph {
  /** enfant -> liste de paires [parent1Id, parent2Id] */
  childToParents: Map<number, [number, number][]>
  /** clé "min-max" de paire ordonnée -> enfant */
  pairToChild: Map<string, number>
  /** parent -> ensemble des enfants atteignables directement */
  parentToChildren: Map<number, Set<number>>
  /** genres imposés d'une recette, clé "p1-p2-enfant" (ordre de la recette) ->
   *  [g1, g2] avec 0 = indifférent, 1 = mâle, 2 = femelle (ex. Katress ♀ + Wixen ♂) */
  genderRules: Map<string, [number, number]>
  /** paires "min-max" dont l'enfant dépend du genre des parents -> enfants possibles */
  genderedPairs: Map<string, number[]>
}

// ---- Équipement (armes/armures/planeurs/accessoires) : chargé à la demande ----
export interface EquipVariant {
  rarity: number
  attack?: number
  defense?: number
  durability?: number
  weight?: number
  gold?: number
  magazine?: number
  hp?: number
}
export interface EquipItem {
  slug: string
  name: string
  category: string
  icon: string | null
  rank?: number
  variants: EquipVariant[]
  materials: { name: string; icon: string }[]
}
export interface EquipData {
  categories: { id: string; label: string }[]
  items: EquipItem[]
}
let equipPromise: Promise<EquipData> | null = null
export function loadEquipment(): Promise<EquipData> {
  if (!equipPromise) {
    equipPromise = import('./equipment.json').then((mod) => mod.default as unknown as EquipData)
  }
  return equipPromise
}

// ---- Catalogue d'items (éditeur d'inventaire) : chargé à la demande ----
export interface RecipeMat {
  name: string
  icon: string | null
  qty: number | null
}
export interface ItemCatalogEntry {
  id: string // StaticId (= asset) tel que stocké dans la save
  name: string // nom (français si dispo, sinon anglais)
  nameEn?: string // nom anglais (pour la recherche), si différent du FR
  icon: string | null
  rarity: number // 0-4
  cat: string // catégorie d'affichage
  stack: boolean // empilable (sinon équipement à données dynamiques)
  sort: number
  desc?: string // description (FR de préférence, sinon EN)
  price?: number // valeur en pièces d'or
  recipe?: RecipeMat[] // matériaux de fabrication
  /** équipement à données propres (DynamicItemSaveData) : type + durabilité max.
   *  Source faisant autorité : items_dynamic du jeu. Absent = objet empilable. */
  dyn?: { t: 'weapon' | 'armor'; d: number }
}
let itemsCatalogPromise: Promise<ItemCatalogEntry[]> | null = null
export function loadItemsCatalog(): Promise<ItemCatalogEntry[]> {
  if (!itemsCatalogPromise) {
    itemsCatalogPromise = import('./items-catalog.json').then((mod) => mod.default as unknown as ItemCatalogEntry[])
  }
  return itemsCatalogPromise
}

// ---- Catalogue de compétences actives (éditeur de Pals) : chargé à la demande ----
export interface SkillEntry { id: string; name: string; element: string; power: number }
export interface SkillsCatalog { skills: SkillEntry[]; learn: Record<string, string[]> }
let skillsCatalogPromise: Promise<SkillsCatalog> | null = null
export function loadSkillsCatalog(): Promise<SkillsCatalog> {
  if (!skillsCatalogPromise) {
    skillsCatalogPromise = import('./skills-catalog.json').then((mod) => mod.default as unknown as SkillsCatalog)
  }
  return skillsCatalogPromise
}

// ---- Encyclopédie (compétences actives, passifs, technologies) : chargée à la demande ----
export interface EncySkill {
  id: string
  name: string
  nameEn?: string
  /** élément (clé PalGuide) */
  el: string
  pw: number
  /** recharge (s) */
  ct: number
  /** portée [min, max] */
  rg: [number, number] | null
  /** altération accumulée : [nom FR, valeur] */
  st?: [string, number]
  /** description FR */
  d?: string
  /** fruit de compétence : chemin de l'icône (ou 1 sans icône) */
  fr?: string | 1
  /** ne se transmet pas par reproduction */
  ni?: 1
  /** compétence exclusive de ces Pals (clés PalGuide) */
  ex?: string[]
  exText?: string
  /** Pals qui l'apprennent : [clé, niveau] */
  by: [string, number][]
}
export interface EncyPassive {
  id: string
  rank: number
  /** peut apparaître sur un Pal sauvage / chanceux / de l'Arbre-Monde / muté */
  wild?: 1
  lucky?: 1
  tree?: 1
  mut?: 1
  /** héritable par reproduction */
  inh?: 1
  /** passif inné de ces espèces */
  innate?: string[]
  /** passif exclusif d'un boss de tour (duo ou recrue humaine) */
  boss?: { key: string; kind: 'duo' | 'human'; name: string; desc: string }
  /** nom/description quand passives.json ne les a pas */
  name?: string
  desc?: string | null
}
export interface EncyTech {
  id: string
  name: string
  nameEn?: string
  icon: string | null
  /** niveau du joueur requis */
  lv: number
  /** points de technologie (antiques si `anc`) */
  cost: number
  kind: 's' | 'i'
  anc?: 1
  /** boss de tour à vaincre (clé, ex. GrassBoss) */
  boss?: string
  /** technologie prérequise (id) */
  req?: string
  /** recettes d'objets débloquées (ids du catalogue) */
  items?: string[]
  /** constructions débloquées : nom anglais, matériaux [id, qté], charge de travail */
  st?: { n: string; m: [string, number][]; w?: number }[]
  /** description FR (objet débloqué) */
  d?: string
}
export interface Encyclopedia {
  skills: EncySkill[]
  passives: EncyPassive[]
  tech: EncyTech[]
}
let encyclopediaPromise: Promise<Encyclopedia> | null = null
export function loadEncyclopedia(): Promise<Encyclopedia> {
  if (!encyclopediaPromise) {
    encyclopediaPromise = import('./encyclopedia.json').then((mod) => mod.default as unknown as Encyclopedia)
  }
  return encyclopediaPromise
}

// ---- Apparitions de Pals (spawns) : chargées à la demande, une liste par carte ----
export type SpawnData = Record<string, [number, number][]>
export type MapId = 'palpagos' | 'tree'
const spawnPromises: Partial<Record<MapId, Promise<SpawnData>>> = {}
export function loadSpawns(map: MapId = 'palpagos'): Promise<SpawnData> {
  return (spawnPromises[map] ??= (map === 'tree' ? import('./spawns-tree.json') : import('./spawns.json')).then(
    (mod) => mod.default as unknown as SpawnData,
  ))
}

let breedingPromise: Promise<BreedingGraph> | null = null

export function loadBreedingGraph(): Promise<BreedingGraph> {
  if (!breedingPromise) {
    breedingPromise = import('./breeding.json').then((mod) => {
      // ligne = [parent1, parent2, enfant] ou [parent1, parent2, enfant, genre1, genre2]
      const pairs = (mod.default as { pairs: number[][] }).pairs
      const childToParents = new Map<number, [number, number][]>()
      const pairToChild = new Map<string, number>()
      const parentToChildren = new Map<number, Set<number>>()
      const genderRules = new Map<string, [number, number]>()
      const genderedPairs = new Map<string, number[]>()
      for (const [a, b, child, ga = 0, gb = 0] of pairs) {
        const lo = Math.min(a, b)
        const hi = Math.max(a, b)
        if (ga || gb) {
          genderRules.set(`${a}-${b}-${child}`, [ga, gb])
          const k = `${lo}-${hi}`
          if (!genderedPairs.has(k)) genderedPairs.set(k, [])
          genderedPairs.get(k)!.push(child)
        }
        pairToChild.set(`${lo}-${hi}`, child)
        if (!childToParents.has(child)) childToParents.set(child, [])
        childToParents.get(child)!.push([a, b])
        for (const parent of a === b ? [a] : [a, b]) {
          if (!parentToChildren.has(parent)) parentToChildren.set(parent, new Set())
          parentToChildren.get(parent)!.add(child)
        }
      }
      return { childToParents, pairToChild, parentToChildren, genderRules, genderedPairs }
    })
  }
  return breedingPromise
}
