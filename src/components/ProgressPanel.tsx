import { Link } from 'react-router-dom'
import {
  BookOpen,
  Target,
  Gem,
  ScrollText,
  Skull,
  Crown,
  Castle,
  Tent,
  MapPin,
  Fish,
  Dna,
  Landmark,
  Factory,
  Info,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { paldeckEntries, dexProgressOf } from '../lib/progress'
import { towerBosses, defeatsOf } from '../lib/towerBosses'
import { collectProgress, RELIC_TOTAL, NOTE_TOTAL } from '../lib/collectibles'
import type { SavePlayer, SaveRecruit } from '../lib/types'

/** Progression du personnage : Paldex, captures, collectes, boss, exploration. */
export function ProgressPanel({ player, recruits }: { player: SavePlayer; recruits: SaveRecruit[] }) {
  const progress = player.progress
  if (!progress) {
    return (
      <div className="card mb-5 flex items-start gap-2 p-4 text-sm text-[var(--color-muted)]">
        <Info size={16} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
        Réimporte ta save pour afficher ta progression (Paldex, captures, effigies, boss de tour…) : cet import date
        d'une version précédente de PalGuide.
      </div>
    )
  }
  const dex = dexProgressOf(progress)!
  const total = paldeckEntries.length
  const pct = total ? Math.round((dex.registeredEntries / total) * 100) : 0
  const beaten = towerBosses.filter((b) => defeatsOf(progress, b.key).length > 0).length
  const recruited = new Set(recruits.map((r) => r.bossKey)).size
  const collect = collectProgress(progress)

  const tiles: { icon: LucideIcon; label: string; value: number | string; to?: string; title?: string }[] = [
    { icon: Target, label: 'Captures', value: dex.totalCaptures, title: 'Captures totales (humains compris)' },
    {
      icon: Gem,
      label: 'Effigies',
      value: collect.relicsKnown ? `${progress.relics}/${RELIC_TOTAL}` : progress.relics,
      to: '/carte',
      title: 'Statues de Pal ramassées, tous types confondus — détail par type et coches sur la carte',
    },
    {
      icon: ScrollText,
      label: 'Notes',
      value: collect.notesKnown ? `${collect.notes.size}/${NOTE_TOTAL}` : progress.notes,
      to: '/carte',
      title: 'Notes et journaux lus — repérés sur la carte',
    },
    { icon: Skull, label: 'Alphas vaincus', value: progress.alphas, title: 'Boss alpha du monde vaincus (au moins une fois)' },
    { icon: Crown, label: 'Boss de tour', value: `${beaten}/${towerBosses.length}`, to: '/boss', title: `${recruited} boss recruté(s)` },
    { icon: Castle, label: 'Donjons', value: progress.dungeons, title: 'Donjons terminés' },
    { icon: Factory, label: 'Plateformes pétrolières', value: progress.oilrigs, title: 'Plateformes pétrolières terminées' },
    { icon: Tent, label: 'Camps conquis', value: progress.camps, title: 'Camps ennemis conquis' },
    { icon: Landmark, label: 'Trésors', value: progress.treasures, title: 'Trésors trouvés' },
    { icon: MapPin, label: 'Zones découvertes', value: progress.areas },
    { icon: Fish, label: 'Poissons pêchés', value: progress.fish },
    { icon: Dna, label: 'Mutations', value: progress.mutations },
  ]

  return (
    <div className="card mb-5 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="hud-h text-sm">Progression</h2>
        {progress.gameCleared && (
          <span className="chip bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]">
            <Crown size={12} /> Partie terminée
          </span>
        )}
      </div>

      {/* Paldex */}
      <Link
        to="/paldex?progression=manquants"
        className="mb-3 flex items-center gap-3 rounded border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] px-3 py-2.5 transition-colors hover:border-[var(--color-brand)]"
        title="Voir les Pals qui manquent à ton Paldex"
      >
        <BookOpen size={18} className="shrink-0 text-[var(--color-brand)]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold">Paldex</span>
            <span>
              <span className="font-extrabold tabular-nums">{dex.registeredEntries}</span>
              <span className="text-[var(--color-faint)]"> / {total} · {pct} %</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--color-surface-3)]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[var(--color-brand)] to-[var(--rar-epic)]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <span className="hidden shrink-0 text-xs font-semibold text-[var(--color-brand)] sm:block">
          {total - dex.registeredEntries > 0 ? `${total - dex.registeredEntries} à trouver →` : 'Complet !'}
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {tiles.map((t) => {
          const Icon = t.icon
          const body = (
            <>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-faint)]">
                <Icon size={13} />
                <span className="truncate">{t.label}</span>
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums">{t.value}</div>
            </>
          )
          return t.to ? (
            <Link
              key={t.label}
              to={t.to}
              title={t.title}
              className="rounded bg-[var(--color-bg-soft)] px-3 py-2 transition-colors hover:bg-[var(--color-surface-2)]"
            >
              {body}
            </Link>
          ) : (
            <div key={t.label} title={t.title} className="rounded bg-[var(--color-bg-soft)] px-3 py-2">
              {body}
            </div>
          )
        })}
      </div>
    </div>
  )
}
