import type {
  Athlete,
  BaselineCardEntry,
  BestThirdRow,
  Championship,
  ChampionshipDataset,
  ComputedDisciplineRow,
  ComputedScorerRow,
  ComputedStandingRow,
  Match,
  Team,
} from '../types/domain'

export function buildTeamMap(teams: Team[]): Map<string, Team> {
  return new Map(teams.map((t) => [t.id, t]))
}

function computeGroupStandingsBase(
  dataset: ChampionshipDataset,
  groupId: string,
): ComputedStandingRow[] {
  const { championship, teams, matches } = dataset
  const group = championship.groups.find((g) => g.id === groupId)
  if (!group) return []

  const teamMap = buildTeamMap(teams)

  if (championship.standingsMode === 'official_bulletin' && championship.officialStandings?.[groupId]) {
    const official = championship.officialStandings[groupId]
    // Preserve official Boletim 16 baseline, and also include any newly created group matches added AFTER Boletim 16
    const extraGroupMatches = matches.filter(
      (m) =>
        m.stage === 'group_stage' &&
        m.groupId === groupId &&
        m.status === 'finished' &&
        !m.id.startsWith('fp-'),
    )

    const mutableRows = new Map(
      official.map((row) => [row.teamId, { ...row }]),
    )

    // Ensure any newly added teams to this group also appear
    for (const teamId of group.teamIds) {
      if (!mutableRows.has(teamId)) {
        mutableRows.set(teamId, {
          teamId,
          played: 0,
          points: 0,
          wins: 0,
          draws: 0,
          losses: 0,
          goalDiff: 0,
          goalsFor: 0,
          goalsAgainst: 0,
          redCards: 0,
          yellowCards: 0,
        })
      }
    }

    for (const m of extraGroupMatches) {
      applyMatchToRows(mutableRows, m, championship)
    }

    return sortAndDecorateStandings(Array.from(mutableRows.values()), teamMap, group.qualifiersCount)
  }

  // Dynamic computation from all finished group_stage matches
  const rows = new Map<string, Omit<ComputedStandingRow, 'team' | 'position' | 'qualified'>>()
  for (const teamId of group.teamIds) {
    rows.set(teamId, {
      teamId,
      played: 0,
      points: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalDiff: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      redCards: 0,
      yellowCards: 0,
    })
  }

  const groupMatches = matches.filter(
    (m) => m.stage === 'group_stage' && m.groupId === groupId && m.status === 'finished',
  )

  for (const m of groupMatches) {
    applyMatchToRows(rows, m, championship)
  }

  return sortAndDecorateStandings(Array.from(rows.values()), teamMap, group.qualifiersCount)
}

/**
 * Computes the ranking of 3rd-placed teams across all groups using the exact same
 * tiebreaker criteria as group standings, marking the top `bestThirdPlaceQualifiers`.
 */
export function computeBestThirdPlaced(dataset: ChampionshipDataset): BestThirdRow[] {
  const limit = Math.max(0, dataset.championship.rules.bestThirdPlaceQualifiers ?? 0)
  const teamMap = buildTeamMap(dataset.teams)

  const candidates: Array<{
    groupId: string
    groupName: string
    row: ComputedStandingRow
  }> = []

  for (const group of dataset.championship.groups) {
    // Only groups whose 3rd place is not already directly qualified compete for best-third spots
    if (group.qualifiersCount >= 3) continue
    const rows = computeGroupStandingsBase(dataset, group.id)
    const third = rows[2]
    if (!third) continue
    candidates.push({
      groupId: group.id,
      groupName: group.name,
      row: third,
    })
  }

  candidates.sort((a, b) => compareStandingRows(a.row, b.row, teamMap))

  return candidates.map((item, idx) => {
    const advances = idx < limit
    return {
      ...item.row,
      groupId: item.groupId,
      groupName: item.groupName,
      thirdRank: idx + 1,
      advancesAsBestThird: advances,
      qualified: advances,
      qualifiedAs: advances ? 'best_third' : null,
    }
  })
}

