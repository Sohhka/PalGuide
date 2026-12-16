import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, Crown, Hammer, Library, Loader2, Lock, Package, Search, Sparkles } from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { PalIcon } from '../components/PalIcon'
import { PalDetailModal } from '../components/PalDetailModal'
import { passiveRankColor } from '../components/PassivePicker'
import { useStore } from '../store/useStore'
import { elementByKey, elements, loadEncyclopedia, loadItemsCatalog, palByKey, passives as passiveInfo } from '../data'
import type { Encyclopedia, EncyPassive, EncySkill, EncyTech, ItemCatalogEntry } from '../data'
import { playerOf } from '../lib/savedata'
import { bossDisplayName } from '../lib/towerBosses'
import { traitsOf } from '../lib/basePlanner'
import type { Pal } from '../lib/types'

type TabId = 'competences' | 'passifs' | 'technologies'
const TAB_CLIP = 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)'
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function Chip({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`chip border ${on ? 'border-[var(--color-brand-2)] bg-[color-mix(in_srgb,var(--color-brand)_15%,transparent)] text-[var(--color-brand)]' : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'}`}
    >
      {children}
    </button>
  )
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative min-w-[14rem] flex-1">
      <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-faint)]" />
      <input className="input pl-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

function ElIcon({ el, size = 18 }: { el: string; size?: number }) {
  const info = elementByKey.get(el)
  return info?.iconUrl ? <img src={info.iconUrl} alt={info.name} title={info.name} width={size} height={size} className="shrink-0" /> : null
}

function PalChip({ palKey, suffix, onPal }: { palKey: string; suffix?: string; onPal: (p: Pal) => void }) {
  const pal = palByKey.get(palKey)
  if (!pal) return null
  return (
    <button onClick={() => onPal(pal)} className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface)] py-0.5 pl-0.5 pr-2 text-xs hover:border-[var(--color-border)] hover:text-[var(--color-brand)]" title="Voir la fiche">
      <PalIcon pal={pal} size={22} />
      {pal.name}
      {suffix && <span className="text-[var(--color-faint)]">{suffix}</span>}
    </button>
  )
}

// ------------------------------------------------------------------ compétences actives

type SkillSort = 'name' | 'power' | 'ct'

function SkillsTab({ skills, onPal }: { skills: EncySkill[]; onPal: (p: Pal) => void }) {
  const [q, setQ] = useState('')
  const [el, setEl] = useState('')
  const [fruit, setFruit] = useState(false)
  const [sort, setSort] = useState<SkillSort>('name')
  const [open, setOpen] = useState<string | null>(null)

  const list = useMemo(() => {
    const nq = norm(q.trim())
    const out = skills.filter(
      (s) =>
        (!el || s.el === el) &&
        (!fruit || s.fr) &&
        (!nq || norm(`${s.name} ${s.nameEn ?? ''} ${s.d ?? ''} ${s.st?.[0] ?? ''}`).includes(nq)),
    )
    if (sort === 'power') out.sort((a, b) => b.pw - a.pw || a.name.localeCompare(b.name, 'fr'))
    if (sort === 'ct') out.sort((a, b) => a.ct - b.ct || a.name.localeCompare(b.name, 'fr'))
    return out
  }, [skills, q, el, fruit, sort])

  return (
    <>
      <div className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        <SearchBox value={q} onChange={setQ} placeholder="Rechercher une compétence, une altération…" />
        <select className="input w-auto py-1.5" value={sort} onChange={(e) => setSort(e.target.value as SkillSort)}>
          <option value="name">Tri : nom</option>
          <option value="power">Tri : puissance</option>
          <option value="ct">Tri : recharge</option>
        </select>
        <Chip on={fruit} onClick={() => setFruit((v) => !v)} title="Compétences qu'on peut apprendre avec un fruit">
          Fruit de compétence
        </Chip>
        <div className="flex basis-full flex-wrap gap-1.5">
          <Chip on={!el} onClick={() => setEl('')}>Tous</Chip>
          {elements.map((e) => (
            <Chip key={e.key} on={el === e.key} onClick={() => setEl(el === e.key ? '' : e.key)}>
              {e.iconUrl && <img src={e.iconUrl} alt="" width={14} height={14} />} {e.name}
            </Chip>
          ))}
        </div>
      </div>
      <div className="mb-1.5 px-1 text-xs text-[var(--color-faint)]">{list.length} compétence{list.length > 1 ? 's' : ''}</div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wider text-[var(--color-faint)]">
              <th className="px-3 py-2 font-semibold">Compétence</th>
              <th className="px-2 py-2 text-right font-semibold">Puissance</th>
              <th className="px-2 py-2 text-right font-semibold">Recharge</th>
              <th className="px-2 py-2 font-semibold">Altération</th>
              <th className="px-3 py-2 text-right font-semibold">Pals</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => {
              const isOpen = open === s.id
              return (
                <SkillRows key={s.id} s={s} isOpen={isOpen} onToggle={() => setOpen(isOpen ? null : s.id)} onPal={onPal} />
              )
            })}
          </tbody>
        </table>
        {list.length === 0 && <p className="p-4 text-sm text-[var(--color-faint)]">Aucune compétence trouvée.</p>}
      </div>
    </>
  )
}

