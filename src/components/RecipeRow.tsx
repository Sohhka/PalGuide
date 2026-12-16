import { Link } from 'react-router-dom'
import { Plus, Equal } from 'lucide-react'
import { palById } from '../data'
import { PalIcon } from './PalIcon'
import { PalTypeBadges } from './badges'

/** Pastille de genre requis (1 = mâle, 2 = femelle), mêmes couleurs que l'arbre de breeding. */
export function GenderMark({ g, label = false }: { g: number; label?: boolean }) {
  if (g !== 1 && g !== 2) return null
  const male = g === 1
  return (
    <span
      className="shrink-0 font-bold"
      style={{ color: male ? '#5aa9e6' : '#e67ab0' }}
      title={male ? 'Ce parent doit être un mâle' : 'Ce parent doit être une femelle'}
    >
      {male ? '♂' : '♀'}
      {label && <span className="ml-0.5 text-xs font-semibold">{male ? 'mâle' : 'femelle'}</span>}
    </span>
  )
}

function PalChip({ id, showTypes = false, gender = 0 }: { id: number; showTypes?: boolean; gender?: number }) {
  const pal = palById.get(id)
  if (!pal) return <span>#{id}</span>
  return (
    <Link
      to={`/paldex/${pal.key}`}
      className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-0.5 hover:bg-[var(--color-surface-2)]"
    >
      <PalIcon pal={pal} size={34} ring />
      <span className="min-w-0">
        <span className="flex items-center gap-1">
          <span className="truncate text-sm font-semibold">{pal.name}</span>
          <GenderMark g={gender} />
        </span>
        {showTypes && <span className="block"><PalTypeBadges pal={pal} size="sm" /></span>}
      </span>
    </Link>
  )
}

/** Ligne « Parent1 + Parent2 = Enfant » (genres requis optionnels, dans l'ordre a, b). */
export function RecipeRow({
  a,
  b,
  child,
  highlightChild = false,
  genders = null,
}: {
  a: number
  b: number
  child: number
  highlightChild?: boolean
  genders?: readonly [number, number] | null
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-2">
      <div className="min-w-0 flex-1"><PalChip id={a} gender={genders?.[0]} /></div>
      <Plus size={14} className="shrink-0 text-[var(--color-faint)]" />
      <div className="min-w-0 flex-1"><PalChip id={b} gender={genders?.[1]} /></div>
      <Equal size={14} className="shrink-0 text-[var(--color-faint)]" />
      <div className={`min-w-0 flex-1 rounded-lg ${highlightChild ? 'bg-[color-mix(in_srgb,var(--color-brand)_12%,transparent)]' : ''}`}>
        <PalChip id={child} />
      </div>
    </div>
  )
}
