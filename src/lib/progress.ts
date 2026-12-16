import { pals } from '../data'
import type { Pal, PlayerProgress } from './types'

// ---- Progression du Paldex, lue dans la save du joueur ----

/**
 * Entrées du Paldex en jeu : toutes les espèces sauf les créatures Terraria (n° ≥ 10000,
 * jamais enregistrées au Paldex) et la variante florale de Gumoss (partage l'entrée n°012).
 * Vérifié sur des saves 1.0 / 1.1 : 288 entrées en 1.1 (Astralym compris).
 */
const PALDECK_EXCLUDED = new Set(['PlantSlime_Flower'])
export const isPaldeckEntry = (p: Pal) => (p.dex ?? 0) < 10000 && !PALDECK_EXCLUDED.has(p.key)
export const paldeckEntries = pals.filter(isPaldeckEntry)

/** Les 5 premières captures de chaque espèce rapportent un bonus d'EXP (plafond observé en 1.0 et 1.1). */
export const CAPTURE_BONUS_MAX = 5

export interface DexProgress {
  /** clés PalGuide des espèces enregistrées */
  registered: Set<string>
  /** captures par clé PalGuide */
  captures: Map<string, number>
  /** bonus de capture déjà obtenus par clé PalGuide (0..5) */
  bonus: Map<string, number>
  totalCaptures: number
  /** nombre d'entrées du Paldex enregistrées (hors créatures Terraria) */
  registeredEntries: number
}

const KEY_BY_LOWER = new Map(pals.map((p) => [p.key.toLowerCase(), p.key]))
/** La casse des clés varie selon la version du jeu (Sheepball en 1.0, SheepBall en 1.1). */
const palKeyOf = (k: string) => KEY_BY_LOWER.get(k.toLowerCase()) ?? null

export function dexProgressOf(progress: PlayerProgress | null | undefined): DexProgress | null {
  if (!progress) return null
  const registered = new Set<string>()
  for (const k of progress.paldeck || []) {
    const key = palKeyOf(k)
    if (key) registered.add(key)
  }
  const toMap = (rec: Record<string, number> | undefined) => {
    const m = new Map<string, number>()
    for (const [k, n] of Object.entries(rec || {})) {
      const key = palKeyOf(k)
      if (key) m.set(key, (m.get(key) ?? 0) + n)
    }
    return m
  }
  const captures = toMap(progress.captures)
  return {
    registered,
    captures,
    bonus: toMap(progress.captureBonus),
    totalCaptures: Object.values(progress.captures || {}).reduce((a, n) => a + n, 0),
    registeredEntries: paldeckEntries.filter((p) => registered.has(p.key)).length,
  }
}

/** Bonus de capture encore disponibles pour une espèce (0..5). */
export function bonusLeft(dex: DexProgress, key: string): number {
  return Math.max(0, CAPTURE_BONUS_MAX - (dex.bonus.get(key) ?? 0))
}
