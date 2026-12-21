import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { BOLETIM_16_CHAMPIONSHIP_ID, createBoletim16Dataset } from '../data/boletim16'
import { isCajatiChampionship, mergeCajatiOfficialData } from '../data/cajatiCinquentao2026'
import { OFFICIAL_ROSTERS_2026 } from '../data/officialRosters2026'
import { configuredFirebaseProjectId, isFirebaseConfigured } from '../services/firebase'
import {
  deleteMatchesBatchFirestore,
  fetchDatasetsFromFirestore,
  loadLocalDatasets,
  MANUAL_REFRESH_COOLDOWN_MS,
  markFirestoreFetchedNow,
  removeAthleteFirestore,
  resetLocalToBoletim16,
  saveLocalDatasets,
  subscribeToChampionshipMatches,
  syncDatasetToFirestore,
  upsertAthleteFirestore,
  upsertAthletesBatchFirestore,
  upsertChampionshipFirestore,
  upsertMatchesBatchFirestore,
  upsertMatchFirestore,
  upsertTeamFirestore,
} from '../services/repository'
import { useAuth } from './AuthContext'
import type {
  Athlete,
  ChampionshipBrandColors,
  ChampionshipDataset,
  ChampionshipRegulation,
  ChampionshipRules,
  CreateAthleteInput,
  CreateChampionshipInput,
  FirebaseConnectionInfo,
  GroupConfig,
  Match,
  MatchPhoto,
  MatchStage,
  SaveScoresheetPayload,
  Team,
  UpdateMatchInput,
} from '../types/domain'
import { mergeOfficialIguapeUpdates } from '../utils/rosterMerge'
import { friendlyFirestoreError } from '../utils/firestoreErrors'
import {
  buildQuarterFinalPairs,
  computeBestThirdPlaced,
  computeGroupStandings,
  makeShortName,
  propagateKnockoutBracket,
  TEAM_COLOR_PALETTE,
} from '../utils/tournamentEngine'

export interface ToastItem {
  id: string
  message: string
  tone: 'success' | 'info' | 'error'
}

export interface CreateMatchInput {
  championshipId: string
  stage: MatchStage
  groupId?: string
  roundLabel: string
  homeTeamId: string
  awayTeamId: string
  scheduledDate: string | null
  scheduledTime: string | null
  venue: string
}

interface ChampionshipContextValue {
  datasets: ChampionshipDataset[]
  activeDataset: ChampionshipDataset
  activeChampionshipId: string
  selectChampionship: (championshipId: string) => void
  connection: FirebaseConnectionInfo
  toasts: ToastItem[]
  dismissToast: (id: string) => void
  notify: (message: string, tone?: ToastItem['tone']) => void

  // Championship & Groups
  createChampionship: (input: CreateChampionshipInput) => string
  updateChampionshipIdentity: (
    championshipId: string,
    patch: { logoUrl?: string | null; brandColors?: ChampionshipBrandColors | null },
  ) => void
  updateChampionshipRules: (
    championshipId: string,
    patch: Partial<ChampionshipRules>,
  ) => void
  updateGroupConfig: (
    championshipId: string,
    groupId: string,
    patch: Partial<Pick<GroupConfig, 'name' | 'qualifiersCount' | 'eliminatedCount'>>,
  ) => void
  addGroupToChampionship: (championshipId: string, name: string, qualifiersCount: number) => void
  addTeamToGroup: (championshipId: string, groupId: string, teamName: string, shortName?: string) => Team
  updateTeam: (
    championshipId: string,
    teamId: string,
    patch: {
      name?: string
      shortName?: string
      primaryColor?: string
      accentColor?: string
      logoUrl?: string | null
    },
  ) => void
  generateKnockoutStage: (championshipId: string, venue: string, startDate: string) => void

  // Continuous Athlete & Technical Staff Registration
  addAthlete: (input: CreateAthleteInput) => Athlete
  updateAthlete: (
    championshipId: string,
    athleteId: string,
    patch: Partial<Pick<Athlete, 'name' | 'shirtNumber' | 'position' | 'role' | 'staffTitle'>>,
  ) => void
  removeAthlete: (championshipId: string, athleteId: string) => void

  // Matches, Photos & Digital Scoresheet
  createMatch: (input: CreateMatchInput) => Match
  updateMatch: (championshipId: string, matchId: string, patch: UpdateMatchInput) => void
  addMatchPhoto: (
    championshipId: string,
    matchId: string,
    input: { url: string; caption?: string; credit?: string },
  ) => MatchPhoto | null
  removeMatchPhoto: (championshipId: string, matchId: string, photoId: string) => void
  saveScoresheet: (championshipId: string, matchId: string, payload: SaveScoresheetPayload) => void

  // Regulation
  updateChampionshipRegulation: (
    championshipId: string,
    regulation: ChampionshipRegulation,
  ) => void

  // Sync, Refresh, Official Merge & Reset
  refreshing: boolean
  refreshFromFirestore: () => Promise<void>
  syncActiveToFirestore: () => Promise<void>
  mergeOfficialDataIntoActive: () => Promise<void>
  resetDemoData: () => void
}

const ChampionshipContext = createContext<ChampionshipContextValue | null>(null)

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function buildMatchesFingerprint(matches: Match[]): string {
  return matches
    .map(
      (m) =>
        `${m.id}|${m.updatedAt}|${m.status}|${m.homeScore ?? 'n'}:${m.awayScore ?? 'n'}|${m.homePenalties ?? 'n'}:${m.awayPenalties ?? 'n'}|${m.events.length}|${m.photos?.length ?? 0}|${m.scheduledDate ?? ''}|${m.scheduledTime ?? ''}|${m.venue ?? ''}`,
    )
    .sort()
    .join(';')
}

