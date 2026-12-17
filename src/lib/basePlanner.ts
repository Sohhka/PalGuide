// Planificateur de groupes de base.
// Palworld 1.1 permet d'enregistrer des groupes de Pals de base dans la Palbox et de
// basculer de l'un à l'autre d'un coup (ressources, fabrication, préparation d'un boss…).
// On propose ici le meilleur groupe pour un objectif, parmi les Pals de la save.
//
// Modèle (estimation : la formule exacte du jeu n'est pas publique) :
//  - niveau d'aptitude = celui de l'espèce (ou du duo de boss) + rangs donnés par les passifs ;
//  - valeur d'un Pal pour une aptitude = niveau × vitesse de travail (100 % + passifs) ;
//    toutes les espèces ont la même vitesse de base (100), seuls les passifs la changent ;
//  - départage : travail de nuit, faim, santé mentale, nourriture consommée, niveau.
import { pals, palByKey, passives as passiveInfo } from '../data'
import passiveWorkData from '../data/passive-work.json'
import type { ImportedSave, Pal, PalLocation } from './types'
import { duoOf, towerBosses } from './towerBosses'
import { palsOfPlayer, recruitsOf } from './savedata'

export const WORK_KEYS = [
  'Handiwork',
  'Transporting',
  'Mining',
  'Lumbering',
  'Gathering',
  'Planting',
  'Watering',
  'Kindling',
  'GenerateElectricity',
  'Cooling',
  'MedicineProduction',
  'Farming',
] as const
export type WorkKey = (typeof WORK_KEYS)[number]
export type Goal = Partial<Record<WorkKey, number>>

interface PassiveWork {
  speed?: number
  food?: number
  sanity?: number
  nocturnal?: boolean
  dayNap?: boolean
  rank?: Partial<Record<WorkKey, number>>
}
const PASSIVE_WORK = passiveWorkData as Record<string, PassiveWork>

export interface Trait {
  key: string
  name: string
  label: string
  tone: 'good' | 'bad'
}

export interface Worker {
  id: string
  /** surnom, nom du duo ou de l'espèce */
  name: string
  /** espèce (ou nom de la recrue humaine) quand il diffère du nom affiché */
  species: string | null
  icon: string
  pal: Pal | null
  kind: 'pal' | 'duo' | 'human' | 'species'
  level: number | null
  location: PalLocation | null
  levels: Partial<Record<WorkKey, number>>
  /** vitesse de travail apportée par les passifs, en % */
  speed: number
  /** vitesse de la faim, en % (négatif = mange moins souvent) */
  food: number
  /** perte de santé mentale (MEN), en % (négatif = mieux) */
  sanity: number
  nocturnal: boolean
  dayNap: boolean
  /** nourriture consommée par l'espèce (0 si inconnue) */
  foodNeed: number
  traits: Trait[]
}

