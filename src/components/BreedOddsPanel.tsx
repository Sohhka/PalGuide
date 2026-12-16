import { useEffect, useMemo, useState } from 'react'
import { Dices, Info, ChevronDown, Cake, Gamepad2 } from 'lucide-react'
import { PassivePicker, PassiveChip } from './PassivePicker'
import { useStore } from '../store/useStore'
import { palsOfPlayer } from '../lib/savedata'
import type { Pal } from '../lib/types'
import {
  passiveOdds,
  ivOdds,
  eggsOnAverage,
  eggsForConfidence,
  formatPercent,
  IV_STATS,
  IV_INHERIT_CHANCE,
  MAX_PASSIVES,
  type Ivs,
  type IvStat,
} from '../lib/breedingOdds'

const IV_LABEL: Record<IvStat, string> = { hp: 'PV', shot: 'Attaque', defense: 'Défense' }
const NO_IVS: Ivs = { hp: 0, shot: 0, defense: 0 }

interface ParentState {
  passives: string[]
  iv: Ivs
}
const emptyParent = (): ParentState => ({ passives: [], iv: { ...NO_IVS } })

/** Probabilités par œuf pour une paire de parents : passifs voulus et IVs (modèle PalCalc). */
export function BreedOddsPanel({ p1, p2 }: { p1: Pal; p2: Pal }) {
  const [a, setA] = useState<ParentState>(emptyParent)
  const [b, setB] = useState<ParentState>(emptyParent)
  // Les passifs/IVs saisis ne valent que pour l'espèce choisie
  useEffect(() => setA(emptyParent()), [p1.key])
  useEffect(() => setB(emptyParent()), [p2.key])

  return (
    <div className="card mt-4 p-5">
      <div className="mb-1 flex items-center gap-2">
        <Dices size={17} className="text-[var(--color-brand)]" />
        <h2 className="hud-h text-sm">Probabilités par œuf</h2>
      </div>
      <p className="mb-4 text-xs text-[var(--color-faint)]">
        Indique les passifs et les IVs de tes deux parents (ou choisis-les dans ta save) pour connaître tes chances
        d'obtenir l'enfant voulu, et le nombre d'œufs à prévoir.
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <ParentSetup label="Parent 1" pal={p1} state={a} onChange={setA} />
        <ParentSetup label="Parent 2" pal={p2} state={b} onChange={setB} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <PassiveOdds a={a.passives} b={b.passives} />
        <IvOddsBox a={a.iv} b={b.iv} />
      </div>

      <details className="group mt-4 text-xs text-[var(--color-faint)]">
        <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold hover:text-[var(--color-muted)]">
          <ChevronDown size={14} className="transition-transform group-open:rotate-180" />
          Comment c'est calculé ?
        </summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-relaxed">
          <li>
            Passifs : le jeu réunit les passifs des deux parents (sans doublon), en tire 1 à 4 au hasard (40 / 30 / 20 / 10 %),
            puis ajoute 0 à 3 passifs aléatoires (40 / 30 / 20 / 10 %), dans la limite de 4. Le gâteau spécial tire
            directement 4 passifs chez les parents et complète au hasard.
          </li>
          <li>
            IVs : chaque stat a une chance de venir d'un parent (PV {formatPercent(IV_INHERIT_CHANCE.hp)}, attaque et défense{' '}
            {formatPercent(IV_INHERIT_CHANCE.shot)}) ; le parent est alors tiré à pile ou face. Sinon la valeur est aléatoire
            entre 0 et 100.
          </li>
          <li>
            Modèle repris de PalCalc (mécaniques vérifiées sur Palworld 1.0.5). Non pris en compte : œufs mutés, gâteaux à bonus
            d'IV, et les rares ajouts aléatoires qui échouent ou tombent sur un passif voulu.
          </li>
        </ul>
      </details>
    </div>
  )
}

