// Régénère src/data/encyclopedia.json : compétences actives, passifs de Pals et technologies.
// Copie aussi dans public/img/tech/ les icônes de technologies absentes de public/img/items/.
//
// Sources :
//   - données du jeu de PalworldSaveTools (MIT) : skills.json (puissance, recharge, portée),
//     world.json (technologies, constructions et leurs matériaux), icônes des technologies ;
//   - paldb.cc (/fr/Active_Skills, /fr/Technologies) : noms et descriptions en français,
//     fruits de compétence, compétences non héritables ou exclusives ;
//   - src/data : pals.json (qui apprend quoi), passives.json, items-catalog.json, tower-bosses.json.
//
// Usage : node scripts/build-encyclopedia.mjs [--force]   (--force retélécharge les pages paldb)
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import * as cheerio from 'cheerio'
import { paldbPage, fileOf, clean } from './lib/paldb-page.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PST = join(ROOT, 'data', '_sources', 'PalworldSaveTools', 'resources', 'game_data')
const DATA = join(ROOT, 'src', 'data')
const OUT = join(DATA, 'encyclopedia.json')
const IMG_ITEMS = join(ROOT, 'public', 'img', 'items')
const IMG_TECH = join(ROOT, 'public', 'img', 'tech')
const FORCE = process.argv.includes('--force')

