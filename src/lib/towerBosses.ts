import data from '../data/tower-bosses.json'
import type { PlayerProgress, SaveRecruit } from './types'

// ---- Guide des boss de tour (Palworld 1.1) : données générées par scripts/build-tower-bosses.mjs ----

export interface BossPassive {
  id: string
  /** nom anglais (les noms FR officiels de la 1.1 ne sont pas encore publiés) */
  name: string
  /** description FR (valeurs lues dans les données du jeu) */
  desc: string
}

export interface BossSkill {
  level: number
  id: string
  name: string
  element: string | null
}

export interface TowerBoss {
  key: string // ex. GrassBoss
  order: number
  human: string // ex. Zoe
  palKey: string // Pal du duo (ex. ElecPanda)
  duoId: string // CharacterID du duo recrutable (ex. GYM_ElecPanda_Otomo)
  title: string | null // titre de faction (anglais)
  tower: string | null // tour (anglais)
  humanIcon: string | null
  humanWork: Record<string, number>
  humanPassive: BossPassive
  duo: {
    name: string
    icon: string | null
    stats: { hp: number; melee: number; shot: number; defense: number }
    work: Record<string, number>
    partnerSkill: string | null
    passive: BossPassive
    skills: BossSkill[]
  }
  outfit: { id: string; icon: string | null } | null
  /** combinaison spéciale ajoutée en 1.1 (clés PalGuide des parents) */
  egg: { parents: [string, string] } | null
  quests: { recruit: string[]; awaken: string[] }
}

export interface SpecialBoss {
  key: string // clé TowerBossDefeatCount (ex. KingWhaleBoss)
  name: string
  palKey: string
  outfit: { id: string; icon: string | null } | null
  extreme: string
  notes?: string[]
  quests?: string[]
}

export const towerBosses = data.bosses as unknown as TowerBoss[]
export const specialBosses = data.special as unknown as SpecialBoss[]

const BOSS_BY_KEY = new Map(towerBosses.map((b) => [b.key.toLowerCase(), b]))

/** Nom affiché d'un boss à partir de sa clé (ex. GrassBoss -> « Zoe & Grizzbolt », WorldTreeBoss -> « Zenara & Astralym »). */
export function bossDisplayName(key: string | null | undefined): string {
  if (!key) return ''
  const k = key.toLowerCase()
  const b = towerBosses.find((x) => x.key.toLowerCase() === k)
  if (b) return b.duo.name
  return specialBosses.find((x) => x.key.toLowerCase() === k)?.name ?? key
}
const BOSS_BY_DUO = new Map(towerBosses.map((b) => [b.duoId.toLowerCase(), b]))

/** Boss de tour dont `characterId` est le duo recrutable (ex. GYM_ElecPanda_Otomo -> Zoe). */
export function duoOf(characterId?: string | null): TowerBoss | null {
  return characterId ? BOSS_BY_DUO.get(characterId.toLowerCase()) ?? null : null
}

/**
 * Personnage de la save = boss de tour recruté ?
 * - duo : CharacterID GYM_*_Otomo ;
 * - humain : UniqueNPCID (ou CharacterID) = clé du boss (Zoe recrutée = "GrassBoss").
 */
export function recruitOf(p: { characterId?: string; uniqueNpcId?: string | null }): Pick<SaveRecruit, 'bossKey' | 'kind'> | null {
  const duo = duoOf(p.characterId)
  if (duo) return { bossKey: duo.key, kind: 'duo' }
  const human = BOSS_BY_KEY.get((p.uniqueNpcId || '').toLowerCase()) ?? BOSS_BY_KEY.get((p.characterId || '').toLowerCase())
  return human ? { bossKey: human.key, kind: 'human' } : null
}

// ---- Victoires (RecordData.TowerBossDefeatCount : "GrassBoss_Normal" -> n) ----

const DIFF_ORDER = ['Normal', 'Hard', 'Extreme']
export const DIFFICULTY_LABEL: Record<string, string> = {
  Normal: 'Normal',
  Hard: 'Difficile',
  Extreme: 'Extrême',
  VeryHard: 'Extrême',
}
export const difficultyLabel = (d: string) => DIFFICULTY_LABEL[d] ?? d

export interface DefeatCount {
  difficulty: string
  label: string
  count: number
}

/** Victoires d'un boss par difficulté (ordre : Normal, Difficile, Extrême, autres). */
export function defeatsOf(progress: PlayerProgress | null | undefined, bossKey: string): DefeatCount[] {
  if (!progress) return []
  const out: DefeatCount[] = []
  const prefix = bossKey.toLowerCase() + '_'
  for (const [k, n] of Object.entries(progress.towerBoss || {})) {
    if (!k.toLowerCase().startsWith(prefix) || !(n > 0)) continue
    const difficulty = k.slice(prefix.length)
    out.push({ difficulty, label: difficultyLabel(difficulty), count: n })
  }
  const rank = (d: string) => {
    const i = DIFF_ORDER.indexOf(d)
    return i < 0 ? DIFF_ORDER.length : i
  }
  return out.sort((a, b) => rank(a.difficulty) - rank(b.difficulty) || a.difficulty.localeCompare(b.difficulty))
}

export interface QuestStatus {
  done: number
  total: number
  /** missions de la liste actuellement en cours */
  active: string[]
}

/** Avancement d'une chaîne de missions (identifiants internes) pour un joueur. */
export function questStatus(progress: PlayerProgress | null | undefined, ids: string[]): QuestStatus {
  if (!progress) return { done: 0, total: ids.length, active: [] }
  const done = new Set((progress.questsDone || []).map((q) => q.toLowerCase()))
  const active = new Set((progress.questsActive || []).map((q) => q.toLowerCase()))
  return {
    done: ids.filter((q) => done.has(q.toLowerCase())).length,
    total: ids.length,
    active: ids.filter((q) => active.has(q.toLowerCase())),
  }
}
