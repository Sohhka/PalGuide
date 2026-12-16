// Probabilités d'héritage à la reproduction (passifs, IVs, genre).
//
// Modèle repris de PalCalc (MIT) : PALWORLD-BREEDING-MECHANICS.md et
// PalCalc.Solver/Probabilities/Passives.cs, mécaniques vérifiées par rétro-ingénierie sur
// Palworld 1.0.5. Poids par défaut du jeu (BP_PalGameSetting), identiques dans la base v28 :
//   Combi_PassiveInheritNum   [4, 3, 2, 1] -> 1 à 4 passifs hérités des parents
//   Combi_PassiveRandomAddNum [4, 3, 2, 1] -> 0 à 3 passifs aléatoires ajoutés
//   Combi_TalentInheritNum    [3, 2, 1]    -> groupes d'héritage des IVs
// Approximations (comme PalCalc) : les ajouts aléatoires réussissent toujours et ne donnent
// jamais un passif voulu ; mutation et gâteaux de bonus d'IV ne sont pas modélisés.

export const MAX_PASSIVES = 4

const normalize = (w: number[]) => {
  const sum = w.reduce((a, b) => a + b, 0)
  return w.map((x) => x / sum)
}

/** P(tirer N passifs parmi ceux des parents), N = 0..4 */
const P_INHERIT = [0, ...normalize([4, 3, 2, 1])]
/** P(ajouter N passifs aléatoires), N = 0..4 */
const P_RANDOM = [...normalize([4, 3, 2, 1]), 0]
/** P(au moins N passifs aléatoires), N = 0..4 */
const P_RANDOM_AT_LEAST = P_RANDOM.map((_, n) => P_RANDOM.slice(n).reduce((a, b) => a + b, 0))

export function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  let r = 1
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i
  return Math.round(r)
}

/**
 * Pour un nombre de passifs tirés chez les parents (`rolled`), probabilité que l'enfant
 * ait exactement `final` passifs dont tous les passifs voulus (cf. PalCalc ProbabilityForInheritedCountRoll).
 */
function probForInheritedRoll(pool: number, desired: number, final: number, rolled: number, rollProb: number, fillToTarget: boolean): number {
  const actual = Math.min(rolled, pool)
  if (actual < desired || actual > final) return 0
  const irrelevantFromParents = actual - desired
  let fromParents: number
  if (desired === 0) fromParents = rollProb
  else if (irrelevantFromParents === 0) fromParents = rollProb / choose(pool, desired)
  else fromParents = (choose(pool - desired, irrelevantFromParents) / choose(pool, actual)) * rollProb
  if (fillToTarget) return fromParents
  const randomNeeded = final - actual
  const pRandom = final === MAX_PASSIVES ? P_RANDOM_AT_LEAST[randomNeeded] : P_RANDOM[randomNeeded]
  return fromParents * (pRandom ?? 0)
}

/** P(l'enfant a exactement `final` passifs, dont les `desired` voulus) — reproduction normale. */
function probExactFinal(pool: number, desired: number, final: number): number {
  let p = 0
  for (let rolled = desired; rolled <= MAX_PASSIVES; rolled++) {
    p += probForInheritedRoll(pool, desired, final, rolled, P_INHERIT[rolled] ?? 0, false)
  }
  return p
}

export interface PassiveOddsInput {
  /** passifs distincts des deux parents (union dédoublonnée) */
  pool: number
  /** nombre de passifs voulus, tous présents chez les parents */
  desired: number
  /** passifs non voulus acceptés en plus sur l'enfant */
  maxExtra: number
  /** gâteau spécial : tire 4 passifs chez les parents, complète au hasard jusqu'à 4 */
  cake?: boolean
}

/**
 * Probabilité, par œuf, d'obtenir un enfant portant tous les passifs voulus,
 * avec au plus `maxExtra` passifs non voulus (résultat « au moins aussi bon »).
 */
export function passiveOdds({ pool, desired, maxExtra, cake = false }: PassiveOddsInput): number {
  if (desired > MAX_PASSIVES || desired > pool) return 0
  if (cake) {
    // Le gâteau spécial donne toujours 4 passifs : il faut tolérer 4 - voulus passifs en plus.
    if (desired + maxExtra < MAX_PASSIVES) return 0
    return probForInheritedRoll(pool, desired, MAX_PASSIVES, MAX_PASSIVES, 1, true)
  }
  let p = 0
  const top = Math.min(MAX_PASSIVES, desired + maxExtra)
  for (let final = Math.max(desired, pool > 0 ? 1 : 0); final <= top; final++) p += probExactFinal(pool, desired, final)
  return Math.min(1, p)
}

