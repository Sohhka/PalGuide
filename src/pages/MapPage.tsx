import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MapPin, Home, Castle, Crown, X, Loader2, ArrowRight, Check, EyeOff, Eraser, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { PageHeader } from '../components/PageHeader'
import { PanZoom } from '../components/PanZoom'
import { PalPickerButton } from '../components/PalPicker'
import { useStore } from '../store/useStore'
import { basesFromImport, fastTravelUnlocked, playerOf } from '../lib/savedata'
import {
  RELIC_TYPES, RELIC_BY_ITEM, RELIC_TOTALS, RELIC_TOTAL, RELIC_NAMES, NOTE_TOTAL,
  checkScope, collectProgress, pointId, relicIcon,
} from '../lib/collectibles'
import type { CollectProgress } from '../lib/collectibles'
import { loadSpawns } from '../data'
import type { MapId } from '../data'
import type { Pal } from '../lib/types'
import mapData from '../data/map.json'

interface FastTravel { guid: string; id: string; name: string; fx: number; fy: number }
interface Boss { n: string; lv?: number; fx: number; fy: number }
interface PoiMeta { id: string; label: string; icon: string | null }
interface Poi { fx: number; fy: number; n?: string; lv?: number; time?: string; t?: string; k?: string; i?: string }
interface Bounds { minX: number; maxX: number; minY: number; maxY: number }
interface GameMap {
  id: MapId
  label: string
  image: string
  bounds: Bounds
  fastTravel: FastTravel[]
  towers: Boss[]
  poi: Record<string, Poi[]>
}
const DATA = mapData as unknown as { poiMeta: PoiMeta[]; maps: GameMap[] }
const MAPS = DATA.maps
const OTHER: Record<MapId, MapId> = { palpagos: 'tree', tree: 'palpagos' }
// Paramètre d'URL lisible : #/carte?carte=arbre
const PARAM: Record<MapId, string> = { palpagos: 'palpagos', tree: 'arbre' }

const BASE_W = 1400
// Onglets angulaires, comme la barre de navigation
const TAB_CLIP = 'polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%)'

// Couleur de repli pour les catégories sans icône officielle.
const POI_COLOR: Record<string, string> = { fishing: '#3aa6e0', ore: '#cf9a54' }
// Calques actifs par défaut (les légers ; les gros restent à activer à la demande).
const DEFAULT_ON = new Set(['fasttravel', 'towers', 'bases', 'effigy', 'dungeon', 'alpha'])

/** Coordonnées monde (save) -> fraction de l'image, avec les bornes de la carte. */
function toFraction(b: Bounds, x: number, y: number) {
  return { fx: (y - b.minY) / (b.maxY - b.minY), fy: 1 - (x - b.minX) / (b.maxX - b.minX) }
}
const inside = (p: { fx: number; fy: number }) => p.fx >= 0 && p.fx <= 1 && p.fy >= 0 && p.fy <= 1

function LayerToggle({ active, onClick, color, icon, label }: { active: boolean; onClick: () => void; color: string; icon: ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className="chip border transition-colors"
      style={{
        color: active ? color : 'var(--color-faint)',
        background: active ? `color-mix(in srgb, ${color} 14%, transparent)` : 'var(--color-surface-2)',
        borderColor: active ? `color-mix(in srgb, ${color} 45%, transparent)` : 'var(--color-border)',
        opacity: active ? 1 : 0.55,
      }}
    >
      {icon}
      {label}
    </button>
  )
}

