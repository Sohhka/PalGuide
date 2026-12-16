// Génère src/data/tower-bosses.json : guide des boss de tour (Palworld 1.1 « Side by Side »)
// + copie les icônes des boss/duos dans public/img/bosses/.
//
// Données du jeu : PalworldSaveTools (MIT) — stats et aptitudes des duos recrutables,
// passifs exclusifs (valeurs), compétences apprises, tenues. Textes FR : traduction
// maison des passifs (les noms officiels FR de la 1.1 ne sont pas encore publiés),
// les valeurs {N} / {Passif:N} sont lues dans les données du jeu à chaque build.
//
// Usage : node scripts/build-tower-bosses.mjs   (après `npm run build-data` et `build-game-catalogs`)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { loadPatches } from './lib/patches.mjs'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PST = join(ROOT, 'data', '_sources', 'PalworldSaveTools', 'resources', 'game_data')
const OUT = join(ROOT, 'src', 'data', 'tower-bosses.json')
const IMG = join(ROOT, 'public', 'img', 'bosses')
const readJson = (f) => JSON.parse(readFileSync(f, 'utf-8'))

// Aptitudes de travail : nom interne du jeu -> clé PalGuide (src/data/work.json)
const WORK_KEY = {
  EmitFlame: 'Kindling', Watering: 'Watering', Seeding: 'Planting', GenerateElectricity: 'GenerateElectricity',
  Handcraft: 'Handiwork', Collection: 'Gathering', Deforest: 'Lumbering', Mining: 'Mining',
  ProductMedicine: 'MedicineProduction', Cool: 'Cooling', Transport: 'Transporting', MonsterFarm: 'Farming',
}

const NO_STACK = ' (non cumulable)'
const NO_CRIME = "En combattant à ses côtés, aucun acte n'est considéré comme un crime."

