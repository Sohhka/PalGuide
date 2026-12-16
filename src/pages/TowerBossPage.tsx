import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Crown,
  Sparkles,
  Trophy,
  CircleCheck,
  Clock,
  Shirt,
  Egg,
  Info,
  ChevronDown,
  Gamepad2,
  Swords,
  Skull,
  Eye,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PalIcon } from '../components/PalIcon'
import { ElementBadge, ElementDot, WorkBadge } from '../components/badges'
import { palByKey, workLabels } from '../data'
import { useStore } from '../store/useStore'
import { playerOf, recruitsOf } from '../lib/savedata'
import {
  towerBosses,
  specialBosses,
  defeatsOf,
  questStatus,
  type TowerBoss,
  type SpecialBoss,
  type BossPassive,
  type DefeatCount,
  type QuestStatus,
} from '../lib/towerBosses'
import type { PlayerProgress, SaveRecruit } from '../lib/types'

/** Nouveautés « boss de tour » de la 1.1 (notes de patch officielles). */
const NEWS: { icon: typeof Crown; text: React.ReactNode }[] = [
  {
    icon: Crown,
    text: (
      <>
        <strong>Tous les boss de tour sont recrutables</strong> (Zoe était la seule jusqu'ici) : après la mission principale
        où tu le bats, une chaîne de missions secondaires se lance automatiquement et se termine par son recrutement.
      </>
    ),
  },
  {
    icon: Sparkles,
    text: (
      <>
        Une fois l'<strong>Arbre-Monde</strong> atteint, de nouvelles missions permettent de recruter des{' '}
        <strong>versions bien plus puissantes</strong> des boss.
      </>
    ),
  },
  {
    icon: Shirt,
    text: (
      <>
        Battre un boss donne sa <strong>tenue</strong>, à porter avec la Commode antique (<em>Antique Dresser</em>) sans
        changer les statistiques de ton armure.
      </>
    ),
  },
  {
    icon: Egg,
    text: (
      <>
        Les <strong>Pals des boss éclosent désormais d'œufs</strong> : chacun a une combinaison spéciale de reproduction
        (déjà intégrée au calculateur de Breeding).
      </>
    ),
  },
  { icon: Clock, text: <>Les combats de boss de tour sont limités à <strong>10 minutes</strong>.</> },
  {
    icon: Swords,
    text: (
      <>
        Zoe gagne l'aptitude <strong>{workLabels.Kindling ?? 'Allumage'}</strong>. Nouvelle difficulté{' '}
        <strong>Extrême</strong> pour Panthalus et le boss de l'Arbre-Monde.
      </>
    ),
  },
]

export function TowerBossPage() {
  const { importedSave, selectedPlayerUid } = useStore()
  const player = useMemo(() => playerOf(importedSave, selectedPlayerUid), [importedSave, selectedPlayerUid])
  const progress = player?.progress ?? null
  const recruits = useMemo(() => recruitsOf(importedSave, player?.uid), [importedSave, player])

  const summary = useMemo(() => {
    if (!progress) return null
    const beaten = towerBosses.filter((b) => defeatsOf(progress, b.key).length > 0).length
    const hard = towerBosses.filter((b) => defeatsOf(progress, b.key).some((d) => d.difficulty === 'Hard')).length
    const recruited = new Set(recruits.map((r) => r.bossKey)).size
    const ongoing = towerBosses.filter(
      (b) => questStatus(progress, [...b.quests.recruit, ...b.quests.awaken]).active.length > 0,
    ).length
    return { beaten, hard, recruited, ongoing }
  }, [progress, recruits])

  return (
    <>
      <PageHeader
        eyebrow="Boss de tour"
        title="Boss de tour & recrutement"
        subtitle="Palworld 1.1 « Side by Side » : chaque boss de tour peut rejoindre ton aventure. Duos recrutables, passifs exclusifs, tenues, combinaisons d'œufs et suivi de ta partie."
      />

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="card p-5">
          <h2 className="hud-h mb-3 text-sm">Nouveautés de la version 1.1</h2>
          <ul className="space-y-2.5">
            {NEWS.map(({ icon: Icon, text }, i) => (
              <li key={i} className="flex gap-2.5 text-sm text-[var(--color-muted)]">
                <Icon size={16} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="card flex flex-col p-5">
          <h2 className="hud-h mb-3 text-sm">Ta partie</h2>
          {!importedSave ? (
            <SaveHint text="Importe ta sauvegarde pour suivre tes victoires, tes missions de recrutement et tes recrues." />
          ) : !progress ? (
            <SaveHint text="Ta save a été importée avec une ancienne version de PalGuide : réimporte-la pour voir ta progression." />
          ) : (
            summary && (
              <div className="space-y-2">
                {importedSave.players.length > 1 && (
                  <div className="text-xs text-[var(--color-faint)]">
                    Personnage : <span className="font-semibold text-[var(--color-muted)]">{player?.name}</span>
                  </div>
                )}
                <SummaryRow icon={Trophy} label="Boss de tour vaincus" value={`${summary.beaten} / ${towerBosses.length}`} />
                <SummaryRow icon={Skull} label="Vaincus en Difficile" value={`${summary.hard} / ${towerBosses.length}`} />
                <SummaryRow icon={CircleCheck} label="Boss recrutés" value={`${summary.recruited} / ${towerBosses.length}`} good />
                <SummaryRow icon={Clock} label="Missions de boss en cours" value={String(summary.ongoing)} />
                {progress.gameCleared && (
                  <div className="chip mt-1 bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]">
                    <Crown size={12} /> Partie terminée (boss de l'Arbre-Monde vaincu)
                  </div>
                )}
              </div>
            )
          )}
        </div>
      </div>

      <h2 className="hud-h mb-3 text-base">Les {towerBosses.length} boss de tour</h2>
      <div className="mb-8 grid gap-4 xl:grid-cols-2">
        {towerBosses.map((b) => (
          <BossCard key={b.key} boss={b} progress={progress} recruits={recruits.filter((r) => r.bossKey === b.key)} />
        ))}
      </div>

      <EndgameSection progress={progress} />

      <p className="mt-6 flex items-start gap-2 text-xs text-[var(--color-faint)]">
        <Info size={14} className="mt-0.5 shrink-0" />
        Les noms des passifs exclusifs, des titres et des tours sont affichés en anglais : leurs noms français officiels
        (version 1.1) ne sont pas encore disponibles. Descriptions traduites par PalGuide, valeurs lues dans les données du
        jeu.
      </p>
    </>
  )
}

function SaveHint({ text }: { text: string }) {
  return (
    <div className="flex flex-1 flex-col justify-between gap-3">
      <p className="text-sm text-[var(--color-muted)]">{text}</p>
      <Link to="/ma-partie" className="btn self-start">
        <Gamepad2 size={15} /> Ma partie
      </Link>
    </div>
  )
}

function SummaryRow({ icon: Icon, label, value, good = false }: { icon: typeof Crown; label: string; value: string; good?: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded bg-[var(--color-bg-soft)] px-3 py-2 text-sm">
      <Icon size={15} className={good ? 'text-[var(--color-good)]' : 'text-[var(--color-brand)]'} />
      <span className="flex-1 text-[var(--color-muted)]">{label}</span>
      <span className="font-extrabold tabular-nums">{value}</span>
    </div>
  )
}

function RoundImg({ src, alt, size, className = '' }: { src: string | null; alt: string; size: number; className?: string }) {
  const [error, setError] = useState(false)
  return (
    <div
      className={`shrink-0 overflow-hidden rounded-full bg-[var(--color-bg-soft)] ${className}`}
      style={{ width: size, height: size }}
    >
      {src && !error ? (
        <img src={src} alt={alt} width={size} height={size} onError={() => setError(true)} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full w-full place-items-center text-[var(--color-faint)]" style={{ fontSize: size * 0.4 }}>
          ?
        </div>
      )}
    </div>
  )
}

// ---- Statut de la partie (victoires, missions, recrues) ----

function DefeatChips({ defeats }: { defeats: DefeatCount[] }) {
  if (!defeats.length) {
    return <span className="chip bg-[var(--color-surface-2)] text-[var(--color-faint)]">Pas encore vaincu</span>
  }
  return (
    <>
      {defeats.map((d) => (
        <span
          key={d.difficulty}
          className="chip bg-[color-mix(in_srgb,var(--color-warn)_13%,transparent)] text-[var(--color-warn)]"
          title={`Victoires en ${d.label}`}
        >
          <Trophy size={11} /> {d.label} ×{d.count}
        </span>
      ))}
    </>
  )
}

function QuestChip({ label, status }: { label: string; status: QuestStatus }) {
  if (!status.total) return null
  const complete = status.done >= status.total
  const ongoing = status.active.length > 0
  const color = complete ? 'var(--color-good)' : ongoing ? 'var(--color-brand)' : 'var(--color-faint)'
  return (
    <span
      className="chip"
      style={{ color, background: `color-mix(in srgb, ${color} 13%, transparent)` }}
      title={`Missions : ${status.done} terminée(s) sur ${status.total}${ongoing ? ' · une mission est en cours' : ''}`}
    >
      {complete ? <CircleCheck size={11} /> : ongoing ? <Clock size={11} /> : null}
      {label} {status.done}/{status.total}
      {ongoing && !complete ? ' · en cours' : ''}
    </span>
  )
}

function RecruitChips({ recruits }: { recruits: SaveRecruit[] }) {
  const best = (kind: SaveRecruit['kind']) =>
    recruits.filter((r) => r.kind === kind).sort((a, b) => b.level - a.level)[0]
  const human = best('human')
  const duo = best('duo')
  return (
    <>
      {human && (
        <span className="chip bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]" title="Recrue humaine présente dans ta save">
          <CircleCheck size={11} /> Recrue · Niv. {human.level}
        </span>
      )}
      {duo && (
        <span className="chip bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]" title="Duo présent dans ta save">
          <CircleCheck size={11} /> Duo · Niv. {duo.level}
        </span>
      )}
    </>
  )
}

// ---- Carte d'un boss de tour ----

function StatCompare({ label, value, base }: { label: string; value: number; base?: number }) {
  const delta = base != null ? value - base : 0
  return (
    <div className="flex items-center justify-between rounded bg-[var(--color-bg-soft)] px-2.5 py-1.5 text-sm">
      <span className="text-[var(--color-muted)]">{label}</span>
      <span className="flex items-baseline gap-1.5">
        <span className="font-bold tabular-nums">{value}</span>
        {delta !== 0 && (
          <span
            className={`text-[11px] font-semibold tabular-nums ${delta > 0 ? 'text-[var(--color-good)]' : 'text-[var(--color-bad)]'}`}
            title="Écart avec le Pal seul"
          >
            {delta > 0 ? '+' : ''}
            {delta}
          </span>
        )}
      </span>
    </div>
  )
}

function PassiveBlock({ title, passive }: { title: string; passive: BossPassive }) {
  return (
    <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] p-3">
      <div className="mb-1 flex flex-wrap items-baseline gap-x-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">{title}</span>
        <span className="text-sm font-bold" style={{ color: 'var(--rar-epic)' }}>
          {passive.name}
        </span>
      </div>
      <p className="text-sm leading-relaxed text-[var(--color-muted)]">{passive.desc}</p>
    </div>
  )
}

function PalLink({ palKey }: { palKey: string }) {
  const pal = palByKey.get(palKey)
  if (!pal) return <span>{palKey}</span>
  return (
    <Link to={`/paldex/${pal.key}`} className="inline-flex items-center gap-1.5 font-semibold hover:text-[var(--color-brand)]">
      <PalIcon pal={pal} size={26} />
      {pal.name}
    </Link>
  )
}

function BossCard({ boss, progress, recruits }: { boss: TowerBoss; progress: PlayerProgress | null; recruits: SaveRecruit[] }) {
  const base = palByKey.get(boss.palKey)
  const defeats = progress ? defeatsOf(progress, boss.key) : []
  const recruitQ = questStatus(progress, boss.quests.recruit)
  const awakenQ = questStatus(progress, boss.quests.awaken)
  const s = boss.duo.stats

  return (
    <article className="card flex flex-col p-4">
      {/* En-tête */}
      <div className="flex items-start gap-3">
        <div className="relative">
          <RoundImg src={boss.duo.icon} alt={boss.duo.name} size={68} className="ring-2 ring-[var(--color-brand-2)]" />
          <RoundImg
            src={boss.humanIcon}
            alt={boss.human}
            size={30}
            className="absolute -bottom-1 -right-1 border-2 border-[var(--color-surface)]"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[var(--color-faint)]">
            Boss n°{boss.order}
            {boss.tower ? ` · ${boss.tower}` : ''}
          </div>
          <h3 className="text-lg font-extrabold leading-tight">{boss.duo.name}</h3>
          {boss.title && <div className="truncate text-xs italic text-[var(--color-muted)]">{boss.title}</div>}
          {base && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {base.elements.map((e) => (
                <ElementBadge key={e} elementKey={e} size="sm" />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Ta partie */}
      {progress && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--color-border-soft)] pt-3">
          <DefeatChips defeats={defeats} />
          <RecruitChips recruits={recruits} />
          <QuestChip label="Recrutement" status={recruitQ} />
          <QuestChip label="Version éveillée" status={awakenQ} />
        </div>
      )}

      {/* Duo */}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">
            Duo recrutable
          </div>
          <div className="space-y-1">
            <StatCompare label="PV" value={s.hp} base={base?.stats.hp} />
            <StatCompare label="Attaque" value={s.shot} base={base?.stats.shotAttack} />
            <StatCompare label="Défense" value={s.defense} base={base?.stats.defense} />
          </div>
        </div>
        <div className="space-y-2.5">
          <div>
            <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">Travail</div>
            <div className="flex flex-wrap gap-1">
              {Object.entries(boss.duo.work).map(([k, v]) => (
                <WorkBadge key={k} workKey={k} level={v} />
              ))}
            </div>
          </div>
          {boss.duo.partnerSkill && (
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">
                Compétence de partenaire
              </div>
              <div className="text-sm font-semibold">{boss.duo.partnerSkill}</div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-3 space-y-2">
        <PassiveBlock title="Passif du duo" passive={boss.duo.passive} />
        <div className="rounded border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] p-3">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <RoundImg src={boss.humanIcon} alt={boss.human} size={22} />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">
              Recrue humaine : {boss.human}
            </span>
            <span className="flex flex-wrap gap-1">
              {Object.entries(boss.humanWork).map(([k, v]) => (
                <WorkBadge key={k} workKey={k} level={v} />
              ))}
            </span>
          </div>
          <div className="text-sm font-bold" style={{ color: 'var(--rar-epic)' }}>
            {boss.humanPassive.name}
          </div>
          <p className="text-sm leading-relaxed text-[var(--color-muted)]">{boss.humanPassive.desc}</p>
        </div>
      </div>

      {/* Œuf (nouveau en 1.1) */}
      {boss.egg && base && (
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded border border-[color-mix(in_srgb,var(--color-brand)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_6%,transparent)] px-3 py-2 text-sm">
          <Egg size={15} className="text-[var(--color-brand)]" />
          <span className="text-[var(--color-muted)]">Œuf de {base.name} :</span>
          <PalLink palKey={boss.egg.parents[0]} />
          <span className="text-[var(--color-faint)]">+</span>
          <PalLink palKey={boss.egg.parents[1]} />
        </div>
      )}

      {/* Compétences */}
      {boss.duo.skills.length > 0 && (
        <details className="group mt-3">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-[var(--color-muted)] hover:text-[var(--color-ink)]">
            <ChevronDown size={15} className="transition-transform group-open:rotate-180" />
            Compétences du duo ({boss.duo.skills.length})
          </summary>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {boss.duo.skills.map((sk) => (
              <div key={sk.id} className="flex items-center gap-2 rounded bg-[var(--color-bg-soft)] px-2.5 py-1 text-sm">
                <span className="w-10 shrink-0 text-[11px] font-semibold text-[var(--color-faint)]">Niv. {sk.level}</span>
                {sk.element && <ElementDot elementKey={sk.element} size={15} />}
                <span className="truncate">{sk.name}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Pied : tenue + fiche du Pal */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-soft)] pt-3 text-sm">
        {boss.outfit ? (
          <span className="flex items-center gap-2 text-[var(--color-muted)]" title="Obtenue en battant ce boss">
            {boss.outfit.icon ? (
              <img src={boss.outfit.icon} alt="" width={28} height={28} className="object-contain" />
            ) : (
              <Shirt size={16} />
            )}
            Tenue de {boss.human}
          </span>
        ) : (
          <span />
        )}
        {base && (
          <Link to={`/paldex/${base.key}`} className="font-semibold text-[var(--color-brand)] hover:underline">
            Fiche de {base.name} →
          </Link>
        )}
      </div>
    </article>
  )
}

// ---- Fin de jeu : difficulté Extrême (contient des spoilers, replié par défaut) ----

function EndgameSection({ progress }: { progress: PlayerProgress | null }) {
  const [open, setOpen] = useState(false)
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="hud-h text-base">Fin de jeu : difficulté Extrême</h2>
        {!open && (
          <button className="btn py-1 text-xs" onClick={() => setOpen(true)}>
            <Eye size={14} /> Afficher (spoilers de fin d'histoire)
          </button>
        )}
      </div>
      {open && (
        <div className="grid gap-4 lg:grid-cols-2">
          {specialBosses.map((s) => (
            <SpecialCard key={s.key} boss={s} progress={progress} />
          ))}
        </div>
      )}
    </section>
  )
}

function SpecialCard({ boss, progress }: { boss: SpecialBoss; progress: PlayerProgress | null }) {
  const pal = palByKey.get(boss.palKey)
  const defeats = progress ? defeatsOf(progress, boss.key) : []
  const quests = boss.quests ? questStatus(progress, boss.quests) : null
  return (
    <article className="card p-4">
      <div className="flex items-start gap-3">
        {pal && <PalIcon pal={pal} size={60} ring />}
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-extrabold leading-tight">{boss.name}</h3>
          <p className="mt-1 flex items-start gap-1.5 text-sm text-[var(--color-muted)]">
            <Skull size={14} className="mt-0.5 shrink-0 text-[var(--color-bad)]" />
            {boss.extreme}
          </p>
        </div>
      </div>
      {progress && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[var(--color-border-soft)] pt-3">
          <DefeatChips defeats={defeats} />
          {quests && <QuestChip label="Missions d'Astralym" status={quests} />}
        </div>
      )}
      {boss.notes && (
        <ul className="mt-3 space-y-1.5">
          {boss.notes.map((n, i) => (
            <li key={i} className="flex gap-2 text-sm text-[var(--color-muted)]">
              <Sparkles size={14} className="mt-0.5 shrink-0 text-[var(--color-brand)]" />
              {n}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border-soft)] pt-3 text-sm">
        {boss.outfit ? (
          <span className="flex items-center gap-2 text-[var(--color-muted)]">
            {boss.outfit.icon && <img src={boss.outfit.icon} alt="" width={28} height={28} className="object-contain" />}
            Tenue de {boss.name.split(' & ')[0]}
          </span>
        ) : (
          <span />
        )}
        {pal && (
          <Link to={`/paldex/${pal.key}`} className="font-semibold text-[var(--color-brand)] hover:underline">
            Fiche de {pal.name} →
          </Link>
        )}
      </div>
    </article>
  )
}
