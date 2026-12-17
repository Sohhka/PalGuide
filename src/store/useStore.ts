import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ImportedSave } from '../lib/types'

export interface Note {
  id: string
  title: string
  body: string
  palKey: string | null
  createdAt: number
  updatedAt: number
}

export interface TeamPreset {
  id: string
  name: string
  team: (string | null)[]
}

interface AppState {
  // Pals possédés (par clé interne) — utilisés par le path finder
  owned: string[]
  toggleOwned: (key: string) => void
  setOwned: (keys: string[]) => void
  isOwned: (key: string) => boolean

  // Équipe : 5 emplacements (clé interne ou null)
  team: (string | null)[]
  setTeamSlot: (index: number, key: string | null) => void
  clearTeam: () => void
  setTeam: (keys: (string | null)[]) => void

  // Presets d'équipe (builds sauvegardés)
  teamPresets: TeamPreset[]
  saveTeamPreset: (name: string) => void
  loadTeamPreset: (id: string) => void
  updateTeamPreset: (id: string) => void
  renameTeamPreset: (id: string, name: string) => void
  deleteTeamPreset: (id: string) => void

  // Sauvegarde importée (REMPLACÉE à chaque import — jamais fusionnée)
  importedSave: ImportedSave | null
  setImportedSave: (save: ImportedSave | null) => void
  clearImportedSave: () => void
  /** met à jour un Pal importé (après une édition écrite dans la save) */
  patchImportedPal: (instanceId: string, patch: Partial<ImportedSave['pals'][number]>) => void
  /** met à jour un joueur importé (après une édition écrite dans la save) */
  patchImportedPlayer: (uid: string, patch: Partial<ImportedSave['players'][number]>) => void
  // Personnage sélectionné (saves coop/serveur multijoueur)
  selectedPlayerUid: string | null
  setSelectedPlayerUid: (uid: string | null) => void
  // Auto-actualisation de la save (ré-import périodique depuis le chemin mémorisé)
  autoRefresh: boolean
  setAutoRefresh: (v: boolean) => void
  lastRefresh: number | null
  /** ré-importe (silencieux) en gardant le personnage sélectionné */
  refreshImportedSave: (save: ImportedSave) => void

  // Favoris
  favorites: string[]
  toggleFavorite: (key: string) => void

  // Notes
  notes: Note[]
  addNote: (note: Omit<Note, 'id' | 'createdAt' | 'updatedAt'>) => string
  updateNote: (id: string, patch: Partial<Omit<Note, 'id' | 'createdAt'>>) => void
  deleteNote: (id: string) => void

