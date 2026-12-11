import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { BOLETIM_16_CHAMPIONSHIP_ID } from '../data/boletim16'
import { configuredFirebaseProjectId, isFirebaseConfigured } from '../services/firebase'
import {
  fetchDatasetsFromFirestore,
  loadLocalDatasets,
  removeAthleteFirestore,
  resetLocalToBoletim16,
  saveLocalDatasets,
  syncDatasetToFirestore,
  upsertAthleteFirestore,
  upsertMatchFirestore,
} from '../services/repository'
import type {
  Athlete,
  ChampionshipDataset,
  CreateAthleteInput,
  CreateChampionshipInput,
  FirebaseConnectionInfo,
  GroupConfig,
  Match,
  MatchStage,
  SaveScoresheetPayload,
  Team,
} from '../types/domain'
import {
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
  updateGroupConfig: (
    championshipId: string,
    groupId: string,
    patch: Partial<Pick<GroupConfig, 'name' | 'qualifiersCount' | 'eliminatedCount'>>,
  ) => void
  addGroupToChampionship: (championshipId: string, name: string, qualifiersCount: number) => void
  addTeamToGroup: (championshipId: string, groupId: string, teamName: string, shortName?: string) => Team
  generateKnockoutStage: (championshipId: string, venue: string, startDate: string) => void

  // Continuous Athlete Registration
  addAthlete: (input: CreateAthleteInput) => Athlete
  updateAthlete: (
    championshipId: string,
    athleteId: string,
    patch: Partial<Pick<Athlete, 'name' | 'shirtNumber' | 'position' | 'role'>>,
  ) => void
  removeAthlete: (championshipId: string, athleteId: string) => void

  // Matches & Digital Scoresheet
  createMatch: (input: CreateMatchInput) => Match
  saveScoresheet: (championshipId: string, matchId: string, payload: SaveScoresheetPayload) => void

  // Sync & Reset
  syncActiveToFirestore: () => Promise<void>
  resetDemoData: () => void
}