const readJson = (f) => JSON.parse(readFileSync(f, 'utf-8'))
const slugOf = (en) => (en || '').trim().replace(/\s+/g, '_')
/** clé de rapprochement nom anglais <-> slug paldb (« Fierce Fang (Fire) » = « Fierce_Fang_Fire ») */
const matchKey = (s) => decodeURIComponent(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')

const pals = readJson(join(DATA, 'pals.json'))
const palBySlug = new Map(pals.map((p) => [slugOf(p.nameEn), p.key]))
const catalog = readJson(join(DATA, 'items-catalog.json'))
const itemById = new Map(catalog.map((i) => [i.id, i]))
const itemByLower = new Map(catalog.map((i) => [i.id.toLowerCase(), i]))

// ---------------------------------------------------------------- compétences actives

function parseActiveSkills(html) {
  const $ = cheerio.load(html)
  const out = new Map() // slug anglais -> infos FR
  $('.card.itemPopup.activeSkill').each((_, el) => {
    const card = $(el)
    const head = card.find('.itemHead').first()
    const nameA = head.find('a[class^="element_color_"]').first()
    const slug = matchKey(nameA.attr('href'))
    if (!slug || out.has(slug)) return
    const fruit = head.find('a[href*="Skill_Fruit"]').first()
    const status = card.find('.Aggregate').first()
    const body = card.find('.card-body').first()
    // « Compétence exclusive à <Pal>, <Pal>. » en tête de description
    const exclusive = []
    let desc = clean(body.text())
    const m = desc.match(/^Compétence exclusive (?:à|de|aux?) [^.]*\.\s*/)
    if (m) {
      body.find('a[href]').each((__, a) => {
        const key = palBySlug.get(decodeURIComponent($(a).attr('href') || ''))
        if (key && !exclusive.includes(key)) exclusive.push(key)
      })
      desc = desc.slice(m[0].length)
    }
    out.set(slug, {
      name: clean(nameA.text()),
      fruitIcon: fruit.length ? fileOf(fruit.find('img').attr('src')) : null,
      noInherit: head.find('img[src*="T_prt_pal_skill_lock"]').length > 0,
      status: status.length ? [clean(status.find('span.ps-1').text()), Number(clean(status.find('.ms-auto').text())) || 0] : null,
      desc,
      exclusive,
      exclusiveText: m ? clean(m[0]).replace(/\.$/, '') : null,
    })
  })
  return out
}

function buildSkills(fr) {
  const pst = readJson(join(PST, 'skills.json')).skills
  const frNames = new Map(readJson(join(DATA, 'skills-catalog.json')).skills.map((s) => [s.id, s.name]))
  const learners = new Map()
  for (const p of pals) {
    for (const s of p.activeSkills || []) {
      if (!learners.has(s.key)) learners.set(s.key, [])
      const list = learners.get(s.key)
      if (!list.some(([k]) => k === p.key)) list.push([p.key, s.level])
    }
  }
  const used = new Set()
  const skills = []
  for (const s of pst) {
    const info = fr.get(matchKey(s.name))
    const by = learners.get(s.asset) || []
    if (!info && by.length === 0) continue // compétence de PNJ / interne
    const name = info?.name || frNames.get(s.asset) || s.name
    // compétence de boss/PNJ sans nom affichable (identifiant brut) : ignorée
    if (name === s.asset || /_/.test(name)) continue
    if (info) used.add(matchKey(s.name))
    const fruitIcon = info?.fruitIcon && existsSync(join(IMG_ITEMS, info.fruitIcon)) ? `img/items/${info.fruitIcon}` : null
    const entry = {
      id: s.asset,
      name,
      ...(name !== s.name ? { nameEn: s.name } : {}),
      el: s.element && s.element !== 'None' ? s.element : 'Normal',
      pw: s.power,
      ct: s.cooldown,
      rg: s.max_range > 0 ? [s.min_range, s.max_range] : null,
    }
    if (info?.status?.[0]) entry.st = info.status
    if (info?.desc) entry.d = info.desc
    if (info?.fruitIcon) entry.fr = fruitIcon || 1
    if (info?.noInherit) entry.ni = 1
    if (info?.exclusive.length) entry.ex = info.exclusive
    else if (info?.exclusiveText) entry.exText = info.exclusiveText
    entry.by = by.sort((a, b) => a[1] - b[1])
    skills.push(entry)
  }
  const missing = [...fr.keys()].filter((k) => !used.has(k))
  console.log(`✔ compétences actives : ${skills.length} (${used.size} avec fiche paldb FR, ${skills.filter((s) => s.fr).length} fruits)`)
  if (missing.length) console.log(`   fiches paldb sans compétence du jeu correspondante (${missing.length}) : ${missing.slice(0, 12).join(', ')}${missing.length > 12 ? '…' : ''}`)
  return skills.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}

// ---------------------------------------------------------------- passifs

function buildPassives() {
  const pst = readJson(join(PST, 'skills.json')).passives
  const fr = readJson(join(DATA, 'passives.json'))
  const bosses = readJson(join(DATA, 'tower-bosses.json')).bosses
  const innate = new Map()
  for (const p of pals) {
    for (const k of p.guaranteedPassives || []) {
      if (!innate.has(k)) innate.set(k, [])
      innate.get(k).push(p.key)
    }
  }
  const bossOf = new Map()
  for (const b of bosses) {
    if (b.duo?.passive?.id) bossOf.set(b.duo.passive.id, { key: b.key, kind: 'duo', name: b.duo.passive.name, desc: b.duo.passive.desc })
    if (b.humanPassive?.id) bossOf.set(b.humanPassive.id, { key: b.key, kind: 'human', name: b.humanPassive.name, desc: b.humanPassive.desc })
  }
  const out = []
  for (const p of pst) {
    const flags = {
      wild: p.add_pal, lucky: p.add_rare_pal, tree: p.add_world_tree_pal, mut: p.add_mutation_pal,
    }
    const inn = innate.get(p.asset)
    const boss = bossOf.get(p.asset)
    if (!Object.values(flags).some(Boolean) && !inn && !boss) continue // passif d'équipement / interne
    const e = { id: p.asset, rank: fr[p.asset]?.rank ?? p.rank }
    for (const [k, v] of Object.entries(flags)) if (v) e[k] = 1
    if (fr[p.asset]?.inheritable) e.inh = 1
    if (inn) e.innate = inn
    if (boss) e.boss = boss
    if (!fr[p.asset]) {
      // nom/description absents de passives.json (passifs exclusifs des boss : nom anglais)
      e.name = boss?.name || p.name
      e.desc = boss?.desc || null
    }
    out.push(e)
  }
  console.log(`✔ passifs : ${out.length} (${out.filter((p) => p.wild).length} aléatoires, ${out.filter((p) => p.innate).length} innés, ${out.filter((p) => p.boss).length} de boss)`)
  return out
}

// ---------------------------------------------------------------- technologies

function parseTechPage(html) {
  const $ = cheerio.load(html)
  const rows = []
  $('.hoverTech').each((_, el) => {
    const t = $(el)
    const lv = Number(clean(t.closest('.d-flex.flex-wrap').children().first().text()))
    rows.push({
      lv,
      icon: fileOf(t.find('img').attr('src')),
      cost: Number(clean(t.find('.hoverTechCost').text())),
      kind: clean(t.find('.hoverTechHeader').text()),
      name: clean(t.find('.hoverTechFooter').text()),
      ancient: (t.attr('class') || '').includes('BossTechnology'),
      used: false,
    })
  })
  return rows
}

function techIcon(file) {
  if (!file) return null
  if (existsSync(join(IMG_ITEMS, file))) return `img/items/${file}`
  const src = join(PST, 'icons', 'technologies', file)
  if (!existsSync(src)) return null
  mkdirSync(IMG_TECH, { recursive: true })
  const dst = join(IMG_TECH, file)
  if (!existsSync(dst)) copyFileSync(src, dst)
  return `img/tech/${file}`
}

function buildTech(paldbRows) {
  const world = readJson(join(PST, 'world.json'))
  const structs = new Map(world.structures.map((s) => [s.asset, s]))
  const matId = (id) => (itemById.has(id) ? id : itemByLower.get(String(id).toLowerCase())?.id || id)
  const techs = world.technology.filter((t) => t.asset && t.asset !== '---')
  const isAncient = (t) => t.type === 'boss' || t.is_boss_tech
  const kindOf = (t) => (t.unlock_build_objects.length ? 'Structures' : 'Objets')
  // Nom FR = entrée paldb du même niveau, rapprochée en passes de moins en moins strictes :
  // 1) même icône et même type (standard/antique), 2) même icône, 3) paldb sans icône mais même
  // coût et même catégorie (entrée unique). Sinon : nom FR de l'objet débloqué, puis nom anglais.
  const STOP = new Set(['statue', 'set', 'ensemble', 'structure', 'structures', 'saddle', 'selle', 'pour', 'large', 'grand', 'style', 'with', 'avec'])
  const tokens = (s) =>
    new Set(s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/[^a-z]+/).filter((w) => w.length >= 4 && !STOP.has(w)))
  const shareToken = (a, b) => [...tokens(a)].some((w) => tokens(b).has(w))
  const rowOf = new Map()
  const passes = [
    { test: (t, r) => r.icon === fileOf(t.icon) && r.ancient === isAncient(t) },
    { test: (t, r) => r.icon === fileOf(t.icon) },
    { test: (t, r) => !r.icon && r.cost === t.cost && r.kind === kindOf(t), unique: true },
    // 4) un nom propre commun (ex. « Necromus Statue » / « Statue de Necromus »)
    { test: (t, r) => r.kind === kindOf(t) && shareToken(t.name, r.name), unique: true },
    // 5) seule entrée restante du niveau avec le même coût et la même catégorie
    { test: (t, r) => r.cost === t.cost && r.kind === kindOf(t), unique: true },
  ]
  passes.forEach(({ test, unique }) => {
    for (const t of techs) {
      if (rowOf.has(t.asset)) continue
      const cands = paldbRows.filter((r) => !r.used && r.lv === t.level_cap && test(t, r))
      if (unique && cands.length !== 1) continue
      const row = cands.find((r) => r.cost === t.cost) || cands[0]
      if (row) {
        row.used = true
        rowOf.set(t.asset, row)
      }
    }
  })
  let frCount = 0
  const tech = techs
    .map((t) => {
      const file = fileOf(t.icon)
      const ancient = isAncient(t)
      const row = rowOf.get(t.asset)
      const single = t.unlock_item_recipes.length === 1 && !t.unlock_build_objects.length ? itemById.get(t.unlock_item_recipes[0]) : null
      const name = row?.name || (single && single.name !== '-' ? single.name : t.name)
      if (row) frCount++
      const e = {
        id: t.asset,
        name,
        ...(name !== t.name ? { nameEn: t.name } : {}),
        icon: techIcon(file),
        lv: t.level_cap,
        cost: t.cost,
        kind: t.unlock_build_objects.length ? 's' : 'i',
      }
      if (ancient) e.anc = 1
      if (t.require_tower_boss && t.require_tower_boss !== 'None') e.boss = t.require_tower_boss
      if (t.require_technology) e.req = t.require_technology
      if (t.unlock_item_recipes.length) e.items = t.unlock_item_recipes
      if (t.unlock_build_objects.length) {
        e.st = t.unlock_build_objects.map((id) => {
          const s = structs.get(id)
          return {
            n: s?.name || id,
            m: (s?.materials || []).map((m) => [matId(m.id), m.count]),
            ...(s?.required_work_amount ? { w: s.required_work_amount } : {}),
          }
        })
      }
      if (single?.desc && single.desc !== '-') e.d = single.desc
      return e
    })
    .sort((a, b) => a.lv - b.lv || (a.anc || 0) - (b.anc || 0) || a.name.localeCompare(b.name, 'fr'))
  const left = paldbRows.filter((r) => !r.used)
  console.log(`✔ technologies : ${tech.length} (${frCount} noms FR paldb, ${tech.filter((t) => t.anc).length} antiques)`)
  if (left.length) console.log(`   entrées paldb non rapprochées (${left.length}) : ${left.slice(0, 8).map((r) => `${r.lv}:${r.name}`).join(', ')}`)
  return tech
}

// ---------------------------------------------------------------- main

const skills = buildSkills(parseActiveSkills(await paldbPage('Active_Skills', { force: FORCE })))
const passives = buildPassives()
const tech = buildTech(parseTechPage(await paldbPage('Technologies', { force: FORCE })))
writeFileSync(OUT, JSON.stringify({ skills, passives, tech }))
console.log(`→ ${OUT.replace(ROOT, '.')} (${Math.round(readFileSync(OUT).length / 1024)} Ko)`)
