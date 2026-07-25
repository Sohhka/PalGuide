import { useEffect, useState } from 'react'
import { X, Loader2, AlertTriangle, Check, ShieldAlert, Pencil, Info } from 'lucide-react'

const MAX_LEN = 40

/** Renomme la partie (WorldName de LevelMeta.sav) — le nom affiché par le jeu. */
export function RenameWorldModal({ levelPath, onClose }: { levelPath: string; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [meta, setMeta] = useState<WorldMetaResult['meta'] | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ ok: true; backupPath?: string } | { ok: false; msg: string } | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true); setLoadErr(null)
      try {
        const res = await window.electronAPI!.worldMeta(levelPath)
        if (!alive) return
        if (res.error || !res.meta) {
          const MSG: Record<string, string> = {
            PYTHON_MISSING: 'Python est introuvable.',
            META_MISSING: 'Le fichier LevelMeta.sav est introuvable à côté de ton Level.sav.',
            ERROR: 'Lecture du nom de la partie impossible.',
          }
          setLoadErr((MSG[res.error ?? 'ERROR'] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : ''))
        } else {
          setMeta(res.meta)
          setName(res.meta.worldName ?? '')
        }
      } catch (e) {
        if (alive) setLoadErr(String((e as Error).message))
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [levelPath])

  const trimmed = name.trim()
  const changed = !!trimmed && trimmed !== (meta?.worldName ?? '')

  const save = async () => {
    if (!window.electronAPI?.renameWorld || !changed) return
    setSaving(true); setResult(null)
    try {
      const res = await window.electronAPI.renameWorld({ levelPath, name: trimmed })
      if (res.error) {
        const MSG: Record<string, string> = {
          PYTHON_MISSING: 'Python est introuvable.',
          META_MISSING: 'Le fichier LevelMeta.sav est introuvable.',
          FILE_BUSY: 'Le fichier est verrouillé. Ferme Palworld avant de renommer.',
          VERIFY_FAILED: 'La vérification a échoué : rien n\'a été écrit. Ta save d\'origine est intacte.',
          ERROR: 'Erreur lors du renommage.',
        }
        setResult({ ok: false, msg: (MSG[res.error] ?? MSG.ERROR) + (res.detail ? `\n${res.detail}` : '') })
        return
      }
      setMeta((m) => (m ? { ...m, worldName: trimmed } : m))
      setResult({ ok: true, backupPath: res.backupPath })
    } catch (e) {
      setResult({ ok: false, msg: String((e as Error).message) })
    } finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={onClose}>
      <div className="card flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden p-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--color-surface-2)] text-[var(--color-brand)]"><Pencil size={20} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-lg font-extrabold text-[var(--color-brand)]">Renommer la partie</div>
            <div className="text-xs text-[var(--color-faint)]">Nom affiché dans la liste des sauvegardes du jeu</div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="grid place-items-center py-10 text-[var(--color-muted)]"><Loader2 className="animate-spin" /></div>
          ) : loadErr ? (
            <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-bad)_10%,transparent)] p-2.5 text-sm text-[var(--color-bad)]">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap">{loadErr}</span>
            </div>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-[var(--color-faint)]">Nom de la partie</span>
                <input className="input" value={name} maxLength={MAX_LEN} autoFocus
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && changed && !saving) save() }} />
                <span className="mt-1 block text-[11px] text-[var(--color-faint)]">{trimmed.length}/{MAX_LEN} caractères</span>
              </label>

              <div className="grid gap-2 rounded border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-3 text-xs text-[var(--color-muted)] sm:grid-cols-3">
                <div><span className="block text-[10px] uppercase tracking-wide text-[var(--color-faint)]">Hôte</span>{meta?.hostPlayerName || '—'}</div>
                <div><span className="block text-[10px] uppercase tracking-wide text-[var(--color-faint)]">Niveau</span>{meta?.hostPlayerLevel ?? '—'}</div>
                <div><span className="block text-[10px] uppercase tracking-wide text-[var(--color-faint)]">Jour en jeu</span>{meta?.inGameDay ?? '—'}</div>
              </div>

              <div className="flex gap-2 rounded border border-[var(--color-border)] bg-[var(--color-bg-soft)] p-2.5 text-xs text-[var(--color-muted)]">
                <Info size={15} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
                <span>Le nom est stocké dans <code>LevelMeta.sav</code>, à côté de ton <code>Level.sav</code>. Il n'a aucun effet sur ta partie : c'est uniquement l'intitulé affiché au chargement.</span>
              </div>

              <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-warn)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-warn)_10%,transparent)] p-2.5 text-xs text-[var(--color-warn)]">
                <ShieldAlert size={15} className="mt-0.5 shrink-0" />
                <span><strong>Ferme Palworld</strong> avant de renommer. Une sauvegarde de secours du fichier est créée automatiquement, et la modification est vérifiée avant d'être écrite.</span>
              </div>

              {result?.ok === true && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-good)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-good)_10%,transparent)] p-2.5 text-sm text-[var(--color-good)]">
                  <Check size={16} className="mt-0.5 shrink-0" />
                  <div><strong>Partie renommée en « {trimmed} » !</strong>
                    {result.backupPath && <span className="mt-1 block break-all text-xs opacity-80">Backup : {result.backupPath}</span>}
                  </div>
                </div>
              )}
              {result?.ok === false && (
                <div className="flex gap-2 rounded border border-[color-mix(in_srgb,var(--color-bad)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-bad)_10%,transparent)] p-2.5 text-sm text-[var(--color-bad)]">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" /><span className="whitespace-pre-wrap break-words">{result.msg}</span>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <button className="btn" onClick={onClose}>Fermer</button>
          <button className="btn btn-brand" onClick={save} disabled={!changed || saving || loading}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Pencil size={16} />}
            {saving ? 'Renommage…' : 'Renommer'}
          </button>
        </div>
      </div>
    </div>
  )
}
