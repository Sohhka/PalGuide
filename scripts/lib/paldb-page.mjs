// Pages de liste de paldb.cc (/fr), mises en cache dans data/_cache/paldb/pages/.
// Le HTML est lu comme une donnée (cheerio) : aucun script de la page n'est exécuté.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const CACHE = join(ROOT, 'data', '_cache', 'paldb', 'pages')

/** HTML de https://paldb.cc/fr/<slug> (cache, sauf `force`). */
export async function paldbPage(slug, { force = false } = {}) {
  mkdirSync(CACHE, { recursive: true })
  const file = join(CACHE, `${slug}.html`)
  if (!force && existsSync(file)) return readFileSync(file, 'utf-8')
  const res = await fetch(`https://paldb.cc/fr/${slug}`, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (PalGuide data build; contact via github)',
      'Accept-Language': 'fr,en;q=0.8',
    },
  })
  if (!res.ok) throw new Error(`paldb.cc/fr/${slug} : HTTP ${res.status}`)
  const html = await res.text()
  writeFileSync(file, html)
  return html
}

/** Nom de fichier d'une URL d'image (ex. …/T_itemicon_Material_Wood.webp -> T_itemicon_Material_Wood.webp). */
export const fileOf = (src) => (src || '').split('?')[0].split('/').pop() || ''

/** Texte d'un nœud cheerio, espaces normalisés. */
export const clean = (s) => (s || '').replace(/\s+/g, ' ').trim()