const pct = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(v)} %`

/** Effets de passifs utiles au travail de base (vitesse, faim, MEN, nuit…), en clair. */
export function traitsOf(keys: string[]): Trait[] {
  const out: Trait[] = []
  for (const key of keys) {
    const e = PASSIVE_WORK[key]
    if (!e) continue
    const name = passiveInfo[key]?.name ?? key
    const parts: string[] = []
    let score = 0
    if (e.speed) { parts.push(`travail ${pct(e.speed)}`); score += e.speed }
    if (e.rank) for (const [w, v] of Object.entries(e.rank)) { parts.push(`${WORK_LABEL_SHORT[w as WorkKey] ?? w} +${v} niv.`); score += 20 * (v ?? 0) }
    if (e.food) { parts.push(`faim ${pct(e.food)}`); score -= e.food }
    if (e.sanity) { parts.push(`perte de MEN ${pct(e.sanity)}`); score -= e.sanity }
    if (e.nocturnal) { parts.push('travaille la nuit'); score += 10 }
    if (e.dayNap) { parts.push('dort le jour'); score -= 10 }
    out.push({ key, name, label: parts.join(' · '), tone: score >= 0 ? 'good' : 'bad' })
  }
  return out
}

const WORK_LABEL_SHORT: Partial<Record<WorkKey, string>> = {
  Handiwork: 'Artisanat',
  Transporting: 'Transport',
  Mining: 'Minage',
  Lumbering: 'Bûcheronnage',
  Gathering: 'Récolte',
  Planting: 'Plantation',
  Watering: 'Arrosage',
  Kindling: 'Allumage',
  GenerateElectricity: 'Électricité',
  Cooling: 'Réfrigération',
  MedicineProduction: 'Médecine',
  Farming: 'Ferme',
}

function withPassives(base: Record<string, number>, passiveKeys: string[]) {
  const levels: Partial<Record<WorkKey, number>> = {}
  for (const k of WORK_KEYS) if (base[k]) levels[k] = base[k]
  let speed = 0, food = 0, sanity = 0, nocturnal = false, dayNap = false
  for (const key of passiveKeys) {
    const e = PASSIVE_WORK[key]
    if (!e) continue
    speed += e.speed ?? 0
    food += e.food ?? 0
    sanity += e.sanity ?? 0
    nocturnal ||= !!e.nocturnal
    dayNap ||= !!e.dayNap
    for (const [w, v] of Object.entries(e.rank ?? {})) {
      // un rang en plus ne donne pas l'aptitude à un Pal qui ne l'a pas
      const cur = levels[w as WorkKey]
      if (cur) levels[w as WorkKey] = cur + (v ?? 0)
    }
  }
  return { levels, speed, food, sanity, nocturnal, dayNap }
}

/** Travailleurs possibles d'un personnage : ses Pals (duos compris) et ses recrues humaines. */
export function workersFromSave(save: ImportedSave | null, uid: string | null, includeParty: boolean): Worker[] {
  const out: Worker[] = []
  for (const p of palsOfPlayer(save, uid)) {
    if (!includeParty && p.location === 'party') continue
    const pal = p.palKey ? palByKey.get(p.palKey) : undefined
    if (!pal) continue
    const duo = duoOf(p.characterId)
    const base = duo?.duo.work ?? pal.work ?? {}
    const w = withPassives(base, p.passives)
    if (!Object.keys(w.levels).length) continue
    const display = duo ? duo.duo.name : pal.name
    out.push({
      id: p.instanceId ?? `${p.palKey}-${out.length}`,
      name: p.nickname || display,
      species: p.nickname ? display : null,
      icon: duo?.duo.icon ?? pal.iconUrl,
      pal,
      kind: duo ? 'duo' : 'pal',
      level: p.level,
      location: p.location,
      ...w,
      nocturnal: w.nocturnal || !!pal.nocturnal,
      foodNeed: pal.stats?.food ?? 0,
      traits: traitsOf(p.passives),
    })
  }
  for (const r of recruitsOf(save, uid)) {
    if (r.kind !== 'human' || (!includeParty && r.location === 'party')) continue
    const boss = towerBosses.find((b) => b.key === r.bossKey)
    if (!boss || !Object.keys(boss.humanWork ?? {}).length) continue
    const w = withPassives(boss.humanWork, [])
    out.push({
      id: `${r.characterId}-${r.level}-${out.length}`,
      name: boss.human,
      species: 'Boss de tour recruté',
      icon: boss.humanIcon ?? '',
      pal: null,
      kind: 'human',
      level: r.level,
      location: r.location,
      ...w,
      foodNeed: 0,
      traits: [],
    })
  }
  return out
}

/** Toutes les espèces (sans passifs) : recommandations théoriques, sans save. */
export function workersFromSpecies(): Worker[] {
  const out: Worker[] = []
  for (const pal of pals) {
    const w = withPassives(pal.work ?? {}, [])
    if (!Object.keys(w.levels).length) continue
    out.push({
      id: `species-${pal.key}`,
      name: pal.name,
      species: null,
      icon: pal.iconUrl,
      pal,
      kind: 'species',
      level: null,
      location: null,
      ...w,
      nocturnal: !!pal.nocturnal,
      foodNeed: pal.stats?.food ?? 0,
      traits: [],
    })
  }
  return out
}

/** Valeur d'un travailleur pour une aptitude (0 s'il ne l'a pas). */
export function workScore(w: Worker, key: WorkKey): number {
  const lv = w.levels[key] ?? 0
  return lv > 0 ? lv * Math.max(0.1, 1 + w.speed / 100) : 0
}

/** Départage entre deux travailleurs de même valeur (petit bonus, jamais décisif seul). */
function comfort(w: Worker): number {
  return (
    (w.nocturnal && !w.dayNap ? 0.3 : 0) -
    (w.dayNap ? 0.3 : 0) -
    w.food / 100 -
    w.sanity / 100 -
    w.foodNeed / 50 +
    (w.level ?? 0) / 500
  )
}

export interface GroupPick {
  worker: Worker
  /** aptitudes de l'objectif que ce Pal couvre */
  covers: WorkKey[]
  /** tournée de sélection (1 = besoins de base, 2+ = renforts) */
  round: number
}

export interface GroupPlan {
  picks: GroupPick[]
  coverage: { key: WorkKey; wanted: number; got: number; best: number }[]
  /** aptitudes demandées qu'aucun Pal disponible ne possède */
  impossible: WorkKey[]
}

/**
 * Choix glouton : à chaque étape, le Pal qui apporte le plus aux besoins encore ouverts
 * (un Pal polyvalent couvre plusieurs aptitudes à la fois). Une fois tous les besoins
 * couverts, une nouvelle tournée recommence avec les mêmes proportions pour remplir le groupe.
 */
export function planGroup(candidates: Worker[], goal: Goal, size: number, fill = true): GroupPlan {
  const wanted = WORK_KEYS.filter((k) => (goal[k] ?? 0) > 0)
  const impossible = wanted.filter((k) => !candidates.some((c) => (c.levels[k] ?? 0) > 0))
  const need: Partial<Record<WorkKey, number>> = {}
  for (const k of wanted) need[k] = goal[k]
  const pool = candidates.slice()
  const picks: GroupPick[] = []
  let round = 1
  let stalled = false

  while (picks.length < size && pool.length && wanted.length) {
    let active = wanted.filter((k) => (need[k] ?? 0) > 0)
    if (!active.length) {
      if (stalled || !fill) break
      round++
      for (const k of wanted) need[k] = goal[k]
      active = wanted.slice()
      stalled = true // si cette tournée ne trouve personne, on s'arrête
    }
    let best = -1
    let bestVal = 0
    for (let i = 0; i < pool.length; i++) {
      let v = 0
      for (const k of active) v += workScore(pool[i], k)
      if (v <= 0) continue
      v += comfort(pool[i]) * 0.05
      if (v > bestVal) { bestVal = v; best = i }
    }
    if (best < 0) {
      for (const k of active) need[k] = 0 // personne ne peut plus couvrir ces aptitudes
      continue
    }
    stalled = false
    const w = pool.splice(best, 1)[0]
    for (const k of active) if ((w.levels[k] ?? 0) > 0) need[k] = (need[k] ?? 0) - 1
    picks.push({ worker: w, covers: wanted.filter((k) => (w.levels[k] ?? 0) > 0), round })
  }

  const coverage = wanted.map((key) => {
    const with_ = picks.filter((p) => (p.worker.levels[key] ?? 0) > 0)
    return { key, wanted: goal[key] ?? 0, got: with_.length, best: Math.max(0, ...with_.map((p) => p.worker.levels[key] ?? 0)) }
  })
  return { picks, coverage, impossible }
}

/** Meilleurs candidats pour une aptitude (hors groupe éventuel). */
export function topFor(candidates: Worker[], key: WorkKey, n: number, exclude?: Set<string>): Worker[] {
  return candidates
    .filter((c) => (c.levels[key] ?? 0) > 0 && !exclude?.has(c.id))
    .sort((a, b) => workScore(b, key) - workScore(a, key) || comfort(b) - comfort(a))
    .slice(0, n)
}

export interface Preset {
  id: string
  label: string
  hint: string
  goal: Goal
}

/** Points de départ (modifiables) pour les groupes courants. */
export const PRESETS: Preset[] = [
  {
    id: 'ressources',
    label: 'Ressources',
    hint: 'Minerai, bois, récolte et transport vers les coffres.',
    goal: { Mining: 4, Lumbering: 3, Transporting: 3, Gathering: 2 },
  },
  {
    id: 'fabrication',
    label: 'Fabrication',
    hint: 'Ateliers, fours, machines électriques, médicaments.',
    goal: { Handiwork: 5, Kindling: 2, GenerateElectricity: 2, Transporting: 2, MedicineProduction: 1, Cooling: 1 },
  },
  {
    id: 'ferme',
    label: 'Ferme & ranch',
    hint: 'Cultures, arrosage, récolte, ranch et réfrigérateur.',
    goal: { Planting: 3, Watering: 3, Gathering: 3, Farming: 2, Transporting: 2, Cooling: 1 },
  },
  {
    id: 'polyvalent',
    label: 'Polyvalent',
    hint: 'Un peu de tout, pour une base qui tourne seule.',
    goal: { Handiwork: 2, Transporting: 2, Mining: 2, Lumbering: 1, Gathering: 1, Planting: 1, Watering: 1, Kindling: 1, GenerateElectricity: 1, Cooling: 1, MedicineProduction: 1, Farming: 1 },
  },
]

export const LOCATION_LABEL: Record<PalLocation, string> = { party: 'Équipe', palbox: 'Palbox', base: 'Base', global: 'Boîte globale' }

/** Liste texte du groupe (à coller dans des notes pendant l'enregistrement en jeu). */
export function groupAsText(title: string, plan: GroupPlan, workLabel: (k: WorkKey) => string): string {
  const lines = [`${title} — ${plan.picks.length} Pals (PalGuide)`]
  plan.picks.forEach((p, i) => {
    const w = p.worker
    const works = WORK_KEYS.filter((k) => w.levels[k]).map((k) => `${workLabel(k)} ${w.levels[k]}`).join(', ')
    const extra = [w.level ? `niv. ${w.level}` : null, w.speed ? `travail ${pct(w.speed)}` : null, w.location ? LOCATION_LABEL[w.location] : null]
      .filter(Boolean)
      .join(' · ')
    lines.push(`${i + 1}. ${w.name}${w.species ? ` (${w.species})` : ''}${extra ? ` — ${extra}` : ''} — ${works}`)
  })
  return lines.join('\n')
}
