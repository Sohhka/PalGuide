// Génère les données de la carte interactive pour les deux cartes du jeu :
//   - Palpagos (carte du monde)          -> public/img/worldmap.webp
//   - l'Arbre-Monde (zone de fin de jeu)  -> public/img/treemap.webp
// Sources (voir crédits README) :
//   - PalworldSaveTools (MIT, deafdudecomputers) : fonds de carte T_WorldMap / T_TreeMap et
//     fast_travel_points.json (GUID des points de voyage rapide = clés de la save, coords monde)
//   - paldb.cc : points d'intérêt, noms français et bornes de chaque carte
//     (js/map_data_fr.js et js/treemap_data_fr.js)
// Les fichiers de paldb sont une suite de `var nom = <JSON>;` : ils sont LUS comme des données
// (scripts/lib/js-data.mjs), jamais exécutés.
//
// Suivi des collectes (carte) :
//   - effigies : type d'objet du jeu (`t`, ex. Relic_02 = Statue de Pengullet) et identifiant stable (`i`,
//     coordonnées monde arrondies) pour les coches manuelles ; la save ne donne qu'un compte par type ;
//   - notes : identifiant de la save (`k`, ex. Day5 = RecordData.NoteObtainForInstanceFlag), lu dans le nom de
//     l'image de la page paldb de la note (T_Note_Day5_new.webp). Pages en cache (scripts/lib/paldb-page.mjs).
// Les fonds de carte ne sont retéléchargés qu'avec --images (sinon les fichiers existants sont gardés).
//
// Coordonnées monde (X, Y) -> fraction de l'image, avec les bornes de la carte (config paldb,
// identiques à la texture du jeu, 8192 px) :
//   fx = (Y - minY) / (maxY - minY) ; fy = 1 - (X - minX) / (maxX - minX)
// Les coordonnées de la save (bases, voyage rapide) sont dans le même repère.
import { writeFileSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseJsDataAssignments } from './lib/js-data.mjs'
import { paldbPage } from './lib/paldb-page.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PST_RAW = 'https://raw.githubusercontent.com/deafdudecomputers/PalworldSaveTools/main'
const PALDB = 'https://paldb.cc'
const FORCE_IMAGES = process.argv.includes('--images')

// Effigies : type paldb (« Pengullet Effigy ») -> objet du jeu (Relic_02), via le catalogue d'objets.
const RELIC_OF = new Map(
  JSON.parse(readFileSync(join(ROOT, 'src', 'data', 'items-catalog.json'), 'utf-8'))
    .filter((x) => /^Relic(_\d+)?$/.test(x.id))
    .map((x) => [x.nameEn, x.id]),
)

/** Identifiant de la note dans la save : image T_Note_<id>(_new).webp de sa page paldb. */
const noteKeys = new Map()
async function noteKeyOf(href) {
  if (!href) return undefined
  if (noteKeys.has(href)) return noteKeys.get(href)
  let key
  try {
    const html = await paldbPage(href)
    const m = html.match(/class="HelpGuide[^"]*"[^>]*src="[^"]*\/T_Note_([A-Za-z0-9_-]+?)(?:_new)?\.webp"/)
    key = m?.[1]
  } catch (e) {
    console.warn(`  note ${href} : ${e.message}`)
  }
  noteKeys.set(href, key)
  return key
}
const coordId = (pos) => (pos ? `${Math.round(pos.X)}_${Math.round(pos.Y)}` : undefined)

const MAPS = [
  { id: 'palpagos', label: 'Palpagos', data: 'js/map_data_fr.js', page: 'fr/Palpagos_Islands', image: 'T_WorldMap.webp', out: 'worldmap.webp' },
  { id: 'tree', label: "L'Arbre-Monde", data: 'js/treemap_data_fr.js', page: 'fr/The_World_Tree', image: 'T_TreeMap.webp', out: 'treemap.webp' },
]