export function ChampionshipProvider({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth()
  const [datasets, setDatasets] = useState<ChampionshipDataset[]>(() => loadLocalDatasets())
  const datasetsRef = useRef<ChampionshipDataset[]>(datasets)
  const [activeChampionshipId, setActiveChampionshipId] = useState<string>(
    () => loadLocalDatasets()[0]?.championship.id ?? BOLETIM_16_CHAMPIONSHIP_ID,
  )
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const lastManualRefreshRef = useRef(0)
  const [isDocumentVisible, setIsDocumentVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible',
  )
  const [connectionState, setConnection] = useState<Omit<FirebaseConnectionInfo, 'authStatus'>>({
    configured: isFirebaseConfigured,
    projectId: configuredFirebaseProjectId,
    mode: isFirebaseConfigured ? 'firestore' : 'local_offline',
    lastSyncAt: null,
    lastError: null,
  })

  const connection = useMemo<FirebaseConnectionInfo>(
    () => ({
      ...connectionState,
      authStatus: !isFirebaseConfigured
        ? 'unconfigured'
        : user && isAdmin
          ? 'signed_in'
          : 'anonymous_or_guest',
    }),
    [connectionState, user, isAdmin],
  )

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = makeId('toast')
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3800)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // Keep ref in sync and persist locally whenever datasets change
  useEffect(() => {
    datasetsRef.current = datasets
    saveLocalDatasets(datasets)
  }, [datasets])

  // Apply remote Firestore datasets with read-only in-memory safety nets (zero background cloud writes)
  const applyRemoteDatasets = useCallback((remote: ChampionshipDataset[]) => {
    if (remote.length === 0) return
    setDatasets((prev) =>
      remote.map((r) => {
        // Extra safety net: never replace a populated local dataset with a 0-team skeleton
        const localMatch = prev.find((p) => p.championship.id === r.championship.id)
        if (r.teams.length === 0 && localMatch && localMatch.teams.length > 0) {
          return localMatch
        }
        // Read-only in-memory fallback if cloud Iguape athletes lack Boletim 16 baseline stats
        if (
          r.championship.id === BOLETIM_16_CHAMPIONSHIP_ID &&
          r.athletes.length > 0 &&
          r.athletes.every((a) => a.baselineGoals === 0)
        ) {
          const healed = mergeOfficialIguapeUpdates(
            r,
            createBoletim16Dataset(),
            OFFICIAL_ROSTERS_2026,
          )
          return healed.dataset
        }
        // Read-only in-memory fallback for Cajati Cinquentão if cloud lacks rosters or has stale data
        if (isCajatiChampionship(r.championship)) {
          const hasStrayMangueirao = r.matches.some((m) => /mangueir/i.test(m.venue ?? ''))
          const hasStaleSemis =
            !r.matches.some((m) => m.stage === 'quarter_final') &&
            r.matches.some(
              (m) =>
                (m.stage === 'semi_final' || m.stage === 'final') &&
                m.status === 'scheduled' &&
                m.events.length === 0,
            )
          if (r.athletes.length === 0 || hasStrayMangueirao || hasStaleSemis) {
            return mergeCajatiOfficialData(r).dataset
          }
        }
        return r
      }),
    )
    setActiveChampionshipId((curr) =>
      remote.some((d) => d.championship.id === curr) ? curr : remote[0].championship.id,
    )
  }, [])

  // On-demand Firestore fetch on mount with 5-minute TTL cache & single-flight protection
  // (replaces permanent 24/7 onSnapshot listeners that exhausted the 50k/day Spark read quota)
  useEffect(() => {
    if (!isFirebaseConfigured) return
    let cancelled = false

    void fetchDatasetsFromFirestore({ force: false })
      .then(({ datasets: remote }) => {
        if (cancelled) return
        if (remote && remote.length > 0) {
          applyRemoteDatasets(remote)
        }
        setConnection((prev) => ({
          ...prev,
          mode: 'firestore',
          lastSyncAt: new Date().toISOString(),
          lastError: null,
        }))
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const msg = friendlyFirestoreError(
          err,
          'Falha ao carregar dados do Firestore. Exibindo cópia local em cache.',
        )
        setConnection((prev) => ({
          ...prev,
          mode: 'local_offline',
          lastError: msg,
        }))
      })

    return () => {
      cancelled = true
    }
  }, [applyRemoteDatasets])

  // Track page/PWA foreground visibility so live match listeners stop immediately in background
  useEffect(() => {
    if (typeof document === 'undefined') return
    const handleVisibilityChange = () => {
      setIsDocumentVisible(document.visibilityState === 'visible')
    }
    const handlePageHide = () => setIsDocumentVisible(false)
    const handlePageShow = () => {
      setIsDocumentVisible(document.visibilityState === 'visible')
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    window.addEventListener('pagehide', handlePageHide)
    window.addEventListener('pageshow', handlePageShow)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      window.removeEventListener('pagehide', handlePageHide)
      window.removeEventListener('pageshow', handlePageShow)
    }
  }, [])

  // Targeted real-time listener EXCLUSIVELY on `matches` of the active championship
  // while the page is visible. Immediately unsubscribes on championship switch, unmount,
  // or when the tab/PWA goes to background (`visibilityState === 'hidden'`).
  useEffect(() => {
    if (!isFirebaseConfigured || !isDocumentVisible || !activeChampionshipId) return

    const unsubscribe = subscribeToChampionshipMatches(
      activeChampionshipId,
      (remoteMatches, meta) => {
        if (remoteMatches.length === 0) return

        setDatasets((prev) => {
          let changed = false
          const next = prev.map((ds) => {
            if (ds.championship.id !== activeChampionshipId) return ds

            let candidateMatches = remoteMatches
            if (isCajatiChampionship(ds.championship)) {
              const hasStrayMangueirao = remoteMatches.some((m) => /mangueir/i.test(m.venue ?? ''))
              const hasStaleSemis =
                !remoteMatches.some((m) => m.stage === 'quarter_final') &&
                remoteMatches.some(
                  (m) =>
                    (m.stage === 'semi_final' || m.stage === 'final') &&
                    m.status === 'scheduled' &&
                    m.events.length === 0,
                )
              if (hasStrayMangueirao || hasStaleSemis) {
                candidateMatches = mergeCajatiOfficialData({
                  ...ds,
                  matches: remoteMatches,
                }).dataset.matches
              }
            }

            if (buildMatchesFingerprint(ds.matches) === buildMatchesFingerprint(candidateMatches)) {
              return ds
            }
            changed = true
            return {
              ...ds,
              matches: candidateMatches,
            }
          })
          return changed ? next : prev
        })

        if (!meta.fromCache) {
          setConnection((prev) => ({
            ...prev,
            mode: 'firestore',
            lastSyncAt: new Date().toISOString(),
            lastError: null,
          }))
        }
      },
      (err) => {
        const msg = friendlyFirestoreError(
          err,
          'Falha na atualização ao vivo dos jogos. Exibindo dados em cache.',
        )
        setConnection((prev) => ({
          ...prev,
          lastError: msg,
        }))
      },
    )

    return () => {
      unsubscribe()
    }
  }, [activeChampionshipId, isDocumentVisible])

  const refreshFromFirestore = useCallback(async () => {
    if (!isFirebaseConfigured) return
    const now = Date.now()
    if (now - lastManualRefreshRef.current < MANUAL_REFRESH_COOLDOWN_MS) {
      notify('Dados já atualizados há poucos segundos.', 'info')
      return
    }
    lastManualRefreshRef.current = now
    setRefreshing(true)
    try {
      const { datasets: remote } = await fetchDatasetsFromFirestore({ force: true })
      if (remote && remote.length > 0) {
        applyRemoteDatasets(remote)
      }
      setConnection((prev) => ({
        ...prev,
        mode: 'firestore',
        lastSyncAt: new Date().toISOString(),
        lastError: null,
      }))
      notify('Placares e classificação atualizados.')
    } catch (err: unknown) {
      const msg = friendlyFirestoreError(err, 'Não foi possível atualizar os dados da nuvem.')
      setConnection((prev) => ({
        ...prev,
        mode: 'local_offline',
        lastError: msg,
      }))
      notify(msg, 'error')
    } finally {
      setRefreshing(false)
    }
  }, [applyRemoteDatasets, notify])

  const activeDataset = useMemo(() => {
    return (
      datasets.find((d) => d.championship.id === activeChampionshipId) ?? datasets[0]
    )
  }, [datasets, activeChampionshipId])

  const mutateDataset = useCallback(
    (championshipId: string, updater: (ds: ChampionshipDataset) => ChampionshipDataset) => {
      const next = datasetsRef.current.map((ds) =>
        ds.championship.id === championshipId ? updater(ds) : ds,
      )
      datasetsRef.current = next
      setDatasets(next)
      if (isFirebaseConfigured) {
        markFirestoreFetchedNow()
      }
    },
    [],
  )

  const createChampionship = useCallback(
    (input: CreateChampionshipInput): string => {
      const now = new Date().toISOString()
      const champId = makeId('camp')
      const teams: Team[] = []
      const athletes: Athlete[] = []
      const groups: GroupConfig[] = []
      let colorIdx = 0

      for (const grp of input.groups) {
        const groupId = makeId('grp')
        const teamIds: string[] = []
        for (const tInput of grp.teams) {
          const teamId = makeId('team')
          const [primaryColor, accentColor] =
            TEAM_COLOR_PALETTE[colorIdx % TEAM_COLOR_PALETTE.length]
          colorIdx += 1
          teams.push({
            id: teamId,
            championshipId: champId,
            groupId,
            name: tInput.name.trim().toUpperCase(),
            shortName: (tInput.shortName?.trim() || makeShortName(tInput.name)).toUpperCase(),
            primaryColor,
            accentColor,
            ...(tInput.logoUrl ? { logoUrl: tInput.logoUrl } : {}),
          })
          teamIds.push(teamId)

          for (const ath of tInput.initialAthletes ?? []) {
            if (!ath.name.trim()) continue
            athletes.push({
              id: makeId('ath'),
              championshipId: champId,
              teamId,
              name: ath.name.trim().toUpperCase(),
              role: 'athlete',
              shirtNumber: ath.shirtNumber,
              position: ath.position,
              registrationSource: 'pre_tournament',
              registeredAt: now,
              baselineGoals: 0,
              baselineYellowCards: [],
              baselineRedCards: [],
              suspensions: [],
            })
          }
        }

        const safeQualifiers = Math.max(1, Math.min(grp.qualifiersCount, Math.max(1, teamIds.length)))
        groups.push({
          id: groupId,
          name: grp.name.trim(),
          teamIds,
          qualifiersCount: safeQualifiers,
          eliminatedCount: Math.max(0, teamIds.length - safeQualifiers),
        })
      }

      // Generate initial round-robin group matches so the championship is immediately playable
      const matches: Match[] = []
      for (const grp of groups) {
        let roundCounter = 1
        for (let i = 0; i < grp.teamIds.length; i++) {
          for (let j = i + 1; j < grp.teamIds.length; j++) {
            matches.push({
              id: makeId('m'),
              championshipId: champId,
              stage: 'group_stage',
              groupId: grp.id,
              roundLabel: `${grp.name} — Jogo ${roundCounter}`,
              homeTeamId: grp.teamIds[i],
              awayTeamId: grp.teamIds[j],
              homeScore: null,
              awayScore: null,
              scheduledDate: null,
              scheduledTime: null,
              venue: input.city,
              status: 'scheduled',
              events: [],
              updatedAt: now,
            })
            roundCounter += 1
          }
        }
      }

      const newDataset: ChampionshipDataset = {
        championship: {
          id: champId,
          name: input.name.trim(),
          shortName: input.shortName.trim() || input.name.trim(),
          city: input.city.trim(),
          season: input.season.trim() || '2026',
          realization: input.realization.trim() || 'Prefeitura Municipal',
          organizer: input.organizer.trim() || 'LAFPE – Eventos Esportivos',
          contactPhone: input.contactPhone.trim() || '(13) 99772-7919',
          instagramHandle: '@lafpeeventos',
          ...(input.logoUrl ? { logoUrl: input.logoUrl } : {}),
          ...(input.brandColors ? { brandColors: input.brandColors } : {}),
          status: 'group_stage',
          rules: {
            pointsWin: 3,
            pointsDraw: 1,
            pointsLoss: 0,
            yellowCardSuspensionLimit: 3,
            redCardSuspensionGames: 1,
            qualifiersPerGroupDefault: groups[0]?.qualifiersCount ?? 4,
            bestThirdPlaceQualifiers: Math.max(0, input.bestThirdPlaceQualifiers ?? 0),
            knockoutStartStage: input.knockoutStartStage ?? 'auto',
          },
          groups,
          standingsMode: 'computed',
          baselineOwnGoals: 0,
          createdAt: now,
          updatedAt: now,
        },
        teams,
        athletes,
        matches,
      }

      setDatasets((prev) => [newDataset, ...prev])
      setActiveChampionshipId(champId)

      if (isFirebaseConfigured && isAdmin) {
        void syncDatasetToFirestore(newDataset).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao gravar campeonato no Firestore.')
          notify(msg, 'error')
        })
      }

      notify(`Campeonato "${newDataset.championship.shortName}" criado com ${groups.length} grupo(s).`)
      return champId
    },
    [isAdmin, notify],
  )

  const updateChampionshipIdentity = useCallback(
    (
      championshipId: string,
      patch: { logoUrl?: string | null; brandColors?: ChampionshipBrandColors | null },
    ) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return

      const nextChamp: ChampionshipDataset['championship'] = {
        ...current.championship,
        updatedAt: new Date().toISOString(),
      }
      if ('logoUrl' in patch) {
        if (patch.logoUrl) {
          nextChamp.logoUrl = patch.logoUrl
        } else {
          delete nextChamp.logoUrl
        }
      }
      if ('brandColors' in patch) {
        if (patch.brandColors) {
          nextChamp.brandColors = patch.brandColors
        } else {
          delete nextChamp.brandColors
        }
      }

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: nextChamp,
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertChampionshipFirestore(nextChamp).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao salvar identidade visual no Firestore.')
          notify(msg, 'error')
        })
      }
      notify('Identidade visual do campeonato atualizada.')
    },
    [isAdmin, mutateDataset, notify],
  )

  const updateChampionshipRules = useCallback(
    (championshipId: string, patch: Partial<ChampionshipRules>) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return
      const updatedChamp: ChampionshipDataset['championship'] = {
        ...current.championship,
        rules: {
          ...current.championship.rules,
          ...patch,
        },
        updatedAt: new Date().toISOString(),
      }
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: updatedChamp,
      }))
      if (isFirebaseConfigured && isAdmin) {
        void upsertChampionshipFirestore(updatedChamp).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao atualizar regras no Firestore.')
          notify(msg, 'error')
        })
      }
      notify('Critérios de classificação atualizados.')
    },
    [isAdmin, mutateDataset, notify],
  )

  const updateGroupConfig = useCallback(
    (
      championshipId: string,
      groupId: string,
      patch: Partial<Pick<GroupConfig, 'name' | 'qualifiersCount' | 'eliminatedCount'>>,
    ) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return
      const groups = current.championship.groups.map((g) => {
        if (g.id !== groupId) return g
        const qualifiersCount = patch.qualifiersCount ?? g.qualifiersCount
        const eliminatedCount =
          patch.eliminatedCount ?? Math.max(0, g.teamIds.length - qualifiersCount)
        return {
          ...g,
          name: patch.name ?? g.name,
          qualifiersCount,
          eliminatedCount,
        }
      })
      const updatedChamp: ChampionshipDataset['championship'] = {
        ...current.championship,
        groups,
        updatedAt: new Date().toISOString(),
      }
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: updatedChamp,
      }))
      if (isFirebaseConfigured && isAdmin) {
        void upsertChampionshipFirestore(updatedChamp).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao atualizar grupo no Firestore.')
          notify(msg, 'error')
        })
      }
      notify('Configuração do grupo atualizada.')
    },
    [isAdmin, mutateDataset, notify],
  )

  const addGroupToChampionship = useCallback(
    (championshipId: string, name: string, qualifiersCount: number) => {
      const clean = name.trim()
      if (!clean) return
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return
      const updatedChamp: ChampionshipDataset['championship'] = {
        ...current.championship,
        groups: [
          ...current.championship.groups,
          {
            id: makeId('grp'),
            name: clean,
            teamIds: [],
            qualifiersCount: Math.max(1, qualifiersCount),
            eliminatedCount: 0,
          },
        ],
        updatedAt: new Date().toISOString(),
      }
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: updatedChamp,
      }))
      if (isFirebaseConfigured && isAdmin) {
        void upsertChampionshipFirestore(updatedChamp).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao criar grupo no Firestore.')
          notify(msg, 'error')
        })
      }
      notify(`Grupo "${clean}" adicionado ao campeonato.`)
    },
    [isAdmin, mutateDataset, notify],
  )

  const addTeamToGroup = useCallback(
    (championshipId: string, groupId: string, teamName: string, shortName?: string): Team => {
      const cleanName = teamName.trim().toUpperCase()
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      const existingCount = current?.teams.length ?? activeDataset.teams.length
      const [primaryColor, accentColor] =
        TEAM_COLOR_PALETTE[existingCount % TEAM_COLOR_PALETTE.length]

      const newTeam: Team = {
        id: makeId('team'),
        championshipId,
        groupId,
        name: cleanName,
        shortName: (shortName?.trim() || makeShortName(cleanName)).toUpperCase(),
        primaryColor,
        accentColor,
      }

      const updatedChamp: ChampionshipDataset['championship'] | null = current
        ? {
            ...current.championship,
            groups: current.championship.groups.map((g) => {
              if (g.id !== groupId) return g
              const nextIds = [...g.teamIds, newTeam.id]
              return {
                ...g,
                teamIds: nextIds,
                eliminatedCount: Math.max(0, nextIds.length - g.qualifiersCount),
              }
            }),
            updatedAt: new Date().toISOString(),
          }
        : null

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        teams: [...ds.teams, newTeam],
        championship: updatedChamp ?? ds.championship,
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertTeamFirestore(newTeam).catch(() => {})
        if (updatedChamp) void upsertChampionshipFirestore(updatedChamp).catch(() => {})
      }

      notify(`Equipe ${cleanName} adicionada.`)
      return newTeam
    },
    [activeDataset.teams.length, isAdmin, mutateDataset, notify],
  )

  const updateTeam = useCallback(
    (
      championshipId: string,
      teamId: string,
      patch: {
        name?: string
        shortName?: string
        primaryColor?: string
        accentColor?: string
        logoUrl?: string | null
      },
    ) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      const existing = current?.teams.find((t) => t.id === teamId)
      if (!existing) return

      const nextName = patch.name?.trim() ? patch.name.trim().toUpperCase() : existing.name
      const nextShort = patch.shortName?.trim()
        ? patch.shortName.trim().toUpperCase().slice(0, 12)
        : existing.shortName

      const updatedTeam: Team = {
        ...existing,
        name: nextName,
        shortName: nextShort,
        primaryColor: patch.primaryColor ?? existing.primaryColor,
        accentColor: patch.accentColor ?? existing.accentColor,
      }
      if ('logoUrl' in patch) {
        if (patch.logoUrl) {
          updatedTeam.logoUrl = patch.logoUrl
        } else {
          delete updatedTeam.logoUrl
        }
      }

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        teams: ds.teams.map((t) => (t.id === teamId ? updatedTeam : t)),
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertTeamFirestore(updatedTeam).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao salvar escudo da equipe no Firestore.')
          notify(msg, 'error')
        })
      }
      notify(`Equipe ${updatedTeam.name} atualizada.`)
    },
    [isAdmin, mutateDataset, notify],
  )

  const generateKnockoutStage = useCallback(
    (championshipId: string, venue: string, startDate: string) => {
      const ds = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!ds) return

      const qualifiedByGroup = ds.championship.groups.map((g) =>
        computeGroupStandings(ds, g.id).filter((row) => row.qualifiedAs === 'direct' || (row.qualified && row.qualifiedAs !== 'best_third')),
      )
      const bestThirds = computeBestThirdPlaced(ds).filter((r) => r.advancesAsBestThird)

      const allQualified = [...qualifiedByGroup.flat(), ...bestThirds]
      if (allQualified.length < 2) {
        notify('Cadastre equipes suficientes para gerar o mata-mata.', 'error')
        return
      }

      const now = new Date().toISOString()
      const newMatches: Match[] = []
      const preferredStart = ds.championship.rules.knockoutStartStage ?? 'auto'
      const configuredTotalSlots =
        ds.championship.groups.reduce((acc, g) => acc + g.qualifiersCount, 0) +
        Math.max(0, ds.championship.rules.bestThirdPlaceQualifiers ?? 0)

      const startAtQuarterFinals =
        preferredStart === 'quarter_final' ||
        (preferredStart === 'auto' && (allQualified.length >= 8 || configuredTotalSlots >= 8))
      const startAtSemiFinals =
        !startAtQuarterFinals &&
        (preferredStart === 'semi_final' || (preferredStart === 'auto' && allQualified.length >= 4))

      // Quarter-Finals (8 qualifiers: supports 2 groups 4+4, 3 groups 2+2+2+2 best thirds, 4 groups 2+2+2+2, etc.)
      if (startAtQuarterFinals) {
        const qfPairs = buildQuarterFinalPairs(ds)
        const defaultTimes = ['14:00', '16:00', '18:00', '20:00']
        const slots: Array<'QF1' | 'QF2' | 'QF3' | 'QF4'> = ['QF1', 'QF2', 'QF3', 'QF4']
        slots.forEach((slot, idx) => {
          const pair = qfPairs[idx]
          const homeId = pair ? pair[1] : (allQualified[idx]?.team.id ?? null)
          const awayId = pair ? pair[2] : (allQualified[7 - idx]?.team.id ?? null)
          newMatches.push({
            id: makeId(`ko-${slot.toLowerCase()}`),
            championshipId,
            stage: 'quarter_final',
            roundLabel: `Quartas de Final — Jogo ${idx + 1}`,
            bracketSlot: slot,
            homeTeamId: homeId,
            awayTeamId: awayId,
            homePlaceholder: homeId ? undefined : 'A definir',
            awayPlaceholder: awayId ? undefined : 'A definir',
            homeScore: null,
            awayScore: null,
            scheduledDate: startDate || null,
            scheduledTime: defaultTimes[idx] ?? '15:00',
            venue: venue.trim() || ds.championship.city || 'A definir',
            status: 'scheduled',
            events: [],
            updatedAt: now,
          })
        })
        newMatches.push(
          {
            id: makeId('ko-sf1'),
            championshipId,
            stage: 'semi_final',
            roundLabel: 'Semifinal 1',
            bracketSlot: 'SF1',
            homeTeamId: null,
            awayTeamId: null,
            homePlaceholder: 'Vencedor QF1',
            awayPlaceholder: 'Vencedor QF3',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
            venue: venue.trim() || ds.championship.city || 'A definir',
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
          {
            id: makeId('ko-sf2'),
            championshipId,
            stage: 'semi_final',
            roundLabel: 'Semifinal 2',
            bracketSlot: 'SF2',
            homeTeamId: null,
            awayTeamId: null,
            homePlaceholder: 'Vencedor QF2',
            awayPlaceholder: 'Vencedor QF4',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
            venue: venue.trim() || ds.championship.city || 'A definir',
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
          {
            id: makeId('ko-f1'),
            championshipId,
            stage: 'final',
            roundLabel: 'Grande Final',
            bracketSlot: 'F1',
            homeTeamId: null,
            awayTeamId: null,
            homePlaceholder: 'Vencedor SF1',
            awayPlaceholder: 'Vencedor SF2',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
            venue: venue.trim() || ds.championship.city || 'A definir',
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
        )
      } else if (startAtSemiFinals) {
        // Semifinals + Final pairing (1st vs 4th, 2nd vs 3rd or Group A 1st vs Group B 2nd)
        const seeded =
          qualifiedByGroup.length === 2 && qualifiedByGroup[0].length >= 2 && qualifiedByGroup[1].length >= 2
            ? [
                [qualifiedByGroup[0][0].team.id, qualifiedByGroup[1][1].team.id],
                [qualifiedByGroup[1][0].team.id, qualifiedByGroup[0][1].team.id],
              ]
            : [
                [allQualified[0].team.id, allQualified[3].team.id],
                [allQualified[1].team.id, allQualified[2].team.id],
              ]

        newMatches.push(
          {
            id: makeId('ko-sf1'),
            championshipId,
            stage: 'semi_final',
            roundLabel: 'Semifinal 1',
            bracketSlot: 'SF1',
            homeTeamId: seeded[0][0],
            awayTeamId: seeded[0][1],
            homeScore: null,
            awayScore: null,
            scheduledDate: startDate || null,
            scheduledTime: '14:00',
            venue: venue || ds.championship.city,
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
          {
            id: makeId('ko-sf2'),
            championshipId,
            stage: 'semi_final',
            roundLabel: 'Semifinal 2',
            bracketSlot: 'SF2',
            homeTeamId: seeded[1][0],
            awayTeamId: seeded[1][1],
            homeScore: null,
            awayScore: null,
            scheduledDate: startDate || null,
            scheduledTime: '16:00',
            venue: venue || ds.championship.city,
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
          {
            id: makeId('ko-f1'),
            championshipId,
            stage: 'final',
            roundLabel: 'Grande Final',
            bracketSlot: 'F1',
            homeTeamId: null,
            awayTeamId: null,
            homePlaceholder: 'Vencedor SF1',
            awayPlaceholder: 'Vencedor SF2',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
            venue: venue || ds.championship.city,
            status: 'scheduled',
            events: [],
            updatedAt: now,
          },
        )
      } else {
        // Direct Final
        newMatches.push({
          id: makeId('ko-f1'),
          championshipId,
          stage: 'final',
          roundLabel: 'Grande Final',
          bracketSlot: 'F1',
          homeTeamId: allQualified[0].team.id,
          awayTeamId: allQualified[1].team.id,
          homeScore: null,
          awayScore: null,
          scheduledDate: startDate || null,
          scheduledTime: '15:00',
          venue: venue || ds.championship.city,
          status: 'scheduled',
          events: [],
          updatedAt: now,
        })
      }

      const oldKnockoutIds = ds.matches
        .filter((m) => m.stage !== 'group_stage')
        .map((m) => m.id)

      const updatedChamp: ChampionshipDataset['championship'] = {
        ...ds.championship,
        status: 'knockout',
        updatedAt: now,
      }
      mutateDataset(championshipId, (curr) => {
        const keepGroupMatches = curr.matches.filter((m) => m.stage === 'group_stage')
        return {
          ...curr,
          championship: updatedChamp,
          matches: [...newMatches, ...keepGroupMatches],
        }
      })

      if (isFirebaseConfigured && isAdmin) {
        void (async () => {
          if (oldKnockoutIds.length > 0) {
            await deleteMatchesBatchFirestore(championshipId, oldKnockoutIds)
          }
          await upsertChampionshipFirestore(updatedChamp)
          await upsertMatchesBatchFirestore(newMatches)
        })().catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao atualizar chaveamento no Firestore.')
          notify(msg, 'error')
        })
      }

      notify(`Chaveamento do mata-mata gerado com ${newMatches.length} jogo(s).`)
    },
    [isAdmin, mutateDataset, notify],
  )

  const addAthlete = useCallback(
    (input: CreateAthleteInput): Athlete => {
      const now = new Date().toISOString()
      const role = input.role ?? 'athlete'
      const isStaff = role === 'staff'
      const athlete: Athlete = {
        id: makeId('ath'),
        championshipId: input.championshipId,
        teamId: input.teamId,
        name: input.name.trim().toUpperCase(),
        role,
        shirtNumber: isStaff ? undefined : input.shirtNumber,
        position: isStaff ? undefined : input.position?.trim() || undefined,
        staffTitle: isStaff ? input.staffTitle?.trim() || 'Comissão Técnica' : undefined,
        registrationSource: input.registrationSource,
        registeredAt: now,
        baselineGoals: 0,
        baselineYellowCards: [],
        baselineRedCards: [],
        suspensions: [],
      }

      mutateDataset(input.championshipId, (ds) => ({
        ...ds,
        athletes: [...ds.athletes, athlete],
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertAthleteFirestore(athlete).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao salvar integrante no Firestore.')
          notify(msg, 'error')
        })
      }

      notify(
        isStaff
          ? `${athlete.name} (${athlete.staffTitle}) adicionado à comissão técnica.`
          : `${athlete.name} inscrito com sucesso.`,
      )
      return athlete
    },
    [isAdmin, mutateDataset, notify],
  )

  const updateAthlete = useCallback(
    (
      championshipId: string,
      athleteId: string,
      patch: Partial<Pick<Athlete, 'name' | 'shirtNumber' | 'position' | 'role' | 'staffTitle'>>,
    ) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      const existing = current?.athletes.find((a) => a.id === athleteId)
      if (!existing) return
      const nextRole = patch.role ?? existing.role
      const isStaff = nextRole === 'staff'
      const updated: Athlete = {
        ...existing,
        ...patch,
        role: nextRole,
        name: patch.name ? patch.name.trim().toUpperCase() : existing.name,
        shirtNumber: isStaff ? undefined : patch.shirtNumber,
        position: isStaff ? undefined : patch.position?.trim() || undefined,
        staffTitle: isStaff
          ? (patch.staffTitle ?? existing.staffTitle)?.trim() || 'Comissão Técnica'
          : undefined,
      }
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        athletes: ds.athletes.map((a) => (a.id === athleteId ? updated : a)),
      }))
      if (isFirebaseConfigured && isAdmin) {
        void upsertAthleteFirestore(updated).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao atualizar cadastro no Firestore.')
          notify(msg, 'error')
        })
      }
      notify(isStaff ? 'Cadastro da comissão técnica atualizado.' : 'Cadastro do atleta atualizado.')
    },
    [isAdmin, mutateDataset, notify],
  )

  const removeAthlete = useCallback(
    (championshipId: string, athleteId: string) => {
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        athletes: ds.athletes.filter((a) => a.id !== athleteId),
      }))
      if (isFirebaseConfigured && isAdmin) {
        void removeAthleteFirestore(championshipId, athleteId).catch(() => {})
      }
      notify('Atleta removido da lista de inscritos.', 'info')
    },
    [isAdmin, mutateDataset, notify],
  )

  const createMatch = useCallback(
    (input: CreateMatchInput): Match => {
      const now = new Date().toISOString()
      const currentChamp = datasetsRef.current.find(
        (d) => d.championship.id === input.championshipId,
      )?.championship
      const match: Match = {
        id: makeId('m'),
        championshipId: input.championshipId,
        stage: input.stage,
        groupId: input.groupId?.trim() ? input.groupId : undefined,
        roundLabel: input.roundLabel.trim() || 'Jogo',
        homeTeamId: input.homeTeamId,
        awayTeamId: input.awayTeamId,
        homeScore: null,
        awayScore: null,
        scheduledDate: input.scheduledDate || null,
        scheduledTime: input.scheduledTime || null,
        venue: input.venue.trim() || currentChamp?.city || 'A definir',
        status: 'scheduled',
        events: [],
        updatedAt: now,
      }

      mutateDataset(input.championshipId, (ds) => ({
        ...ds,
        matches: [match, ...ds.matches],
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertMatchFirestore(match).catch(() => {})
      }

      notify('Partida agendada com sucesso.')
      return match
    },
    [isAdmin, mutateDataset, notify],
  )

  const updateMatch = useCallback(
    (championshipId: string, matchId: string, patch: UpdateMatchInput) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return

      const now = new Date().toISOString()
      const updatedMatches = current.matches.map((m) => {
        if (m.id !== matchId) return m
        const nextStatus = patch.status ?? m.status
        const nextHomeScore =
          patch.homeScore !== undefined ? patch.homeScore : m.homeScore
        const nextAwayScore =
          patch.awayScore !== undefined ? patch.awayScore : m.awayScore

        // Firestore rules require integer scores when status === 'finished'
        const safeHomeScore =
          nextStatus === 'finished' && nextHomeScore === null ? 0 : nextHomeScore
        const safeAwayScore =
          nextStatus === 'finished' && nextAwayScore === null ? 0 : nextAwayScore

        const normalizedTime =
          patch.scheduledTime !== undefined
            ? patch.scheduledTime
              ? patch.scheduledTime.trim().slice(0, 5)
              : null
            : m.scheduledTime

        return {
          ...m,
          roundLabel:
            patch.roundLabel !== undefined
              ? patch.roundLabel.trim() || m.roundLabel
              : m.roundLabel,
          bracketSlot:
            patch.bracketSlot !== undefined ? patch.bracketSlot : m.bracketSlot,
          homeTeamId:
            patch.homeTeamId !== undefined ? patch.homeTeamId : m.homeTeamId,
          awayTeamId:
            patch.awayTeamId !== undefined ? patch.awayTeamId : m.awayTeamId,
          scheduledDate:
            patch.scheduledDate !== undefined ? patch.scheduledDate || null : m.scheduledDate,
          scheduledTime: normalizedTime,
          venue:
            patch.venue !== undefined ? patch.venue.trim() || 'A definir' : m.venue,
          status: nextStatus,
          homeScore: safeHomeScore,
          awayScore: safeAwayScore,
          homePenalties:
            patch.homePenalties !== undefined ? patch.homePenalties : m.homePenalties,
          awayPenalties:
            patch.awayPenalties !== undefined ? patch.awayPenalties : m.awayPenalties,
          notes:
            patch.notes !== undefined
              ? patch.notes.trim() || undefined
              : m.notes,
          updatedAt: now,
        }
      })

      const propagated = propagateKnockoutBracket(updatedMatches)
      const matchesToPersist = propagated.filter((m) => {
        if (m.id === matchId) return true
        const prev = current.matches.find((old) => old.id === m.id)
        return Boolean(
          prev && (prev.homeTeamId !== m.homeTeamId || prev.awayTeamId !== m.awayTeamId),
        )
      })

      const nextDataset: ChampionshipDataset = {
        ...current,
        matches: propagated,
      }

      mutateDataset(championshipId, () => nextDataset)

      if (isFirebaseConfigured && isAdmin && matchesToPersist.length > 0) {
        void upsertMatchesBatchFirestore(matchesToPersist).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao atualizar partida no Firestore.')
          notify(msg, 'error')
        })
      }

      notify(
        patch.status === 'postponed'
          ? 'Partida marcada como adiada.'
          : 'Dados da partida atualizados.',
      )
    },
    [isAdmin, mutateDataset, notify],
  )

  const addMatchPhoto = useCallback(
    (
      championshipId: string,
      matchId: string,
      input: { url: string; caption?: string; credit?: string },
    ): MatchPhoto | null => {
      if (!isAdmin || (isFirebaseConfigured && !user)) {
        notify(
          'Acesso negado: apenas administradores autenticados podem enviar fotos.',
          'error',
        )
        return null
      }

      const cleanUrl = input.url.trim()
      if (!cleanUrl) return null

      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      const targetMatch = current?.matches.find((m) => m.id === matchId)
      if (!current || !targetMatch) return null

      const existingPhotos = targetMatch.photos ?? []
      const embeddedCount = existingPhotos.filter((p) => p.url.startsWith('data:')).length
      if (cleanUrl.startsWith('data:') && embeddedCount >= 8) {
        notify(
          'Limite de 8 fotos enviadas diretamente nesta partida atingido. Para mais fotos, cole links externos (https://).',
          'error',
        )
        return null
      }

      const now = new Date().toISOString()
      const newPhoto: MatchPhoto = {
        id: makeId('photo'),
        url: cleanUrl,
        caption: input.caption?.trim() || undefined,
        credit: input.credit?.trim() || undefined,
        createdAt: now,
      }

      const updatedMatch: Match = {
        ...targetMatch,
        photos: [...existingPhotos, newPhoto],
        updatedAt: now,
      }

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        matches: ds.matches.map((m) => (m.id === matchId ? updatedMatch : m)),
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertMatchFirestore(updatedMatch).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao salvar foto da partida no Firestore.')
          notify(msg, 'error')
        })
      }

      notify('Foto adicionada à partida com sucesso.')
      return newPhoto
    },
    [isAdmin, mutateDataset, notify, user],
  )

  const removeMatchPhoto = useCallback(
    (championshipId: string, matchId: string, photoId: string) => {
      if (!isAdmin || (isFirebaseConfigured && !user)) {
        notify(
          'Acesso negado: apenas administradores autenticados podem excluir fotos.',
          'error',
        )
        return
      }

      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      const targetMatch = current?.matches.find((m) => m.id === matchId)
      if (!current || !targetMatch) return

      const now = new Date().toISOString()
      const updatedMatch: Match = {
        ...targetMatch,
        photos: (targetMatch.photos ?? []).filter((p) => p.id !== photoId),
        updatedAt: now,
      }

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        matches: ds.matches.map((m) => (m.id === matchId ? updatedMatch : m)),
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertMatchFirestore(updatedMatch).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao remover foto da partida no Firestore.')
          notify(msg, 'error')
        })
      }

      notify('Foto removida da partida.', 'info')
    },
    [isAdmin, mutateDataset, notify, user],
  )

  const updateChampionshipRegulation = useCallback(
    (championshipId: string, regulation: ChampionshipRegulation) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return

      const now = new Date().toISOString()
      const updatedChamp: ChampionshipDataset['championship'] = {
        ...current.championship,
        regulation,
        updatedAt: now,
      }

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: updatedChamp,
      }))

      if (isFirebaseConfigured && isAdmin) {
        void upsertChampionshipFirestore(updatedChamp).catch((err: unknown) => {
          const msg =
            friendlyFirestoreError(err, 'Erro ao salvar regulamento no Firestore.')
          notify(msg, 'error')
        })
      }

      notify('Regulamento do campeonato salvo com sucesso.')
    },
    [isAdmin, mutateDataset, notify],
  )

  const saveScoresheet = useCallback(
    (championshipId: string, matchId: string, payload: SaveScoresheetPayload) => {
      const current = datasetsRef.current.find((d) => d.championship.id === championshipId)
      if (!current) return

      const now = new Date().toISOString()
      const updatedMatches = current.matches.map((m) => {
        if (m.id !== matchId) return m
        return {
          ...m,
          homeScore: payload.homeScore,
          awayScore: payload.awayScore,
          homePenalties: payload.homePenalties ?? null,
          awayPenalties: payload.awayPenalties ?? null,
          status: payload.status,
          events: payload.events,
          notes: payload.notes?.trim() ? payload.notes.trim() : undefined,
          updatedAt: now,
        }
      })

      const propagated = propagateKnockoutBracket(updatedMatches)
      const matchesToPersist = propagated.filter((m) => {
        if (m.id === matchId) return true
        const prev = current.matches.find((old) => old.id === m.id)
        return Boolean(
          prev && (prev.homeTeamId !== m.homeTeamId || prev.awayTeamId !== m.awayTeamId),
        )
      })

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        matches: propagated,
      }))

      if (isFirebaseConfigured && isAdmin && matchesToPersist.length > 0) {
        void upsertMatchesBatchFirestore(matchesToPersist).catch((err: unknown) => {
          const msg = friendlyFirestoreError(err, 'Erro ao salvar súmula no Firestore.')
          notify(msg, 'error')
        })
      }

      notify(
        payload.status === 'finished'
          ? 'Súmula encerrada. Placar, artilharia e chaveamento atualizados.'
          : payload.status === 'postponed'
            ? 'Partida salva como adiada.'
            : payload.status === 'scheduled'
              ? 'Partida salva como agendada.'
              : 'Súmula salva em andamento.',
      )
    },
    [isAdmin, mutateDataset, notify],
  )

  const syncActiveToFirestore = useCallback(async () => {
    if (!isFirebaseConfigured) {
      notify('Configure as chaves VITE_FIREBASE_* no .env para sincronizar com o Firestore.', 'info')
      return
    }
    if (!isAdmin) {
      notify(
        'Entre com uma conta de administrador liberada para sincronizar com a nuvem.',
        'error',
      )
      return
    }
    try {
      const summary = await syncDatasetToFirestore(activeDataset)
      setConnection((prev) => ({
        ...prev,
        mode: 'firestore',
        lastSyncAt: new Date().toISOString(),
        lastError: null,
      }))
      notify(
        `Sincronizado sem duplicidades: ${summary.teamsCount} equipes, ${summary.athletesCount} atletas e ${summary.matchesCount} jogos no Firestore.`,
      )
    } catch (err: unknown) {
      const msg = friendlyFirestoreError(err, 'Erro ao gravar no Firestore.')
      setConnection((prev) => ({ ...prev, lastError: msg }))
      notify(msg, 'error')
    }
  }, [activeDataset, isAdmin, notify])

  const mergeOfficialDataIntoActive = useCallback(async () => {
    if (isCajatiChampionship(activeDataset.championship)) {
      const merged = mergeCajatiOfficialData(activeDataset)
      setDatasets((prev) =>
        prev.map((ds) =>
          ds.championship.id === activeDataset.championship.id ? merged.dataset : ds,
        ),
      )

      if (isFirebaseConfigured && isAdmin) {
        try {
          if (merged.staleKnockoutMatchIds.length > 0) {
            await deleteMatchesBatchFirestore(
              activeDataset.championship.id,
              merged.staleKnockoutMatchIds,
            )
          }
          await upsertAthletesBatchFirestore(merged.dataset.athletes)
          const boletimMatches = merged.dataset.matches.filter(
            (m) =>
              m.events.some((e) => e.id.startsWith('caj-ev-')) ||
              (m.scheduledDate === '2026-12-19' && m.venue === 'Campo do Larry') ||
              m.updatedAt === '2026-12-15T12:00:00.000Z',
          )
          if (boletimMatches.length > 0) {
            await upsertMatchesBatchFirestore(boletimMatches)
          }
          await upsertChampionshipFirestore(merged.dataset.championship)
          setConnection((prev) => ({
            ...prev,
            mode: 'firestore',
            lastSyncAt: new Date().toISOString(),
            lastError: null,
          }))
        } catch (err: unknown) {
          const msg = friendlyFirestoreError(err, 'Erro ao gravar mesclagem de Cajati no Firestore.')
          setConnection((prev) => ({ ...prev, lastError: msg }))
          notify(msg, 'error')
          return
        }
      }

      notify(
        `Copa Cajati mesclada sem duplicar: ${merged.addedAthletes} atleta(s) novo(s), ${merged.mergedAthletes} atualizado(s) e ${merged.updatedMatches} jogo(s) do Boletim 02 atualizado(s).`,
      )
      return
    }

    if (activeDataset.championship.id !== BOLETIM_16_CHAMPIONSHIP_ID) {
      notify(
        'A mesclagem dos elencos oficiais aplica-se ao Campeonato Iguapense 2026 e à Copa Cidade de Cajati.',
        'info',
      )
      return
    }

    const officialSeed = createBoletim16Dataset()
    const merged = mergeOfficialIguapeUpdates(activeDataset, officialSeed, OFFICIAL_ROSTERS_2026)

    setDatasets((prev) =>
      prev.map((ds) =>
        ds.championship.id === activeDataset.championship.id ? merged.dataset : ds,
      ),
    )

    if (isFirebaseConfigured && isAdmin) {
      try {
        await syncDatasetToFirestore(merged.dataset)
        setConnection((prev) => ({
          ...prev,
          mode: 'firestore',
          lastSyncAt: new Date().toISOString(),
          lastError: null,
        }))
      } catch (err: unknown) {
        const msg = friendlyFirestoreError(err, 'Erro ao gravar mesclagem no Firestore.')
        setConnection((prev) => ({ ...prev, lastError: msg }))
        notify(msg, 'error')
        return
      }
    }

    notify(
      `Elencos e regulamento mesclados sem duplicar: ${merged.mergedAthletes} atualizado(s), ${merged.addedAthletes} novo(s) inscrito(s) e ${merged.updatedMatches + merged.addedMatches} jogo(s) atualizado(s).`,
    )
  }, [activeDataset, isAdmin, notify])

  const resetDemoData = useCallback(() => {
    const fresh = resetLocalToBoletim16()
    setDatasets(fresh)
    setActiveChampionshipId(fresh[0].championship.id)
    notify('Base restaurada para os dados oficiais do Boletim 16 (09/12/2026).', 'info')
  }, [notify])

  const value = useMemo<ChampionshipContextValue>(
    () => ({
      datasets,
      activeDataset,
      activeChampionshipId,
      selectChampionship: setActiveChampionshipId,
      connection,
      toasts,
      dismissToast,
      notify,
      createChampionship,
      updateChampionshipIdentity,
      updateChampionshipRules,
      updateGroupConfig,
      addGroupToChampionship,
      addTeamToGroup,
      updateTeam,
      generateKnockoutStage,
      addAthlete,
      updateAthlete,
      removeAthlete,
      createMatch,
      updateMatch,
      addMatchPhoto,
      removeMatchPhoto,
      saveScoresheet,
      updateChampionshipRegulation,
      refreshing,
      refreshFromFirestore,
      syncActiveToFirestore,
      mergeOfficialDataIntoActive,
      resetDemoData,
    }),
    [
      datasets,
      activeDataset,
      activeChampionshipId,
      connection,
      toasts,
      dismissToast,
      notify,
      createChampionship,
      updateChampionshipIdentity,
      updateChampionshipRules,
      updateGroupConfig,
      addGroupToChampionship,
      addTeamToGroup,
      updateTeam,
      generateKnockoutStage,
      addAthlete,
      updateAthlete,
      removeAthlete,
      createMatch,
      updateMatch,
      addMatchPhoto,
      removeMatchPhoto,
      saveScoresheet,
      updateChampionshipRegulation,
      refreshing,
      refreshFromFirestore,
      syncActiveToFirestore,
      mergeOfficialDataIntoActive,
      resetDemoData,
    ],
  )

  return <ChampionshipContext.Provider value={value}>{children}</ChampionshipContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useChampionship(): ChampionshipContextValue {
  const ctx = useContext(ChampionshipContext)
  if (!ctx) {
    throw new Error('useChampionship deve ser usado dentro de ChampionshipProvider.')
  }
  return ctx
}