function FTMarker({ f, unlocked, known }: { f: FastTravel; unlocked: boolean; known: boolean }) {
  const locked = known && !unlocked // verrouillé (partie importée) -> icône grisée
  return (
    <div className="absolute" style={{ left: `${f.fx * 100}%`, top: `${f.fy * 100}%`, transform: 'translate(-50%, -50%)' }}>
      <div className="group relative grid place-items-center" style={{ transform: 'scale(calc(1 / var(--pz-scale, 1)))' }}>
        <img
          src="img/map-icons/T_icon_compass_FTtower.png"
          width={22}
          height={22}
          alt=""
          loading="lazy"
          className="block"
          style={
            locked
              ? { filter: 'grayscale(1) brightness(0.7) drop-shadow(0 0 2px rgba(0,0,0,0.9))', opacity: 0.55 }
              : known && unlocked
                ? { filter: 'drop-shadow(0 0 3px var(--color-good)) drop-shadow(0 0 2px rgba(0,0,0,0.9))' }
                : { filter: 'drop-shadow(0 0 2px rgba(0,0,0,0.95))' }
          }
        />
        <div className="pointer-events-none absolute left-1/2 top-full z-10 mt-1 hidden -translate-x-1/2 whitespace-nowrap rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-ink)] shadow-lg group-hover:block">
          {f.name}{known && <span className={unlocked ? 'text-[var(--color-good)]' : 'text-[var(--color-faint)]'}> · {unlocked ? 'débloqué' : 'verrouillé'}</span>}
        </div>
      </div>
    </div>
  )
}

function IconOnMap({ fx, fy, size, children }: { fx: number; fy: number; size?: number; children: ReactNode }) {
  return (
    <div className="absolute" style={{ left: `${fx * 100}%`, top: `${fy * 100}%`, transform: 'translate(-50%, -50%)' }}>
      <div style={{ transform: 'scale(calc(1 / var(--pz-scale, 1)))', width: size, height: size }} className="grid place-items-center">
        {children}
      </div>
    </div>
  )
}

/** Marqueur POI léger (tooltip natif via title, pour supporter des milliers de points). */
function PoiMarker({ e, icon, color }: { e: Poi; icon: string | null; color: string }) {
  const title = `${e.n ?? ''}${e.lv ? ` · Nv ${e.lv}` : ''}${e.time ? ` · ${e.time === 'night' ? 'nuit' : 'jour'}` : ''}`.trim()
  return (
    <div className="absolute" style={{ left: `${e.fx * 100}%`, top: `${e.fy * 100}%`, transform: 'translate(-50%, -50%)' }} title={title || undefined}>
      <div style={{ transform: 'scale(calc(1 / var(--pz-scale, 1)))' }}>
        {icon ? (
          <img src={icon} width={20} height={20} alt="" className="block drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]" loading="lazy" />
        ) : (
          <div className="rounded-full border border-white/70" style={{ width: 8, height: 8, background: color }} />
        )}
      </div>
    </div>
  )
}

/** Effigie / note : cliquable pour la cocher ; grisée avec une coche une fois trouvée. */
function CollectMarker({ e, icon, found, auto, title, onToggle }: {
  e: Poi
  icon: string | null
  found: boolean
  /** trouvée d'après la save (pas de coche manuelle possible) */
  auto: boolean
  title: string
  onToggle: () => void
}) {
  return (
    <div className="absolute" style={{ left: `${e.fx * 100}%`, top: `${e.fy * 100}%`, transform: 'translate(-50%, -50%)' }}>
      <button
        type="button"
        onClick={auto ? undefined : onToggle}
        title={title}
        className={`relative block ${auto ? 'cursor-default' : 'cursor-pointer'}`}
        style={{ transform: 'scale(calc(1 / var(--pz-scale, 1)))' }}
      >
        {icon ? (
          <img
            src={icon}
            width={22}
            height={22}
            alt=""
            loading="lazy"
            className="block drop-shadow-[0_0_2px_rgba(0,0,0,0.95)]"
            style={found ? { filter: 'grayscale(1) brightness(0.85) drop-shadow(0 0 2px rgba(0,0,0,0.95))', opacity: 0.5 } : undefined}
          />
        ) : (
          <div className="rounded-full border border-white/70" style={{ width: 10, height: 10, background: '#aaa', opacity: found ? 0.5 : 1 }} />
        )}
        {found && (
          <span className="absolute -bottom-1 -right-1 grid h-3 w-3 place-items-center rounded-full border border-black/40 bg-[var(--color-good)] text-[#04222c]">
            <Check size={9} strokeWidth={4} />
          </span>
        )}
      </button>
    </div>
  )
}