// Catégories affichées -> types paldb (une catégorie absente d'une carte n'y est pas proposée).
const ORE_TYPES = [
  'Ore', 'Coal', 'Sulfur', 'Pure Quartz', 'Hexolite Quartz', 'Chromite', 'Crude Oil', 'Nightstar Sand', 'Soralite', 'Paloxite',
  'Coal Cluster', 'Ore Cluster', 'Pure Quartz Cluster', 'Sulfur Cluster', 'Ancient Lava', 'Ancient Bark', 'Ancient Bone',
]
const POI_CATEGORIES = [
  { id: 'effigy', label: 'Effigies', icon: 'img/map-icons/lifmunk_effigy.png', test: (t) => /Effigy$/.test(t) },
  { id: 'chest', label: 'Coffres', icon: 'img/map-icons/chest-loc.png', types: ['Chest', 'Chest Element', 'Oilrig Chest', 'Oilrig Chest Goal', 'Treasure Map'] },
  { id: 'egg', label: 'Œufs', icon: 'img/map-icons/egg-loc.png', test: (t) => / Egg$/.test(t) },
  { id: 'dungeon', label: 'Donjons', icon: 'img/map-icons/T_icon_compass_dungeon.png', types: ['Dungeon', 'Cave Entrance'] },
  { id: 'alpha', label: 'Pals Alpha', icon: 'img/map-icons/T_prt_reticle_pal_icon.png', types: ['Alpha Pal'] },
  { id: 'npc', label: 'PNJ', icon: 'img/map-icons/npc-loc.png', types: ['NPC', 'City', 'Arrogant Pal Critic'] },
  { id: 'merchant', label: 'Marchands', icon: 'img/map-icons/merch-loc.png', types: ['Wandering Merchant', 'Black Marketeer', 'Pal Merchant', 'Medal Merchant'] },
  { id: 'fruit', label: 'Arbres à fruits', icon: 'img/map-icons/fruit-loc.png', types: ['Fruit Tree'] },
  { id: 'note', label: 'Journaux', icon: 'img/map-icons/note-loc.png', types: ['Journals'] },
  { id: 'peach', label: "Pêches de l'amitié", icon: 'img/items/T_itemicon_Consume_AffectionFruit_01.webp', types: ['Kinship Peach'] },
  { id: 'holywater', label: 'Eau sacrée', icon: 'img/items/T_itemicon_Material_WorldTreeHolyWater.webp', types: ['Teafant Spring'] },
  { id: 'fishing', label: 'Pêche', icon: null, types: ['Fishing Spot', 'Rare Fishing Spot'] },
  { id: 'ore', label: 'Minerais', icon: null, types: ORE_TYPES },
]

// Noms affichés quand paldb ne donne qu'un code interne ou un libellé anglais.
const EGG_ZONE = {
  'Grass Egg': 'Œuf (Prairie)',
  'Volcano Egg': 'Œuf (Volcan)',
  'Frozen Egg': 'Œuf (Glace)',
  'Desert Egg': 'Œuf (Désert)',
  'Feybreak Egg': 'Œuf (Feybreak)',
  'Sakura Egg': 'Œuf (Sakurajima)',
  'Sunreach Egg': 'Œuf (Sunreach)',
  'World Tree Egg': "Œuf (Arbre-Monde)",
}
const FIXED_NAME = {
  'Rare Fishing Spot': 'Point de pêche rare',
  'Teafant Spring': "Source d'eau sacrée",
  'Cave Entrance': 'Entrée de grotte',
}
const NAME_FR = { 'Black Marketeer': 'Contrebandier' }

