import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Copy, Info, Minus, Moon, Plus, Sparkles, TriangleAlert } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { useStore } from '../store/useStore'
import { workIcons, workLabels } from '../data'
import { playerOf } from '../lib/savedata'
import {
  LOCATION_LABEL,
  PRESETS,
  WORK_KEYS,
  groupAsText,
  planGroup,
  topFor,
  workScore,
  workersFromSave,
  workersFromSpecies,
} from '../lib/basePlanner'
import type { Goal, GroupPlan, Worker, WorkKey } from '../lib/basePlanner'

const DEFAULT_SIZE = 15
const label = (k: WorkKey) => workLabels[k] ?? k
const speedText = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(v)} %`

function WorkIcon({ k, size = 18 }: { k: WorkKey; size?: number }) {
  const src = workIcons[k]
  return src ? <img src={src} alt="" width={size} height={size} className="shrink-0" /> : null
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void }) {
  return (
    <div className="inline-flex overflow-hidden rounded border border-[var(--color-border)]">
      {options.map((o) => (
        <button
          key={o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={`px-3 py-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
            value === o.id ? 'bg-[color-mix(in_srgb,var(--color-brand)_18%,transparent)] text-[var(--color-brand)]' : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Une aptitude de l'objectif : nombre de Pals voulus (0 = ignorée). */
function GoalTile({ k, count, best, onChange }: { k: WorkKey; count: number; best: number; onChange: (n: number) => void }) {
  const on = count > 0
  return (
    <div
      className={`flex items-center gap-2 rounded border px-2 py-1.5 ${on ? 'border-[color-mix(in_srgb,var(--color-brand)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_8%,transparent)]' : 'border-[var(--color-border)]'}`}
    >
      <WorkIcon k={k} />
      <div className="min-w-0 flex-1">
        <div className={`truncate text-xs font-semibold ${on ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]'}`}>{label(k)}</div>
        <div className={`text-[10px] ${best ? 'text-[var(--color-faint)]' : 'text-[var(--color-bad)]'}`}>{best ? `meilleur : niv. ${best}` : 'aucun Pal'}</div>
      </div>
      <button className="rounded p-0.5 text-[var(--color-faint)] hover:text-[var(--color-ink)] disabled:opacity-30" disabled={count <= 0} onClick={() => onChange(count - 1)} title="Moins">
        <Minus size={13} />
      </button>
      <span className={`w-4 text-center text-sm font-bold ${on ? 'text-[var(--color-brand)]' : 'text-[var(--color-faint)]'}`}>{count}</span>
      <button className="rounded p-0.5 text-[var(--color-faint)] hover:text-[var(--color-ink)] disabled:opacity-30" disabled={count >= 50} onClick={() => onChange(count + 1)} title="Plus">
        <Plus size={13} />
      </button>
    </div>
  )
}

function SpeedBadge({ speed }: { speed: number }) {
  if (!speed) return null
  const good = speed > 0
  return (
    <span
      className="chip shrink-0 font-bold"
      style={{ color: good ? 'var(--color-good)' : 'var(--color-bad)', background: `color-mix(in srgb, ${good ? 'var(--color-good)' : 'var(--color-bad)'} 12%, transparent)` }}
      title="Vitesse de travail apportée par les passifs"
    >
      travail {speedText(speed)}
    </span>
  )
}