export function computeGroupStandings(
  dataset: ChampionshipDataset,
  groupId: string,
): ComputedStandingRow[] {
  const base = computeGroupStandingsBase(dataset, groupId)
  const bestThirdLimit = Math.max(0, dataset.championship.rules.bestThirdPlaceQualifiers ?? 0)
  if (bestThirdLimit <= 0) return base

  const advancingThirdIds = new Set(
    computeBestThirdPlaced(dataset)
      .filter((r) => r.advancesAsBestThird)
      .map((r) => r.teamId),
  )

  return base.map((row) => {
    if (!row.qualified && advancingThirdIds.has(row.teamId)) {
      return { ...row, qualified: true, qualifiedAs: 'best_third' }
    }
    return row
  })
}

function applyMatchToRows(
  rows: Map<string, Omit<ComputedStandingRow, 'team' | 'position' | 'qualified'>>,
  match: Match,
  championship: Championship,
) {
  if (!match.homeTeamId || !match.awayTeamId) return
  if (match.homeScore === null || match.awayScore === null) return

  const home = rows.get(match.homeTeamId)
  const away = rows.get(match.awayTeamId)
  if (!home || !away) return

  home.played += 1
  away.played += 1
  home.goalsFor += match.homeScore
  home.goalsAgainst += match.awayScore
  home.goalDiff = home.goalsFor - home.goalsAgainst

  away.goalsFor += match.awayScore
  away.goalsAgainst += match.homeScore
  away.goalDiff = away.goalsFor - away.goalsAgainst

  if (match.homeScore > match.awayScore) {
    home.wins += 1
    home.points += championship.rules.pointsWin
    away.losses += 1
    away.points += championship.rules.pointsLoss
  } else if (match.homeScore < match.awayScore) {
    away.wins += 1
    away.points += championship.rules.pointsWin
    home.losses += 1
    home.points += championship.rules.pointsLoss
  } else {
    home.draws += 1
    away.draws += 1
    home.points += championship.rules.pointsDraw
    away.points += championship.rules.pointsDraw
  }

  for (const ev of match.events) {
    const target = rows.get(ev.teamId)
    if (!target) continue
    if (ev.type === 'yellow_card') target.yellowCards += 1
    if (ev.type === 'red_card') target.redCards += 1
  }
}

export function compareStandingRows(
  a: Omit<ComputedStandingRow, 'team' | 'position' | 'qualified' | 'qualifiedAs'>,
  b: Omit<ComputedStandingRow, 'team' | 'position' | 'qualified' | 'qualifiedAs'>,
  teamMap: Map<string, Team>,
): number {
  if (b.points !== a.points) return b.points - a.points
  if (b.wins !== a.wins) return b.wins - a.wins
  if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff
  if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor
  if (a.redCards !== b.redCards) return a.redCards - b.redCards
  if (a.yellowCards !== b.yellowCards) return a.yellowCards - b.yellowCards
  const teamA = teamMap.get(a.teamId)?.name ?? a.teamId
  const teamB = teamMap.get(b.teamId)?.name ?? b.teamId
  return teamA.localeCompare(teamB, 'pt-BR')
}

function sortAndDecorateStandings(
  rawRows: Array<Omit<ComputedStandingRow, 'team' | 'position' | 'qualified' | 'qualifiedAs'>>,
  teamMap: Map<string, Team>,
  qualifiersCount: number,
): ComputedStandingRow[] {
  const sorted = [...rawRows].sort((a, b) => compareStandingRows(a, b, teamMap))

  return sorted
    .map<ComputedStandingRow | null>((row, index) => {
      const team = teamMap.get(row.teamId)
      if (!team) return null
      const direct = index < qualifiersCount
      return {
        ...row,
        team,
        position: index + 1,
        qualified: direct,
        qualifiedAs: direct ? 'direct' : null,
      }
    })
    .filter((r): r is ComputedStandingRow => r !== null)
}

export interface KnockoutSeedEntry {
  teamId: string
  groupId: string
  position: number
  qualifiedAs: 'direct' | 'best_third'
  row: ComputedStandingRow
}

