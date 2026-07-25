import { useEffect, useMemo, useState } from 'react'
import { X, Loader2, AlertTriangle, Check, ShieldAlert, Search, Save, Sliders, RotateCcw, Unlock } from 'lucide-react'
import WORLD_OPTIONS from '../data/world-options.json'

type OptType = 'FloatProperty' | 'IntProperty' | 'BoolProperty' | 'EnumProperty' | 'StrProperty' | 'NameProperty' | string
type Risk = 'none' | 'low' | 'medium' | 'high'

interface OptMeta {
  k: string; t: OptType; l: string; g: string; r: Risk; e: boolean
  h?: string; min?: number; max?: number; hmin?: number; hmax?: number; st?: number
  rn?: string; ev?: string[]
}

const META = WORLD_OPTIONS as OptMeta[]
const METAS = new Map(META.map((m) => [m.k, m]))

const GROUP_LABEL: Record<string, string> = {
  general: 'Général', xp: 'Expérience', combat: 'Combat', survie: 'Survie', pals: 'Pals',
  base: 'Base', objets: 'Objets & récolte', monde: 'Monde', guilde: 'Guilde',
  multijoueur: 'Multijoueur', avance: 'Avancé',
}
const GROUP_ORDER = ['general', 'xp', 'pals', 'combat', 'survie', 'objets', 'base', 'monde', 'guilde', 'multijoueur', 'avance']

const RISK_COLOR: Record<Risk, string> = {
  none: 'var(--color-faint)', low: 'var(--color-good)', medium: 'var(--color-warn)', high: 'var(--color-bad)',
}

const stripDia = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
/** Borne une saisie numérique (les attributs min/max HTML n'empêchent pas la frappe). */
const clampNum = (n: number, lo: number, hi: number, isInt: boolean) => {
  const c = Math.min(hi, Math.max(lo, n))
  return isInt ? Math.round(c) : c
}
/** Nom court d'une valeur d'énumération (EPalXxx::Valeur -> Valeur). */
const enumShort = (v: string) => String(v).split('::').pop() ?? String(v)

type Val = number | boolean | string
type Settings = Record<string, { type: OptType; value: Val | null; complex?: boolean }>

