import { Heart } from 'lucide-react'
import { TRUST_MAX_RANK, trustPoints, formatNumber } from '../lib/pal-helpers'

/**
 * Sélecteur de Confiance (barre d'amitié remplie par la « Pêche de l'amitié »).
 * On expose le PALIER (0..10) plutôt que les points bruts : l'écriture utilise
 * exactement le seuil officiel du palier choisi.
 */
export function TrustRow({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const pts = trustPoints(value)
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-3">
        <span className="flex w-20 shrink-0 items-center gap-1 text-xs font-semibold text-[var(--color-muted)]">
          <Heart size={13} className={value > 0 ? 'fill-[var(--color-bad)] text-[var(--color-bad)]' : ''} /> Palier
        </span>
        <input
          type="range" min={0} max={TRUST_MAX_RANK} value={value}
          onChange={(e) => onChange(+e.target.value)}
          className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-[var(--color-surface-3)]"
          style={{ accentColor: 'var(--color-bad)' }}
        />
        <input
          type="number" min={0} max={TRUST_MAX_RANK} value={value}
          onChange={(e) => onChange(Math.max(0, Math.min(TRUST_MAX_RANK, Math.round(+e.target.value) || 0)))}
          className="input w-14 py-1 text-center tabular-nums"
        />
        <span className="w-16 shrink-0 text-right text-xs text-[var(--color-faint)] tabular-nums">
          {value >= TRUST_MAX_RANK ? 'max' : `${value}/${TRUST_MAX_RANK}`}
        </span>
      </div>
      <div className="pl-[5.75rem] text-[11px] text-[var(--color-faint)]">
        {formatNumber(pts)} points {value >= TRUST_MAX_RANK && '· barre pleine'}
      </div>
    </div>
  )
}
