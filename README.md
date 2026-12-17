<div align="center">

<img src="public/logo.png" width="96" alt="PalGuide" />

# PalGuide

**Application de bureau — non officiel pour Palworld 1.1, en français.**

Paldex complet · Calculateur de reproduction (chemins complets) · Taux de capture · Team Builder

</div>

---

## ✨ Fonctionnalités

- 📖 **Paldex** — les 300 Pals de Palworld 1.1 (Astralym inclus). Survole un Pal pour un aperçu rapide, clique pour ouvrir sa **fiche complète** (stats, éléments, aptitudes de travail, partner skill, passifs, compétences actives, drops, reproduction & capture). Avec une save importée : **progression du Paldex** (enregistrés / manquants sur 288), nombre de **captures** par espèce et **bonus d'EXP de capture** encore à prendre.
- 🥚 **Breeding** — calcul direct (Parent 1 + Parent 2 = enfant), **toutes les recettes** d'un Pal, **path finder** et **arbre de reproduction** en pyramide avec **génération automatique du chemin** depuis tes Pals et **planificateur de talents** : choisis les passifs visés et repère, parmi tes Pals importés, ceux qui les portent (leurs talents s'affichent dans l'arbre). **Probabilités par œuf** : chances d'obtenir les passifs voulus (gâteau spécial compris), de garder les meilleurs IVs des parents et genre de l'enfant, avec le nombre d'œufs à prévoir — parents saisis à la main ou choisis dans ta save.
- 👑 **Boss de tour** (Palworld 1.1) — les 8 boss recrutables : **duos** (stats, travail, partner skill, compétences), **passifs exclusifs**, recrue humaine, **combinaison d'œuf** spéciale, tenue, et fin de jeu en difficulté **Extrême** (Panthalus, Zenara & Astralym). Avec une save importée : **victoires par difficulté**, **missions de recrutement** (terminées / en cours) et **boss recrutés**.
- 🎯 **Capture** — estimation du taux de capture par sphère selon le niveau, les PV, la puissance de capture et le bonus dans le dos.
- 🎒 **Objets** — recherche un objet pour voir **tous les Pals qui le lâchent**, avec la quantité et le taux de drop, et les **expéditions qui le rapportent**. Inclut les **plans (schematics) d'armes et d'armures** — de rareté rare à **légendaire** — avec le **boss/Pal qui les lâche** et s'ils sont aussi **trouvables en coffre**.
- 📚 **Encyclopédie** — trois onglets en français :
  - **Compétences actives** : puissance, recharge, portée, altération, description, fruit de compétence, transmission par reproduction, et les **Pals qui l'apprennent** (avec le niveau) ;
  - **Passifs** des Pals : rang, effet, effet au travail, origine (aléatoire, inné, boss de tour, Arbre-Monde, mutation) et Pals qui l'ont d'office ;
  - **Technologies** (603) classées par niveau comme dans le jeu : coût en points (standard ou antiques), boss requis, recettes et matériaux. Avec ta save : **tes technologies débloquées** et tes points restants.
- ⚔️ **Équipement** — base des **armes, armures, planeurs et accessoires** avec leurs **stats par rareté** (Commun → Légendaire) et leurs **matériaux de fabrication**.
- 🎮 **Ma partie** — importe la **sauvegarde de ta partie** Palworld pour récupérer tes Pals (équipe, boîte, base) avec leurs **niveaux, IVs, passifs et étoiles de condensation**, et ta **progression** (Paldex, captures, effigies, notes, alphas, donjons, boss de tour…). Alimente aussi le path finder et le générateur d'équipe. *(Import : app de bureau, nécessite Python — voir plus bas.)*
- 🌐 **Boîte à Pals globale** — lue automatiquement avec ta partie : les Pals rangés dans la boîte **partagée entre tous tes mondes** (et, depuis la 1.1, les **humains**), avec niveau, IVs, passifs et étoiles. Recherche par nom, surnom ou **passif**, filtres (alphas, boss de tour, humains), tri par niveau, IVs, nom, date d'obtention ou ordre de la boîte, et cases occupées (sur 960).
- ✏️ **Éditeur de sauvegarde** — modifie ta partie depuis « Ma partie » :
  - **Pals** : IVs, niveau (XP recalculée), condensation, genre, surnom, passifs et **compétences actives**.
  - **Créer n'importe quel Pal** — fais apparaître l'espèce de ton choix dans ta boîte (niveau/IVs/passifs choisis).
  - **Personnage** : niveau, points de statut, points de technologie, ou **débloquer toutes les technologies** d'un clic.
  - **Inventaire** : quantités, retrait et **ajout d'objets** depuis un catalogue de 2400+ items (noms en français).
  - **Multijoueur → solo** : rejoue en solo une sauvegarde multijoueur (échange de GUID), et **transfère le rôle de maître de guilde**.
  - **Restaurer** une sauvegarde de secours en un clic.

  Une **sauvegarde de secours horodatée** est créée avant chaque écriture, et chaque modification est **revérifiée par relecture**. Compatible solo et **multijoueur / serveur dédié**.
