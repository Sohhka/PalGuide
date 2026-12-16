import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Clock, Compass, Eye, Info, Lock, Sparkles, Swords, TriangleAlert, Users } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PalIcon } from '../components/PalIcon'
import { StarRow } from '../components/badges'
import { useStore } from '../store/useStore'
import { elementByKey, palByKey } from '../data'
import { palsOfPlayer, playerOf } from '../lib/savedata'
import { bossDisplayName, difficultyLabel, towerBosses } from '../lib/towerBosses'
import {
  MAX_EXPEDITION_PALS,
  destinationUnlocked,
  destinations,
  formatMinutes,
  formatPower,
  lootQty,
  planExpedition,
  rankByPower,
  research,
  stations,
} from '../lib/expeditions'
import type { Destination, ExpeditionLoot, ExpeditionPlan } from '../lib/expeditions'

const LOOT_PREVIEW = 12

const pctText = (p: number) => `${p >= 10 || Number.isInteger(p) ? Math.round(p) : p.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`
const ratioText = (r: number) => `×${r.toLocaleString('fr-FR', { maximumFractionDigits: r < 10 ? 1 : 0 })}`

const bossName = (key: string | null) => bossDisplayName(key) || 'un boss'

function bossIcon(key: string | null): string | null {
  return towerBosses.find((x) => x.key === key)?.duo.icon ?? null
}

function ElementChip({ el }: { el: NonNullable<Destination['element']> }) {
  const info = elementByKey.get(el.key)
  return (
    <span className="chip border border-[var(--color-border)] bg-[var(--color-surface-2)]" title={`Il faut au moins ${el.count} Pals de type ${info?.name ?? el.key} dans l'équipe`}>
      {info?.iconUrl && <img src={info.iconUrl} alt="" width={14} height={14} />}
      {el.count} Pals {info?.name ?? el.key}
    </span>
  )
}

function LootRow({ l }: { l: ExpeditionLoot }) {
  const inner = (
    <>
      {l.icon ? <img src={l.icon} alt="" width={26} height={26} className="shrink-0" loading="lazy" /> : <span className="h-[26px] w-[26px] shrink-0 rounded bg-[var(--color-surface)]" />}
      <span className="min-w-0 flex-1 truncate">{l.name}</span>
      <span className="shrink-0 font-bold tabular-nums text-[var(--color-ink)]">
        {lootQty(l)}
        {l.rolls ? <span className="font-semibold text-[var(--color-faint)]"> ×{l.rolls}</span> : null}
      </span>
      <span className={`w-12 shrink-0 text-right tabular-nums ${l.pct >= 100 ? 'text-[var(--color-good)]' : 'text-[var(--color-faint)]'}`}>{pctText(l.pct)}</span>
    </>
  )
  const cls = 'flex items-center gap-2 border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-2 py-1 text-xs'
  return l.id ? (
    <Link to={`/objets?objet=${encodeURIComponent(l.id)}`} className={`${cls} hover:border-[var(--color-border)] hover:text-[var(--color-brand)]`} title="Voir l'objet">
      {inner}
    </Link>
  ) : (
    <div className={cls}>{inner}</div>
  )
}

function PlanLine({ plan, dest, onDetails }: { plan: ExpeditionPlan; dest: Destination; onDetails: () => void }) {
  const low = plan.ratio < 1
  const missing = plan.elementNeed > 0 && plan.elementAvailable < plan.elementNeed
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--color-border-soft)] pt-2 text-xs">
      <span className="text-[var(--color-muted)]">
        Ta meilleure équipe : <b className="text-[var(--color-ink)]">≈ {formatPower(plan.total)}</b>{' '}
        <span className={low ? 'text-[var(--color-warn)]' : 'text-[var(--color-good)]'}>({ratioText(plan.ratio)})</span>
        {' · '}butin ≈ <b className={low ? 'text-[var(--color-warn)]' : 'text-[var(--color-good)]'}>{ratioText(plan.mult)}</b>
      </span>
      {dest.element && (
        <span className={missing ? 'text-[var(--color-bad)]' : 'text-[var(--color-faint)]'}>
          {missing ? <TriangleAlert size={12} className="mr-1 inline" /> : null}
          {plan.elementAvailable} Pals {elementByKey.get(dest.element.key)?.name ?? dest.element.key} disponibles
        </span>
      )}
      <button onClick={onDetails} className="ml-auto text-[var(--color-brand)] hover:underline">Détails</button>
    </div>
  )
}