function WorkerRow({ index, w, goal, round, firstOfRound }: { index: number; w: Worker; goal: Goal; round: number; firstOfRound: boolean }) {
  const works = WORK_KEYS.filter((k) => w.levels[k])
  return (
    <>
      {firstOfRound && round > 1 && (
        <div className="mt-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-[var(--color-faint)]">
          <span className="h-px flex-1 bg-[var(--color-border-soft)]" /> Renforts (tournée {round}) <span className="h-px flex-1 bg-[var(--color-border-soft)]" />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] px-2.5 py-2">
        <span className="w-5 text-right text-xs font-bold text-[var(--color-faint)]">{index + 1}</span>
        {w.icon ? <img src={w.icon} alt="" width={36} height={36} className="shrink-0 rounded" loading="lazy" /> : <span className="h-9 w-9 shrink-0 rounded bg-[var(--color-surface)]" />}
        <div className="min-w-[9rem] max-w-[14rem]">
          <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
            {w.pal && w.kind !== 'human' ? (
              <Link to={`/paldex/${w.pal.id}`} className="truncate hover:text-[var(--color-brand)]">{w.name}</Link>
            ) : (
              <span className="truncate">{w.name}</span>
            )}
            {w.nocturnal && !w.dayNap && <Moon size={12} className="shrink-0 text-[var(--color-accent-2)]" aria-label="Travaille la nuit" />}
          </div>
          <div className="truncate text-[11px] text-[var(--color-faint)]">
            {[w.species, w.level != null ? `Niv. ${w.level}` : null, w.location ? LOCATION_LABEL[w.location] : null].filter(Boolean).join(' · ')}
          </div>
        </div>
        <div className="flex flex-1 flex-wrap gap-1">
          {works.map((k) => {
            const inGoal = (goal[k] ?? 0) > 0
            return (
              <span
                key={k}
                className={`chip border ${inGoal ? 'border-[color-mix(in_srgb,var(--color-brand)_45%,transparent)] text-[var(--color-ink)]' : 'border-[var(--color-border)] text-[var(--color-faint)] opacity-70'}`}
                title={`${label(k)} niv. ${w.levels[k]}${inGoal ? '' : ' (hors objectif)'}`}
              >
                <WorkIcon k={k} size={14} />
                <span className="font-bold">{w.levels[k]}</span>
              </span>
            )
          })}
        </div>
        <SpeedBadge speed={w.speed} />
        {w.traits.length > 0 && (
          <div className="flex basis-full flex-wrap gap-1 pl-[3.75rem]">
            {w.traits.map((t) => (
              <span
                key={t.key}
                className="chip text-[10px]"
                style={{ color: t.tone === 'good' ? 'var(--color-good)' : 'var(--color-bad)', background: `color-mix(in srgb, ${t.tone === 'good' ? 'var(--color-good)' : 'var(--color-bad)'} 10%, transparent)` }}
                title={t.label}
              >
                {t.name} · {t.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

function Coverage({ plan }: { plan: GroupPlan }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {plan.coverage.map((c) => {
        const color = c.got >= c.wanted ? 'var(--color-good)' : c.got > 0 ? 'var(--color-warn)' : 'var(--color-bad)'
        return (
          <span
            key={c.key}
            className="chip border"
            style={{ color, borderColor: `color-mix(in srgb, ${color} 45%, transparent)`, background: `color-mix(in srgb, ${color} 10%, transparent)` }}
            title={c.got ? `${c.got} Pal(s) avec ${label(c.key)} dans le groupe, meilleur niveau ${c.best}` : `Aucun Pal avec ${label(c.key)}`}
          >
            <WorkIcon k={c.key} size={14} />
            {label(c.key)} {c.got}/{c.wanted}
            {c.best > 0 && <span className="text-[var(--color-faint)]">· niv. {c.best}</span>}
          </span>
        )
      })}
    </div>
  )
}

function BestByWork({ candidates, goal, chosen }: { candidates: Worker[]; goal: Goal; chosen: Set<string> }) {
  const keys = WORK_KEYS.filter((k) => (goal[k] ?? 0) > 0)
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {keys.map((k) => {
        const top = topFor(candidates, k, 6)
        return (
          <div key={k} className="rounded border border-[var(--color-border-soft)] p-2.5">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold">
              <WorkIcon k={k} size={16} /> {label(k)}
            </div>
            {top.length === 0 && <div className="text-xs text-[var(--color-bad)]">Aucun Pal</div>}
            <ol className="space-y-1">
              {top.map((w) => (
                <li key={w.id} className="flex items-center gap-2 text-xs">
                  {w.icon ? <img src={w.icon} alt="" width={22} height={22} className="rounded" loading="lazy" /> : <span className="h-[22px] w-[22px]" />}
                  <span className="min-w-0 flex-1 truncate">
                    {w.name}
                    {w.level != null && <span className="text-[var(--color-faint)]"> · niv. {w.level}</span>}
                  </span>
                  <span className="font-bold">niv. {w.levels[k]}</span>
                  {w.speed !== 0 && <span className={w.speed > 0 ? 'text-[var(--color-good)]' : 'text-[var(--color-bad)]'}>{speedText(w.speed)}</span>}
                  <span className="w-9 text-right text-[10px] text-[var(--color-faint)]" title="Valeur estimée : niveau × vitesse de travail">{workScore(w, k).toFixed(1)}</span>
                  {chosen.has(w.id) ? <Check size={13} className="text-[var(--color-good)]" aria-label="Dans le groupe" /> : <span className="w-[13px]" />}
                </li>
              ))}
            </ol>
          </div>
        )
      })}
    </div>
  )
}

export function BasePlannerPage() {
  const { importedSave, selectedPlayerUid } = useStore()
  const player = playerOf(importedSave, selectedPlayerUid)
  const hasSave = !!importedSave && importedSave.pals.length > 0
  const [source, setSource] = useState<'save' | 'species'>(hasSave ? 'save' : 'species')
  useEffect(() => { if (!hasSave) setSource('species') }, [hasSave])

  const [size, setSize] = useState(DEFAULT_SIZE)
  const [includeParty, setIncludeParty] = useState(true)
  const [presetId, setPresetId] = useState<string>(PRESETS[0].id)
  const [goal, setGoal] = useState<Goal>(PRESETS[0].goal)
  const [copied, setCopied] = useState(false)

  const candidates = useMemo(
    () => (source === 'save' ? workersFromSave(importedSave, player?.uid ?? null, includeParty) : workersFromSpecies()),
    [source, importedSave, player?.uid, includeParty],
  )
  const bestLevel = useMemo(() => {
    const m: Partial<Record<WorkKey, number>> = {}
    for (const c of candidates) for (const k of WORK_KEYS) m[k] = Math.max(m[k] ?? 0, c.levels[k] ?? 0)
    return m
  }, [candidates])
  const plan = useMemo(() => planGroup(candidates, goal, size), [candidates, goal, size])
  const chosen = useMemo(() => new Set(plan.picks.map((p) => p.worker.id)), [plan])
  const wantedCount = WORK_KEYS.reduce((n, k) => n + (goal[k] ?? 0), 0)
  const preset = PRESETS.find((p) => p.id === presetId)

  const setCount = (k: WorkKey, n: number) => {
    setGoal((g) => ({ ...g, [k]: Math.max(0, n) }))
    setPresetId('custom')
  }
  const applyPreset = (id: string) => {
    const p = PRESETS.find((x) => x.id === id)
    if (!p) return
    setPresetId(id)
    setGoal(p.goal)
  }
  const copy = async () => {
    const title = `Groupe « ${preset?.label ?? 'personnalisé'} »`
    try {
      await navigator.clipboard.writeText(groupAsText(title, plan, label))
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* presse-papiers indisponible */ }
  }

  return (
    <>
      <PageHeader
        eyebrow="Base"
        title="Groupes de base"
        subtitle="Prépare les groupes à enregistrer dans ta Palbox : choisis un objectif, PalGuide propose le meilleur groupe parmi tes Pals."
      />

      <div className="card mb-5 flex items-start gap-2 p-4 text-sm text-[var(--color-muted)]">
        <Sparkles size={16} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
        <span>
          <b className="text-[var(--color-ink)]">Nouveauté de la 1.1 :</b> depuis la Palbox, tu peux enregistrer des groupes de Pals de base et
          basculer de l'un à l'autre d'un coup (récolte, fabrication, préparation d'un combat…). Prépare un groupe par objectif, puis
          enregistre-les en jeu.
        </span>
      </div>

      <div className="card mb-5 space-y-4 p-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Pals :</span>
            <Segmented
              value={source}
              onChange={setSource}
              options={[
                { id: 'save', label: hasSave ? `Mes Pals${player ? ` · ${player.name}` : ''}` : 'Mes Pals', disabled: !hasSave },
                { id: 'species', label: 'Toutes les espèces' },
              ]}
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]" title="Réglage du monde « Pals travailleurs par base » (15 par défaut)">
            <span className="font-semibold uppercase tracking-wider text-[var(--color-faint)]">Pals par base :</span>
            <input
              type="number"
              min={1}
              max={50}
              value={size}
              onChange={(e) => setSize(Math.max(1, Math.min(50, Math.round(Number(e.target.value) || DEFAULT_SIZE))))}
              className="input w-16 py-1 text-center"
            />
          </label>
          {source === 'save' && (
            <label className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
              <input type="checkbox" checked={includeParty} onChange={(e) => setIncludeParty(e.target.checked)} />
              Inclure les Pals de l'équipe
            </label>
          )}
          {!hasSave && (
            <span className="text-xs text-[var(--color-faint)]">
              <Link to="/ma-partie" className="text-[var(--color-brand)] hover:underline">Importe ta partie</Link> pour composer le groupe avec tes propres Pals.
            </span>
          )}
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Objectif :</span>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => applyPreset(p.id)}
                title={p.hint}
                className={`chip border transition-colors ${presetId === p.id ? 'border-[color-mix(in_srgb,var(--color-brand)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_15%,transparent)] text-[var(--color-brand)]' : 'border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'}`}
              >
                {p.label}
              </button>
            ))}
            {presetId === 'custom' && <span className="chip border border-[var(--color-border)] text-[var(--color-accent-2)]">Personnalisé</span>}
            {preset && <span className="text-xs text-[var(--color-faint)]">{preset.hint}</span>}
          </div>
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {WORK_KEYS.map((k) => (
              <GoalTile key={k} k={k} count={goal[k] ?? 0} best={bestLevel[k] ?? 0} onChange={(n) => setCount(k, n)} />
            ))}
          </div>
          <p className="mt-2 text-[11px] text-[var(--color-faint)]">
            Nombre de Pals voulus par aptitude. Un Pal polyvalent compte pour toutes ses aptitudes : {wantedCount} besoins peuvent tenir dans un groupe plus petit.
          </p>
        </div>
      </div>

      <div className="card mb-5 p-4">
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <h2 className="hud-h text-sm">
            {source === 'save' ? 'Groupe proposé' : 'Espèces recommandées'} · {plan.picks.length}/{size}
          </h2>
          <button onClick={copy} disabled={!plan.picks.length} className="btn ml-auto py-1">
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copié' : 'Copier la liste'}
          </button>
        </div>

        {wantedCount === 0 ? (
          <p className="text-sm text-[var(--color-muted)]">Choisis au moins une aptitude dans l'objectif.</p>
        ) : (
          <>
            <Coverage plan={plan} />
            {plan.impossible.length > 0 && (
              <p className="mt-2 flex items-center gap-1.5 text-xs text-[var(--color-bad)]">
                <TriangleAlert size={13} /> Aucun Pal disponible pour : {plan.impossible.map(label).join(', ')}.
              </p>
            )}
            <div className="mt-3 space-y-1.5">
              {plan.picks.map((p, i) => (
                <WorkerRow key={p.worker.id} index={i} w={p.worker} goal={goal} round={p.round} firstOfRound={i > 0 && plan.picks[i - 1].round !== p.round} />
              ))}
            </div>
            {plan.picks.length < size && plan.picks.length > 0 && (
              <p className="mt-2 text-xs text-[var(--color-faint)]">
                {size - plan.picks.length} place(s) libre(s) : plus aucun Pal disponible n'a les aptitudes demandées.
              </p>
            )}
          </>
        )}
      </div>

      {wantedCount > 0 && (
        <details className="card mb-5 p-4">
          <summary className="cursor-pointer text-sm font-semibold">Meilleurs Pals par aptitude</summary>
          <p className="mb-3 mt-1 text-xs text-[var(--color-faint)]">
            Pour remplacer un Pal du groupe : les 6 meilleurs {source === 'save' ? 'de tes Pals' : 'Pals'} pour chaque aptitude de l'objectif (✓ = déjà dans le groupe).
          </p>
          <BestByWork candidates={candidates} goal={goal} chosen={chosen} />
        </details>
      )}

      <details className="card p-4 text-sm text-[var(--color-muted)]">
        <summary className="cursor-pointer font-semibold text-[var(--color-ink)]">
          <Info size={14} className="mr-1 inline" /> Comment c'est choisi ?
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>Chaque Pal vaut <b>son niveau d'aptitude × sa vitesse de travail</b>. Toutes les espèces travaillent à la même vitesse de base : seuls les passifs la changent (Appliqué +50 %, Négligent −30 %…).</li>
          <li>Les passifs qui ajoutent un niveau d'aptitude (Apprenti Éleveur…) sont pris en compte, et les duos de boss recrutés utilisent leurs propres aptitudes.</li>
          <li>Le groupe se remplit d'abord avec le Pal qui couvre le mieux les besoins encore ouverts ; un Pal polyvalent compte pour toutes ses aptitudes. Une fois l'objectif couvert, des renforts sont ajoutés dans les mêmes proportions.</li>
          <li>À valeur égale, PalGuide préfère les Pals qui travaillent la nuit, ont moins faim, perdent moins vite leur santé mentale (MEN) et mangent moins.</li>
          <li>C'est une estimation : la formule exacte du jeu n'est pas publique, et le niveau ou la condensation du Pal ne sont pas comptés.</li>
        </ul>
      </details>
    </>
  )
}
