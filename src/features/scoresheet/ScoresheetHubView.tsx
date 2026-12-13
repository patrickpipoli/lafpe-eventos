import { useMemo, useState } from 'react'
import { ClipboardList, Trophy } from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { MatchFixtureCard } from '../../components/ui/MatchFixtureCard'
import { useChampionship } from '../../context/ChampionshipContext'
import type { ComputedDisciplineRow, Match, MatchStatus } from '../../types/domain'
import { buildTeamMap, computeDiscipline } from '../../utils/tournamentEngine'

export interface ScoresheetHubViewProps {
  onOpenScoresheet: (matchId: string) => void
  onShareMatch?: (matchId: string) => void
}

type StageFilter = 'knockout' | 'group_stage'
type StatusFilter = 'all' | MatchStatus

const STAGE_ORDER: Record<Match['stage'], number> = {
  quarter_final: 1,
  semi_final: 2,
  third_place: 3,
  final: 4,
  group_stage: 5,
}

function getSlotOrder(slot?: Match['bracketSlot']): number {
  const order: Record<string, number> = {
    QF1: 1,
    QF2: 2,
    QF3: 3,
    QF4: 4,
    SF1: 5,
    SF2: 6,
    TP1: 7,
    F1: 8,
  }
  return slot ? (order[slot] ?? 99) : 99
}

interface MatchDisciplineSummary {
  suspendedRows: ComputedDisciplineRow[]
  pendingCount: number
}

