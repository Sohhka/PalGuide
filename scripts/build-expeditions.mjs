// Régénère src/data/expeditions.json : destinations du Poste d'expédition pour Pals.
//
// Sources :
//   - paldb.cc /fr/Pal_Expedition_Station : destinations (noms FR, condition, durée, force
//     recommandée, élément requis) et objets rapportés ;
//   - données du jeu de PalworldSaveTools (MIT) : bonus des recherches (world.json lab_research)
//     et coefficients de Confiance des Pals (characters.json), pour estimer la force d'un Pal ;
//   - src/data : items-catalog.json (identifiants et icônes des objets), encyclopedia.json
//     (noms FR des deux postes d'expédition), tower-bosses.json.
//
// Usage : node scripts/build-expeditions.mjs [--force]   (après build-encyclopedia)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import * as cheerio from 'cheerio'
import { paldbPage, fileOf, clean } from './lib/paldb-page.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PST = join(ROOT, 'data', '_sources', 'PalworldSaveTools', 'resources', 'game_data')
const DATA = join(ROOT, 'src', 'data')
const OUT = join(DATA, 'expeditions.json')
const IMG_ITEMS = join(ROOT, 'public', 'img', 'items')
const FORCE = process.argv.includes('--force')
const readJson = (f) => JSON.parse(readFileSync(f, 'utf-8'))

// Icône d'élément paldb (T_Icon_element_s_0X) -> clé d'élément PalGuide
const ELEMENT_OF_ICON = ['Normal', 'Fire', 'Water', 'Electricity', 'Leaf', 'Dark', 'Dragon', 'Earth', 'Ice']
// Tour citée dans la condition -> boss (clé TowerBossDefeatCount)
const BOSS_OF_TOWER = [
  [/Syndicat de Rayne/i, 'GrassBoss'],
  [/protection des Pals/i, 'ForestBoss'],
  [/flammes éternelles/i, 'ElectricBoss'],
  [/Milice populaire/i, 'DesertBoss'],
  [/recherche génétique/i, 'SnowBoss'],
  [/Fleurs lunaires/i, 'SakurajimaBoss'],
  [/Paradis déchu/i, 'VikingBoss'],
  [/Alliance azurée/i, 'SorajimaBoss'],
  [/？？？|\?\?\?/, 'WorldTreeBoss'], // boss de l'Arbre-Monde (nom masqué par paldb : spoiler)
]