// Ordre de progression habituel + textes FR. {N} = valeur N du passif, {Id:N} = valeur N d'un autre passif.
const BOSSES = [
  {
    key: 'GrassBoss', human: 'Zoe', palKey: 'ElecPanda', duo: 'GYM_ElecPanda_Otomo', title: 'GYM_NAME_Meadow', tower: 'Rayne Syndicate Tower',
    humanPassive: ['GrassBoss', `En équipe : objets lâchés par les ennemis vaincus +{1} %${NO_STACK}. En équipe : {2} % de chances que les ennemis vaincus lâchent des pièces d'or${NO_STACK}.`],
    duoPassive: ['GYM_ElecPanda_Otomo', `Pendant les attaques de sa compétence de partenaire : attaque et défense +{1} %. En équipe : {GYM_ElecPanda_Otomo_DropMoney:2} % de chances que les ennemis vaincus lâchent des pièces d'or${NO_STACK}.`],
    recruit: ['Sub_Zoe01', 'Sub_Zoe02', 'Sub_Zoe03', 'Sub_Zoe04'],
    awaken: ['Sub_TowerBossAwaken_GrassBoss'],
  },
  {
    key: 'ForestBoss', human: 'Lily', palKey: 'LilyQueen', duo: 'GYM_LilyQueen_Otomo', title: 'GYM_NAME_Forest', tower: 'Free Pal Alliance Tower',
    humanPassive: ['ForestBoss', "N'inflige aucun dégât aux Pals. Dégâts infligés aux humains +{2} %."],
    duoPassive: ['GYM_LilyQueen_otomo', "Quand sa compétence de partenaire soigne, l'attaque de la cible soignée augmente de +{1} % pendant 30 s. N'inflige aucun dégât aux Pals. Dégâts infligés aux humains +{3} %."],
    recruit: ['Sub_BossCapture_Lily', 'Sub_TowerBossRejoin_Lily'],
    awaken: ['Sub_TowerBossAwaken_Lily', 'Sub_TowerBossRejoin_Lily_Awaken'],
  },
  {
    key: 'ElectricBoss', human: 'Axel', palKey: 'ThunderDragonMan', duo: 'GYM_ThunderDragonMan_Otomo', title: 'GYM_NAME_Volcano', tower: 'Eternal Pyre Tower',
    humanPassive: ['ElectricBoss', "Récupère ses PV plus vite lorsqu'il est brûlé. Chaque seconde de danse du joueur augmente l'attaque et la défense d'Axel de +{1} % (jusqu'à 30 cumuls) ; 10 s après le dernier cumul, la pile diminue de 3 par seconde."],
    duoPassive: ['GYM_ThunderDragonMan_otomo', "Insensibles aux dégâts de brûlure. Chaque seconde de danse du joueur augmente l'attaque et la défense d'Axel et d'Orserk de +{1} % (jusqu'à 30 cumuls) ; 10 s après le dernier cumul, la pile diminue de 3 par seconde."],
    recruit: ['Sub_BossCapture_ElectricBoss', 'Sub_TowerBossRejoin_ElectricBoss'],
    awaken: ['Sub_TowerBossAwaken_ElectricBoss', 'Sub_TowerBossRejoin_Awaken_ElectricBoss'],
  },
  {
    key: 'DesertBoss', human: 'Marcus', palKey: 'Horus', duo: 'GYM_Horus_Otomo', title: 'GYM_NAME_Desert', tower: 'PIDF Tower',
    humanPassive: ['DesertBoss', `Meilleurs prix chez les marchands : vente +{1} %, achat {2} %${NO_STACK}. ${NO_CRIME}`],
    duoPassive: ['GYM_Horus_otomo', `En équipe : Preuves de Victoire obtenues +{1} %${NO_STACK}. ${NO_CRIME}`],
    recruit: ['Sub_BossCapture_DesertBoss', 'Sub_TowerBossRejoin_DesertBoss'],
    awaken: ['Sub_TowerBossAwaken_DesertBoss', 'Sub_TowerBossRejoin_Awaken_DesertBoss'],
  },
  {
    key: 'SnowBoss', human: 'Victor', palKey: 'BlackGriffon', duo: 'GYM_BlackGriffon_Otomo', title: 'GYM_NAME_Snow', tower: 'PAL Genetic Research Unit Tower',
    humanPassive: ['SnowBoss', `Sa SAN ne baisse jamais. À la base : vitesse de recherche +{1} %${NO_STACK} et chances de mutation +{2} %${NO_STACK}.`],
    duoPassive: ['GYM_BlackGriffon_otomo', `Leur SAN ne baisse jamais. En équipe : coût des opérations chirurgicales {GYM_BlackGriffon_otomo_SurgeryCost:1} %${NO_STACK}. À la base, pour les Pals de la ferme d'élevage : vitesse de production d'œufs +{GYM_BlackGriffon_otomo_BreedSpeed:2} %${NO_STACK}.`],
    recruit: ['Sub_BossCapture_SnowBoss', 'Sub_TowerBossRejoin_SnowBoss'],
    awaken: ['Sub_TowerBossAwaken_SnowBoss', 'Sub_TowerBossRejoin_Awaken_SnowBoss'],
  },
  {
    key: 'SakurajimaBoss', human: 'Saya', palKey: 'MoonQueen', duo: 'GYM_MoonQueen_Otomo', title: 'GYM_NAME_Sakurajima', tower: 'Moonflower Tower',
    humanPassive: ['SakurajimaBoss', `Vitesse de déplacement du joueur +{1} % la nuit${NO_STACK}. En combattant à ses côtés, les attaques de mêlée du joueur ne consomment pas d'endurance et sont toujours critiques.`],
    duoPassive: ['GYM_MoonQueen_otomo', `Vitesse de déplacement du joueur +{1} % la nuit${NO_STACK}. Dégâts de mêlée du joueur +{GYM_MoonQueen_otomo_Melee:2} % et vitesse d'attaque de mêlée +{GYM_MoonQueen_otomo_Melee:3} %${NO_STACK}.`],
    recruit: ['Sub_BossCapture_Saya', 'Sub_TowerBossRejoin_SakurajimaBoss'],
    awaken: ['Sub_TowerBossAwaken_SakurajimaBoss', 'Sub_TowerBossRejoin_Awaken_SakurajimaBoss'],
  },
  {
    key: 'VikingBoss', human: 'Bjorn', palKey: 'SnowTigerBeastman', duo: 'GYM_SnowTigerBeastman_Otomo', title: 'GYM_NAME_Viking', tower: 'Feybreak Tower',
    humanPassive: ['VikingBoss', 'Insensible aux tressaillements et au recul. Survit à un coup fatal avec 1 PV, devient invincible et gagne +{VikingBoss_Survive:3} % d\'attaque pendant 10 s ; à la fin de l\'effet, K.O.'],
    duoPassive: ['SnowTigerBeastman_otomo', 'Insensibles aux tressaillements et au recul. Quand la compétence de partenaire attaque, Bjorn et Bastigor gagnent +{SnowTigerBeastman_otomo_PartnerBuff:3} % d\'attaque et de défense pendant 15 s' + NO_STACK + '.'],
    recruit: ['Sub_BossCapture_VikingBoss', 'Sub_TowerBossRejoin_VikingBoss'],
    awaken: ['Sub_TowerBossAwaken_VikingBoss', 'Sub_TowerBossRejoin_Awaken_VikingBoss'],
  },
  {
    key: 'SorajimaBoss', human: 'Auri', palKey: 'BlueSkyDragon', duo: 'GYM_BlueSkyDragon_Otomo', title: null, tower: null,
    humanPassive: ['SorajimaBoss', 'Immunité contre toutes les altérations d\'état. Régénération automatique des PV +{2} %. Plus ses PV sont élevés, plus ses dégâts augmentent (max +{3} %).'],
    duoPassive: ['GYM_BlueSkyDragon_otomo', 'Immunité contre toutes les altérations d\'état. Réduction de tous les dégâts élémentaires de {2} %. Vitesse de déplacement +{3} %. Endurance max +{4} %.'],
    recruit: ['Sub_BossCapture_Auri', 'Sub_TowerBossRejoin_SorajimaBoss'],
    awaken: ['Sub_TowerBossAwaken_SorajimaBoss', 'Sub_TowerBossRejoin_Awaken_SorajimaBoss'],
  },
]