  // Carte : effigies / notes cochées à la main, par partie (« monde|joueur », ou « local » sans save)
  mapChecks: Record<string, string[]>
  toggleMapCheck: (scope: string, id: string) => void
  clearMapChecks: (scope: string) => void
}

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      owned: [],
      toggleOwned: (key) =>
        set((s) => ({
          owned: s.owned.includes(key) ? s.owned.filter((k) => k !== key) : [...s.owned, key],
        })),
      setOwned: (keys) => set({ owned: [...new Set(keys)] }),
      isOwned: (key) => get().owned.includes(key),

      team: [null, null, null, null, null],
      setTeamSlot: (index, key) =>
        set((s) => {
          const team = [...s.team]
          team[index] = key
          return { team }
        }),
      clearTeam: () => set({ team: [null, null, null, null, null] }),
      setTeam: (keys) =>
        set(() => {
          const team: (string | null)[] = [null, null, null, null, null]
          for (let i = 0; i < 5; i++) team[i] = keys[i] ?? null
          return { team }
        }),

      teamPresets: [],
      saveTeamPreset: (name) =>
        set((s) => ({
          teamPresets: [...s.teamPresets, { id: uid(), name: name.trim() || 'Build', team: [...s.team] }],
        })),
      loadTeamPreset: (id) =>
        set((s) => {
          const p = s.teamPresets.find((x) => x.id === id)
          return p ? { team: [...p.team] } : {}
        }),
      updateTeamPreset: (id) =>
        set((s) => ({
          teamPresets: s.teamPresets.map((p) => (p.id === id ? { ...p, team: [...s.team] } : p)),
        })),
      renameTeamPreset: (id, name) =>
        set((s) => ({
          teamPresets: s.teamPresets.map((p) => (p.id === id ? { ...p, name: name.trim() || p.name } : p)),
        })),
      deleteTeamPreset: (id) => set((s) => ({ teamPresets: s.teamPresets.filter((p) => p.id !== id) })),

      importedSave: null,
      selectedPlayerUid: null,
      // Remplace intégralement la save précédente (aucune fusion possible).
      // Sélectionne par défaut le personnage ayant le plus de Pals (ton perso principal).
      setImportedSave: (save) =>
        set({
          importedSave: save,
          selectedPlayerUid:
            save && save.players.length
              ? [...save.players].sort((a, b) => b.palCount - a.palCount)[0].uid
              : null,
        }),
      clearImportedSave: () => set({ importedSave: null, selectedPlayerUid: null }),
      autoRefresh: false,
      setAutoRefresh: (v) => set({ autoRefresh: v }),
      lastRefresh: null,
      refreshImportedSave: (save) =>
        set((s) => {
          const keep = !!s.selectedPlayerUid && save.players.some((p) => p.uid === s.selectedPlayerUid)
          return {
            importedSave: save,
            selectedPlayerUid: keep
              ? s.selectedPlayerUid
              : save.players.length
                ? [...save.players].sort((a, b) => b.palCount - a.palCount)[0].uid
                : null,
            lastRefresh: Date.now(),
          }
        }),
      patchImportedPal: (instanceId, patch) =>
        set((s) =>
          s.importedSave
            ? {
                importedSave: {
                  ...s.importedSave,
                  pals: s.importedSave.pals.map((p) =>
                    p.instanceId === instanceId ? { ...p, ...patch } : p,
                  ),
                },
              }
            : {},
        ),
      patchImportedPlayer: (uid, patch) =>
        set((s) =>
          s.importedSave
            ? {
                importedSave: {
                  ...s.importedSave,
                  players: s.importedSave.players.map((p) =>
                    p.uid === uid ? { ...p, ...patch } : p,
                  ),
                },
              }
            : {},
        ),
      setSelectedPlayerUid: (uid) => set({ selectedPlayerUid: uid }),

      favorites: [],
      toggleFavorite: (key) =>
        set((s) => ({
          favorites: s.favorites.includes(key)
            ? s.favorites.filter((k) => k !== key)
            : [...s.favorites, key],
        })),

      notes: [],
      addNote: (note) => {
        const id = uid()
        const now = Date.now()
        set((s) => ({ notes: [{ ...note, id, createdAt: now, updatedAt: now }, ...s.notes] }))
        return id
      },
      updateNote: (id, patch) =>
        set((s) => ({
          notes: s.notes.map((n) =>
            n.id === id ? { ...n, ...patch, updatedAt: Date.now() } : n,
          ),
        })),
      deleteNote: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),

      mapChecks: {},
      toggleMapCheck: (scope, id) =>
        set((s) => {
          const cur = s.mapChecks[scope] ?? []
          const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
          return { mapChecks: { ...s.mapChecks, [scope]: next } }
        }),
      clearMapChecks: (scope) =>
        set((s) => {
          const { [scope]: _drop, ...rest } = s.mapChecks
          return { mapChecks: rest }
        }),
    }),
    {
      name: 'palguide-v1',
      // v2 : les Pals importés portent désormais `trust` (Confiance) et `souls`.
      // Une save importée par une version antérieure ne les contient pas ; les
      // lire comme « 0 » afficherait une confiance fausse et un enregistrement
      // pourrait ABAISSER la vraie valeur. On force donc un ré-import unique.
      version: 2,
      migrate: (state, from) => {
        const s = (state ?? {}) as Partial<AppState>
        if (from < 2) return { ...s, importedSave: null, selectedPlayerUid: null, lastRefresh: null } as AppState
        return s as AppState
      },
    },
  ),
)