const strip = (s) => String(s ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
/** Nom lisible, ou undefined pour un code interne (Forest01, grass_grade_01, WorldTree_Treasure…). */
function readable(type, item) {
  if (FIXED_NAME[type]) return FIXED_NAME[type]
  if (EGG_ZONE[type]) return EGG_ZONE[type]
  let s = strip(item)
  if (!s || s === type) return undefined
  if (/^[A-Za-z0-9_]+$/.test(s) && /[_\d]/.test(s)) return undefined
  for (const [en, fr] of Object.entries(NAME_FR)) if (s.startsWith(en)) s = s.replace(en, fr)
  return s
}

async function fetchText(url, referer) {
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', ...(referer ? { Referer: referer } : {}) } })
  if (!r.ok) throw new Error(`${url} -> ${r.status}`)
  return r.text()
}

async function download(url, dest) {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url} -> ${r.status}`)
  const buf = Buffer.from(await r.arrayBuffer())
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, buf)
  return buf.length
}

const round4 = (v) => +v.toFixed(4)

function boundsOf(config) {
  const { landScapeRealPositionMin: mn, landScapeRealPositionMax: mx } = config
  return { minX: mn.X, maxX: mx.X, minY: mn.Y, maxY: mx.Y }
}
function toFrac(b, X, Y) {
  return { fx: (Y - b.minY) / (b.maxY - b.minY), fy: 1 - (X - b.minX) / (b.maxX - b.minX) }
}
const inside = ({ fx, fy }) => fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1

/** Repli pour les rares points sans `pos` (coordonnées de carte `ipos`, Palpagos seulement). */
function iposToFrac(config, X, Y) {
  const perPixel = 459
  const c = config
  const tXp = (c.landScapeRealPositionMax.X - c.landScapeRealPositionMin.X) / perPixel
  const tYp = (c.landScapeRealPositionMax.Y - c.landScapeRealPositionMin.Y) / perPixel
  const igXs = 1000 + (-582888 - c.landScapeRealPositionMin.X) / perPixel
  const igYs = 1000 + (-301000 - c.landScapeRealPositionMin.Y) / perPixel
  return { fx: (X + igYs) / tYp, fy: 1 - (Y + igXs) / tXp }
}

function categoryOf(type) {
  for (const c of POI_CATEGORIES) if (c.types?.includes(type) || c.test?.(type)) return c.id
  return null
}

async function buildMap(def, ftRaw) {
  const data = parseJsDataAssignments(await fetchText(`${PALDB}/${def.data}`, `${PALDB}/${def.page}`))
  if (!data.config) throw new Error(`${def.data} : config absente`)
  const bounds = boundsOf(data.config)
  const markers = [...(data.extrasIngame || []), ...(data.extras || []), ...(data.fixedDungeon || [])]
  const posOf = (m) => (m.pos ? toFrac(bounds, m.pos.X, m.pos.Y) : m.ipos && def.id === 'palpagos' ? iposToFrac(data.config, m.ipos.X, m.ipos.Y) : null)

  // --- Points d'intérêt ---
  const poi = {}
  for (const c of POI_CATEGORIES) poi[c.id] = []
  const ignored = {}
  for (const m of markers) {
    const cat = categoryOf(m.type)
    if (!cat) { ignored[m.type] = (ignored[m.type] || 0) + 1; continue }
    const p = posOf(m)
    if (!p || !inside(p)) continue
    const e = { fx: round4(p.fx), fy: round4(p.fy) }
    const n = readable(m.type, m.item)
    if (n) e.n = n
    if (typeof m.lv === 'number') e.lv = m.lv
    if (m.onlyTime) e.time = m.onlyTime // day / night
    if (cat === 'effigy') {
      const t = RELIC_OF.get(m.type)
      if (t) e.t = t
      else console.warn(`  effigie sans objet connu : ${m.type}`)
      const i = coordId(m.pos)
      if (i) e.i = i
    } else if (cat === 'note') {
      const k = await noteKeyOf(m.href)
      if (k) e.k = k
      else {
        console.warn(`  note sans identifiant de save : ${m.href ?? m.item}`)
        const i = coordId(m.pos)
        if (i) e.i = i
      }
    }
    poi[cat].push(e)
  }
  const dupKeys = Object.entries(Object.groupBy(poi.note.filter((n) => n.k), (n) => n.k)).filter(([, v]) => v.length > 1)
  if (dupKeys.length) console.warn(`  notes au même identifiant : ${dupKeys.map(([k, v]) => `${k}×${v.length}`).join(', ')}`)

  // --- Boss (tours de Palpagos, boss de l'Arbre-Monde) ---
  const towers = markers
    .filter((m) => m.type === 'Tower' && (m.pos || m.ipos))
    .map((m) => ({ ...posOf(m), n: strip(m.item), lv: typeof m.lv === 'number' ? m.lv : undefined }))
    .filter(inside)
    .map((t) => ({ n: t.n, lv: t.lv, fx: round4(t.fx), fy: round4(t.fy) }))

  // --- Voyage rapide : GUID de PalworldSaveTools + nom français du point paldb le plus proche ---
  const named = markers.filter((m) => (m.type === 'Fast Travel' || m.type === 'Watchtower') && m.pos)
  const fastTravel = []
  let unnamed = 0
  for (const [guid, p] of Object.entries(ftRaw)) {
    const f = toFrac(bounds, p.x, p.y)
    if (!inside(f)) continue
    let best = null
    let bestD = Infinity
    for (const m of named) {
      const d = Math.hypot(m.pos.X - p.x, m.pos.Y - p.y)
      if (d < bestD) { bestD = d; best = m }
    }
    const fr = best && bestD < 5000 ? strip(best.item) : null
    if (!fr) unnamed++
    fastTravel.push({ guid: guid.toLowerCase(), id: p.id, name: fr || p.localized_name || p.id, fx: +f.fx.toFixed(5), fy: +f.fy.toFixed(5) })
  }

  const imgPath = join(ROOT, 'public', 'img', def.out)
  const bytes = !FORCE_IMAGES && existsSync(imgPath)
    ? statSync(imgPath).size
    : await download(`${PST_RAW}/resources/assets/maps/${def.image}`, imgPath)
  console.log(`\n${def.label} : image ${(bytes / 1024).toFixed(0)} Ko -> public/img/${def.out}`)
  console.log(`  voyage rapide ${fastTravel.length} (${unnamed} sans nom français), boss ${towers.length}`)
  console.log(`  POI : ${POI_CATEGORIES.filter((c) => poi[c.id].length).map((c) => `${c.id}=${poi[c.id].length}`).join(', ')}`)
  console.log(`  notes avec identifiant de save : ${poi.note.filter((n) => n.k).length}/${poi.note.length} · effigies typées : ${poi.effigy.filter((e) => e.t).length}/${poi.effigy.length}`)
  const ign = Object.entries(ignored).sort((a, b) => b[1] - a[1])
  if (ign.length) console.log(`  types ignorés : ${ign.map(([t, n]) => `${t}=${n}`).join(', ')}`)
  return { id: def.id, label: def.label, image: `img/${def.out}`, bounds, fastTravel, towers, poi }
}

async function main() {
  const ftRaw = JSON.parse(await fetchText(`${PST_RAW}/resources/game_data/fast_travel_points.json`))
  const maps = []
  for (const def of MAPS) maps.push(await buildMap(def, ftRaw))
  // Points de voyage rapide hors des deux cartes (nouvelle zone non couverte ?)
  const placed = new Set(maps.flatMap((m) => m.fastTravel.map((f) => f.guid)))
  const orphans = Object.entries(ftRaw).filter(([g]) => !placed.has(g.toLowerCase()))
  if (orphans.length) console.warn(`\n⚠ ${orphans.length} point(s) de voyage rapide hors carte : ${orphans.map(([, p]) => p.id).join(', ')}`)

  const out = {
    _source: 'Fonds de carte et voyage rapide : PalworldSaveTools (MIT, deafdudecomputers) ; points d\'intérêt : paldb.cc',
    poiMeta: POI_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
    maps,
  }
  writeFileSync(join(ROOT, 'src', 'data', 'map.json'), JSON.stringify(out))
  console.log('\nÉcrit : src/data/map.json')
}

main().catch((e) => { console.error('ERREUR', e); process.exit(1) })