export function WorldOptionsModal({ levelPath, onClose }: { levelPath: string; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [initial, setInitial] = useState<Settings>({})
  const [values, setValues] = useState<Record<string, Val>>({})
  const [group, setGroup] = useState<string>('general')
  const [q, setQ] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ ok: true; backupPath?: string } | { ok: false; msg: string } | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true); setLoadErr(null)
      try {
        const res = await window.electronAPI!.worldOption(levelPath)
        if (!alive) return
        if (res.error || !res.data?.settings) {
          const MSG: Record<string, string> = {
            PYTHON_MISSING: 'Python est introuvable.',
            OPTION_MISSING: 'Le fichier WorldOption.sav est introuvable à côté de ton Level.sav.',
            ERROR: 'Lecture des réglages impossible.',
          }
          setLoadErr((MSG[res.error ?? 'ERROR'] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : ''))
        } else {
          const st = res.data.settings as Settings
          setInitial(st)
          const v: Record<string, Val> = {}
          for (const [k, s] of Object.entries(st)) if (!s.complex && s.value != null) v[k] = s.value
          setValues(v)
        }
      } catch (e) {
        if (alive) setLoadErr(String((e as Error).message))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [levelPath])

  /** Réglages présents dans la save ET documentés ET éditables. */
  const usable = useMemo(
    () => Object.keys(initial)
      .map((k) => METAS.get(k))
      .filter((m): m is OptMeta => !!m && m.e && !initial[m.k]?.complex),
    [initial],
  )

  const groups = useMemo(() => {
    const set = new Set(usable.map((m) => m.g))
    return GROUP_ORDER.filter((g) => set.has(g))
  }, [usable])

  const shown = useMemo(() => {
    const qq = stripDia(q.trim())
    if (qq) return usable.filter((m) => stripDia(m.l).includes(qq) || m.k.toLowerCase().includes(qq))
    return usable.filter((m) => m.g === group)
  }, [usable, group, q])

  const changed = useMemo(
    () => Object.keys(values).filter((k) => {
      const orig = initial[k]?.value
      if (orig == null) return false
      const cur = values[k]
      return typeof cur === 'number' && typeof orig === 'number' ? Math.abs(cur - orig) > 1e-9 : cur !== orig
    }),
    [values, initial],
  )

  /** Réglages modifiés qui dépassent la limite officielle du jeu. */
  const exceeding = useMemo(
    () => changed.filter((k) => {
      const m = METAS.get(k); const v = values[k]
      if (!m || typeof v !== 'number') return false
      return (m.max != null && v > m.max) || (m.min != null && v < m.min)
    }),
    [changed, values],
  )
  // L'avertissement « sensible » se déclenche dès qu'un réglage à risque est modifié,
  // même sans limite de jeu connue (certains réglages avancés n'en ont pas).
  const riskyChanged = useMemo(
    () => changed.filter((k) => { const r = METAS.get(k)?.r; return r === 'medium' || r === 'high' }),
    [changed],
  )

  const setVal = (k: string, v: Val) => setValues((s) => ({ ...s, [k]: v }))
  const resetOne = (k: string) => { const o = initial[k]?.value; if (o != null) setVal(k, o) }

  const save = async () => {
    if (!window.electronAPI?.editWorldOption || !changed.length) return
    setSaving(true); setResult(null)
    try {
      const payload: Record<string, Val> = {}
      for (const k of changed) {
        const m = METAS.get(k)!
        const v = values[k]
        if (m.t === 'EnumProperty') { payload[k] = enumShort(String(v)); continue }
        if (m.t === 'FloatProperty' || m.t === 'IntProperty') {
          // ultime garde-fou : jamais de NaN/Infinity ni de valeur hors plage étendue
          if (typeof v !== 'number' || !Number.isFinite(v)) continue
          const lo = m.hmin ?? m.min ?? 0
          const hi = m.hmax ?? m.max ?? Number.MAX_SAFE_INTEGER
          payload[k] = clampNum(v, lo, hi, m.t === 'IntProperty')
          continue
        }
        payload[k] = v
      }
      if (!Object.keys(payload).length) { setSaving(false); return }
      const res = await window.electronAPI.editWorldOption({ levelPath, settings: payload })
      if (res.error) {
        const MSG: Record<string, string> = {
          PYTHON_MISSING: 'Python est introuvable.',
          OPTION_MISSING: 'Le fichier WorldOption.sav est introuvable.',
          FILE_BUSY: 'Le fichier est verrouillé. Ferme Palworld avant d\'enregistrer.',
          VERIFY_FAILED: 'La vérification a échoué : rien n\'a été écrit. Tes réglages d\'origine sont intacts.',
          ERROR: 'Erreur lors de l\'écriture.',
        }
        setResult({ ok: false, msg: (MSG[res.error] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : '') })
        return
      }
      // les valeurs écrites deviennent la nouvelle référence
      setInitial((st) => {
        const next = { ...st }
        for (const k of changed) next[k] = { ...next[k], value: values[k] }
        return next
      })
      setResult({ ok: true, backupPath: res.backupPath })
    } catch (e) {
      setResult({ ok: false, msg: String((e as Error).message) })
    } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden p-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--color-surface-2)] text-[var(--color-brand)]"><Sliders size={20} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-extrabold text-[var(--color-brand)]">Réglages du monde</div>
            <div className="text-xs text-[var(--color-faint)]">
              {loading ? 'Lecture…' : `${usable.length} réglages modifiables${changed.length ? ` · ${changed.length} modifié${changed.length > 1 ? 's' : ''}` : ''}`}
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        </div>

        {loading ? (
          <div className="grid flex-1 place-items-center py-16 text-[var(--color-muted)]"><Loader2 className="animate-spin" /></div>
        ) : loadErr ? (
          <div className="flex gap-2 p-5 text-sm text-[var(--color-bad)]">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap">{loadErr}</span>
          </div>
        ) : (
          <>
            <div className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3">
              <div className="flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <button key={g} onClick={() => { setGroup(g); setQ('') }}
                    className={`chip border ${!q && group === g ? 'border-transparent bg-[var(--color-brand)] text-[#04222c]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]'}`}>
                    {GROUP_LABEL[g] ?? g}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-faint)]" />
                  <input className="input pl-9" placeholder="Rechercher un réglage…" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <label className={`flex cursor-pointer items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs ${unlocked ? 'border-[var(--color-warn)] bg-[color-mix(in_srgb,var(--color-warn)_12%,transparent)] text-[var(--color-warn)]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]'}`}>
                  <input type="checkbox" checked={unlocked} onChange={(e) => setUnlocked(e.target.checked)} />
                  <Unlock size={13} /> Dépasser les limites du jeu
                </label>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {shown.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--color-muted)]">Aucun réglage ne correspond.</div>
              ) : (
                <div className="space-y-1.5">
                  {shown.map((m) => (
                    <OptionRow key={m.k} meta={m} value={values[m.k]} original={initial[m.k]?.value ?? null}
                      unlocked={unlocked} onChange={(v) => setVal(m.k, v)} onReset={() => resetOne(m.k)} />
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              {!!riskyChanged.length && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-bad)_10%,transparent)] p-2 text-[11px] text-[var(--color-bad)]">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <div>
                    <strong>Réglages sensibles au-delà de la limite du jeu :</strong>
                    <ul className="ml-3.5 mt-0.5 list-disc">
                      {riskyChanged.map((k) => <li key={k}>{METAS.get(k)?.l} — {METAS.get(k)?.rn}</li>)}
                    </ul>
                  </div>
                </div>
              )}
              {!riskyChanged.length && !!exceeding.length && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-warn)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warn)_10%,transparent)] p-2 text-[11px] text-[var(--color-warn)]">
                  <Unlock size={14} className="mt-0.5 shrink-0" />
                  <span>{exceeding.length} réglage{exceeding.length > 1 ? 's dépassent' : ' dépasse'} la limite de l'interface du jeu. Le fichier l'accepte ; <strong>vérifie en jeu</strong> que l'effet est bien pris en compte.</span>
                </div>
              )}
              <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-warn)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warn)_10%,transparent)] p-2 text-[11px] text-[var(--color-warn)]">
                <ShieldAlert size={14} className="mt-0.5 shrink-0" />
                <span><strong>Ferme Palworld</strong> avant d'enregistrer. Backup automatique de <code>WorldOption.sav</code> et vérification après écriture.</span>
              </div>

              {result?.ok === true && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-good)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-good)_10%,transparent)] p-2 text-sm text-[var(--color-good)]">
                  <Check size={16} className="mt-0.5 shrink-0" />
                  <div><strong>Réglages enregistrés.</strong>
                    {result.backupPath && <span className="mt-0.5 block break-all text-xs opacity-80">Backup : {result.backupPath}</span>}
                  </div>
                </div>
              )}
              {result?.ok === false && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-bad)_10%,transparent)] p-2 text-sm text-[var(--color-bad)]">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap break-words">{result.msg}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[var(--color-faint)]">
                  {changed.length ? `${changed.length} réglage${changed.length > 1 ? 's' : ''} modifié${changed.length > 1 ? 's' : ''}` : 'Aucune modification'}
                </span>
                <div className="flex gap-2">
                  <button className="btn" onClick={onClose}>Fermer</button>
                  <button className="btn btn-brand" onClick={save} disabled={!changed.length || saving}>
                    {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                    {saving ? 'Enregistrement…' : 'Enregistrer'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function OptionRow({
  meta, value, original, unlocked, onChange, onReset,
}: {
  meta: OptMeta; value: Val | undefined; original: Val | null; unlocked: boolean
  onChange: (v: Val) => void; onReset: () => void
}) {
  const dirty = original != null && value != null &&
    (typeof value === 'number' && typeof original === 'number' ? Math.abs(value - original) > 1e-9 : value !== original)

  const isNum = meta.t === 'FloatProperty' || meta.t === 'IntProperty'
  const isInt = meta.t === 'IntProperty'
  const lo = unlocked ? (meta.hmin ?? meta.min ?? 0) : (meta.min ?? meta.hmin ?? 0)
  const hi = unlocked ? (meta.hmax ?? meta.max ?? 100) : (meta.max ?? meta.hmax ?? 100)
  const step = isInt ? 1 : (meta.st ?? 0.1)
  const num = typeof value === 'number' ? value : 0
  const beyond = isNum && ((meta.max != null && num > meta.max) || (meta.min != null && num < meta.min))

  return (
    <div className={`border bg-[var(--color-surface)] px-3 py-2 ${dirty ? 'border-[var(--color-brand)]' : 'border-[var(--color-border-soft)]'}`}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold">{meta.l}</span>
            {(meta.r === 'medium' || meta.r === 'high') && (
              <span className="chip text-[9px]" style={{ color: RISK_COLOR[meta.r], borderColor: RISK_COLOR[meta.r] + '55' }}>sensible</span>
            )}
            {beyond && <span className="chip bg-[var(--color-warn)] text-[9px] text-[#04222c]">hors limite</span>}
          </div>
          {meta.h && <div className="truncate text-[11px] text-[var(--color-faint)]">{meta.h}</div>}
        </div>

        {meta.t === 'BoolProperty' ? (
          <button onClick={() => onChange(!value)}
            className={`chip border ${value ? 'border-transparent bg-[var(--color-brand)] text-[#04222c]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]'}`}>
            {value ? 'Activé' : 'Désactivé'}
          </button>
        ) : meta.t === 'EnumProperty' ? (
          <select className="input w-auto max-w-[13rem] py-1" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
            {(meta.ev ?? [String(value ?? '')]).map((v) => <option key={v} value={v}>{enumShort(v)}</option>)}
          </select>
        ) : isNum ? (
          <div className="flex shrink-0 items-center gap-2">
            <input type="range" min={lo} max={hi} step={step} value={num}
              onChange={(e) => onChange(clampNum(+e.target.value, lo, hi, isInt))}
              className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-[var(--color-surface-3)] sm:w-40"
              style={{ accentColor: beyond ? 'var(--color-warn)' : 'var(--color-brand)' }} />
            {/* la saisie libre est bornée : les attributs min/max HTML ne bloquent rien */}
            <input type="number" min={lo} max={hi} step={step} value={num}
              onChange={(e) => {
                const n = Number(e.target.value)
                if (!Number.isFinite(n)) return
                onChange(clampNum(n, lo, hi, isInt))
              }}
              className="input w-24 py-1 text-center tabular-nums" />
          </div>
        ) : (
          <input className="input w-48 py-1" value={String(value ?? '')} onChange={(e) => onChange(e.target.value)} />
        )}

        <button className={`btn-icon ${dirty ? 'text-[var(--color-faint)] hover:text-[var(--color-brand)]' : 'invisible'}`}
          title="Rétablir la valeur d'origine" onClick={onReset}>
          <RotateCcw size={14} />
        </button>
      </div>
    </div>
  )
}