- 👥 **Team Builder** — équipe de 5, partner skills, **détection des cumuls** (stacking), synergies, couverture élémentaire et aptitudes de travail cumulées. **Générateur d'équipe par description** : écris ce que tu veux (« team endgame qui augmente mes dégâts », « des mineurs pour ma base », « team feu avec Jetragon »…) et PalGuide compose une équipe optimisée — objectif détecté, cumuls respectés, **étoiles de condensation** prises en compte, et **Pals imposés** si tu en nommes. Sauvegarde plusieurs **builds** (presets) que tu peux recharger et modifier.
- 🏗️ **Groupes de base** — prépare les groupes de Pals à enregistrer dans la Palbox (« changement groupé » de la 1.1) : choisis un objectif (**ressources, fabrication, ferme & ranch, polyvalent** ou personnalisé) et PalGuide compose le meilleur groupe **parmi tes Pals** — niveaux d'aptitude, **passifs de travail** (Appliqué, Chanceux, Négligent…), travail de nuit, faim et santé mentale, duos de boss et recrues humaines compris. Couverture par aptitude, meilleurs remplaçants et liste à copier. Sans save : espèces recommandées.
- 🧭 **Expéditions** — les **19 destinations** du Poste d'expédition, dont le **Laboratoire interdit** (1.1) : boss à vaincre, durée, force recommandée, élément requis et **butin complet**. Avec ta save : **destinations débloquées** et **force de tes Pals** estimée (niveau, IVs, condensation, âmes, Confiance), avec l'équipe de 100 Pals proposée, le rapport à la force demandée et le butin attendu.
- 🗺️ **Carte interactive** — **Palpagos et l'Arbre-Monde**, zoomables/déplaçables, avec de nombreux **calques activables** : voyage rapide (colorés **débloqués/verrouillés** selon ta partie, noms en français), tours et boss, tes bases, **coffres, œufs, effigies, donjons, PNJ, marchands, arbres à fruits, pêches de l'amitié, eau sacrée, spots de pêche, minerais**… Choisis un Pal pour voir ses **lieux d'apparition** (points rouges) sur chaque carte. Marqueurs à taille constante, survol pour le détail.
  - **Suivi des effigies et des notes** : progression **par type de statue** lue dans ta save (Lifmunk, Pengullet, Cattiva… avec leur bonus), **notes lues reconnues automatiquement** sur la carte, statues trouvées à **cocher d'un clic** (mémorisé par partie ; un type terminé est coché d'office) et option pour **masquer les trouvées**. La save ne dit pas *quelles* statues tu as ramassées, seulement combien par type : d'où les coches.
- 📝 **Notes & projets** — carnet local pour planifier tes objectifs.

Interface inspirée des menus du jeu, **100 % en français**, **hors-ligne** (données et images embarquées).

## 📸 Captures d'écran

### Paldex

![Paldex](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_ojqhF7HXY4.png)

Survole un Pal pour un aperçu rapide, clique pour ouvrir sa fiche complète :