const catalog = readJson(join(DATA, 'items-catalog.json'))
const nameKey = (s) => (s || '').replace(/[’`]/g, "'").trim().toLowerCase()
const byName = new Map()
for (const it of catalog) if (it.name && it.name !== '-' && !byName.has(nameKey(it.name))) byName.set(nameKey(it.name), it)
const byIcon = new Map()
for (const it of catalog) {
  const f = fileOf(it.icon)
  if (!f) continue
  byIcon.set(f, byIcon.has(f) ? null : it) // null = icône partagée (ambiguë)
}

function itemOf(name, iconFile) {
  const it = byName.get(nameKey(name)) || (iconFile ? byIcon.get(iconFile) : null) || null
  const icon = it?.icon || (iconFile && existsSync(join(IMG_ITEMS, iconFile)) ? `img/items/${iconFile}` : null)
  return { id: it?.id ?? null, icon }
}

function parseLoot($, rows) {
  const loot = []
  rows.each((_, tr) => {
    const t = $(tr)
    const a = t.find('a.itemname').first()
    if (!a.length) return
    const name = clean(a.text())
    const [min, max] = clean(t.find('small.itemQuantity').text()).split(/[–-]/).map((x) => Number(x.trim()))
    const chance = Number(clean(t.find('.float-end').text()).replace('%', '').replace(',', '.'))
    const { id, icon } = itemOf(name, fileOf(t.find('img').first().attr('src')))
    const row = { id, name, icon, min: min || 0, max: Number.isFinite(max) ? max : min || 0, pct: Number.isFinite(chance) ? chance : 100 }
    // même objet listé plusieurs fois à l'identique (tirages multiples) : une ligne, « rolls » = nombre de tirages
    const same = loot.find((l) => l.name === row.name && l.min === row.min && l.max === row.max && l.pct === row.pct)
    if (same) same.rolls = (same.rolls || 1) + 1
    else loot.push(row)
  })
  return loot
}

function parseDestinations(html) {
  const $ = cheerio.load(html)
  // tables « Pal Expedition Station Loots » : identifiant interne -> liste des objets
  const tables = []
  $('h5.card-header').each((_, h) => {
    const m = clean($(h).text()).match(/^(Expedition_\w+)/)
    if (!m) return
    const names = $(h).parent().find('a.itemname').map((__, a) => clean($(a).text())).get()
    tables.push({ id: m[1], key: names.join('|') })
  })

  const out = []
  $('h4.card-title').each((_, h) => {
    const name = clean($(h).text())
    const row = $(h).closest('.row')
    const cond = clean($(h).parent().find('.text-center').not('h4').first().text())
    const stats = {}
    row.find('.card-body .d-flex.justify-content-between').each((__, d) => {
      const cells = $(d).children('div')
      stats[clean(cells.eq(0).text()).replace(/\s*:$/, '')] = cells.eq(1)
    })
    const el = stats['Élément requis']
    let element = null
    if (el) {
      const idx = Number((fileOf(el.find('img').attr('src')).match(/element_s_0?(\d+)/) || [])[1])
      const count = Number((clean(el.text()).match(/x\s*(\d+)/) || [])[1])
      if (ELEMENT_OF_ICON[idx] && count) element = { key: ELEMENT_OF_ICON[idx], count }
    }
    const [hh, mm] = clean(stats['Temps nécessaire']?.text()).split(':').map(Number)
    const loot = parseLoot($, row.find('table tr'))
    const key = loot.map((l) => l.name).join('|')
    const boss = BOSS_OF_TOWER.find(([re]) => re.test(cond))?.[1] ?? null
    out.push({
      id: tables.find((t) => t.key === key)?.id ?? null,
      name,
      cond,
      boss,
      difficulty: /\(Difficile\)/.test(cond) ? 'Hard' : 'Normal',
      risk: clean(stats['Difficulté']?.text()) || null,
      minutes: (hh || 0) * 60 + (mm || 0),
      power: Number(clean(stats['Force recommandée']?.text())) || 0,
      element,
      loot,
    })
  })
  return out
}

// ---------------------------------------------------------------- main

const dests = parseDestinations(await paldbPage('Pal_Expedition_Station', { force: FORCE }))
// Laboratoire interdit (1.1) : sa table de butin s'appelle Expedition_Training (fiche paldb de
// l'objet « Manuel de formation (XL) »). paldb y liste 5 fois le manuel avec une quantité de 621 :
// chiffre douteux, signalé tel quel dans l'appli.
for (const d of dests) {
  if (/Laboratoire interdit/i.test(d.name)) {
    d.id = 'Expedition_Training'
    d.isNew = '1.1'
    if (d.loot.some((l) => (l.rolls || 1) > 1)) d.note = 'paldb liste ce butin plusieurs fois avec des quantités inhabituelles (621) : à confirmer en jeu.'
  }
}
// identifiant stable pour les autres destinations sans table de butin dédiée
for (const d of dests) {
  if (!d.id) d.id = 'Expedition_' + d.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z]+/g, '_').replace(/^_|_$/g, '')
}

// Recherches (Centre de recherche) : somme des bonus d'expédition
let time = 0
let reward = 0
for (const r of Object.values(readJson(join(PST, 'world.json')).lab_research)) {
  const t = String(r.EffectType || '')
  if (t.endsWith('ExpeditionTimeCostRate')) time += Number(r.EffectValue) || 0
  if (t.endsWith('ExpeditionRewardRate')) reward += Number(r.EffectValue) || 0
}

// Postes d'expédition (noms FR et matériaux : encyclopedia.json)
const enc = readJson(join(DATA, 'encyclopedia.json'))
const stations = ['Expedition', 'ExpeditionAncient']
  .map((id) => enc.tech.find((t) => t.id === id))
  .filter(Boolean)
  .map((t) => ({ id: t.id, name: t.name, icon: t.icon, lv: t.lv, materials: t.st?.[0]?.m ?? [] }))

// Coefficients de Confiance par espèce (formule des stats : PalworldSaveTools)
const pals = readJson(join(DATA, 'pals.json'))
const pst = new Map(readJson(join(PST, 'characters.json')).pals.map((p) => [p.asset.toLowerCase(), p]))
const trust = {}
let statDiff = 0
for (const p of pals) {
  const c = pst.get(p.key.toLowerCase())
  if (!c) continue
  trust[p.key] = [c.friendship_hp || 0, c.friendship_shotattack || 0, c.friendship_defense || 0]
  const sc = c.scaling || {}
  if (sc.hp !== p.stats.hp || (c.stats?.shot_attack ?? sc.attack) !== p.stats.shotAttack || sc.defense !== p.stats.defense) statDiff++
}

writeFileSync(OUT, JSON.stringify({ research: { time, reward }, stations, destinations: dests, trust }))
const noId = dests.flatMap((d) => d.loot.filter((l) => !l.id).map((l) => l.name))
console.log(`✔ expeditions.json : ${dests.length} destinations, ${dests.reduce((n, d) => n + d.loot.length, 0)} lignes de butin`)
console.log(`   recherches : durée ${time} %, récompenses +${reward} % · postes : ${stations.map((s) => s.name).join(', ')}`)
console.log(`   Confiance : ${Object.keys(trust).length} espèces (${statDiff} avec des stats de base différentes de pals.json)`)
if (noId.length) console.log(`   objets sans identifiant (${noId.length}) : ${[...new Set(noId)].join(', ')}`)
for (const d of dests) {
  console.log(`   ${d.id.padEnd(28)} ${d.name} · ${d.boss}/${d.difficulty} · ${d.minutes} min · ${d.power} · ${d.element ? d.element.key + '×' + d.element.count : '—'} · ${d.loot.length} objets`)
}
