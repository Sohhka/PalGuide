import { useEffect, useMemo, useState } from 'react'
import {
  X, Loader2, AlertTriangle, Check, ShieldAlert, Search, Package, Boxes,
  Save, Trash2, Plus, ChevronLeft, MapPin,
} from 'lucide-react'
import { loadItemsCatalog, type ItemCatalogEntry } from '../data'
import { formatNumber } from '../lib/pal-helpers'

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n || 0)))
const stripDia = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const CAT_LABEL: Record<WorldChest['cat'], string> = {
  storage: 'Coffres & rangements',
  guild: 'Coffres de guilde',
  production: 'Machines & production',
  world: 'Butin du monde',
}
const CAT_ORDER: WorldChest['cat'][] = ['storage', 'guild', 'production', 'world']

/** Nom lisible d'un rangement à partir de son identifiant de modèle. */
const NICE_NAME: Record<string, string> = {
  ItemChest: 'Coffre en bois', ItemChest_02: 'Coffre en acier', ItemChest_03: 'Coffre réfrigéré',
  ItemChest_04: 'Grand coffre', Container01_Iron: 'Conteneur en fer', GuildChest: 'Coffre de guilde',
  PalFoodBox: 'Gamelle à Pals', CoolerPalFoodBox: 'Gamelle réfrigérée', PalMedicineBox: 'Boîte à médicaments',
  Refrigerator: 'Réfrigérateur', CoolerBox: 'Glacière', DimensionPalStorage: 'Stockage dimensionnel',
  Tansu: 'Commode', TreasureBox: 'Coffre au trésor',
}
const niceName = (c: WorldChest) => NICE_NAME[c.name] || c.name || c.model || 'Rangement'

interface Row { key: string; slotIndex: number | null; id: string; count: number; dyn: boolean }
let seq = 0