/**
 * Pairs 8 qualified teams into 4 Quarter-Final matchups (QF1..QF4) while
 * respecting classic 2-group 4+4 crossings and avoiding same-group rematches
 * in multi-group (e.g., 3 groups: 6 direct + 2 best thirds) formats.
 */
export function buildQuarterFinalPairs(
  dataset: ChampionshipDataset,
): Array<['QF1' | 'QF2' | 'QF3' | 'QF4', string, string]> {
  const teamMap = buildTeamMap(dataset.teams)
  const groups = dataset.championship.groups
  const directByGroup = groups.map((g) => ({
    groupId: g.id,
    rows: computeGroupStandingsBase(dataset, g.id).filter((r) => r.qualified),
  }))

  // Classic 2 groups × 4 qualifiers (Iguape format)
  if (
    directByGroup.length === 2 &&
    directByGroup[0].rows.length >= 4 &&
    directByGroup[1].rows.length >= 4 &&
    (dataset.championship.rules.bestThirdPlaceQualifiers ?? 0) === 0
  ) {
    const g1 = directByGroup[0].rows
    const g2 = directByGroup[1].rows
    return [
      ['QF1', g1[3].team.id, g2[0].team.id],
      ['QF2', g1[2].team.id, g2[1].team.id],
      ['QF3', g1[1].team.id, g2[2].team.id],
      ['QF4', g1[0].team.id, g2[3].team.id],
    ]
  }

  // General flexible seeding: 1st-placed teams ranked -> 2nd-placed ranked -> best thirds ranked -> others
  const pool: KnockoutSeedEntry[] = []
  for (const g of directByGroup) {
    for (const r of g.rows) {
      pool.push({
        teamId: r.team.id,
        groupId: g.groupId,
        position: r.position,
        qualifiedAs: 'direct',
        row: r,
      })
    }
  }
  const bestThirds = computeBestThirdPlaced(dataset).filter((r) => r.advancesAsBestThird)
  for (const bt of bestThirds) {
    if (pool.some((p) => p.teamId === bt.teamId)) continue
    pool.push({
      teamId: bt.teamId,
      groupId: bt.groupId,
      position: bt.position,
      qualifiedAs: 'best_third',
      row: bt,
    })
  }

  // Order by position tier (1st, 2nd, 3rd...) then campaign strength
  pool.sort((a, b) => {
    if (a.position !== b.position) return a.position - b.position
    return compareStandingRows(a.row, b.row, teamMap)
  })

  const top8 = pool.slice(0, 8)
  if (top8.length < 8) return []

  const potHigh = top8.slice(0, 4) // Seeds 1..4 (e.g. 3 group winners + best 2nd)
  const potLow = top8.slice(4, 8).reverse() // Seeds 8, 7, 6, 5 (e.g. T2, T1, R3, R2)

  // Try to avoid same-group clashes by swapping within potLow when possible
  for (let i = 0; i < 4; i++) {
    if (potHigh[i].groupId === potLow[i].groupId) {
      for (let j = 0; j < 4; j++) {
        if (
          j !== i &&
          potHigh[i].groupId !== potLow[j].groupId &&
          potHigh[j].groupId !== potLow[i].groupId
        ) {
          const tmp = potLow[i]
          potLow[i] = potLow[j]
          potLow[j] = tmp
          break
        }
      }
    }
  }

  const slots: Array<'QF1' | 'QF2' | 'QF3' | 'QF4'> = ['QF1', 'QF2', 'QF3', 'QF4']
  return slots.map((slot, idx) => [slot, potHigh[idx].teamId, potLow[idx].teamId])
}

