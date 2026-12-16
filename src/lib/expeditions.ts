import data from '../data/expeditions.json'
import { palByKey } from '../data'
import { duoOf } from './towerBosses'
import { trustRank } from './pal-helpers'
import type { ImportedPal, PlayerProgress } from './types'

// ---- Expéditions (Poste d'expédition pour Pals) : données générées par scripts/build-expeditions.mjs ----

export interface ExpeditionLoot {
  id: string | null
  name: string
  icon: string | null
  min: number
  max: number
  /** chance d'obtention, en % */
  pct: number
  /** nombre de tirages quand la ligne est répétée dans la table du jeu */
  rolls?: number
}

export interface Destination {
  id: string
  name: string
  /** condition telle qu'affichée par paldb */
  cond: string
  /** boss à vaincre (clé TowerBossDefeatCount, ex. GrassBoss) */
  boss: string | null
  difficulty: 'Normal' | 'Hard'
  /** niveau de risque affiché en jeu (Basse / Haute…) quand il est connu */
  risk: string | null
  minutes: number
  /** force recommandée */
  power: number
  /** nombre minimum de Pals d'un élément */
  element: { key: string; count: number } | null
  loot: ExpeditionLoot[]
  /** version du jeu qui a ajouté la destination */
  isNew?: string
  note?: string
}

export interface Station {
  id: string
  name: string
  icon: string | null
  lv: number
  materials: [string, number][]
}

interface ExpeditionData {
  /** bonus cumulés des recherches, en % (durée négative = plus court) */
  research: { time: number; reward: number }
  stations: Station[]
  destinations: Destination[]
  /** coefficients de Confiance par espèce : [PV, attaque, défense] */
  trust: Record<string, [number, number, number]>
}

const DATA = data as unknown as ExpeditionData
export const destinations = DATA.destinations
export const stations = DATA.stations
export const research = DATA.research

/** Nombre maximum de Pals envoyés en une expédition. */
export const MAX_EXPEDITION_PALS = 100

// ---- Force d'un Pal ----
// Stats : formules de PalworldSaveTools (palworld_aio/utils.py, MIT) — niveau, IVs, condensation,
// âmes et Confiance ; sans passifs ni nourriture, qui ne comptent pas pour les expéditions.
// Force : (PV / 5 + attaque + défense) × (étoiles + 1)², d'après le wiki Palworld et Palpedia.

export interface PalCombatStats {
  hp: number
  atk: number
  def: number
}

export function palStats(p: ImportedPal): PalCombatStats | null {
  const pal = p.palKey ? palByKey.get(p.palKey) : null
  if (!pal) return null
  const duo = duoOf(p.characterId)
  const base = duo
    ? { hp: duo.duo.stats.hp, shot: duo.duo.stats.shot, def: duo.duo.stats.defense }
    : { hp: pal.stats.hp, shot: pal.stats.shotAttack, def: pal.stats.defense }
  const [fh, fa, fd] = DATA.trust[pal.key] ?? [0, 0, 0]
  const L = Math.max(1, p.level || 1)
  const stars = Math.max(0, Math.min(4, p.stars || 0))
  const cond = stars * 0.05
  const tr = trustRank(p.trust ?? 0)
  const souls = p.souls ?? { hp: 0, atk: 0, def: 0, work: 0 }
  const iv = p.iv ?? { hp: 0, melee: 0, shot: 0, defense: 0 }

  const hpBase = Math.floor(500 + 5 * L + base.hp * 0.5 * L * (1 + iv.hp * 0.003))
  const hpTrust = Math.trunc(L * tr * fh * 0.65 * (1 + cond) + 0.5)
  const hp = Math.floor((Math.floor(hpBase * (1 + cond)) + hpTrust) * (1 + souls.hp * 0.03))

  const atkBase = Math.floor(Math.floor(1.5 * L) + base.shot * 0.075 * L * (1 + iv.shot * 0.003) * (1 + cond))
  const atkTrust = (L * tr * fa) / 10.2
  const atk = Math.floor((atkBase + Math.floor(atkTrust) + Math.floor(atkTrust * cond)) * (1 + souls.atk * 0.03))

  const defBase = Math.floor(Math.floor(0.75 * L) + base.def * 0.075 * L * (1 + iv.defense * 0.003) * (1 + cond))
  const def = Math.floor((defBase + Math.floor(((L * tr * fd) / 10.2) * (1 + cond))) * (1 + souls.def * 0.03))

  return { hp, atk, def }
}

export function firepowerOf(p: ImportedPal): number {
  const s = palStats(p)
  if (!s) return 0
  const r = Math.max(0, Math.min(4, p.stars || 0)) + 1
  return (Math.floor(s.hp / 5) + s.atk + s.def) * r * r
}