// ---- IVs ----

export type IvStat = 'hp' | 'shot' | 'defense'
export const IV_STATS: IvStat[] = ['hp', 'shot', 'defense']

/**
 * Ensembles de stats héritées des parents, avec leur probabilité :
 * groupe 1 (3/6) : PV ou ATQ ou DÉF ; groupe 2 (2/6) : PV+ATQ+DÉF ou PV+DÉF ou PV+ATQ ; groupe 3 (1/6) : les trois.
 */
const IV_SETS: { stats: IvStat[]; p: number }[] = (() => {
  const [w1, w2, w3] = normalize([3, 2, 1])
  return [
    { stats: ['hp'] as IvStat[], p: w1 / 3 },
    { stats: ['shot'] as IvStat[], p: w1 / 3 },
    { stats: ['defense'] as IvStat[], p: w1 / 3 },
    { stats: ['hp', 'shot', 'defense'] as IvStat[], p: w2 / 3 + w3 },
    { stats: ['hp', 'defense'] as IvStat[], p: w2 / 3 },
    { stats: ['hp', 'shot'] as IvStat[], p: w2 / 3 },
  ]
})()

/** Chance qu'une stat soit héritée d'un parent (PV 66,7 %, ATQ et DÉF 55,6 %). */
export const IV_INHERIT_CHANCE: Record<IvStat, number> = {
  hp: IV_SETS.filter((s) => s.stats.includes('hp')).reduce((a, s) => a + s.p, 0),
  shot: IV_SETS.filter((s) => s.stats.includes('shot')).reduce((a, s) => a + s.p, 0),
  defense: IV_SETS.filter((s) => s.stats.includes('defense')).reduce((a, s) => a + s.p, 0),
}

/** IV aléatoire (stat non héritée) : uniforme entre 0 et 100. */
const pRandomAtLeast = (v: number) => Math.max(0, Math.min(1, (100 - v + 1) / 101))

export type Ivs = Record<IvStat, number>

/**
 * Chances que l'enfant atteigne au moins la meilleure valeur des parents, par stat et
 * pour les trois à la fois. Une stat héritée prend la valeur d'un des deux parents (50/50).
 */
export function ivOdds(a: Ivs, b: Ivs): { perStat: Record<IvStat, number>; all: number; best: Ivs } {
  const best = { hp: Math.max(a.hp, b.hp), shot: Math.max(a.shot, b.shot), defense: Math.max(a.defense, b.defense) }
  const fromParent = (s: IvStat) => (a[s] >= best[s] ? 0.5 : 0) + (b[s] >= best[s] ? 0.5 : 0)
  const statIf = (s: IvStat, inherited: boolean) => (inherited ? fromParent(s) : pRandomAtLeast(best[s]))
  const perStat = Object.fromEntries(
    IV_STATS.map((s) => [s, IV_INHERIT_CHANCE[s] * statIf(s, true) + (1 - IV_INHERIT_CHANCE[s]) * statIf(s, false)]),
  ) as Record<IvStat, number>
  const all = IV_SETS.reduce((acc, set) => acc + set.p * IV_STATS.reduce((m, s) => m * statIf(s, set.stats.includes(s)), 1), 0)
  return { perStat, all, best }
}

// ---- Lecture des résultats ----

/** Nombre moyen d'œufs pour une probabilité p (1 / p). */
export const eggsOnAverage = (p: number) => (p > 0 ? 1 / p : Infinity)

/** Œufs nécessaires pour avoir `confidence` de chances d'au moins une réussite. */
export function eggsForConfidence(p: number, confidence = 0.9): number {
  if (p >= 1) return 1
  if (p <= 0) return Infinity
  return Math.ceil(Math.log(1 - confidence) / Math.log(1 - p))
}

export function formatPercent(p: number): string {
  if (p <= 0) return '0 %'
  if (p >= 1) return '100 %'
  const v = p * 100
  const digits = v >= 10 ? 0 : v >= 1 ? 1 : v >= 0.1 ? 2 : 3
  return `${v.toLocaleString('fr-FR', { maximumFractionDigits: digits, minimumFractionDigits: 0 })} %`
}
