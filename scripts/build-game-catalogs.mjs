// Régénère les catalogues tirés des données du jeu (PalworldSaveTools, MIT) :
//   scripts/tech_list.json        toutes les technologies (UnlockAllTech de l'éditeur)
//   src/data/skills-catalog.json  compétences actives + apprentissage par Pal (éditeur de Pals)
//   src/data/passive-work.json    effets des passifs utiles à la base (planificateur de groupes)
//   src/data/humans.json          noms (anglais) des humains capturables (Boîte à Pals globale)
//
// Noms des compétences en français : PalCalc, puis les fiches Pals (paldb.cc),
// sinon le nom anglais du jeu.
//
// Usage : node scripts/build-game-catalogs.mjs
//   (après mise à jour de data/_sources/PalworldSaveTools et `npm run build-data`)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { loadPatches } from './lib/patches.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PST = join(ROOT, 'data', '_sources', 'PalworldSaveTools', 'resources', 'game_data')
const PALCALC_DB = join(ROOT, 'data', '_sources', 'palcalc', 'PalCalc.Model', 'db.json')
const PALS_JSON = join(ROOT, 'src', 'data', 'pals.json')
const TECH_OUT = join(ROOT, 'scripts', 'tech_list.json')
const SKILLS_OUT = join(ROOT, 'src', 'data', 'skills-catalog.json')
const PASSIVE_WORK_OUT = join(ROOT, 'src', 'data', 'passive-work.json')
const HUMANS_OUT = join(ROOT, 'src', 'data', 'humans.json')

const readJson = (f) => JSON.parse(readFileSync(f, 'utf-8'))
const isText = (s) => !!s && s !== '-' && s !== 'None' && !/(^en |_Text$)/.test(s)

function buildTechList() {
  const before = new Set(readJson(TECH_OUT))
  const techs = [...new Set(readJson(join(PST, 'world.json')).technology.map((t) => t.asset))]
    .filter((a) => a && a !== '---')
    .sort()
  writeFileSync(TECH_OUT, JSON.stringify(techs))
  const added = techs.filter((t) => !before.has(t))
  const removed = [...before].filter((t) => !techs.includes(t))
  console.log(`✔ tech_list.json : ${techs.length} technologies (+${added.length} / -${removed.length})`)
  if (added.length) console.log(`   ajoutées : ${added.join(', ')}`)
  if (removed.length) console.log(`   retirées : ${removed.join(', ')}`)
}

function buildSkillsCatalog() {
  const frName = new Map()
  for (const s of readJson(PALCALC_DB).ActiveSkills || []) {
    if (isText(s.LocalizedNames?.fr)) frName.set(s.InternalName, s.LocalizedNames.fr)
  }
  for (const p of readJson(PALS_JSON)) {
    for (const s of p.activeSkills || []) if (isText(s.name) && !frName.has(s.key)) frName.set(s.key, s.name)
  }

  let fr = 0
  const skills = readJson(join(PST, 'skills.json')).skills.map((s) => {
    const en = isText(s.name) ? s.name : s.asset
    const name = frName.get(s.asset) || en
    if (frName.has(s.asset)) fr++
    return {
      id: s.asset,
      name,
      ...(name !== en ? { nameEn: en } : {}),
      element: s.element && s.element !== 'None' ? s.element : '',
      power: s.power,
    }
  })

  const learn = {}
  for (const [asset, rows] of Object.entries(readJson(join(PST, 'pals_learnset.json')).learnset)) {
    learn[asset] = [...new Set(rows.map((r) => String(r.WazaID).replace('EPalWazaID::', '')))]
  }
  // clé d'espèce PalGuide -> learnset de la version possédée (ex. Astralym -> BOSS_WorldTreeDragon_otomo)
  for (const [key, from] of Object.entries(loadPatches().learnAliases)) {
    if (!learn[key] && learn[from]) learn[key] = learn[from]
  }

  writeFileSync(SKILLS_OUT, JSON.stringify({ skills, learn }))
  console.log(`✔ skills-catalog.json : ${skills.length} compétences (${fr} en français), ${Object.keys(learn).length} learnsets`)
}

// Aptitude du jeu (suffixe de WorkSuitabilityAddRank_X) -> clé de travail PalGuide
const WORK_OF_SUITABILITY = {
  Collection: 'Gathering',
  Cool: 'Cooling',
  Deforest: 'Lumbering',
  EmitFlame: 'Kindling',
  GenerateElectricity: 'GenerateElectricity',
  Handcraft: 'Handiwork',
  Mining: 'Mining',
  MonsterFarm: 'Farming',
  ProductMedicine: 'MedicineProduction',
  Seeding: 'Planting',
  Transport: 'Transporting',
  Watering: 'Watering',
}

/** Effets des passifs utiles à la base, sur le Pal lui-même uniquement (cible ToSelf) :
 *  vitesse de travail, satiété, santé mentale, travail de nuit, rang d'aptitude. */
function buildPassiveWork() {
  const out = {}
  for (const p of readJson(join(PST, 'skills.json')).passives) {
    const e = {}
    for (const i of [1, 2, 3, 4]) {
      const type = String(p[`efftype${i}`] || '').replace('EPalPassiveSkillEffectType::', '')
      const target = String(p[`target_type${i}`] || '').replace('EPalPassiveSkillEffectTargetType::', '')
      const v = Number(p[`effect${i}`]) || 0
      if (!type || type === 'no' || target !== 'ToSelf') continue
      if (type === 'CraftSpeed') e.speed = (e.speed || 0) + v
      else if (type === 'FullStomatch_Decrease') e.food = (e.food || 0) + v
      else if (type === 'Sanity_Decrease') e.sanity = (e.sanity || 0) + v
      else if (type === 'Nocturnal') e.nocturnal = true
      else if (type === 'NightOwl') e.dayNap = true
      else if (type.startsWith('WorkSuitabilityAddRank_')) {
        const work = WORK_OF_SUITABILITY[type.slice('WorkSuitabilityAddRank_'.length)]
        if (work && v) (e.rank ||= {})[work] = ((e.rank || {})[work] || 0) + v
      }
    }
    if (Object.keys(e).length) out[p.asset] = e
  }
  writeFileSync(PASSIVE_WORK_OUT, JSON.stringify(out))
  console.log(`✔ passive-work.json : ${Object.keys(out).length} passifs avec un effet utile à la base`)
}

/** Humains (PNJ) : CharacterID de la save -> nom du jeu (anglais, sans espaces superflus). */
function buildHumanNames() {
  const out = {}
  for (const n of readJson(join(PST, 'characters.json')).npcs) {
    const name = String(n.name || '').trim()
    if (n.asset && isText(name)) out[n.asset] = name
  }
  writeFileSync(HUMANS_OUT, JSON.stringify(out))
  console.log(`✔ humans.json : ${Object.keys(out).length} humains`)
}

buildTechList()
buildSkillsCatalog()
buildPassiveWork()
buildHumanNames()