// ---- Multiplicateur de récompenses ----
// Rapport force / force recommandée -> multiplicateur du butin. Courbe publiée par Palpedia
// (non officielle) : linéaire jusqu'à ×1, puis croissante jusqu'à ×10 (plafond).
const REWARD_CURVE: [number, number][] = [
  [0, 0], [0.5, 0.5], [1, 1], [1.5, 1.22], [2, 1.49], [3, 2.19], [4, 3.06], [5, 4], [6, 5.08], [8, 7.9], [10, 10],
]

export function rewardMultiplier(ratio: number): number {
  if (!(ratio > 0)) return 0
  if (ratio >= 10) return 10
  for (let i = 1; i < REWARD_CURVE.length; i++) {
    const [x1, y1] = REWARD_CURVE[i]
    if (ratio <= x1) {
      const [x0, y0] = REWARD_CURVE[i - 1]
      return y0 + ((ratio - x0) / (x1 - x0)) * (y1 - y0)
    }
  }
  return 10
}

// ---- Équipe proposée ----

export interface ExpeditionPick {
  pal: ImportedPal
  power: number
  /** compte pour l'élément requis */
  element: boolean
}

export interface ExpeditionPlan {
  picks: ExpeditionPick[]
  total: number
  ratio: number
  mult: number
  /** Pals de l'élément requis parmi les candidats / dans l'équipe proposée */
  elementAvailable: number
  elementPicked: number
  elementNeed: number
}

export function palHasElement(p: ImportedPal, element: string): boolean {
  const pal = p.palKey ? palByKey.get(p.palKey) : null
  return !!pal && (pal.elements as string[]).includes(element)
}

/** Pals possédés avec leur force, du plus fort au plus faible. */
export function rankByPower(candidates: ImportedPal[]): { pal: ImportedPal; power: number }[] {
  return candidates
    .map((pal) => ({ pal, power: firepowerOf(pal) }))
    .filter((x) => x.power > 0)
    .sort((a, b) => b.power - a.power)
}

/**
 * Équipe la plus forte pour une destination : d'abord les Pals les plus forts de l'élément requis
 * (autant que demandé), puis les plus forts de tous, jusqu'à 100 Pals.
 */
export function planExpedition(ranked: { pal: ImportedPal; power: number }[], dest: Destination, max = MAX_EXPEDITION_PALS): ExpeditionPlan {
  const need = dest.element?.count ?? 0
  const isEl = (p: ImportedPal) => (dest.element ? palHasElement(p, dest.element.key) : false)
  const chosen = new Set<ImportedPal>()
  const picks: ExpeditionPick[] = []
  if (dest.element) {
    for (const x of ranked) {
      if (picks.length >= Math.min(need, max)) break
      if (isEl(x.pal)) {
        chosen.add(x.pal)
        picks.push({ ...x, element: true })
      }
    }
  }
  for (const x of ranked) {
    if (picks.length >= max) break
    if (chosen.has(x.pal)) continue
    chosen.add(x.pal)
    picks.push({ ...x, element: isEl(x.pal) })
  }
  picks.sort((a, b) => b.power - a.power)
  const total = picks.reduce((n, x) => n + x.power, 0)
  const ratio = dest.power ? total / dest.power : 0
  return {
    picks,
    total,
    ratio,
    mult: rewardMultiplier(ratio),
    elementAvailable: dest.element ? ranked.filter((x) => isEl(x.pal)).length : 0,
    elementPicked: picks.filter((x) => x.element).length,
    elementNeed: need,
  }
}

// ---- Déblocage (save) ----

/** Destination débloquée d'après les victoires du joueur ; null si la progression est inconnue. */
export function destinationUnlocked(progress: PlayerProgress | null | undefined, dest: Destination): boolean | null {
  if (!progress) return null
  if (!dest.boss) return null
  const wanted = dest.difficulty === 'Hard' ? ['hard', 'extreme', 'veryhard'] : ['normal', 'hard', 'extreme', 'veryhard']
  const prefix = dest.boss.toLowerCase() + '_'
  return Object.entries(progress.towerBoss || {}).some(
    ([k, n]) => n > 0 && k.toLowerCase().startsWith(prefix) && wanted.includes(k.toLowerCase().slice(prefix.length)),
  )
}

// ---- Affichage ----

export function formatPower(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} M`
  if (n >= 10_000) return `${Math.round(n / 1000).toLocaleString('fr-FR')} k`
  return Math.round(n).toLocaleString('fr-FR')
}

export function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h} h ${m}` : `${h} h`
}

/** Quantité d'une ligne de butin (« 5–7 », « 1 »). */
export function lootQty(l: ExpeditionLoot): string {
  return l.min === l.max ? String(l.min) : `${l.min}–${l.max}`
}

/** Destinations qui rapportent un objet (pour la page Objets). */
export function expeditionSourcesOf(itemId: string): { dest: Destination; loot: ExpeditionLoot }[] {
  const out: { dest: Destination; loot: ExpeditionLoot }[] = []
  for (const dest of destinations) {
    const loot = dest.loot.find((l) => l.id === itemId)
    if (loot) out.push({ dest, loot })
  }
  return out
}