/** Panneau « Collecte » : progression des effigies par type (save) et des notes, coches manuelles. */
function CollectPanel({ prog, hasSave, showEffigies, effigyHere, relicFilter, onFilter, checksByItem, noteChecks, notesFoundHere, notesHere, hideFound, onHideFound, checkCount, onClear }: {
  prog: CollectProgress
  hasSave: boolean
  showEffigies: boolean
  effigyHere: Record<string, number>
  relicFilter: string | null
  onFilter: (item: string | null) => void
  checksByItem: Record<string, number>
  noteChecks: number
  notesFoundHere: number
  notesHere: number
  hideFound: boolean
  onHideFound: (v: boolean) => void
  checkCount: number
  onClear: () => void
}) {
  return (
    <div className="mb-3 border border-[var(--color-border-soft)] bg-[var(--color-bg-soft)] p-3">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Collecte :</span>
        {prog.relicsKnown ? (
          <span className="text-sm">
            Effigies <strong className="tabular-nums">{prog.relicCount}</strong><span className="text-[var(--color-faint)]">/{RELIC_TOTAL}</span>
            {prog.notesKnown && (
              <>
                {' '}· Notes <strong className="tabular-nums">{prog.notes.size}</strong><span className="text-[var(--color-faint)]">/{NOTE_TOTAL}</span>
              </>
            )}
            <span className="text-xs text-[var(--color-faint)]"> (d'après ta save)</span>
          </span>
        ) : (
          <span className="text-xs text-[var(--color-faint)]">
            {hasSave ? 'Réimporte ta partie (« Ma partie ») pour lire tes effigies et notes.' : 'Importe ta partie (« Ma partie ») pour lire tes effigies et notes ramassées.'}
          </span>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs">
            <input type="checkbox" checked={hideFound} onChange={(e) => onHideFound(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--color-brand)]" />
            <EyeOff size={13} /> Masquer les trouvées
          </label>
          {checkCount > 0 && (
            <button className="chip border border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-bad)]" onClick={onClear} title="Effacer toutes tes coches de cette partie">
              <Eraser size={12} /> Effacer mes coches ({checkCount})
            </button>
          )}
        </div>
      </div>

      {showEffigies && (
        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {RELIC_TYPES.map((r) => {
            const total = RELIC_TOTALS[r.item] ?? 0
            const got = prog.relicsByItem[r.item] ?? 0
            const done = prog.completeItems.has(r.item)
            const on = relicFilter === r.item
            const here = effigyHere[r.item] ?? 0
            const ticked = checksByItem[r.item] ?? 0
            return (
              <button
                key={r.item}
                onClick={() => onFilter(on ? null : r.item)}
                title={on ? 'Afficher toutes les statues' : `N'afficher que les statues de ce type${here ? '' : ' (aucune sur cette carte)'}`}
                className={`flex items-center gap-2 border px-2 py-1.5 text-left transition-colors ${
                  on ? 'border-[var(--color-brand)] bg-[color-mix(in_srgb,var(--color-brand)_12%,transparent)]' : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-brand)]'
                } ${here ? '' : 'opacity-60'}`}
              >
                <img src={relicIcon(r.item)} width={26} height={26} alt="" className="shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-xs font-bold">{RELIC_NAMES[r.item] ?? r.item}</span>
                    <span className={`shrink-0 text-xs font-bold tabular-nums ${done ? 'text-[var(--color-good)]' : ''}`}>
                      {prog.relicsKnown ? <>{got}<span className="font-normal text-[var(--color-faint)]">/{total}</span></> : total}
                      {done && <Check size={11} className="ml-0.5 inline" strokeWidth={3} />}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2 text-[10px] text-[var(--color-faint)]">
                    <span className="truncate">{r.bonus}</span>
                    <span className="shrink-0">{here === total ? '' : here ? `${here} ici` : 'autre carte'}{ticked ? `${here === total ? '' : ' · '}${ticked} cochée${ticked > 1 ? 's' : ''}` : ''}</span>
                  </span>
                  {prog.relicsKnown && total > 0 && (
                    <span className="mt-0.5 block h-1 overflow-hidden rounded-full bg-[var(--color-surface-3)]">
                      <span className="block h-full rounded-full" style={{ width: `${Math.min(100, (got / total) * 100)}%`, background: done ? 'var(--color-good)' : 'var(--color-brand)' }} />
                    </span>
                  )}
                </span>
              </button>
            )
          })}
        </div>
      )}

      <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[var(--color-faint)]">
        <Info size={13} className="mt-px shrink-0" />
        <span>
          Ta save dit combien de statues de chaque type tu as ramassées, mais pas lesquelles : clique sur une statue de la carte pour la cocher
          (mémorisé dans PalGuide, pour cette partie). Un type terminé est coché d'office.
          {notesHere > 0 && (prog.notesKnown
            ? ` Les notes lues sont reconnues automatiquement (${notesFoundHere}/${notesHere} sur cette carte${noteChecks ? `, ${noteChecks} cochée${noteChecks > 1 ? 's' : ''} à la main` : ''}).`
            : ' Les notes se cochent aussi d\'un clic.')}
        </span>
      </p>
    </div>
  )
}

export function MapPage() {
  const { importedSave, selectedPlayerUid, mapChecks, toggleMapCheck, clearMapChecks } = useStore()
  const [params, setParams] = useSearchParams()
  const mapId: MapId = params.get('carte') === PARAM.tree ? 'tree' : 'palpagos'
  const map = MAPS.find((m) => m.id === mapId) ?? MAPS[0]
  const setMap = (id: MapId) => setParams((p) => { const n = new URLSearchParams(p); n.set('carte', PARAM[id]); return n }, { replace: true })

  const [active, setActive] = useState<Set<string>>(() => new Set(DEFAULT_ON))
  const toggle = (id: string) => setActive((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })

  const known = !!importedSave
  const unlockedSet = useMemo(() => fastTravelUnlocked(importedSave, selectedPlayerUid), [importedSave, selectedPlayerUid])
  const unlockedOn = (m: GameMap) => m.fastTravel.filter((f) => unlockedSet.has(f.guid)).length
  const bases = useMemo(() => basesFromImport(importedSave).map((b) => toFraction(map.bounds, b.x, b.y)).filter(inside), [importedSave, map])

  // Collecte : effigies par type (save) + notes lues (save) + coches manuelles (par partie)
  const player = useMemo(() => playerOf(importedSave, selectedPlayerUid), [importedSave, selectedPlayerUid])
  const prog = useMemo(() => collectProgress(player?.progress), [player])
  const scope = checkScope(importedSave, selectedPlayerUid)
  const checks = useMemo(() => new Set(mapChecks[scope] ?? []), [mapChecks, scope])
  const [hideFound, setHideFound] = useState(false)
  const [relicFilter, setRelicFilter] = useState<string | null>(null)
  const effigyAuto = (e: Poi) => !!e.t && prog.completeItems.has(e.t)
  const noteAuto = (e: Poi) => !!e.k && prog.notes.has(e.k)
  const effigyFound = (e: Poi) => effigyAuto(e) || checks.has(pointId('effigy', e))
  const noteFound = (e: Poi) => noteAuto(e) || checks.has(pointId('note', e))
  const effigyHere = useMemo(() => {
    const c: Record<string, number> = {}
    for (const e of map.poi.effigy ?? []) if (e.t) c[e.t] = (c[e.t] ?? 0) + 1
    return c
  }, [map])
  // Coches de CETTE carte (le bouton « Effacer » reste global à la partie)
  const checksByItem = useMemo(() => {
    const c: Record<string, number> = {}
    for (const e of map.poi.effigy ?? []) if (e.t && checks.has(pointId('effigy', e))) c[e.t] = (c[e.t] ?? 0) + 1
    return c
  }, [checks, map])
  const noteChecks = useMemo(() => (map.poi.note ?? []).filter((e) => !noteAuto(e) && checks.has(pointId('note', e))).length, [checks, map, prog])
  const notesHere = map.poi.note?.length ?? 0
  const notesFoundHere = (map.poi.note ?? []).filter(noteAuto).length

  const poiMeta = DATA.poiMeta.filter((m) => (map.poi[m.id]?.length ?? 0) > 0)
  const activePoiCount = poiMeta.filter((m) => active.has(m.id)).reduce((n, m) => n + map.poi[m.id].length, 0)

  // Apparition d'un Pal : points rouges à ses lieux de spawn, sur chaque carte (chargés à la demande)
  const [spawnPal, setSpawnPal] = useState<Pal | null>(null)
  const [spawnPts, setSpawnPts] = useState<Record<MapId, [number, number][]> | null>(null)
  useEffect(() => {
    if (!spawnPal) { setSpawnPts(null); return }
    let cancel = false
    setSpawnPts(null)
    Promise.all([loadSpawns('palpagos'), loadSpawns('tree')]).then(([a, b]) => {
      if (!cancel) setSpawnPts({ palpagos: a[spawnPal.key] ?? [], tree: b[spawnPal.key] ?? [] })
    })
    return () => { cancel = true }
  }, [spawnPal])
  const here = spawnPts?.[mapId] ?? []
  const elsewhere = spawnPts?.[OTHER[mapId]] ?? []
  const otherMap = MAPS.find((m) => m.id === OTHER[mapId])

  return (
    <>
      <PageHeader
        eyebrow="Carte"
        title="Carte interactive"
        subtitle="Palpagos et l'Arbre-Monde : voyage rapide, boss, tes bases, coffres, œufs, effigies et notes à cocher, donjons, PNJ, arbres à fruits… Active les calques."
      />

      <div className="mb-3 flex flex-wrap gap-2">
        {MAPS.map((m) => {
          const on = m.id === mapId
          return (
            <button
              key={m.id}
              onClick={() => setMap(m.id)}
              style={{ clipPath: TAB_CLIP }}
              className={`flex items-center gap-2 border px-5 py-2 text-sm font-bold transition-colors ${
                on
                  ? 'border-[color-mix(in_srgb,var(--color-brand)_55%,transparent)] bg-[color-mix(in_srgb,var(--color-brand)_15%,transparent)] text-[var(--color-brand)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              {m.label}
              {known && <span className="text-[11px] font-semibold opacity-75">{unlockedOn(m)}/{m.fastTravel.length}</span>}
            </button>
          )
        })}
      </div>

      <div className="card p-3">
        {/* Apparition d'un Pal */}
        <div className="mb-3 flex flex-wrap items-center gap-2 border-b border-[var(--color-border-soft)] pb-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Apparition d'un Pal :</span>
          <div className="w-60"><PalPickerButton value={spawnPal} onChange={setSpawnPal} placeholder="Choisir un Pal…" /></div>
          {spawnPal && (
            <span className="chip bg-[color-mix(in_srgb,var(--color-bad)_15%,transparent)] text-[var(--color-bad)]">
              {!spawnPts ? <Loader2 size={12} className="animate-spin" /> : <span className="h-2 w-2 rounded-full bg-[var(--color-bad)]" />}
              {!spawnPts
                ? 'chargement…'
                : here.length
                  ? `${here.length} lieux d'apparition ici`
                  : elsewhere.length
                    ? 'aucun sur cette carte'
                    : 'aucun spawn sauvage (boss/variant ?)'}
            </span>
          )}
          {spawnPal && elsewhere.length > 0 && otherMap && (
            <button className="chip border border-[var(--color-border)] text-[var(--color-brand)] hover:bg-[var(--color-surface-2)]" onClick={() => setMap(otherMap.id)}>
              {elsewhere.length} sur {otherMap.label === "L'Arbre-Monde" ? "l'Arbre-Monde" : otherMap.label} <ArrowRight size={12} />
            </button>
          )}
          {spawnPal && (
            <button className="rounded p-1 text-[var(--color-faint)] hover:text-[var(--color-bad)]" onClick={() => setSpawnPal(null)} title="Effacer">
              <X size={14} />
            </button>
          )}
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-faint)]">Calques :</span>
          <LayerToggle
            active={active.has('fasttravel')}
            onClick={() => toggle('fasttravel')}
            color="var(--color-brand)"
            icon={<MapPin size={13} />}
            label={known ? `Voyage rapide (${unlockedOn(map)}/${map.fastTravel.length})` : `Voyage rapide (${map.fastTravel.length})`}
          />
          <LayerToggle
            active={active.has('towers')}
            onClick={() => toggle('towers')}
            color="var(--color-bad)"
            icon={mapId === 'tree' ? <Crown size={13} /> : <Castle size={13} />}
            label={`${mapId === 'tree' ? 'Boss' : 'Tours'} (${map.towers.length})`}
          />
          <LayerToggle active={active.has('bases')} onClick={() => toggle('bases')} color="var(--rar-legendary)" icon={<Home size={13} />} label={`Bases (${bases.length})`} />
          {poiMeta.map((m) => (
            <LayerToggle
              key={m.id}
              active={active.has(m.id)}
              onClick={() => toggle(m.id)}
              color={POI_COLOR[m.id] ?? 'var(--color-accent-2)'}
              icon={m.icon ? <img src={m.icon} width={14} height={14} alt="" /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: POI_COLOR[m.id] ?? '#888' }} />}
              label={`${m.label} (${map.poi[m.id].length})`}
            />
          ))}
          {activePoiCount > 4000 && <span className="text-[10px] text-[var(--color-warn)]">Beaucoup de marqueurs actifs — le zoom peut ralentir.</span>}
        </div>

        {(active.has('effigy') || active.has('note')) && (
          <CollectPanel
            prog={prog}
            hasSave={known}
            showEffigies={active.has('effigy')}
            effigyHere={effigyHere}
            relicFilter={relicFilter}
            onFilter={setRelicFilter}
            checksByItem={checksByItem}
            noteChecks={noteChecks}
            notesFoundHere={notesFoundHere}
            notesHere={notesHere}
            hideFound={hideFound}
            onHideFound={setHideFound}
            checkCount={checks.size}
            onClear={() => { if (window.confirm('Effacer toutes tes coches d\'effigies et de notes pour cette partie ?')) clearMapChecks(scope) }}
          />
        )}

        <PanZoom key={mapId} height="74vh">
          <div className="relative select-none" style={{ width: BASE_W }}>
            <img src={map.image} alt={`Carte : ${map.label}`} draggable={false} style={{ width: BASE_W, height: 'auto', display: 'block' }} />
            {/* POI (calques paldb) */}
            {poiMeta.filter((m) => active.has(m.id)).map((m) => {
              if (m.id === 'effigy') {
                return map.poi.effigy.map((e, i) => {
                  if (relicFilter && e.t !== relicFilter) return null
                  const found = effigyFound(e)
                  if (found && hideFound) return null
                  const auto = effigyAuto(e)
                  const r = e.t ? RELIC_BY_ITEM.get(e.t) : undefined
                  const status = auto ? 'toutes les statues de ce type sont ramassées (save)' : found ? 'cochée — clic pour décocher' : 'clic pour la cocher comme trouvée'
                  return (
                    <CollectMarker key={`ef${i}`} e={e} icon={e.t ? relicIcon(e.t) : m.icon} found={found} auto={auto}
                      title={`${e.n ?? 'Effigie'}${r ? ` · ${r.bonus}` : ''}\n${status}`}
                      onToggle={() => toggleMapCheck(scope, pointId('effigy', e))} />
                  )
                })
              }
              if (m.id === 'note') {
                return map.poi.note.map((e, i) => {
                  const found = noteFound(e)
                  if (found && hideFound) return null
                  const auto = noteAuto(e)
                  const status = auto ? 'lue (save)' : found ? 'cochée — clic pour décocher' : 'clic pour la cocher comme lue'
                  return (
                    <CollectMarker key={`nt${i}`} e={e} icon={m.icon} found={found} auto={auto}
                      title={`${e.n ?? 'Note'}\n${status}`}
                      onToggle={() => toggleMapCheck(scope, pointId('note', e))} />
                  )
                })
              }
              return map.poi[m.id].map((e, i) => <PoiMarker key={`${m.id}${i}`} e={e} icon={m.icon} color={POI_COLOR[m.id] ?? '#aaa'} />)
            })}
            {/* Voyage rapide (état save) */}
            {active.has('fasttravel') && map.fastTravel.map((f) => <FTMarker key={f.guid} f={f} known={known} unlocked={unlockedSet.has(f.guid)} />)}
            {/* Tours de boss / boss de l'Arbre-Monde */}
            {active.has('towers') && map.towers.map((t, i) => (
              <IconOnMap key={i} fx={t.fx} fy={t.fy} size={20}>
                <div
                  className="grid place-items-center rounded-sm border border-white/90 text-white shadow-[0_0_5px_rgba(0,0,0,0.9)]"
                  style={{ width: 20, height: 20, background: 'var(--color-bad)' }}
                  title={`${t.n}${t.lv ? ` · Nv ${t.lv}` : ''}`}
                >
                  {mapId === 'tree' ? <Crown size={12} /> : <Castle size={12} />}
                </div>
              </IconOnMap>
            ))}
            {/* Bases */}
            {active.has('bases') && bases.map((b, i) => (
              <IconOnMap key={i} fx={b.fx} fy={b.fy} size={18}>
                <div className="grid place-items-center rounded-sm border border-white/90 text-white shadow-[0_0_5px_rgba(0,0,0,0.9)]" style={{ width: 18, height: 18, background: 'var(--rar-legendary)' }} title={`Base #${i + 1}`}>
                  <Home size={11} />
                </div>
              </IconOnMap>
            ))}
            {/* Apparition d'un Pal : points rouges (au-dessus de tout) */}
            {here.map(([fx, fy], i) => (
              <div key={`sp${i}`} className="pointer-events-none absolute z-20" style={{ left: `${fx * 100}%`, top: `${fy * 100}%`, transform: 'translate(-50%, -50%)' }}>
                <div style={{ transform: 'scale(calc(1 / var(--pz-scale, 1)))' }}>
                  <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#ff3b3b', border: '1px solid rgba(255,255,255,0.85)', boxShadow: '0 0 3px rgba(255,0,0,0.9)' }} />
                </div>
              </div>
            ))}
          </div>
        </PanZoom>

        <p className="mt-2 text-[11px] text-[var(--color-faint)]">
          Molette : zoom · Glisser : déplacer · Survole un marqueur pour son nom, clique sur une effigie ou une note pour la cocher.{' '}
          {known ? 'Voyage rapide : icône pleine = débloqué, grisée = verrouillé.' : 'Importe ta partie (« Ma partie ») pour tes points débloqués et tes bases.'}{' '}
          Fonds de carte et voyage rapide : PalworldSaveTools (MIT) · points d'intérêt et apparitions : paldb.cc.
        </p>
      </div>
    </>
  )
}