function DestinationCard({ dest, unlocked, plan, onDetails }: { dest: Destination; unlocked: boolean | null; plan: ExpeditionPlan | null; onDetails: () => void }) {
  const [open, setOpen] = useState(false)
  const shown = open ? dest.loot : dest.loot.slice(0, LOOT_PREVIEW)
  const icon = bossIcon(dest.boss)
  return (
    <article id={dest.id} className={`card flex flex-col p-4 ${unlocked === false ? 'opacity-75' : ''}`}>
      <header className="flex items-start gap-3">
        {icon ? <img src={icon} alt="" width={40} height={40} className="shrink-0 rounded" loading="lazy" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded bg-[var(--color-surface-2)] text-[var(--color-faint)]"><Compass size={18} /></span>}
        <div className="min-w-0 flex-1">
          <h3 className="flex flex-wrap items-center gap-2 font-bold leading-tight">
            {dest.name}
            {dest.isNew && <span className="chip bg-[color-mix(in_srgb,var(--color-accent)_18%,transparent)] text-[10px] text-[var(--color-accent-2)]"><Sparkles size={11} /> Nouveau {dest.isNew}</span>}
          </h3>
          <div className="mt-0.5 text-xs text-[var(--color-faint)]">
            Débloquée en battant <span className="text-[var(--color-muted)]">{bossName(dest.boss)}</span> en {difficultyLabel(dest.difficulty)}
          </div>
        </div>
        {unlocked === true && <span className="chip shrink-0 bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]"><Check size={12} /> Débloquée</span>}
        {unlocked === false && <span className="chip shrink-0 bg-[var(--color-surface-2)] text-[var(--color-faint)]"><Lock size={12} /> Verrouillée</span>}
      </header>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="chip border border-[var(--color-border)] bg-[var(--color-surface-2)]" title="Durée de base, avant les recherches"><Clock size={12} /> {formatMinutes(dest.minutes)}</span>
        <span className="chip border border-[var(--color-border)] bg-[var(--color-surface-2)]" title="Force recommandée"><Swords size={12} /> {formatPower(dest.power)}</span>
        {dest.element && <ElementChip el={dest.element} />}
        {dest.risk && <span className="chip border border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]">Risque : {dest.risk.toLowerCase()}</span>}
      </div>

      <div className="mt-3 grid gap-1 sm:grid-cols-2">
        {shown.map((l, i) => <LootRow key={`${l.name}-${i}`} l={l} />)}
      </div>
      {dest.loot.length > LOOT_PREVIEW && (
        <button onClick={() => setOpen((o) => !o)} className="mt-1.5 self-start text-xs text-[var(--color-brand)] hover:underline">
          {open ? 'Réduire' : `Voir les ${dest.loot.length} objets`}
        </button>
      )}
      {dest.note && <p className="mt-2 text-[11px] text-[var(--color-warn)]"><TriangleAlert size={11} className="mr-1 inline" />{dest.note}</p>}

      {plan && <PlanLine plan={plan} dest={dest} onDetails={onDetails} />}
    </article>
  )
}

function PlannerCard({
  playerName,
  dest,
  plan,
  onDest,
  withBase,
  setWithBase,
  withParty,
  setWithParty,
  candidates,
}: {
  playerName: string
  dest: Destination
  plan: ExpeditionPlan
  onDest: (id: string) => void
  withBase: boolean
  setWithBase: (v: boolean) => void
  withParty: boolean
  setWithParty: (v: boolean) => void
  candidates: number
}) {
  const [all, setAll] = useState(false)
  const low = plan.ratio < 1
  const missing = plan.elementNeed > 0 && plan.elementAvailable < plan.elementNeed
  const shown = all ? plan.picks : plan.picks.slice(0, 12)
  const rest = plan.picks.slice(shown.length)
  const restPower = rest.reduce((n, x) => n + x.power, 0)
  const elName = dest.element ? elementByKey.get(dest.element.key)?.name ?? dest.element.key : ''
  return (
    <section id="planificateur" className="card mb-5 scroll-mt-4 p-4">
      <h2 className="hud-h mb-3 text-sm">Ta force d'expédition · {playerName}</h2>
      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Destination</span>
          <select className="input w-auto py-1" value={dest.id} onChange={(e) => onDest(e.target.value)}>
            {destinations.map((d) => (
              <option key={d.id} value={d.id}>{d.name}{d.difficulty === 'Hard' ? ' (difficile)' : ''}</option>
            ))}
          </select>
        </label>
        <span className="text-xs text-[var(--color-faint)]">Pals de la boîte à Pals, plus :</span>
        <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={withBase} onChange={(e) => setWithBase(e.target.checked)} /> les Pals de base</label>
        <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" checked={withParty} onChange={(e) => setWithParty(e.target.checked)} /> l'équipe</label>
        <span className="text-xs text-[var(--color-faint)]">({candidates} Pals)</span>
      </div>

      <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Force de l'équipe</div>
          <div className="text-xl font-extrabold tabular-nums">≈ {formatPower(plan.total)}</div>
          <div className="text-[11px] text-[var(--color-faint)]">{plan.picks.length} Pal{plan.picks.length > 1 ? 's' : ''} sur {MAX_EXPEDITION_PALS} max.</div>
        </div>
        <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Recommandée</div>
          <div className="text-xl font-extrabold tabular-nums">{formatPower(dest.power)}</div>
          <div className={`text-[11px] font-semibold ${low ? 'text-[var(--color-warn)]' : 'text-[var(--color-good)]'}`}>{ratioText(plan.ratio)} la force demandée</div>
        </div>
        <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Butin estimé</div>
          <div className={`text-xl font-extrabold tabular-nums ${low ? 'text-[var(--color-warn)]' : 'text-[var(--color-good)]'}`}>{ratioText(plan.mult)}</div>
          <div className="text-[11px] text-[var(--color-faint)]">{plan.mult >= 10 ? 'plafond atteint' : low ? 'force insuffisante : butin réduit' : 'plafond ×10 à 10 fois la force'}</div>
        </div>
        <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Élément requis</div>
          {dest.element ? (
            <>
              <div className={`text-xl font-extrabold tabular-nums ${missing ? 'text-[var(--color-bad)]' : 'text-[var(--color-good)]'}`}>{Math.min(plan.elementPicked, plan.elementNeed)}/{plan.elementNeed}</div>
              <div className="text-[11px] text-[var(--color-faint)]">{missing ? `il te manque ${plan.elementNeed - plan.elementAvailable} Pals ${elName}` : `${plan.elementAvailable} Pals ${elName} disponibles`}</div>
            </>
          ) : (
            <><div className="text-xl font-extrabold text-[var(--color-muted)]">—</div><div className="text-[11px] text-[var(--color-faint)]">aucun</div></>
          )}
        </div>
      </div>

      <div className="space-y-1">
        {shown.map((x, i) => {
          const pal = x.pal.palKey ? palByKey.get(x.pal.palKey) : null
          return (
            <div key={x.pal.instanceId ?? i} className="flex items-center gap-2.5 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] px-2.5 py-1.5 text-sm">
              <span className="w-6 text-right text-xs font-bold text-[var(--color-faint)]">{i + 1}</span>
              {pal && <PalIcon pal={pal} size={30} />}
              <span className="min-w-0 flex-1 truncate">
                <span className="font-semibold">{x.pal.nickname || pal?.name || x.pal.species}</span>
                <span className="ml-2 text-xs text-[var(--color-faint)]">Niv. {x.pal.level}</span>
              </span>
              {x.pal.stars > 0 && <StarRow stars={x.pal.stars} />}
              {x.element && dest.element && <img src={elementByKey.get(dest.element.key)?.iconUrl ?? undefined} alt="" width={14} height={14} title={`Compte pour l'élément ${elName}`} />}
              <span className="w-20 text-right font-bold tabular-nums">{formatPower(x.power)}</span>
            </div>
          )
        })}
        {rest.length > 0 && (
          <button onClick={() => setAll(true)} className="w-full rounded border border-dashed border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-muted)] hover:text-[var(--color-brand)]">
            + {rest.length} autres Pals (≈ {formatPower(restPower)}) — tout afficher
          </button>
        )}
        {plan.picks.length === 0 && <p className="text-sm text-[var(--color-faint)]">Aucun Pal disponible avec ces options.</p>}
      </div>
      <p className="mt-3 text-[11px] text-[var(--color-faint)]">
        Les Pals envoyés ne travaillent plus et ne combattent plus jusqu'à leur retour. Estimation : voir « Comment c'est calculé ? » plus bas.
      </p>
    </section>
  )
}

export function ExpeditionsPage() {
  const importedSave = useStore((s) => s.importedSave)
  const selectedPlayerUid = useStore((s) => s.selectedPlayerUid)
  const player = playerOf(importedSave, selectedPlayerUid)
  const progress = player?.progress ?? null
  const [withBase, setWithBase] = useState(false)
  const [withParty, setWithParty] = useState(false)
  const [showEnd, setShowEnd] = useState(false)
  const [selected, setSelected] = useState(destinations[0]?.id ?? '')

  const candidates = useMemo(() => {
    if (!player) return []
    return palsOfPlayer(importedSave, player.uid).filter(
      (p) => p.location === 'palbox' || (withBase && p.location === 'base') || (withParty && p.location === 'party'),
    )
  }, [importedSave, player, withBase, withParty])
  const ranked = useMemo(() => rankByPower(candidates), [candidates])
  const plans = useMemo(() => (player ? new Map(destinations.map((d) => [d.id, planExpedition(ranked, d)])) : null), [ranked, player])

  const groups = useMemo(
    () => [
      { id: 'normal', title: 'Destinations', hint: 'Débloquées en battant chaque boss de tour.', list: destinations.filter((d) => d.difficulty === 'Normal' && d.boss !== 'WorldTreeBoss') },
      { id: 'hard', title: 'Destinations difficiles', hint: 'Débloquées en battant les boss de tour en difficulté Difficile.', list: destinations.filter((d) => d.difficulty === 'Hard' && d.boss !== 'WorldTreeBoss') },
    ],
    [],
  )
  const endgame = destinations.filter((d) => d.boss === 'WorldTreeBoss')
  const current = destinations.find((d) => d.id === selected) ?? destinations[0]
  const currentPlan = current && plans?.get(current.id)
  const unlockedCount = progress ? destinations.filter((d) => destinationUnlocked(progress, d)).length : null

  const details = (id: string) => {
    setSelected(id)
    document.getElementById('planificateur')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const card = (d: Destination) => (
    <DestinationCard key={d.id} dest={d} unlocked={destinationUnlocked(progress, d)} plan={plans?.get(d.id) ?? null} onDetails={() => details(d.id)} />
  )

  return (
    <>
      <PageHeader
        eyebrow="Base"
        title="Expéditions"
        subtitle={`Les ${destinations.length} destinations du Poste d'expédition pour Pals : conditions, durée, force recommandée et butin.${unlockedCount != null ? ` Tu en as débloqué ${unlockedCount}.` : ''}`}
        actions={<Compass size={20} className="text-[var(--color-brand)]" />}
      />

      <div className="card mb-5 flex flex-col gap-3 p-4 text-sm text-[var(--color-muted)] lg:flex-row lg:items-start">
        <Info size={18} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
        <div className="min-w-0 flex-1 space-y-1.5">
          <p>
            Construis un poste d'expédition dans ta base, puis envoie jusqu'à <b className="text-[var(--color-ink)]">{MAX_EXPEDITION_PALS} Pals</b>. Leur <b className="text-[var(--color-ink)]">force cumulée</b> est
            comparée à la force recommandée : en dessous, le butin diminue ; au-dessus, il augmente, jusqu'à environ <b className="text-[var(--color-ink)]">×10</b>. Certaines destinations
            demandent aussi un nombre minimum de Pals d'un élément.
          </p>
          <p>
            Recherches du Centre de recherche (Bûcheronnage et Minage) : jusqu'à <b className="text-[var(--color-ink)]">{research.time} %</b> de durée et{' '}
            <b className="text-[var(--color-ink)]">+{research.reward} %</b> de récompenses.
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-1.5">
          {stations.map((s) => (
            <Link key={s.id} to={`/encyclopedie?onglet=technologies&tech=${s.id}`} className="flex items-center gap-2 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] px-2 py-1.5 text-xs hover:border-[var(--color-border)]">
              {s.icon && <img src={s.icon} alt="" width={28} height={28} />}
              <span>
                <span className="block font-semibold text-[var(--color-ink)]">{s.name}</span>
                <span className="text-[var(--color-faint)]">Technologie niv. {s.lv}{s.id === 'ExpeditionAncient' ? ' · 1.1, plus compact, meilleur butin' : ''}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      {player && current && currentPlan ? (
        <PlannerCard
          playerName={player.name}
          dest={current}
          plan={currentPlan}
          onDest={setSelected}
          withBase={withBase}
          setWithBase={setWithBase}
          withParty={withParty}
          setWithParty={setWithParty}
          candidates={candidates.length}
        />
      ) : (
        <div className="card mb-5 flex items-center gap-3 p-4 text-sm text-[var(--color-muted)]">
          <Users size={18} className="shrink-0 text-[var(--color-faint)]" />
          <span>
            Importe ta partie dans <Link to="/ma-partie" className="text-[var(--color-brand)] hover:underline">Ma partie</Link> pour voir les destinations débloquées et estimer la force de tes Pals.
          </span>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.id} className="mb-6">
          <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
            <h2 className="hud-h text-sm">{g.title}</h2>
            <span className="text-xs text-[var(--color-faint)]">{g.hint}</span>
          </div>
          <div className="grid gap-3 xl:grid-cols-2">{g.list.map(card)}</div>
        </section>
      ))}

      <section className="mb-6">
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="hud-h text-sm">Arbre-Monde (fin de jeu)</h2>
          <span className="text-xs text-[var(--color-faint)]">{endgame.length} destinations, dont le Laboratoire interdit ajouté par la 1.1.</span>
          <button onClick={() => setShowEnd((v) => !v)} className="btn ml-auto py-1 text-xs">
            {showEnd ? <ChevronDown size={14} /> : <Eye size={14} />} {showEnd ? 'Masquer' : 'Afficher (spoilers)'}
          </button>
        </div>
        {showEnd ? <div className="grid gap-3 xl:grid-cols-2">{endgame.map(card)}</div> : <p className="card p-4 text-sm text-[var(--color-faint)]">Masqué pour éviter les spoilers de fin de jeu.</p>}
      </section>

      <details className="card p-4 text-sm text-[var(--color-muted)]">
        <summary className="cursor-pointer font-semibold text-[var(--color-ink)]">
          <Info size={14} className="mr-1 inline" /> Comment c'est calculé ?
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            <b>Force d'un Pal</b> = (PV ÷ 5 + attaque + défense) × (étoiles de condensation + 1)². Les stats sont recalculées depuis ta save (niveau, IVs, condensation, âmes, Confiance)
            avec les formules de PalworldSaveTools. Les passifs ne comptent pas.
          </li>
          <li><b>Équipe proposée</b> : les Pals les plus forts de l'élément requis (autant que demandé), puis les plus forts de tous, jusqu'à {MAX_EXPEDITION_PALS}.</li>
          <li>
            <b>Butin estimé</b> : multiplicateur selon le rapport entre ta force et la force recommandée, d'après la courbe publiée par Palpedia (×1 à la force recommandée, ×1,5 vers 2 fois, ×4 à 5 fois, ×10 à 10 fois et au-delà).
            Ce n'est pas une donnée officielle : prends-le comme un ordre de grandeur.
          </li>
          <li>Les destinations, durées, forces recommandées et butins viennent de paldb.cc ; les bonus de recherche, des données du jeu.</li>
        </ul>
      </details>
    </>
  )
}