export function ScoresheetHubView({
  onOpenScoresheet,
  onShareMatch,
}: ScoresheetHubViewProps) {
  const { activeDataset } = useChampionship()
  const [stageFilter, setStageFilter] = useState<StageFilter>('knockout')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  const teamMap = useMemo(() => buildTeamMap(activeDataset.teams), [activeDataset.teams])
  const groupNameMap = useMemo(
    () => new Map(activeDataset.championship.groups.map((g) => [g.id, g.name])),
    [activeDataset.championship.groups],
  )

  const disciplineByTeam = useMemo(() => {
    const rows = computeDiscipline(activeDataset)
    const map = new Map<string, ComputedDisciplineRow[]>()
    for (const row of rows) {
      const list = map.get(row.team.id) ?? []
      list.push(row)
      map.set(row.team.id, list)
    }
    return map
  }, [activeDataset])

  const getMatchDiscipline = (match: Match): MatchDisciplineSummary => {
    const teamIds = [match.homeTeamId, match.awayTeamId].filter((id): id is string => Boolean(id))
    const suspendedRows: ComputedDisciplineRow[] = []
    let pendingCount = 0

    for (const tid of teamIds) {
      const rows = disciplineByTeam.get(tid) ?? []
      for (const r of rows) {
        if (r.isSuspended) suspendedRows.push(r)
        else if (r.isPendingSuspension) pendingCount += 1
      }
    }

    return { suspendedRows, pendingCount }
  }

  const { quarterFinalMatches, otherKnockoutMatches, groupStageMatches, counts } = useMemo(() => {
    const qf = activeDataset.matches
      .filter((m) => m.stage === 'quarter_final')
      .sort((a, b) => getSlotOrder(a.bracketSlot) - getSlotOrder(b.bracketSlot))

    const otherKo = activeDataset.matches
      .filter((m) => m.stage !== 'group_stage' && m.stage !== 'quarter_final')
      .sort((a, b) => {
        const sDiff = STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage]
        if (sDiff !== 0) return sDiff
        return getSlotOrder(a.bracketSlot) - getSlotOrder(b.bracketSlot)
      })

    const grp = activeDataset.matches.filter((m) => m.stage === 'group_stage')

    let live = 0
    let scheduled = 0
    let postponed = 0
    let finished = 0
    for (const m of activeDataset.matches) {
      if (m.status === 'live') live += 1
      else if (m.status === 'scheduled') scheduled += 1
      else if (m.status === 'postponed') postponed += 1
      else finished += 1
    }

    return {
      quarterFinalMatches: qf,
      otherKnockoutMatches: otherKo,
      groupStageMatches: grp,
      counts: { live, scheduled, postponed, finished },
    }
  }, [activeDataset.matches])

  // If championship has no Quarter-Finals yet, show up to 4 active/upcoming matches as featured
  const featuredMatches = useMemo(() => {
    if (quarterFinalMatches.length > 0) return quarterFinalMatches
    const liveOrScheduled = activeDataset.matches.filter((m) => m.status !== 'finished')
    return liveOrScheduled.slice(0, 4)
  }, [activeDataset.matches, quarterFinalMatches])

  const featuredIds = useMemo(
    () => new Set(featuredMatches.map((m) => m.id)),
    [featuredMatches],
  )

  const baseListMatches = useMemo(() => {
    if (stageFilter === 'knockout') {
      return quarterFinalMatches.length > 0
        ? otherKnockoutMatches
        : activeDataset.matches.filter((m) => m.stage !== 'group_stage' && !featuredIds.has(m.id))
    }
    return groupStageMatches
  }, [
    activeDataset.matches,
    featuredIds,
    groupStageMatches,
    otherKnockoutMatches,
    quarterFinalMatches.length,
    stageFilter,
  ])

  const statusCounts = useMemo(() => {
    let live = 0
    let scheduled = 0
    let postponed = 0
    let finished = 0
    for (const m of baseListMatches) {
      if (m.status === 'live') live += 1
      else if (m.status === 'scheduled') scheduled += 1
      else if (m.status === 'postponed') postponed += 1
      else finished += 1
    }
    return {
      all: baseListMatches.length,
      live,
      scheduled,
      postponed,
      finished,
    }
  }, [baseListMatches])

  const statusFilterOptions = useMemo<Array<FilterChipOption<StatusFilter>>>(
    () => [
      { value: 'all', label: 'Todos', count: statusCounts.all },
      { value: 'live', label: 'Em andamento', count: statusCounts.live },
      { value: 'scheduled', label: 'Agendados', count: statusCounts.scheduled },
      { value: 'postponed', label: 'Adiados', count: statusCounts.postponed },
      { value: 'finished', label: 'Encerrados', count: statusCounts.finished },
    ],
    [statusCounts],
  )

  const filteredListMatches = useMemo(() => {
    if (statusFilter === 'all') return baseListMatches
    return baseListMatches.filter((m) => m.status === statusFilter)
  }, [baseListMatches, statusFilter])

  const knockoutTabCount =
    quarterFinalMatches.length > 0
      ? otherKnockoutMatches.length
      : activeDataset.matches.filter((m) => m.stage !== 'group_stage' && !featuredIds.has(m.id))
          .length

  return (
    <div className="space-y-6">
      {/* Operational Stadium Header Banner */}
      <section className="stadium-surface rounded-2xl border border-pitch-800/80 px-4 py-4 text-white shadow-sm sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-pitch-100">
              <ClipboardList className="h-3.5 w-3.5 text-gold-400" />
              Súmula rápida · Beira de campo
            </div>
            <h2 className="mt-2 truncate text-xl font-bold tracking-tight text-white sm:text-2xl">
              {activeDataset.championship.shortName}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-pitch-100/80 sm:text-sm">
              Toque em uma partida para lançar gols, cartões, pênaltis e inscrever atletas na hora.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:min-w-[276px] sm:shrink-0">
            <div className="min-w-0 rounded-xl border border-white/10 bg-pitch-900/75 px-2 py-2 text-center sm:px-3.5 sm:py-2.5">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white sm:text-3xl">
                {counts.live}
              </p>
              <p className="mt-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.04em] text-pitch-100/80 sm:text-[11px]">
                Ao vivo
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-white/10 bg-pitch-900/75 px-2 py-2 text-center sm:px-3.5 sm:py-2.5">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white sm:text-3xl">
                {counts.scheduled}
              </p>
              <p className="mt-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.04em] text-pitch-100/80 sm:text-[11px]">
                Agendados
              </p>
            </div>
            <div className="min-w-0 rounded-xl border border-white/10 bg-pitch-900/75 px-2 py-2 text-center sm:px-3.5 sm:py-2.5">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white sm:text-3xl">
                {counts.finished}
              </p>
              <p className="mt-1 whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.04em] text-pitch-100/80 sm:text-[11px]">
                Encerrados
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED SECTION: QUARTER-FINAL MATCHES */}
      {featuredMatches.length > 0 && (
        <section aria-labelledby="featured-scoresheets-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <Trophy className="h-4 w-4 shrink-0 text-pitch-700 sm:h-5 sm:w-5" />
              <h3
                id="featured-scoresheets-heading"
                className="truncate text-base font-bold text-ink sm:text-lg"
              >
                {quarterFinalMatches.length > 0 ? 'Quartas de final' : 'Próximas partidas'}
              </h3>
            </div>
            <span className="shrink-0 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-bold tabular-nums text-ink-muted">
              {featuredMatches.length} {featuredMatches.length === 1 ? 'jogo' : 'jogos'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {featuredMatches.map((match) => {
              const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) : undefined
              const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) : undefined
              const groupLabel = match.groupId ? groupNameMap.get(match.groupId) : null
              const { suspendedRows, pendingCount } = getMatchDiscipline(match)

              return (
                <MatchFixtureCard
                  key={match.id}
                  variant="featured"
                  match={match}
                  homeTeam={homeTeam}
                  awayTeam={awayTeam}
                  groupLabel={groupLabel}
                  suspendedRows={suspendedRows}
                  pendingCount={pendingCount}
                  onOpenScoresheet={onOpenScoresheet}
                  onShareMatch={onShareMatch}
                />
              )
            })}
          </div>
        </section>
      )}

      {/* OTHER MATCHES FILTERABLE BY STAGE & STATUS */}
      <section aria-labelledby="other-matches-heading" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 id="other-matches-heading" className="text-base font-bold text-ink">
              Demais partidas
            </h3>
            <p className="text-xs text-ink-muted">
              Abra ou consulte súmulas das outras fases e rodadas.
            </p>
          </div>

          {/* Stage Segmented Filter */}
          <div
            role="tablist"
            aria-label="Filtrar por fase"
            className="inline-grid grid-cols-2 rounded-xl border border-border bg-subtle p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={stageFilter === 'knockout'}
              onClick={() => setStageFilter('knockout')}
              className={`ui-press inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                stageFilter === 'knockout'
                  ? 'bg-card text-ink shadow-xs ring-1 ring-border'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Mata-Mata
              <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-ink-muted">
                {knockoutTabCount}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={stageFilter === 'group_stage'}
              onClick={() => setStageFilter('group_stage')}
              className={`ui-press inline-flex min-h-[38px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
                stageFilter === 'group_stage'
                  ? 'bg-card text-ink shadow-xs ring-1 ring-border'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              1ª Fase
              <span className="rounded-full bg-subtle px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums text-ink-muted">
                {groupStageMatches.length}
              </span>
            </button>
          </div>
        </div>

        {/* Status Horizontal Filter Chip Rail */}
        <FilterChipRail<StatusFilter>
          ariaLabel="Filtrar partidas por status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={statusFilterOptions}
        />

        {/* Matches List */}
        {filteredListMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
            <p className="text-sm font-semibold text-ink-muted">
              Nenhuma partida encontrada neste filtro.
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Troque a fase ou o status acima para ver os outros jogos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {filteredListMatches.map((match) => {
              const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) : undefined
              const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) : undefined
              const groupLabel = match.groupId ? groupNameMap.get(match.groupId) : null
              const awaitingTeams = !homeTeam || !awayTeam
              const { suspendedRows } =
                !awaitingTeams && match.status !== 'finished'
                  ? getMatchDiscipline(match)
                  : { suspendedRows: [] }

              return (
                <MatchFixtureCard
                  key={match.id}
                  variant="compact"
                  match={match}
                  homeTeam={homeTeam}
                  awayTeam={awayTeam}
                  groupLabel={groupLabel}
                  suspendedRows={suspendedRows}
                  onOpenScoresheet={onOpenScoresheet}
                  onShareMatch={onShareMatch}
                />
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