function SkillRows({ s, isOpen, onToggle, onPal }: { s: EncySkill; isOpen: boolean; onToggle: () => void; onPal: (p: Pal) => void }) {
  const range = s.rg ? `${Math.round(s.rg[0] / 100)}–${Math.round(s.rg[1] / 100)} m` : null
  return (
    <>
      <tr onClick={onToggle} className={`cursor-pointer border-t border-[var(--color-border-soft)] ${isOpen ? 'bg-[var(--color-surface-2)]' : 'hover:bg-[var(--color-surface-2)]'}`}>
        <td className="px-3 py-1.5">
          <div className="flex items-center gap-2">
            <ElIcon el={s.el} />
            <span className="font-semibold">{s.name}</span>
            {s.fr && (typeof s.fr === 'string' ? <img src={s.fr} alt="" width={16} height={16} title="Fruit de compétence" /> : <span className="text-[10px] text-[var(--color-good)]">fruit</span>)}
            {s.ni && <Lock size={12} className="text-[var(--color-faint)]" aria-label="Non héritable" />}
            {s.ex && <span className="chip bg-[var(--color-surface-3)] text-[10px] text-[var(--color-accent-2)]">exclusive</span>}
          </div>
        </td>
        <td className="px-2 py-1.5 text-right font-bold tabular-nums">{s.pw || '—'}</td>
        <td className="px-2 py-1.5 text-right tabular-nums text-[var(--color-muted)]">{s.ct} s</td>
        <td className="px-2 py-1.5 text-xs text-[var(--color-muted)]">{s.st ? `${s.st[0]} ${s.st[1]}` : '—'}</td>
        <td className="px-3 py-1.5 text-right text-xs text-[var(--color-faint)]">{s.by.length || '—'}</td>
      </tr>
      {isOpen && (
        <tr className="bg-[var(--color-surface-2)]">
          <td colSpan={5} className="px-3 pb-3 pt-1">
            {s.d && <p className="mb-2 text-sm text-[var(--color-muted)]">{s.d}</p>}
            <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
              {s.nameEn && <span className="chip bg-[var(--color-surface)] text-[var(--color-faint)]">{s.nameEn}</span>}
              {range && <span className="chip bg-[var(--color-surface)] text-[var(--color-muted)]">Portée {range}</span>}
              <span className="chip bg-[var(--color-surface)] text-[var(--color-muted)]">{s.fr ? 'Fruit de compétence disponible' : 'Pas de fruit de compétence'}</span>
              <span className="chip bg-[var(--color-surface)] text-[var(--color-muted)]">{s.ni ? 'Ne se transmet pas par reproduction' : 'Transmissible par reproduction'}</span>
            </div>
            {s.ex && (
              <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--color-faint)]">Exclusive à</span>
                {s.ex.map((k) => <PalChip key={k} palKey={k} onPal={onPal} />)}
              </div>
            )}
            {s.by.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-[var(--color-faint)]">Apprise par</span>
                {s.by.map(([k, lv]) => <PalChip key={k} palKey={k} suffix={`niv. ${lv}`} onPal={onPal} />)}
              </div>
            ) : (
              <p className="text-xs text-[var(--color-faint)]">Aucun Pal ne l'apprend en montant de niveau{s.fr ? ' : seulement par fruit.' : '.'}</p>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

// ------------------------------------------------------------------ passifs

type RankFilter = 'all' | 'pos' | 'neg' | 'top'
type SourceFilter = 'all' | 'wild' | 'innate' | 'boss'

function rankText(r: number) {
  return r > 0 ? `+${r}` : r < 0 ? `−${Math.abs(r)}` : '0'
}

function PassivesTab({ list, onPal }: { list: EncyPassive[]; onPal: (p: Pal) => void }) {
  const [q, setQ] = useState('')
  const [rank, setRank] = useState<RankFilter>('all')
  const [source, setSource] = useState<SourceFilter>('all')

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return list
      .map((p) => ({ p, name: passiveInfo[p.id]?.name ?? p.name ?? p.id, desc: passiveInfo[p.id]?.description ?? p.desc ?? null }))
      .filter(({ p, name, desc }) =>
        (rank === 'all' || (rank === 'pos' && p.rank > 0) || (rank === 'neg' && p.rank < 0) || (rank === 'top' && p.rank >= 4)) &&
        (source === 'all' || (source === 'wild' && p.wild) || (source === 'innate' && p.innate) || (source === 'boss' && p.boss)) &&
        (!nq || norm(`${name} ${desc ?? ''}`).includes(nq)),
      )
      .sort((a, b) => b.p.rank - a.p.rank || a.name.localeCompare(b.name, 'fr'))
  }, [list, q, rank, source])

  return (
    <>
      <div className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        <SearchBox value={q} onChange={setQ} placeholder="Rechercher un passif, un effet…" />
        <div className="flex flex-wrap gap-1.5">
          <Chip on={rank === 'all'} onClick={() => setRank('all')}>Tous</Chip>
          <Chip on={rank === 'pos'} onClick={() => setRank('pos')}>Positifs</Chip>
          <Chip on={rank === 'top'} onClick={() => setRank('top')} title="Rang 4 et plus (passifs légendaires et de l'Arbre-Monde)">Rang 4+</Chip>
          <Chip on={rank === 'neg'} onClick={() => setRank('neg')}>Négatifs</Chip>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip on={source === 'all'} onClick={() => setSource('all')}>Toutes origines</Chip>
          <Chip on={source === 'wild'} onClick={() => setSource('wild')} title="Peut apparaître sur un Pal sauvage ou à l'éclosion">Aléatoires</Chip>
          <Chip on={source === 'innate'} onClick={() => setSource('innate')} title="Toujours présent sur certaines espèces">Innés</Chip>
          <Chip on={source === 'boss'} onClick={() => setSource('boss')} title="Exclusif à un boss de tour recruté">Boss de tour</Chip>
        </div>
      </div>
      <div className="mb-1.5 px-1 text-xs text-[var(--color-faint)]">{rows.length} passif{rows.length > 1 ? 's' : ''}</div>
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ p, name, desc }) => {
          const color = passiveRankColor(p.rank)
          const work = traitsOf([p.id])[0]
          return (
            <div key={p.id} className="card flex flex-col gap-1.5 p-3" style={{ borderColor: `color-mix(in srgb, ${color} 35%, transparent)` }}>
              <div className="flex items-start gap-2">
                <span className="min-w-0 flex-1 font-bold leading-tight" style={{ color }}>{name}</span>
                <span className="chip shrink-0 text-[10px] font-bold" style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}>Rang {rankText(p.rank)}</span>
              </div>
              {desc && <p className="text-xs text-[var(--color-muted)]">{desc}</p>}
              {work?.label && (
                <p className="text-[11px]" style={{ color: work.tone === 'good' ? 'var(--color-good)' : 'var(--color-bad)' }}>
                  À la base : {work.label}
                </p>
              )}
              <div className="mt-auto flex flex-wrap gap-1 pt-1 text-[10px]">
                {p.wild && <span className="chip bg-[var(--color-surface-2)] text-[var(--color-muted)]">Aléatoire</span>}
                {p.lucky && <span className="chip bg-[var(--color-surface-2)] text-[var(--color-warn)]"><Sparkles size={10} /> Pal chanceux</span>}
                {p.tree && <span className="chip bg-[var(--color-surface-2)] text-[var(--color-good)]">Arbre-Monde</span>}
                {p.mut && <span className="chip bg-[var(--color-surface-2)] text-[var(--color-accent-2)]">Mutation</span>}
                {p.inh ? <span className="chip bg-[var(--color-surface-2)] text-[var(--color-muted)]">Héritable</span> : <span className="chip bg-[var(--color-surface-2)] text-[var(--color-faint)]">Non héritable</span>}
              </div>
              {p.innate && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-[var(--color-faint)]">Inné chez</span>
                  {p.innate.map((k) => <PalChip key={k} palKey={k} onPal={onPal} />)}
                </div>
              )}
              {p.boss && (
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                  <Crown size={12} className="text-[var(--color-warn)]" />
                  <Link to="/boss" className="hover:text-[var(--color-brand)]">
                    {p.boss.kind === 'duo' ? 'Duo' : 'Recrue humaine'} {bossDisplayName(p.boss.key)}
                  </Link>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {rows.length === 0 && <p className="card p-4 text-sm text-[var(--color-faint)]">Aucun passif trouvé.</p>}
    </>
  )
}

// ------------------------------------------------------------------ technologies

type KindFilter = 'all' | 's' | 'i'
type TypeFilter = 'all' | 'std' | 'anc'

function TechTile({ t, unlocked, reachable, selected, onClick }: { t: EncyTech; unlocked: boolean | null; reachable: boolean; selected: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      title={`${t.name} — ${t.cost} point${t.cost > 1 ? 's' : ''}${t.anc ? ' antique' + (t.cost > 1 ? 's' : '') : ''}`}
      className={`relative flex w-[88px] flex-col items-center gap-1 rounded border px-1 pb-1.5 pt-2 text-center transition-colors ${
        selected
          ? 'border-[var(--color-brand)] bg-[color-mix(in_srgb,var(--color-brand)_12%,transparent)]'
          : t.anc
            ? 'border-[color-mix(in_srgb,var(--color-accent)_45%,transparent)] bg-[color-mix(in_srgb,var(--color-accent)_7%,transparent)] hover:border-[var(--color-accent)]'
            : 'border-[var(--color-border-soft)] bg-[var(--color-surface-2)] hover:border-[var(--color-border)]'
      } ${unlocked === false && !reachable ? 'opacity-45' : ''}`}
    >
      <span
        className="absolute right-1 top-1 rounded px-1 text-[10px] font-bold tabular-nums"
        style={{ color: t.anc ? 'var(--color-accent-2)' : 'var(--color-brand)', background: 'var(--color-surface)' }}
      >
        {t.cost}
      </span>
      {unlocked && (
        <span className="absolute left-1 top-1 grid h-4 w-4 place-items-center rounded-full bg-[var(--color-good)] text-[var(--color-bg)]">
          <Check size={11} strokeWidth={3} />
        </span>
      )}
      {t.icon ? <img src={t.icon} alt="" width={40} height={40} loading="lazy" /> : <Package size={36} className="text-[var(--color-faint)]" />}
      <span className="line-clamp-2 text-[10px] leading-tight text-[var(--color-muted)]">{t.name}</span>
    </button>
  )
}

function MatChip({ id, qty, items }: { id: string; qty: number; items: Map<string, ItemCatalogEntry> | null }) {
  const it = items?.get(id)
  return (
    <Link to={`/objets?objet=${encodeURIComponent(id)}`} className="inline-flex items-center gap-1.5 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-1.5 py-0.5 text-xs hover:border-[var(--color-border)] hover:text-[var(--color-brand)]">
      {it?.icon && <img src={it.icon} alt="" width={18} height={18} />}
      <b className="tabular-nums">{qty}</b>
      <span className="text-[var(--color-muted)]">{it && it.name !== '-' ? it.name : id}</span>
    </Link>
  )
}

function TechDetail({ t, byId, items, unlocked, onSelect }: { t: EncyTech; byId: Map<string, EncyTech>; items: Map<string, ItemCatalogEntry> | null; unlocked: boolean | null; onSelect: (id: string) => void }) {
  const req = t.req ? byId.get(t.req) : null
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center gap-3">
        {t.icon ? <img src={t.icon} alt="" width={56} height={56} /> : <Package size={40} className="text-[var(--color-faint)]" />}
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{t.name}</h2>
          {t.nameEn && <div className="text-[11px] text-[var(--color-faint)]">{t.nameEn}</div>}
        </div>
      </div>
      <div className="mb-3 flex flex-wrap gap-1.5 text-xs">
        <span className="chip bg-[var(--color-surface-2)]">Niveau {t.lv}</span>
        <span className="chip bg-[var(--color-surface-2)]" style={{ color: t.anc ? 'var(--color-accent-2)' : 'var(--color-brand)' }}>
          {t.cost} point{t.cost > 1 ? 's' : ''} {t.anc ? 'antique' + (t.cost > 1 ? 's' : '') : 'de technologie'}
        </span>
        <span className="chip bg-[var(--color-surface-2)] text-[var(--color-muted)]">{t.kind === 's' ? 'Construction' : 'Recette'}</span>
        {unlocked === true && <span className="chip bg-[color-mix(in_srgb,var(--color-good)_14%,transparent)] text-[var(--color-good)]"><Check size={12} /> Débloquée</span>}
        {unlocked === false && <span className="chip bg-[var(--color-surface-2)] text-[var(--color-faint)]"><Lock size={12} /> Pas encore débloquée</span>}
      </div>
      {t.boss && (
        <p className="mb-2 flex items-center gap-1.5 text-xs text-[var(--color-warn)]">
          <Crown size={13} /> Nécessite d'avoir vaincu {bossDisplayName(t.boss)}
        </p>
      )}
      {req && (
        <p className="mb-2 text-xs text-[var(--color-muted)]">
          Nécessite la technologie{' '}
          <button onClick={() => onSelect(req.id)} className="font-semibold text-[var(--color-brand)] hover:underline">{req.name}</button> (niv. {req.lv})
        </p>
      )}
      {t.d && <p className="mb-3 whitespace-pre-line text-sm text-[var(--color-muted)]">{t.d.replace(/\|/g, '')}</p>}

      {t.items && t.items.length > 0 && (
        <div className="mb-3">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]"><Hammer size={12} /> Recettes débloquées</div>
          <div className="space-y-2">
            {t.items.map((id) => {
              const it = items?.get(id)
              return (
                <div key={id} className="rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-2">
                  <Link to={`/objets?objet=${encodeURIComponent(id)}`} className="flex items-center gap-2 text-sm font-semibold hover:text-[var(--color-brand)]">
                    {it?.icon && <img src={it.icon} alt="" width={24} height={24} />}
                    {it && it.name !== '-' ? it.name : id}
                  </Link>
                  {it?.recipe && it.recipe.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {it.recipe.map((m, i) => (
                        <span key={i} className="inline-flex items-center gap-1 rounded border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-1.5 py-0.5 text-xs">
                          {m.icon && <img src={m.icon} alt="" width={16} height={16} />}
                          {m.qty != null && <b className="tabular-nums">{m.qty}</b>}
                          <span className="text-[var(--color-muted)]">{m.name}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {t.st && t.st.length > 0 && (
        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--color-faint)]">
            <Hammer size={12} /> {t.st.length > 1 ? `${t.st.length} constructions` : 'Matériaux de construction'}
          </div>
          <div className="space-y-2">
            {t.st.map((s, i) => (
              <div key={i} className={t.st!.length > 1 ? 'rounded border border-[var(--color-border-soft)] bg-[var(--color-surface-2)] p-2' : ''}>
                {t.st!.length > 1 && <div className="mb-1 text-xs font-semibold text-[var(--color-muted)]" title="Nom anglais (pas de nom français dans les données)">{s.n}</div>}
                <div className="flex flex-wrap gap-1">
                  {s.m.map(([id, qty]) => <MatChip key={id} id={id} qty={qty} items={items} />)}
                  {s.m.length === 0 && <span className="text-xs text-[var(--color-faint)]">Aucun matériau</span>}
                </div>
                {s.w ? <div className="mt-1 text-[10px] text-[var(--color-faint)]">Charge de travail : {s.w.toLocaleString('fr-FR')}</div> : null}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function TechTab({ tech, selectedId, onSelect }: { tech: EncyTech[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const importedSave = useStore((s) => s.importedSave)
  const selectedPlayerUid = useStore((s) => s.selectedPlayerUid)
  const player = playerOf(importedSave, selectedPlayerUid)
  const unlockedSet = useMemo(() => (player?.techUnlocked ? new Set(player.techUnlocked) : null), [player])
  const [items, setItems] = useState<Map<string, ItemCatalogEntry> | null>(null)
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<KindFilter>('all')
  const [type, setType] = useState<TypeFilter>('all')
  const [hideDone, setHideDone] = useState(false)

  useEffect(() => {
    loadItemsCatalog().then((cat) => setItems(new Map(cat.map((i) => [i.id, i]))))
  }, [])

  const byId = useMemo(() => new Map(tech.map((t) => [t.id, t])), [tech])
  const filtered = useMemo(() => {
    const nq = norm(q.trim())
    return tech.filter(
      (t) =>
        (kind === 'all' || t.kind === kind) &&
        (type === 'all' || (type === 'anc' ? t.anc : !t.anc)) &&
        (!hideDone || !unlockedSet?.has(t.id)) &&
        (!nq || norm(`${t.name} ${t.nameEn ?? ''}`).includes(nq)),
    )
  }, [tech, q, kind, type, hideDone, unlockedSet])
  const levels = useMemo(() => {
    const m = new Map<number, EncyTech[]>()
    for (const t of filtered) {
      if (!m.has(t.lv)) m.set(t.lv, [])
      m.get(t.lv)!.push(t)
    }
    return [...m.entries()].sort((a, b) => a[0] - b[0])
  }, [filtered])

  const current = (selectedId && byId.get(selectedId)) || filtered[0] || null
  const isUnlocked = (t: EncyTech) => (unlockedSet ? unlockedSet.has(t.id) : null)
  const done = unlockedSet ? tech.filter((t) => unlockedSet.has(t.id)).length : 0
  const lvl = player?.level ?? 0

  return (
    <>
      {player && (
        <div className="card mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 p-3 text-sm">
          <span className="font-semibold">{player.name}</span>
          {player.level != null && <span className="text-[var(--color-muted)]">Niveau <b className="text-[var(--color-ink)]">{player.level}</b></span>}
          {unlockedSet ? (
            <span className="text-[var(--color-muted)]"><b className="text-[var(--color-ink)]">{done}</b>/{tech.length} technologies débloquées</span>
          ) : (
            <span className="text-xs text-[var(--color-warn)]">Réimporte ta partie dans « Ma partie » pour voir tes technologies débloquées.</span>
          )}
          {player.techPoint != null && <span className="text-[var(--color-muted)]"><b className="text-[var(--color-brand)]">{player.techPoint}</b> points de technologie</span>}
          {player.bossTechPoint != null && <span className="text-[var(--color-muted)]"><b className="text-[var(--color-accent-2)]">{player.bossTechPoint}</b> points antiques</span>}
        </div>
      )}
      <div className="card mb-3 flex flex-wrap items-center gap-2 p-3">
        <SearchBox value={q} onChange={setQ} placeholder="Rechercher une technologie…" />
        <div className="flex flex-wrap gap-1.5">
          <Chip on={kind === 'all'} onClick={() => setKind('all')}>Tout</Chip>
          <Chip on={kind === 's'} onClick={() => setKind('s')}>Constructions</Chip>
          <Chip on={kind === 'i'} onClick={() => setKind('i')}>Recettes</Chip>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip on={type === 'all'} onClick={() => setType('all')}>Standard + antiques</Chip>
          <Chip on={type === 'std'} onClick={() => setType('std')}>Standard</Chip>
          <Chip on={type === 'anc'} onClick={() => setType('anc')} title="Technologies antiques : points gagnés contre les boss">Antiques</Chip>
        </div>
        {unlockedSet && (
          <label className="flex items-center gap-1.5 text-xs text-[var(--color-muted)]">
            <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Masquer les débloquées
          </label>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="card max-h-[calc(100vh-260px)] overflow-y-auto p-3">
          <div className="mb-2 text-xs text-[var(--color-faint)]">{filtered.length} technologie{filtered.length > 1 ? 's' : ''}</div>
          {levels.map(([lv, list]) => (
            <div key={lv} className="flex gap-3 border-t border-[var(--color-border-soft)] py-2 first:border-t-0">
              <div className={`w-10 shrink-0 pt-1 text-center text-sm font-extrabold ${player && lv > lvl ? 'text-[var(--color-faint)]' : 'text-[var(--color-brand)]'}`} title={player && lv > lvl ? 'Niveau pas encore atteint' : undefined}>
                {lv}
              </div>
              <div className="flex flex-1 flex-wrap gap-1.5">
                {list.map((t) => (
                  <TechTile key={t.id} t={t} unlocked={isUnlocked(t)} reachable={!player || lv <= lvl} selected={current?.id === t.id} onClick={() => onSelect(t.id)} />
                ))}
              </div>
            </div>
          ))}
          {levels.length === 0 && <p className="p-3 text-sm text-[var(--color-faint)]">Aucune technologie trouvée.</p>}
        </div>
        <div className="lg:sticky lg:top-4 lg:self-start">
          {current ? <TechDetail t={current} byId={byId} items={items} unlocked={isUnlocked(current)} onSelect={onSelect} /> : null}
        </div>
      </div>
    </>
  )
}

// ------------------------------------------------------------------ page

export function EncyclopediaPage() {
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState<Encyclopedia | null>(null)
  const [modalPal, setModalPal] = useState<Pal | null>(null)
  const raw = params.get('onglet')
  const tab: TabId = raw === 'passifs' || raw === 'technologies' ? raw : 'competences'

  useEffect(() => {
    loadEncyclopedia().then(setData)
  }, [])

  const setTab = (t: TabId) => setParams(t === 'competences' ? {} : { onglet: t }, { replace: true })
  const selectTech = (id: string) => setParams({ onglet: 'technologies', tech: id }, { replace: true })

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: 'competences', label: 'Compétences actives', count: data?.skills.length },
    { id: 'passifs', label: 'Passifs', count: data?.passives.length },
    { id: 'technologies', label: 'Technologies', count: data?.tech.length },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Encyclopédie"
        title="Compétences & technologies"
        subtitle="Compétences actives (fruits, Pals qui les apprennent), passifs des Pals et arbre des technologies avec leurs matériaux."
        actions={<Library size={20} className="text-[var(--color-brand)]" />}
      />

      <div className="mb-3 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const on = t.id === tab
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              style={{ clipPath: TAB_CLIP }}
              className={`flex items-center gap-2 border px-5 py-2 text-sm font-bold transition-colors ${
                on
                  ? 'border-[color-mix(in_srgb,var(--color-brand)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_15%,transparent)] text-[var(--color-brand)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {t.label}
              {t.count != null && <span className="text-[11px] font-semibold opacity-75">{t.count}</span>}
            </button>
          )
        })}
      </div>

      {!data ? (
        <div className="card grid place-items-center gap-2 py-20 text-[var(--color-muted)]">
          <Loader2 size={24} className="animate-spin" /> Chargement de l'encyclopédie…
        </div>
      ) : tab === 'competences' ? (
        <SkillsTab skills={data.skills} onPal={setModalPal} />
      ) : tab === 'passifs' ? (
        <PassivesTab list={data.passives} onPal={setModalPal} />
      ) : (
        <TechTab tech={data.tech} selectedId={params.get('tech')} onSelect={selectTech} />
      )}

      <p className="mt-3 text-[11px] text-[var(--color-faint)]">
        Noms et descriptions : paldb.cc · valeurs et technologies : données du jeu (PalworldSaveTools).
      </p>

      <PalDetailModal pal={modalPal} onClose={() => setModalPal(null)} />
    </>
  )
}