// Boss de fin de jeu avec la nouvelle difficulté Extrême (1.1)
const SPECIAL = [
  {
    key: 'KingWhaleBoss', name: 'Panthalus', palKey: 'KingWhale', outfit: null,
    extreme: "Difficulté Extrême débloquée après avoir vaincu le boss de l'Arbre-Monde en Difficile.",
  },
  {
    key: 'WorldTreeBoss', name: 'Zenara & Astralym', palKey: 'WorldTreeDragon', outfit: 'Player_Outfit_WorldTreeBoss001',
    extreme: 'Difficulté Extrême débloquée après avoir vaincu Panthalus en Extrême.',
    notes: [
      "Une fois le boss vaincu, une mission s'ouvre automatiquement : une certaine adversaire déchue apparaît sur la plage derrière la zone de départ. La terminer donne l'Œuf d'Astralym.",
      'Vaincre Astralym en Normal débloque la destination d\'expédition « Laboratoire interdit » (Manuel d\'entraînement XL, Cristal d\'entraînement).',
    ],
    quests: ['Sub_BossCapture_WorldTreeDragon', 'Sub_BossRejoin_WorldTreeDragon'],
  },
]

function main() {
  const lc = (s) => String(s).toLowerCase()
  const passives = new Map(readJson(join(PST, 'skills.json')).passives.map((p) => [lc(p.asset), p]))
  const chars = new Map(readJson(join(PST, 'characters.json')).pals.map((c) => [lc(c.asset), c]))
  const npcs = new Map(readJson(join(PST, 'characters.json')).npcs.map((c) => [lc(c.asset), c]))
  const learn = new Map(Object.entries(readJson(join(PST, 'pals_learnset.json')).learnset).map(([k, v]) => [lc(k), v]))
  const items = new Map(readJson(join(PST, 'items.json')).items.map((i) => [i.asset, i]))
  const pals = new Map(readJson(join(ROOT, 'src', 'data', 'pals.json')).map((p) => [p.key, p]))
  const skills = new Map(readJson(join(ROOT, 'src', 'data', 'skills-catalog.json')).skills.map((s) => [s.id, s]))
  // Combinaisons spéciales (1.1 : les Pals des boss de tour éclosent désormais d'œufs)
  const uniqueByChild = readJson(join(PST, 'breedingdata.json')).child_to_parents_unique || {}
  const patchCombos = loadPatches().uniqueCombos
  mkdirSync(IMG, { recursive: true })

  const warn = []
  const effect = (id, n) => {
    const p = passives.get(lc(id))
    const v = p?.[`effect${n}`]
    if (v == null) warn.push(`valeur ${id}:${n} introuvable`)
    return v ?? '?'
  }
  const fill = (id, text) => text.replace(/\{(?:([A-Za-z0-9_]+):)?(\d)\}/g, (_, other, n) => String(effect(other || id, Number(n))))
  const passive = ([id, text]) => {
    const p = passives.get(lc(id))
    if (!p) warn.push(`passif ${id} absent`)
    return { id, name: p?.name ?? id, desc: fill(id, text) }
  }
  const work = (w) => Object.fromEntries(Object.entries(w || {}).filter(([, v]) => v > 0).map(([k, v]) => [WORK_KEY[k] ?? k, v]))
  const icon = (pstPath) => {
    if (!pstPath) return null
    const file = pstPath.split('/').pop()
    const from = join(PST, pstPath.replace(/^\//, ''))
    if (!existsSync(join(IMG, file))) {
      if (!existsSync(from)) { warn.push(`icône ${pstPath} absente`); return null }
      copyFileSync(from, join(IMG, file))
    }
    return `img/bosses/${file}`
  }
  const egg = (child) => {
    const pair = (uniqueByChild[child] || []).find((c) => !(c.parent_a === child && c.parent_b === child))
    const parents = pair ? [pair.parent_a, pair.parent_b] : patchCombos.find((c) => c.child === child)?.parents
    if (!parents) { warn.push(`${child} : aucune combinaison spéciale`); return null }
    for (const k of parents) if (!pals.has(k)) warn.push(`${child} : parent ${k} absent de pals.json`)
    return { parents }
  }
  const outfit = (id) => {
    const it = id && items.get(id)
    if (!it) return null
    const file = it.icon?.split('/').pop()
    return { id, icon: file && existsSync(join(ROOT, 'public', 'img', 'items', file)) ? `img/items/${file}` : null }
  }

  const bosses = BOSSES.map((b, i) => {
    const duo = chars.get(lc(b.duo))
    const npc = npcs.get(lc(b.key))
    const base = pals.get(b.palKey)
    if (!duo || !npc || !base) warn.push(`${b.key} : données incomplètes`)
    const s = duo?.stats || {}
    return {
      key: b.key,
      order: i + 1,
      human: b.human,
      palKey: b.palKey,
      duoId: b.duo,
      title: b.title ? passives.get(lc(b.title))?.name?.trim() ?? null : null,
      tower: b.tower,
      humanIcon: icon(npc?.icon),
      humanWork: work(npc?.work_suitabilities),
      humanPassive: passive(b.humanPassive),
      duo: {
        name: `${b.human} & ${base?.name ?? b.palKey}`,
        icon: icon(duo?.icon),
        stats: { hp: s.hp, melee: s.melee_attack, shot: s.shot_attack, defense: s.defense },
        work: work(duo?.work_suitabilities),
        partnerSkill: base?.partnerSkill?.title ?? duo?.partner_skill ?? null,
        passive: passive(b.duoPassive),
        skills: (learn.get(lc(b.duo)) || []).map((r) => {
          const id = String(r.WazaID).replace('EPalWazaID::', '')
          const sk = skills.get(id)
          return { level: r.level, id, name: sk?.name ?? id, element: sk?.element || null }
        }),
      },
      outfit: outfit(`Player_Outfit_${b.key}001`),
      egg: egg(b.palKey),
      quests: { recruit: b.recruit, awaken: b.awaken },
    }
  })

  const special = SPECIAL.map((s) => ({ ...s, outfit: outfit(s.outfit) }))
  writeFileSync(OUT, JSON.stringify({ gameVersion: '1.1', bosses, special }, null, 1))
  console.log(`✔ tower-bosses.json : ${bosses.length} boss de tour + ${special.length} boss Extrême`)
  for (const w of warn) console.log(`  ⚠ ${w}`)
}

main()
