// Chargement des correctifs de données (scripts/data-patches/*.json), fusionnés
// dans l'ordre alphabétique des fichiers. Servent à intégrer un patch du jeu
// tant que PalCalc / paldb.cc ne l'ont pas encore pris en compte.
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data-patches')

export function loadPatches() {
  const out = { gameVersion: null, uniqueCombos: [], extraPals: [], extraPassives: {}, learnAliases: {} }
  if (!existsSync(DIR)) return out
  for (const f of readdirSync(DIR).filter((n) => n.endsWith('.json')).sort()) {
    const p = JSON.parse(readFileSync(join(DIR, f), 'utf-8'))
    if (p.gameVersion) out.gameVersion = p.gameVersion
    out.uniqueCombos.push(...(p.uniqueCombos || []))
    out.extraPals.push(...(p.extraPals || []))
    Object.assign(out.extraPassives, p.extraPassives || {})
    Object.assign(out.learnAliases, p.learnAliases || {})
  }
  return out
}