export function computeTopScorers(dataset: ChampionshipDataset): {
  scorers: ComputedScorerRow[]
  ownGoalsCount: number
} {
  const teamMap = buildTeamMap(dataset.teams)
  const extraGoalsByAthlete = new Map<string, number>()
  let extraOwnGoals = 0

  for (const match of dataset.matches) {
    for (const ev of match.events) {
      if (ev.type === 'goal' && ev.athleteId) {
        extraGoalsByAthlete.set(ev.athleteId, (extraGoalsByAthlete.get(ev.athleteId) ?? 0) + 1)
      } else if (ev.type === 'own_goal') {
        extraOwnGoals += 1
      }
    }
  }

  const scorers: ComputedScorerRow[] = []
  for (const athlete of dataset.athletes) {
    const total = athlete.baselineGoals + (extraGoalsByAthlete.get(athlete.id) ?? 0)
    if (total <= 0) continue
    const team = teamMap.get(athlete.teamId)
    if (!team) continue
    scorers.push({ athlete, team, goals: total })
  }

  scorers.sort((a, b) => {
    if (b.goals !== a.goals) return b.goals - a.goals
    return a.athlete.name.localeCompare(b.athlete.name, 'pt-BR')
  })

  return {
    scorers,
    ownGoalsCount: dataset.championship.baselineOwnGoals + extraOwnGoals,
  }
}

export function computeDiscipline(dataset: ChampionshipDataset): ComputedDisciplineRow[] {
  const teamMap = buildTeamMap(dataset.teams)
  const limit = dataset.championship.rules.yellowCardSuspensionLimit

  const eventYellows = new Map<string, BaselineCardEntry[]>()
  const eventReds = new Map<string, BaselineCardEntry[]>()

  for (const match of dataset.matches) {
    const formattedDate = match.scheduledDate
      ? formatShortBrDate(match.scheduledDate)
      : 'Súmula'
    for (const ev of match.events) {
      if (!ev.athleteId) continue
      if (ev.type === 'yellow_card') {
        const list = eventYellows.get(ev.athleteId) ?? []
        list.push({
          id: ev.id,
          date: formattedDate,
          served: false,
          notes: match.roundLabel,
        })
        eventYellows.set(ev.athleteId, list)
      } else if (ev.type === 'red_card') {
        const list = eventReds.get(ev.athleteId) ?? []
        list.push({
          id: ev.id,
          date: formattedDate,
          served: false,
          notes: match.roundLabel,
        })
        eventReds.set(ev.athleteId, list)
      }
    }
  }

  const rows: ComputedDisciplineRow[] = []

  for (const athlete of dataset.athletes) {
    const team = teamMap.get(athlete.teamId)
    if (!team) continue

    const yellowCards = [...athlete.baselineYellowCards, ...(eventYellows.get(athlete.id) ?? [])]
    const redCards = [...athlete.baselineRedCards, ...(eventReds.get(athlete.id) ?? [])]

    const unservedYellows = yellowCards.filter((c) => !c.served).length
    const extraRedSuspensions = (eventReds.get(athlete.id) ?? []).map((rc) => ({
      id: `auto-rc-${rc.id}`,
      reason: `Cartão vermelho (${rc.notes ?? rc.date})`,
      gamesTotal: dataset.championship.rules.redCardSuspensionGames,
      gamesRemaining: dataset.championship.rules.redCardSuspensionGames,
      sourceDate: rc.date,
      active: true,
    }))

    const extraYellowSuspension =
      unservedYellows >= limit
        ? [
            {
              id: `auto-yc-${athlete.id}`,
              reason: `Acúmulo de ${unservedYellows} cartões amarelos`,
              gamesTotal: 1,
              gamesRemaining: 1,
              active: true,
            },
          ]
        : []

    const activeSuspensions = [
      ...athlete.suspensions.filter((s) => s.active && s.gamesRemaining > 0),
      ...extraRedSuspensions,
      ...extraYellowSuspension,
    ]

    rows.push({
      athlete,
      team,
      yellowCards,
      redCards,
      activeYellowCount: unservedYellows,
      totalYellowCount: yellowCards.length,
      totalRedCount: redCards.length,
      isSuspended: activeSuspensions.length > 0,
      isPendingSuspension: activeSuspensions.length === 0 && unservedYellows === limit - 1,
      activeSuspensions,
    })
  }

  return rows
}