function ParentSetup({
  label,
  pal,
  state,
  onChange,
}: {
  label: string
  pal: Pal
  state: ParentState
  onChange: (s: ParentState) => void
}) {
  const { importedSave, selectedPlayerUid } = useStore()
  const owned = useMemo(
    () =>
      palsOfPlayer(importedSave, selectedPlayerUid)
        .filter((p) => p.palKey === pal.key)
        .sort((x, y) => y.iv.hp + y.iv.shot + y.iv.defense - (x.iv.hp + x.iv.shot + x.iv.defense))
        .slice(0, 60),
    [importedSave, selectedPlayerUid, pal.key],
  )

  return (
    <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold">
          {label} <span className="font-normal text-[var(--color-muted)]">· {pal.name}</span>
        </div>
        {owned.length > 0 && (
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <Gamepad2 size={13} />
            <select
              className="input w-auto py-1 text-xs"
              value=""
              onChange={(e) => {
                const p = owned[Number(e.target.value)]
                if (p) onChange({ passives: [...p.passives].slice(0, MAX_PASSIVES), iv: { hp: p.iv.hp, shot: p.iv.shot, defense: p.iv.defense } })
              }}
            >
              <option value="">Depuis ma save ({owned.length})</option>
              {owned.map((p, i) => (
                <option key={p.instanceId ?? i} value={i}>
                  {(p.nickname ? `${p.nickname} · ` : '') +
                    `Niv. ${p.level}${p.gender === 'male' ? ' ♂' : p.gender === 'female' ? ' ♀' : ''} · IV ${p.iv.hp}/${p.iv.shot}/${p.iv.defense} · ${p.passives.length} passif${p.passives.length > 1 ? 's' : ''}`}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Passifs</div>
      <PassivePicker value={state.passives} onChange={(passives) => onChange({ ...state, passives })} max={MAX_PASSIVES} />

      <div className="mb-1 mt-3 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">IVs</div>
      <div className="grid grid-cols-3 gap-2">
        {IV_STATS.map((s) => (
          <label key={s} className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <span className="w-12 shrink-0">{IV_LABEL[s]}</span>
            <input
              type="number"
              min={0}
              max={100}
              className="input w-full px-2 py-1 text-sm tabular-nums"
              value={state.iv[s]}
              onChange={(e) => {
                const v = Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0)))
                onChange({ ...state, iv: { ...state.iv, [s]: v } })
              }}
            />
          </label>
        ))}
      </div>
    </div>
  )
}

function ResultLine({ p, what }: { p: number; what: string }) {
  if (p <= 0) {
    return <div className="mt-2 text-sm font-semibold text-[var(--color-bad)]">Impossible avec ces réglages.</div>
  }
  const avg = eggsOnAverage(p)
  const sure = eggsForConfidence(p, 0.9)
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-extrabold text-[var(--color-brand)] tabular-nums">{formatPercent(p)}</span>
        <span className="text-sm text-[var(--color-muted)]">par œuf {what}</span>
      </div>
      {p < 1 && (
        <div className="text-xs text-[var(--color-faint)]">
          ≈ 1 œuf sur {avg < 10 ? avg.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : Math.round(avg).toLocaleString('fr-FR')} ·{' '}
          {sure.toLocaleString('fr-FR')} œuf{sure > 1 ? 's' : ''} pour 90 % de chances
        </div>
      )}
    </div>
  )
}

function PassiveOdds({ a, b }: { a: string[]; b: string[] }) {
  const union = useMemo(() => [...new Set([...a, ...b])], [a, b])
  // Par défaut, tous les passifs des parents sont « voulus » ; on peut en décocher.
  const [unwanted, setUnwanted] = useState<Set<string>>(new Set())
  const [maxExtra, setMaxExtra] = useState(0)
  const [cake, setCake] = useState(false)
  const desired = union.filter((k) => !unwanted.has(k))
  const tooMany = desired.length > MAX_PASSIVES
  const extraMax = Math.max(0, MAX_PASSIVES - desired.length)
  const extra = Math.min(maxExtra, extraMax)
  const p = tooMany ? 0 : passiveOdds({ pool: union.length, desired: desired.length, maxExtra: extra, cake })

  const toggle = (k: string) =>
    setUnwanted((prev) => {
      const next = new Set(prev)
      next.has(k) ? next.delete(k) : next.add(k)
      return next
    })

  return (
    <div className="rounded border border-[var(--color-border-soft)] p-3">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Passifs voulus sur l'enfant</div>
      {union.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">Ajoute les passifs des parents pour calculer tes chances.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {union.map((k) => {
              const on = !unwanted.has(k)
              return (
                <button
                  key={k}
                  onClick={() => toggle(k)}
                  className={`rounded transition-opacity ${on ? '' : 'opacity-40 line-through'}`}
                  title={on ? 'Voulu — cliquer pour l\'ignorer' : 'Ignoré — cliquer pour le vouloir'}
                >
                  <PassiveChip passiveKey={k} />
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
            <label className="flex items-center gap-2 text-[var(--color-muted)]">
              Autres passifs acceptés
              <select className="input w-auto py-1" value={extra} onChange={(e) => setMaxExtra(Number(e.target.value))}>
                {Array.from({ length: extraMax + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? 'aucun' : `jusqu'à ${i}`}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-[var(--color-muted)]" title="Gâteau spécial : 4 passifs tirés chez les parents">
              <input type="checkbox" checked={cake} onChange={(e) => setCake(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
              <Cake size={14} /> Gâteau spécial
            </label>
          </div>
          {tooMany ? (
            <div className="mt-2 text-sm text-[var(--color-warn)]">
              {MAX_PASSIVES} passifs voulus au maximum : clique sur un passif pour l'ignorer.
            </div>
          ) : (
            <ResultLine p={p} what={desired.length ? `avec ${desired.length === 1 ? 'ce passif' : `ces ${desired.length} passifs`}` : ''} />
          )}
          {cake && !tooMany && desired.length + extra < MAX_PASSIVES && (
            <div className="mt-1 text-xs text-[var(--color-faint)]">
              Le gâteau spécial remplit toujours les {MAX_PASSIVES} emplacements : accepte des passifs en plus.
            </div>
          )}
        </>
      )}
    </div>
  )
}

function IvOddsBox({ a, b }: { a: Ivs; b: Ivs }) {
  const filled = IV_STATS.some((s) => a[s] > 0 || b[s] > 0)
  const odds = useMemo(() => ivOdds(a, b), [a, b])
  return (
    <div className="rounded border border-[var(--color-border-soft)] p-3">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">
        IVs : garder le meilleur des parents
      </div>
      {!filled ? (
        <p className="text-sm text-[var(--color-muted)]">Renseigne les IVs des parents pour calculer tes chances.</p>
      ) : (
        <>
          <div className="space-y-1">
            {IV_STATS.map((s) => (
              <div key={s} className="flex items-center gap-2 rounded bg-[var(--color-bg-soft)] px-2.5 py-1.5 text-sm">
                <span className="w-16 shrink-0 text-[var(--color-muted)]">{IV_LABEL[s]}</span>
                <span className="flex-1 text-xs text-[var(--color-faint)]">
                  {a[s]} / {b[s]} → au moins <b className="text-[var(--color-ink)]">{odds.best[s]}</b>
                </span>
                <span className="font-bold tabular-nums">{formatPercent(odds.perStat[s])}</span>
              </div>
            ))}
          </div>
          <ResultLine p={odds.all} what="avec les 3 stats au niveau du meilleur parent" />
        </>
      )}
    </div>
  )
}