| Aperçu au survol | Fiche complète (popup) |
|:---:|:---:|
| ![Paldex — survol d'un Pal](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_2e7NF5ci1l.png) | ![Paldex — popup fiche complète](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_a8msyMZ20L.png) |

### Reproduction (Breeding)

| Calculateur de reproduction | Arbre de reproduction |
|:---:|:---:|
| ![Calculateur de reproduction](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_FaKvIThQjQ.png) | ![Arbre de reproduction](https://medias.lerobro.com/screenshots/Sohhka/firefox_gzWSFe05ii.png) |

### Capture · Équipe · Notes

| Taux de capture | Composition d'équipe | Notes & projets |
|:---:|:---:|:---:|
| ![Calculateur de taux de capture](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_lcL6rPAwFU.png) | ![Composition d'équipe](https://medias.lerobro.com/screenshots/Sohhka/firefox_GLFq1F1dPM.png) | ![Notes & projets](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_hMoLB0Wrf6.png) |

### Recherche d'objets

![Recherche d'objets](https://medias.lerobro.com/screenshots/Sohhka/firefox_jYLT276ZxV.png)

### Équipement

![Équipement — armes, armures, planeurs & accessoires par rareté](https://medias.lerobro.com/screenshots/Sohhka/firefox_IlDBy0gXMk.png)

### Carte interactive

![Carte interactive — calques, voyage rapide, apparitions de Pals](https://medias.lerobro.com/screenshots/Sohhka/firefox_FkJzPFc7wC.png)

### Éditeur de sauvegarde

Édite tes Pals, ton personnage et ton inventaire directement dans ta partie (sauvegarde de secours automatique avant chaque écriture).

| Édition d'un Pal | Édition du personnage | Édition de l'inventaire |
|:---:|:---:|:---:|
| ![Édition d'un Pal](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_eMCCJgskTb.png) | ![Édition du personnage](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_NLrmOedrXz.png) | ![Édition de l'inventaire](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_ylzQAu5yLH.png) |

| Création d'un Pal | Sauvegarde multijoueur → solo |
|:---:|:---:|
| ![Création d'un Pal](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_BGcWxIsY7t.png) | ![Sauvegarde multijoueur vers solo](https://medias.lerobro.com/screenshots/Sohhka/PalGuide_ewQTa06YIj.png) |

## ⬇️ Installation (utilisateurs)

1. Va dans l'onglet **[Releases](../../releases)**.
2. Télécharge le fichier **`PalGuide-Setup-x.y.z.exe`**.
3. Lance-le et suis l'installateur. Une icône PalGuide est créée sur le bureau et dans le menu Démarrer.

> L'application n'est pas signée numériquement : Windows SmartScreen peut afficher un avertissement.
> Clique sur **« Informations complémentaires » → « Exécuter quand même »**.

## 🎮 Importer ta sauvegarde (onglet « Ma partie »)

PalGuide peut lire ta sauvegarde pour afficher tes Pals possédés (équipe / boîte / base) avec leurs niveaux, IVs et passifs, et alimenter le path finder. **Lecture seule** : ta sauvegarde n'est jamais modifiée. La **Boîte à Pals globale** (`GlobalPalStorage.sav`, dans le dossier `<SteamID>` juste au-dessus du monde) est lue en même temps si elle existe.

Prérequis (une seule fois) :

1. Installer **[Python](https://www.python.org/downloads/)** (coche « Add Python to PATH » à l'installation).
2. Installer le paquet de lecture des saves :
   ```bash
   pip install palworld-save-tools
   ```

Ensuite, dans l'onglet **Ma partie** → « Choisir Level.sav et importer », sélectionne le fichier de ton monde :
```
%LOCALAPPDATA%\Pal\Saved\SaveGames\<SteamID>\<monde>\Level.sav
```

> La décompression Oodle des saves récentes (format `PlM`) est gérée automatiquement par l'app (via `oozextract`). Recharger une sauvegarde **remplace** l'ancienne (jamais de fusion).

> Les **saves multijoueur / serveur dédié** (volumineuses, plusieurs joueurs) sont prises en charge : sélectionne ton personnage dans la liste après l'import. Les structures récentes du format 1.0 que la bibliothèque de lecture ne gère pas sont ignorées sans bloquer l'import.

## 🛠️ Développement

Prérequis : **Node.js 18+**.

```bash
npm install

npm run dev            # version web (navigateur) sur http://localhost:5180
npm run electron:dev   # application de bureau (Electron) en mode dev
npm run build          # build web de production (dossier dist/)
npm run dist:win       # génère l'installateur Windows -> dossier release/
```

## 🗂️ Données & mise à jour après un patch Palworld

Les données sont générées puis embarquées dans `src/data/` (aucun appel réseau au runtime).

| Source | Rôle |
|---|---|
| **[PalCalc](https://github.com/tylercamp/palcalc)** (licence MIT) | Noyau : liste des Pals, stats, breeding power, **graphe de reproduction complet** (combos spéciaux inclus), aptitudes de travail, passifs, genres, noms FR. |
| **[paldb.cc](https://paldb.cc)** | Élément par Pal, drops, partner skills, compétences apprises, taux de capture (`CaptureRateCorrect`), descriptions FR et images. |
| **[PalworldSaveTools](https://github.com/deafdudecomputers/PalworldSaveTools)** (licence MIT) | Données extraites du jeu, mises à jour en premier après un patch : objets, technologies, compétences, learnsets. |
| `scripts/data-patches/*.json` | Correctifs d'un patch pas encore intégré par PalCalc / paldb.cc (ex. v1.1 : 8 combos uniques des boss de tour, Astralym). Chaque correctif est ignoré automatiquement dès que la source amont le contient. |

Pour régénérer après une mise à jour du jeu :

```bash
# 1) Récupérer PalCalc (données noyau) — une seule fois
git clone --depth 1 https://github.com/tylercamp/palcalc data/_sources/palcalc

# 2) Régénérer
npm run scrape-paldb     # scrape paldb.cc (avec cache HTML)  -> data/_cache/paldb.json
npm run build-data       # fusionne PalCalc + paldb           -> src/data/*.json
npm run download-assets  # rapatrie les images en local       -> public/img/

# 3) Catalogues de l'éditeur (après mise à jour de data/_sources/PalworldSaveTools)
npm run build-game-catalogs      # technologies, compétences, effets des passifs, noms des humains -> scripts/tech_list.json, src/data/{skills-catalog,passive-work,humans}.json
npm run build-items-catalog      # objets + icônes              -> src/data/items-catalog.json
npm run build-item-descriptions  # descriptions, prix, recettes (à lancer APRÈS build-items-catalog)
npm run build-tower-bosses       # guide des boss de tour + icônes -> src/data/tower-bosses.json, public/img/bosses/
npm run build-encyclopedia       # compétences, passifs, technologies (noms FR paldb) -> src/data/encyclopedia.json, public/img/tech/
npm run build-expeditions        # destinations d'expédition (APRÈS build-encyclopedia) -> src/data/expeditions.json

# 4) Carte (Palpagos + Arbre-Monde), puis apparitions des Pals
npm run build-map-data           # voyage rapide, points d'intérêt, types d'effigies, identifiants des notes -> src/data/map.json (--images : retélécharge aussi public/img/{worldmap,treemap}.webp)
npm run build-spawns             # lieux d'apparition (cache)   -> src/data/spawns.json, src/data/spawns-tree.json
```

Options : `node scripts/scrape-paldb.mjs --parse` (re-parse le cache sans re-télécharger), `--force` (re-télécharge tout).

## 🧱 Stack technique

Electron · Vite · React · TypeScript · Tailwind CSS v4 · Zustand · React Router (HashRouter).

## 🤝 Crédits

- Données : **PalCalc** (MIT) et **paldb.cc**. Merci à leurs auteurs.
- Données de la **carte interactive** : fonds de carte (Palpagos et Arbre-Monde) et voyage rapide via **[PalworldSaveTools](https://github.com/deafdudecomputers/PalworldSaveTools)** (MIT, deafdudecomputers) ; emplacements (coffres, œufs, effigies, donjons, PNJ…), noms français, bornes des cartes, **lieux d'apparition des Pals**, **base d'équipement** (armes/armures/planeurs/accessoires) et **plans lâchés par les boss** via **[paldb.cc](https://paldb.cc)**. Merci à leurs auteurs.
- **Suivi des effigies et notes** : types et bonus des statues (page « Statue de puissance ») et identifiants des notes (pages des notes) via **[paldb.cc](https://paldb.cc)**, vérifiés sur de vraies sauvegardes.
- **Boîte à Pals globale** : structure de `GlobalPalStorage.sav` et noms des humains d'après PalworldSaveTools (MIT).
- **Groupes de base** : aptitudes des Pals et effets des passifs (vitesse de travail, faim, santé mentale, travail de nuit) d'après les données du jeu de PalworldSaveTools.
- **Encyclopédie et expéditions** : noms et descriptions français des compétences et technologies, destinations d'expédition et butins via **[paldb.cc](https://paldb.cc)** ; valeurs des compétences, technologies, matériaux, icônes, bonus de recherche et **formules de stats des Pals** via PalworldSaveTools (MIT). Formule de force d'expédition : wiki Palworld et Palpedia ; courbe du butin : Palpedia (estimation non officielle).
- **Éditeur de sauvegarde** : moteur de lecture/écriture GVAS **`palsav`** de **[PalworldSaveTools](https://github.com/deafdudecomputers/PalworldSaveTools)** (MIT, round-trip 1.0 prouvé), catalogues d'items/technologies/compétences et table d'XP de PalworldSaveTools, noms d'items en français via **[paldb.cc](https://paldb.cc)**. Merci à leurs auteurs.
- Application développée avec l'aide de **Claude** (Anthropic).
- Projet **non affilié** à Pocketpair. « Palworld » et les noms/images de Pals appartiennent à leurs propriétaires respectifs. Ce projet est fourni à des fins d'information pour la communauté.

## ⚠️ Notes

- Le **taux de capture** est une *estimation* calibrée sur les valeurs de référence : la formule native du jeu n'est pas publiée. Les valeurs sans bonus correspondent aux calculateurs de référence.
- Les **probabilités par œuf** suivent le modèle de **PalCalc** (mécaniques vérifiées par rétro-ingénierie sur Palworld 1.0.5) : œufs mutés, gâteaux à bonus d'IV et rares ajouts aléatoires ratés ne sont pas modélisés.
- Les noms des **passifs exclusifs des boss de tour** (nouveaux en 1.1) sont affichés en anglais tant que leurs noms français officiels ne sont pas disponibles ; leurs descriptions sont traduites par PalGuide.
