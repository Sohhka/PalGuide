import type { Pal, RarityTier } from './types'

// ---- Rareté (calibré sur les captures : Azurobe 7=Rare, Aegidron 8=Épique, Anubis 10=Épique, légendaires=20) ----
export function rarityTier(rarity: number): RarityTier {
  if (rarity >= 11) return 'legendary'
  if (rarity >= 8) return 'epic'
  if (rarity >= 5) return 'rare'
  return 'common'
}

export const RARITY_LABEL: Record<RarityTier, string> = {
  common: 'Commun',
  rare: 'Rare',
  epic: 'Épique',
  legendary: 'Légendaire',
}

export const RARITY_COLOR: Record<RarityTier, string> = {
  common: 'var(--rar-common)',
  rare: 'var(--rar-rare)',
  epic: 'var(--rar-epic)',
  legendary: 'var(--rar-legendary)',
}

export const SIZE_LABEL: Record<string, string> = {
  XS: 'Très petit',
  S: 'Petit',
  M: 'Moyen',
  L: 'Grand',
  XL: 'Très grand',
}

export function palDexLabel(pal: Pal): string {
  if (pal.dex == null) return '—'
  return `N°${String(pal.dex).padStart(3, '0')}${pal.variant ? 'B' : ''}`
}

// Niveau d'aptitude de travail formaté
export function workLevel(pal: Pal, key: string): number {
  return pal.work[key] ?? 0
}

// Somme des aptitudes de travail (pour tri "meilleur travailleur")
export function totalWork(pal: Pal): number {
  return Object.values(pal.work).reduce((a, b) => a + b, 0)
}

// Probabilité de genre lisible
export function genderText(maleProbability: number): string {
  if (maleProbability < 0) return 'Sans genre' // ex. Astralym
  if (maleProbability === 100) return '100 % ♂'
  if (maleProbability === 0) return '100 % ♀'
  return `${maleProbability} % ♂ / ${100 - maleProbability} % ♀`
}

const stripDiacritics = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Recherche tolérante (accents/casse) sur nom FR + EN + n° dex. */
export function palMatches(pal: Pal, query: string): boolean {
  const q = stripDiacritics(query.trim())
  if (!q) return true
  if (stripDiacritics(pal.name).includes(q)) return true
  if (stripDiacritics(pal.nameEn).includes(q)) return true
  if (pal.dex != null && String(pal.dex).includes(q)) return true
  return false
}

export function formatNumber(n: number): string {
  return n.toLocaleString('fr-FR')
}

/**
 * Confiance (FriendshipPoint) : points requis par palier 0..10.
 * Table officielle du jeu (game_data/friendship.json). Palier 10 = barre pleine.
 */
export const TRUST_THRESHOLDS = [0, 6000, 13000, 21000, 30000, 40000, 55000, 80000, 110000, 150000, 200000]
export const TRUST_MAX_RANK = TRUST_THRESHOLDS.length - 1

/** Palier de confiance (0..10) correspondant à un nombre de points. */
export function trustRank(points: number): number {
  const p = Number(points) || 0
  let r = 0
  for (let i = 0; i < TRUST_THRESHOLDS.length; i++) if (p >= TRUST_THRESHOLDS[i]) r = i
  return r
}

/** Points à écrire pour atteindre exactement un palier (0..10). */
export function trustPoints(rank: number): number {
  const r = Math.max(0, Math.min(TRUST_MAX_RANK, Math.round(rank) || 0))
  return TRUST_THRESHOLDS[r]
}