export function getMatchWinnerTeamId(match: Match): string | null {
  if (match.status !== 'finished' || !match.homeTeamId || !match.awayTeamId) return null
  if (match.homeScore === null || match.awayScore === null) return null
  if (match.homeScore > match.awayScore) return match.homeTeamId
  if (match.awayScore > match.homeScore) return match.awayTeamId
  if (
    match.homePenalties !== null &&
    match.homePenalties !== undefined &&
    match.awayPenalties !== null &&
    match.awayPenalties !== undefined
  ) {
    if (match.homePenalties > match.awayPenalties) return match.homeTeamId
    if (match.awayPenalties > match.homePenalties) return match.awayTeamId
  }
  return null
}

/**
 * Advances knockout winners automatically following official Artigo 8º crossing:
 * QF1 (Jogo 37) × QF3 (Jogo 39) -> SF1 (Jogo 41)
 * QF2 (Jogo 38) × QF4 (Jogo 40) -> SF2 (Jogo 42)
 * SF1 × SF2 -> F1 (Jogo 49)
 */
export function propagateKnockoutBracket(matches: Match[]): Match[] {
  const bySlot = new Map<string, Match>()
  const next = matches.map((m) => ({ ...m }))
  for (const m of next) {
    if (m.bracketSlot) bySlot.set(m.bracketSlot, m)
  }

  const linkSlot = (
    sourceSlot: 'QF1' | 'QF2' | 'QF3' | 'QF4' | 'SF1' | 'SF2',
    targetSlot: 'SF1' | 'SF2' | 'F1',
    side: 'home' | 'away',
  ) => {
    const src = bySlot.get(sourceSlot)
    const dst = bySlot.get(targetSlot)
    if (!src || !dst) return
    const winnerId = getMatchWinnerTeamId(src)
    if (side === 'home') {
      dst.homeTeamId = winnerId
    } else {
      dst.awayTeamId = winnerId
    }
  }

  linkSlot('QF1', 'SF1', 'home')
  linkSlot('QF3', 'SF1', 'away')
  linkSlot('QF2', 'SF2', 'home')
  linkSlot('QF4', 'SF2', 'away')
  linkSlot('SF1', 'F1', 'home')
  linkSlot('SF2', 'F1', 'away')

  return next
}

export function formatShortBrDate(isoDate: string | null): string {
  if (!isoDate) return 'Data a definir'
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

export function formatMatchDayLabel(isoDate: string | null): string {
  if (!isoDate) return 'A definir'
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const dateObj = new Date(y, m - 1, d)
  const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(dateObj)
  const cap = weekday.charAt(0).toUpperCase() + weekday.slice(1).replace('.', '')
  return `${cap}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

export function getAthleteStats(
  athlete: Athlete,
  dataset: ChampionshipDataset,
): { goals: number; yellows: number; reds: number; suspended: boolean; pending: boolean } {
  const { scorers } = computeTopScorers(dataset)
  const discipline = computeDiscipline(dataset)
  const s = scorers.find((r) => r.athlete.id === athlete.id)
  const d = discipline.find((r) => r.athlete.id === athlete.id)
  return {
    goals: s?.goals ?? 0,
    yellows: d?.totalYellowCount ?? athlete.baselineYellowCards.length,
    reds: d?.totalRedCount ?? athlete.baselineRedCards.length,
    suspended: d?.isSuspended ?? false,
    pending: d?.isPendingSuspension ?? false,
  }
}

export const TEAM_COLOR_PALETTE: Array<[string, string]> = [
  ['#0F684C', '#F59E0B'],
  ['#1D4ED8', '#DC2626'],
  ['#B91C1C', '#111827'],
  ['#15803D', '#FACC15'],
  ['#C2410C', '#FDE047'],
  ['#0369A1', '#E0F2FE'],
  ['#111827', '#10B981'],
  ['#92400E', '#FDE68A'],
  ['#374151', '#F59E0B'],
  ['#047857', '#FFFFFF'],
]

export function makeShortName(teamName: string): string {
  const clean = teamName.trim().toUpperCase()
  const words = clean.split(/\s+/).filter(Boolean)
  if (words.length >= 2) {
    return (words[0][0] + words[1].slice(0, 2)).slice(0, 3)
  }
  return clean.slice(0, 3).padEnd(3, 'X')
}