const ChampionshipContext = createContext<ChampionshipContextValue | null>(null)

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function ChampionshipProvider({ children }: { children: ReactNode }) {
  const [datasets, setDatasets] = useState<ChampionshipDataset[]>(() => loadLocalDatasets())
  const [activeChampionshipId, setActiveChampionshipId] = useState<string>(
    () => loadLocalDatasets()[0]?.championship.id ?? BOLETIM_16_CHAMPIONSHIP_ID,
  )
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [connection, setConnection] = useState<FirebaseConnectionInfo>({
    configured: isFirebaseConfigured,
    projectId: configuredFirebaseProjectId,
    mode: isFirebaseConfigured ? 'firestore' : 'local_offline',
    authStatus: isFirebaseConfigured ? 'anonymous_or_guest' : 'unconfigured',
    lastSyncAt: null,
    lastError: null,
  })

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

  // Persist locally whenever datasets change
  useEffect(() => {
    saveLocalDatasets(datasets)
  }, [datasets])

  // Attempt initial Firestore load if configured
  useEffect(() => {
    if (!isFirebaseConfigured) return
    let cancelled = false
    fetchDatasetsFromFirestore()
      .then((remote) => {
        if (cancelled || !remote) return
        if (remote.length > 0) {
          setDatasets(remote)
          setActiveChampionshipId((curr) =>
            remote.some((d) => d.championship.id === curr) ? curr : remote[0].championship.id,
          )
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
        const msg = err instanceof Error ? err.message : 'Falha ao conectar no Firestore.'
        setConnection((prev) => ({
          ...prev,
          mode: 'local_offline',
          lastError: msg,
        }))
      })
    return () => {
      cancelled = true
    }
  }, [])

  const activeDataset = useMemo(() => {
    return (
      datasets.find((d) => d.championship.id === activeChampionshipId) ?? datasets[0]
    )
  }, [datasets, activeChampionshipId])

  const mutateDataset = useCallback(
    (championshipId: string, updater: (ds: ChampionshipDataset) => ChampionshipDataset) => {
      setDatasets((prev) =>
        prev.map((ds) => (ds.championship.id === championshipId ? updater(ds) : ds)),
      )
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
          status: 'group_stage',
          rules: {
            pointsWin: 3,
            pointsDraw: 1,
            pointsLoss: 0,
            yellowCardSuspensionLimit: 3,
            redCardSuspensionGames: 1,
            qualifiersPerGroupDefault: groups[0]?.qualifiersCount ?? 4,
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

      if (isFirebaseConfigured) {
        void syncDatasetToFirestore(newDataset).catch(() => {})
      }

      notify(`Campeonato "${newDataset.championship.shortName}" criado com ${groups.length} grupo(s).`)
      return champId
    },
    [notify],
  )

  const updateGroupConfig = useCallback(
    (
      championshipId: string,
      groupId: string,
      patch: Partial<Pick<GroupConfig, 'name' | 'qualifiersCount' | 'eliminatedCount'>>,
    ) => {
      mutateDataset(championshipId, (ds) => {
        const groups = ds.championship.groups.map((g) => {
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
        return {
          ...ds,
          championship: { ...ds.championship, groups, updatedAt: new Date().toISOString() },
        }
      })
      notify('Configuração do grupo atualizada.')
    },
    [mutateDataset, notify],
  )

  const addGroupToChampionship = useCallback(
    (championshipId: string, name: string, qualifiersCount: number) => {
      const clean = name.trim()
      if (!clean) return
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        championship: {
          ...ds.championship,
          groups: [
            ...ds.championship.groups,
            {
              id: makeId('grp'),
              name: clean,
              teamIds: [],
              qualifiersCount: Math.max(1, qualifiersCount),
              eliminatedCount: 0,
            },
          ],
          updatedAt: new Date().toISOString(),
        },
      }))
      notify(`Grupo "${clean}" adicionado ao campeonato.`)
    },
    [mutateDataset, notify],
  )

  const addTeamToGroup = useCallback(
    (championshipId: string, groupId: string, teamName: string, shortName?: string): Team => {
      const cleanName = teamName.trim().toUpperCase()
      const existingCount = activeDataset.teams.length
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

      mutateDataset(championshipId, (ds) => ({
        ...ds,
        teams: [...ds.teams, newTeam],
        championship: {
          ...ds.championship,
          groups: ds.championship.groups.map((g) => {
            if (g.id !== groupId) return g
            const nextIds = [...g.teamIds, newTeam.id]
            return {
              ...g,
              teamIds: nextIds,
              eliminatedCount: Math.max(0, nextIds.length - g.qualifiersCount),
            }
          }),
          updatedAt: new Date().toISOString(),
        },
      }))

      notify(`Equipe ${cleanName} adicionada.`)
      return newTeam
    },
    [activeDataset.teams.length, mutateDataset, notify],
  )

  const generateKnockoutStage = useCallback(
    (championshipId: string, venue: string, startDate: string) => {
      const ds = datasets.find((d) => d.championship.id === championshipId)
      if (!ds) return

      const qualifiedByGroup = ds.championship.groups.map((g) =>
        computeGroupStandings(ds, g.id).filter((row) => row.qualified),
      )

      const allQualified = qualifiedByGroup.flat()
      if (allQualified.length < 2) {
        notify('Cadastre equipes suficientes para gerar o mata-mata.', 'error')
        return
      }

      const now = new Date().toISOString()
      const newMatches: Match[] = []

      // Standard cross-group pairing when 2 groups with 4 qualifiers each (Quarter-Finals)
      if (qualifiedByGroup.length === 2 && qualifiedByGroup[0].length >= 4 && qualifiedByGroup[1].length >= 4) {
        const g1 = qualifiedByGroup[0]
        const g2 = qualifiedByGroup[1]
        const pairs: Array<['QF1' | 'QF2' | 'QF3' | 'QF4', string, string, string]> = [
          ['QF1', g1[3].team.id, g2[0].team.id, '14:00'],
          ['QF2', g1[2].team.id, g2[1].team.id, '16:00'],
          ['QF3', g1[1].team.id, g2[2].team.id, '18:00'],
          ['QF4', g1[0].team.id, g2[3].team.id, '20:00'],
        ]
        pairs.forEach(([slot, homeId, awayId, time], idx) => {
          newMatches.push({
            id: makeId(`ko-${slot.toLowerCase()}`),
            championshipId,
            stage: 'quarter_final',
            roundLabel: `Quartas de Final — Jogo ${idx + 1}`,
            bracketSlot: slot,
            homeTeamId: homeId,
            awayTeamId: awayId,
            homeScore: null,
            awayScore: null,
            scheduledDate: startDate || null,
            scheduledTime: time,
            venue: venue || ds.championship.city,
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
            awayPlaceholder: 'Vencedor QF2',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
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
            homeTeamId: null,
            awayTeamId: null,
            homePlaceholder: 'Vencedor QF3',
            awayPlaceholder: 'Vencedor QF4',
            homeScore: null,
            awayScore: null,
            scheduledDate: null,
            scheduledTime: null,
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
      } else if (allQualified.length >= 4) {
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

      mutateDataset(championshipId, (curr) => {
        const keepGroupMatches = curr.matches.filter((m) => m.stage === 'group_stage')
        return {
          ...curr,
          championship: {
            ...curr.championship,
            status: 'knockout',
            updatedAt: now,
          },
          matches: [...newMatches, ...keepGroupMatches],
        }
      })

      notify(`Chaveamento do mata-mata gerado com ${newMatches.length} jogo(s).`)
    },
    [datasets, mutateDataset, notify],
  )

  const addAthlete = useCallback(
    (input: CreateAthleteInput): Athlete => {
      const now = new Date().toISOString()
      const athlete: Athlete = {
        id: makeId('ath'),
        championshipId: input.championshipId,
        teamId: input.teamId,
        name: input.name.trim().toUpperCase(),
        role: input.role ?? 'athlete',
        shirtNumber: input.shirtNumber,
        position: input.position?.trim() || undefined,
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

      if (isFirebaseConfigured) {
        void upsertAthleteFirestore(athlete).catch(() => {})
      }

      notify(`${athlete.name} inscrito com sucesso.`)
      return athlete
    },
    [mutateDataset, notify],
  )

  const updateAthlete = useCallback(
    (
      championshipId: string,
      athleteId: string,
      patch: Partial<Pick<Athlete, 'name' | 'shirtNumber' | 'position' | 'role'>>,
    ) => {
      let updated: Athlete | null = null
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        athletes: ds.athletes.map((a) => {
          if (a.id !== athleteId) return a
          updated = {
            ...a,
            ...patch,
            name: patch.name ? patch.name.trim().toUpperCase() : a.name,
          }
          return updated
        }),
      }))
      if (isFirebaseConfigured && updated) {
        void upsertAthleteFirestore(updated).catch(() => {})
      }
      notify('Cadastro do atleta atualizado.')
    },
    [mutateDataset, notify],
  )

  const removeAthlete = useCallback(
    (championshipId: string, athleteId: string) => {
      mutateDataset(championshipId, (ds) => ({
        ...ds,
        athletes: ds.athletes.filter((a) => a.id !== athleteId),
      }))
      if (isFirebaseConfigured) {
        void removeAthleteFirestore(championshipId, athleteId).catch(() => {})
      }
      notify('Atleta removido da lista de inscritos.', 'info')
    },
    [mutateDataset, notify],
  )

  const createMatch = useCallback(
    (input: CreateMatchInput): Match => {
      const now = new Date().toISOString()
      const match: Match = {
        id: makeId('m'),
        championshipId: input.championshipId,
        stage: input.stage,
        groupId: input.groupId,
        roundLabel: input.roundLabel.trim() || 'Jogo',
        homeTeamId: input.homeTeamId,
        awayTeamId: input.awayTeamId,
        homeScore: null,
        awayScore: null,
        scheduledDate: input.scheduledDate,
        scheduledTime: input.scheduledTime,
        venue: input.venue.trim() || 'Estádio Mangueirão',
        status: 'scheduled',
        events: [],
        updatedAt: now,
      }

      mutateDataset(input.championshipId, (ds) => ({
        ...ds,
        matches: [match, ...ds.matches],
      }))

      if (isFirebaseConfigured) {
        void upsertMatchFirestore(match).catch(() => {})
      }

      notify('Partida agendada com sucesso.')
      return match
    },
    [mutateDataset, notify],
  )

  const saveScoresheet = useCallback(
    (championshipId: string, matchId: string, payload: SaveScoresheetPayload) => {
      const now = new Date().toISOString()
      let savedMatch: Match | null = null

      mutateDataset(championshipId, (ds) => {
        const updatedMatches = ds.matches.map((m) => {
          if (m.id !== matchId) return m
          savedMatch = {
            ...m,
            homeScore: payload.homeScore,
            awayScore: payload.awayScore,
            homePenalties: payload.homePenalties ?? null,
            awayPenalties: payload.awayPenalties ?? null,
            status: payload.status,
            events: payload.events,
            notes: payload.notes,
            updatedAt: now,
          }
          return savedMatch
        })

        const propagated = propagateKnockoutBracket(updatedMatches)
        return {
          ...ds,
          matches: propagated,
        }
      })

      if (isFirebaseConfigured && savedMatch) {
        void upsertMatchFirestore(savedMatch).catch(() => {})
      }

      notify(
        payload.status === 'finished'
          ? 'Súmula encerrada. Placar, artilharia e chaveamento atualizados.'
          : 'Súmula salva em andamento.',
      )
    },
    [mutateDataset, notify],
  )

  const syncActiveToFirestore = useCallback(async () => {
    if (!isFirebaseConfigured) {
      notify('Configure as chaves VITE_FIREBASE_* no .env para sincronizar com o Firestore.', 'info')
      return
    }
    try {
      await syncDatasetToFirestore(activeDataset)
      setConnection((prev) => ({
        ...prev,
        mode: 'firestore',
        lastSyncAt: new Date().toISOString(),
        lastError: null,
      }))
      notify(`Dados de "${activeDataset.championship.shortName}" sincronizados no Firestore.`)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao gravar no Firestore.'
      setConnection((prev) => ({ ...prev, lastError: msg }))
      notify(msg, 'error')
    }
  }, [activeDataset, notify])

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
      updateGroupConfig,
      addGroupToChampionship,
      addTeamToGroup,
      generateKnockoutStage,
      addAthlete,
      updateAthlete,
      removeAthlete,
      createMatch,
      saveScoresheet,
      syncActiveToFirestore,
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
      updateGroupConfig,
      addGroupToChampionship,
      addTeamToGroup,
      generateKnockoutStage,
      addAthlete,
      updateAthlete,
      removeAthlete,
      createMatch,
      saveScoresheet,
      syncActiveToFirestore,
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