export function WorldChestsModal({ levelPath, onClose }: { levelPath: string; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [chests, setChests] = useState<WorldChest[]>([])
  const [catalog, setCatalog] = useState<ItemCatalogEntry[]>([])
  const byId = useMemo(() => new Map(catalog.map((e) => [e.id, e])), [catalog])

  const [cat, setCat] = useState<WorldChest['cat']>('storage')
  const [guild, setGuild] = useState<number | 'all'>('all')
  const [q, setQ] = useState('')
  const [openChest, setOpenChest] = useState<WorldChest | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true); setLoadErr(null)
      try {
        const [cats, res] = await Promise.all([loadItemsCatalog(), window.electronAPI!.listChests(levelPath)])
        if (!alive) return
        setCatalog(cats)
        if (res.error || !res.data) {
          const MSG: Record<string, string> = {
            PYTHON_MISSING: 'Python est introuvable.',
            FILE_BUSY: 'Le fichier est verrouillé. Ferme Palworld avant de continuer.',
            FILE_MISSING: 'Fichier de sauvegarde introuvable.',
            ERROR: 'Lecture des coffres impossible.',
          }
          setLoadErr((MSG[res.error ?? 'ERROR'] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : ''))
        } else {
          setChests(res.data.chests)
        }
      } catch (e) {
        if (alive) setLoadErr(String((e as Error).message))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [levelPath])

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const x of chests) c[x.cat] = (c[x.cat] ?? 0) + 1
    return c
  }, [chests])

  const guildOptions = useMemo(() => {
    const set = new Map<number, string>()
    for (const x of chests) if (x.guild) set.set(x.guild, x.guildName || `Guilde ${x.guild}`)
    return [...set.entries()].sort((a, b) => a[0] - b[0])
  }, [chests])

  const itemName = (id: string) => byId.get(id)?.name ?? id

  const filtered = useMemo(() => {
    const qq = stripDia(q.trim())
    let list = chests.filter((x) => x.cat === cat)
    if (guild !== 'all') list = list.filter((x) => x.guild === guild)
    if (qq) {
      list = list.filter((x) =>
        stripDia(niceName(x)).includes(qq) ||
        (x.guildName && stripDia(x.guildName).includes(qq)) ||
        x.items.some((it) => stripDia(itemName(it.id)).includes(qq) || it.id.toLowerCase().includes(qq)),
      )
    }
    return [...list].sort((a, b) => b.used - a.used).slice(0, 400)
  }, [chests, cat, guild, q, byId])

  const patchChest = (containerId: string, rows: Row[]) => {
    setChests((cs) => cs.map((c) => c.containerId === containerId
      ? {
          ...c,
          items: rows.filter((r) => r.slotIndex != null).map((r) => ({ slotIndex: r.slotIndex!, id: r.id, count: r.count, dyn: r.dyn })),
          used: rows.length,
        }
      : c))
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="card flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden p-0" onClick={(e) => e.stopPropagation()}>
        {/* En-tête */}
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          {openChest && (
            <button className="btn-icon" onClick={() => setOpenChest(null)} aria-label="Retour"><ChevronLeft size={18} /></button>
          )}
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--color-surface-2)] text-[var(--color-brand)]"><Boxes size={22} /></span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-extrabold text-[var(--color-brand)]">
              {openChest ? niceName(openChest) : 'Coffres du monde'}
            </div>
            <div className="truncate text-xs text-[var(--color-faint)]">
              {openChest
                ? `${openChest.guildName || (openChest.guild ? `Guilde ${openChest.guild}` : 'Sans guilde')}${openChest.base ? ` · base ${openChest.base}` : ''} · ${openChest.used}/${openChest.slotNum} emplacements`
                : loading ? 'Lecture de la carte…' : `${chests.length} rangements trouvés dans le monde`}
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        </div>

        {openChest ? (
          <ChestEditor
            key={openChest.containerId}
            chest={openChest}
            levelPath={levelPath}
            catalog={catalog}
            byId={byId}
            onSaved={(rows) => patchChest(openChest.containerId, rows)}
          />
        ) : (
          <>
            {/* Filtres */}
            <div className="space-y-2 border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3">
              <div className="flex flex-wrap gap-1.5">
                {CAT_ORDER.filter((c) => counts[c]).map((c) => (
                  <button key={c} onClick={() => setCat(c)}
                    className={`chip border ${cat === c ? 'border-transparent bg-[var(--color-brand)] text-[#04222c]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)]'}`}>
                    {CAT_LABEL[c]} <span className="opacity-70">{counts[c]}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-0 flex-1">
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-faint)]" />
                  <input className="input pl-9" placeholder="Filtrer par coffre, guilde ou objet contenu…" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                {guildOptions.length > 1 && (
                  <select className="input w-auto" value={String(guild)} onChange={(e) => setGuild(e.target.value === 'all' ? 'all' : +e.target.value)}>
                    <option value="all">Toutes les guildes</option>
                    {guildOptions.map(([i, n]) => <option key={i} value={i}>{n}</option>)}
                  </select>
                )}
              </div>
            </div>

            {/* Liste */}
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {loading ? (
                <div className="grid place-items-center gap-2 py-16 text-[var(--color-muted)]">
                  <Loader2 className="animate-spin" />
                  <span className="text-xs">Analyse de la carte (peut prendre un instant)…</span>
                </div>
              ) : loadErr ? (
                <div className="flex gap-2 p-3 text-sm text-[var(--color-bad)]">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap">{loadErr}</span>
                </div>
              ) : filtered.length === 0 ? (
                <div className="py-12 text-center text-sm text-[var(--color-muted)]">Aucun rangement ne correspond.</div>
              ) : (
                <div className="space-y-1">
                  {filtered.map((c) => (
                    <button key={c.containerId} onClick={() => setOpenChest(c)}
                      className="flex w-full items-center gap-3 border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-2.5 py-2 text-left hover:border-[var(--color-brand)]">
                      <span className="grid h-8 w-8 shrink-0 place-items-center text-[var(--color-faint)]"><Package size={16} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-semibold">{niceName(c)}</span>
                          {c.cat === 'guild' && <span className="chip bg-[var(--color-accent)] text-[9px] text-[#04222c]">guilde</span>}
                        </div>
                        <div className="truncate text-[11px] text-[var(--color-faint)]">
                          {c.guildName || (c.guild ? `Guilde ${c.guild}` : 'Sans guilde')}
                          {c.base ? ` · base ${c.base}` : ''}
                          {c.x != null && <> · <MapPin size={9} className="inline" /> {Math.round(c.x / 1000)}, {Math.round(c.y! / 1000)}</>}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-sm font-bold tabular-nums text-[var(--color-brand)]">{c.used}<span className="text-[10px] font-normal text-[var(--color-faint)]">/{c.slotNum}</span></div>
                        <div className="max-w-[13rem] truncate text-[10px] text-[var(--color-faint)]">
                          {c.items.slice(0, 3).map((it) => itemName(it.id)).join(', ') || 'vide'}
                        </div>
                      </div>
                    </button>
                  ))}
                  {filtered.length >= 400 && (
                    <div className="py-2 text-center text-[11px] text-[var(--color-faint)]">400 premiers affichés — affine le filtre.</div>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3">
              <div className="flex gap-2 rounded border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-2 text-[11px] text-[var(--color-muted)]">
                <ShieldAlert size={14} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
                <span>
                  Modifie le contenu de <strong>n'importe quel coffre</strong>, même appartenant à une autre guilde — l'édition se fait directement dans la sauvegarde, sans passer par les règles du jeu. Ferme Palworld avant d'enregistrer ; un backup est créé automatiquement.
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

/** Éditeur du contenu d'un conteneur : réutilise les opérations d'inventaire existantes. */
function ChestEditor({
  chest, levelPath, catalog, byId, onSaved,
}: {
  chest: WorldChest
  levelPath: string
  catalog: ItemCatalogEntry[]
  byId: Map<string, ItemCatalogEntry>
  onSaved: (rows: Row[]) => void
}) {
  const initial = useMemo<Row[]>(
    () => chest.items.map((s) => ({ key: `o${s.slotIndex}`, slotIndex: s.slotIndex, id: s.id, count: s.count, dyn: s.dyn })),
    [chest],
  )
  const [rows, setRows] = useState<Row[]>(initial)
  const [original, setOriginal] = useState<Row[]>(() => initial.map((r) => ({ ...r })))
  const [adding, setAdding] = useState(false)
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ ok: true; backupPath?: string; skipped?: number } | { ok: false; msg: string } | null>(null)

  const used = rows.length
  const free = Math.max(0, chest.slotNum - used)

  const ops = useMemo(() => {
    const out: InventoryOp[] = []
    const cur = new Map(rows.filter((r) => r.slotIndex != null).map((r) => [r.slotIndex!, r]))
    for (const o of original) {
      const c = cur.get(o.slotIndex!)
      if (!c) out.push({ containerId: chest.containerId, action: 'remove', slotIndex: o.slotIndex! })
      else if (c.count !== o.count) out.push({ containerId: chest.containerId, action: 'count', slotIndex: o.slotIndex!, count: clamp(c.count, 1, 9999999) })
    }
    for (const r of rows) {
      if (r.slotIndex == null) {
        const info = byId.get(r.id)?.dyn
        out.push({
          containerId: chest.containerId, action: 'add', staticId: r.id,
          count: info ? 1 : clamp(r.count, 1, 9999999),
          ...(info ? { dynType: info.t, durability: info.d } : {}),
        })
      }
    }
    return out
  }, [rows, original, chest.containerId, byId])

  const filtered = useMemo(() => {
    const qq = stripDia(q.trim())
    let list = catalog
    if (qq) list = list.filter((e) => stripDia(e.name).includes(qq) || (e.nameEn && stripDia(e.nameEn).includes(qq)) || e.id.toLowerCase().includes(qq))
    return list.slice(0, 80)
  }, [catalog, q])

  const save = async () => {
    if (!window.electronAPI?.editSave || !ops.length) return
    setSaving(true); setResult(null)
    try {
      const res = await window.electronAPI.editSave({ levelPath, edits: { inventory: ops } })
      if (res.error) {
        const MSG: Record<string, string> = {
          PYTHON_MISSING: 'Python est introuvable.',
          FILE_BUSY: 'Le fichier est verrouillé. Ferme Palworld avant d\'enregistrer.',
          VERIFY_FAILED: 'La vérification a échoué : rien n\'a été écrit. Ta save d\'origine est intacte.',
          ERROR: 'Erreur lors de l\'écriture.',
        }
        setResult({ ok: false, msg: (MSG[res.error] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : '') })
        return
      }
      const inv = res.result?.applied?.find((a) => a.kind === 'inventory') as
        | { changes?: Array<{ action?: string; result?: string; slotIndex?: number }> }
        | undefined
      const changes = inv?.changes ?? []
      const skipped = changes.filter((c) => c.result === 'container_full').length
      // Les ajouts réussis occupent maintenant un emplacement réel : on l'assigne aux
      // lignes concernées (dans l'ordre d'envoi), sinon un 2e enregistrement les
      // rajouterait en double.
      const addedSlots = changes.filter((c) => c.action === 'add' && c.result == null && c.slotIndex != null)
        .map((c) => c.slotIndex!)
      let k = 0
      const settled = rows.map((r) => (r.slotIndex == null && k < addedSlots.length ? { ...r, slotIndex: addedSlots[k++] } : r))
        .filter((r) => r.slotIndex != null) // les ajouts refusés (coffre plein) disparaissent
      setRows(settled)
      setOriginal(settled.map((r) => ({ ...r })))
      setResult({ ok: true, backupPath: res.backupPath, skipped })
      onSaved(settled)
    } catch (e) {
      setResult({ ok: false, msg: String((e as Error).message) })
    } finally { setSaving(false) }
  }

  const name = (id: string) => byId.get(id)?.name ?? id
  const icon = (id: string) => byId.get(id)?.icon ?? null

  return (
    <>
      <div className="flex items-center gap-2 border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3">
        <span className="text-xs text-[var(--color-faint)]">{used}/{chest.slotNum} · {free} libre{free > 1 ? 's' : ''}</span>
        <div className="flex-1" />
        <button className="btn" onClick={() => setAdding((a) => !a)} disabled={free <= 0}>
          <Plus size={15} /> Ajouter un objet
        </button>
      </div>

      {(chest.cat === 'production' || chest.cat === 'world') && (
        <div className="flex gap-2 border-b border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-warn)_10%,transparent)] px-3 py-2 text-[11px] text-[var(--color-warn)]">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" />
          <span>
            {chest.cat === 'production'
              ? 'Ce n\'est pas un coffre mais une machine (fourneau, incubateur, ferme…) : son contenu est géré par le jeu. Une modification peut être écrasée ou perturber sa production.'
              : 'Conteneur du monde (butin) : son contenu est régénéré par le jeu, une modification n\'est probablement pas durable.'}
          </span>
        </div>
      )}

      {adding && (
        <div className="border-b border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3">
          <div className="relative mb-2">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-faint)]" />
            <input autoFocus className="input pl-9" placeholder="Rechercher parmi tous les objets…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="max-h-48 space-y-0.5 overflow-y-auto">
            {filtered.map((e) => (
              <button key={e.id}
                onClick={() => { setRows((rs) => [{ key: `n${seq++}`, slotIndex: null, id: e.id, count: 1, dyn: !!e.dyn }, ...rs]); setAdding(false); setQ('') }}
                className="flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-left hover:bg-[var(--color-surface-2)]">
                <ChestItemIcon icon={e.icon} />
                <span className="min-w-0 flex-1 truncate text-sm">{e.name}</span>
                <span className="chip text-[10px] text-[var(--color-faint)]">{e.cat || 'Objet'}</span>
              </button>
            ))}
            {filtered.length === 0 && <div className="py-4 text-center text-xs text-[var(--color-faint)]">Aucun objet.</div>}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {rows.length === 0 ? (
          <div className="py-12 text-center text-sm text-[var(--color-muted)]">Ce coffre est vide. Utilise « Ajouter un objet ».</div>
        ) : (
          <div className="space-y-1">
            {rows.map((r) => (
              <div key={r.key} className="flex items-center gap-2.5 border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-2.5 py-1.5">
                <ChestItemIcon icon={icon(r.id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold">{name(r.id)}</span>
                    {r.slotIndex == null && <span className="chip bg-[var(--color-brand)] text-[9px] text-[#04222c]">nouveau</span>}
                    {r.dyn && <span className="chip text-[9px] text-[var(--color-warn)]" title="Équipement à données propres">équipement</span>}
                  </div>
                  <span className="text-[10px] text-[var(--color-faint)]">{byId.get(r.id)?.cat || r.id}</span>
                </div>
                <input type="number" min={1} max={9999999} value={r.dyn ? 1 : r.count} disabled={r.dyn}
                  title={r.dyn ? 'L\'équipement ne s\'empile pas' : undefined}
                  onChange={(ev) => setRows((rs) => rs.map((x) => (x.key === r.key ? { ...x, count: clamp(+ev.target.value, 1, 9999999) } : x)))}
                  className="input w-24 py-1 text-center tabular-nums disabled:opacity-40" />
                <button className="btn-icon text-[var(--color-faint)] hover:text-[var(--color-bad)]" title="Retirer"
                  onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}>
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3">
        {result?.ok === true && (
          <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-good)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-good)_10%,transparent)] p-2 text-sm text-[var(--color-good)]">
            <Check size={16} className="mt-0.5 shrink-0" />
            <div>
              <strong>Enregistré dans la save.</strong>
              {!!result.skipped && <span className="mt-0.5 block text-xs text-[var(--color-warn)]">{result.skipped} objet(s) non ajouté(s) : coffre plein.</span>}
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
            {ops.length ? `${ops.length} changement${ops.length > 1 ? 's' : ''}` : `${formatNumber(rows.reduce((s, r) => s + r.count, 0))} objets`}
          </span>
          <button className="btn btn-brand" onClick={save} disabled={!ops.length || saving}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </>
  )
}

function ChestItemIcon({ icon }: { icon: string | null }) {
  const [err, setErr] = useState(false)
  if (!icon || err) return <span className="grid h-8 w-8 shrink-0 place-items-center text-[var(--color-faint)]"><Package size={16} /></span>
  return <img src={icon} width={32} height={32} alt="" className="shrink-0" loading="lazy" onError={() => setErr(true)} />
}
