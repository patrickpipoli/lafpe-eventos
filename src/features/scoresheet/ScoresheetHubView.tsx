import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  ShieldAlert,
  Trophy,
} from 'lucide-react'
import { MatchStatusBadge } from '../../components/ui/StatusBadge'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { ComputedDisciplineRow, Match, MatchStatus, Team } from '../../types/domain'
import {
  buildTeamMap,
  computeDiscipline,
  formatMatchDayLabel,
} from '../../utils/tournamentEngine'

export interface ScoresheetHubViewProps {
  onOpenScoresheet: (matchId: string) => void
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

export function ScoresheetHubView({ onOpenScoresheet }: ScoresheetHubViewProps) {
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
    let finished = 0
    for (const m of activeDataset.matches) {
      if (m.status === 'live') live += 1
      else if (m.status === 'scheduled') scheduled += 1
      else finished += 1
    }

    return {
      quarterFinalMatches: qf,
      otherKnockoutMatches: otherKo,
      groupStageMatches: grp,
      counts: { live, scheduled, finished },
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

  const filteredListMatches = useMemo(() => {
    const base =
      stageFilter === 'knockout'
        ? quarterFinalMatches.length > 0
          ? otherKnockoutMatches
          : activeDataset.matches.filter((m) => m.stage !== 'group_stage' && !featuredIds.has(m.id))
        : groupStageMatches

    if (statusFilter === 'all') return base
    return base.filter((m) => m.status === statusFilter)
  }, [
    activeDataset.matches,
    featuredIds,
    groupStageMatches,
    otherKnockoutMatches,
    quarterFinalMatches.length,
    stageFilter,
    statusFilter,
  ])

  const knockoutTabCount =
    quarterFinalMatches.length > 0
      ? otherKnockoutMatches.length
      : activeDataset.matches.filter((m) => m.stage !== 'group_stage' && !featuredIds.has(m.id))
          .length

  const renderTeamSlot = (
    team: Team | undefined,
    placeholder: string | undefined,
    align: 'left' | 'right',
  ) => {
    if (!team) {
      return (
        <div
          className={`flex min-w-0 items-center gap-2 ${
            align === 'right' ? 'flex-row-reverse text-right' : 'text-left'
          }`}
        >
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-subtle font-score text-xs font-bold text-ink-soft">
            ?
          </span>
          <span className="truncate text-xs font-semibold text-ink-soft sm:text-sm">
            {placeholder ?? 'A definir'}
          </span>
        </div>
      )
    }

    return (
      <div
        className={`flex min-w-0 items-center gap-2.5 ${
          align === 'right' ? 'flex-row-reverse text-right' : 'text-left'
        }`}
      >
        <TeamBadge team={team} size="md" />
        <span className="truncate text-sm font-bold text-ink">{team.name}</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Operational Header Banner */}
      <section className="rounded-2xl bg-pitch-950 px-4 py-4 text-white shadow-sm sm:px-6 sm:py-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-pitch-100">
              <ClipboardList className="h-3.5 w-3.5" />
              Súmula Rápida — Beira de Campo
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-white sm:text-2xl">
              {activeDataset.championship.shortName}
            </h2>
            <p className="mt-1 text-xs text-pitch-100/80 sm:text-sm">
              Toque em uma partida para lançar gols, cartões, pênaltis e inscrever atletas na hora.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:shrink-0">
            <div className="rounded-xl border border-white/10 bg-pitch-900/80 px-3 py-2 text-center">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white">
                {counts.live}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-pitch-100/75">
                Ao vivo
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-pitch-900/80 px-3 py-2 text-center">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white">
                {counts.scheduled}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-pitch-100/75">
                Agendados
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-pitch-900/80 px-3 py-2 text-center">
              <p className="font-score text-2xl font-bold leading-none tabular-nums text-white">
                {counts.finished}
              </p>
              <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-pitch-100/75">
                Encerrados
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED SECTION: 4 QUARTER-FINAL MATCHES */}
      {featuredMatches.length > 0 && (
        <section aria-labelledby="featured-scoresheets-heading" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-pitch-700" />
              <h3
                id="featured-scoresheets-heading"
                className="text-base font-bold text-ink sm:text-lg"
              >
                {quarterFinalMatches.length > 0
                  ? 'Quartas de Final — Acesso Imediato'
                  : 'Próximas Partidas — Acesso Imediato'}
              </h3>
            </div>
            <span className="text-xs font-semibold text-ink-muted">
              {featuredMatches.length} jogo(s) em destaque
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {featuredMatches.map((match) => {
              const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) : undefined
              const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) : undefined
              const { suspendedRows, pendingCount } = getMatchDiscipline(match)
              const hasScore = match.homeScore !== null && match.awayScore !== null
              const hasPenalties =
                match.homePenalties !== null &&
                match.homePenalties !== undefined &&
                match.awayPenalties !== null &&
                match.awayPenalties !== undefined

              return (
                <article
                  key={match.id}
                  onClick={() => onOpenScoresheet(match.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onOpenScoresheet(match.id)
                    }
                  }}
                  className="ui-card-interactive flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-pitch-600"
                >
                  <div>
                    {/* Top meta bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {match.bracketSlot && (
                          <span className="rounded-md bg-pitch-950 px-2 py-0.5 font-score text-xs font-bold tracking-wider text-white">
                            {match.bracketSlot}
                          </span>
                        )}
                        <span className="text-xs font-bold text-ink-muted">{match.roundLabel}</span>
                      </div>
                      <MatchStatusBadge status={match.status} />
                    </div>

                    {/* Kickoff date/time & venue */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-pitch-700" />
                        {formatMatchDayLabel(match.scheduledDate)}
                      </span>
                      {match.scheduledTime && (
                        <span className="inline-flex items-center gap-1 font-bold text-ink">
                          <Clock className="h-3.5 w-3.5 text-pitch-700" />
                          {match.scheduledTime}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-ink-soft" />
                        {match.venue}
                      </span>
                    </div>

                    {/* Matchup Row */}
                    <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl border border-border bg-surface/75 px-3 py-3">
                      {renderTeamSlot(homeTeam, match.homePlaceholder, 'left')}

                      <div className="flex flex-col items-center px-1.5">
                        {hasScore ? (
                          <div className="flex items-center gap-1.5 font-score text-3xl font-bold leading-none tabular-nums text-ink">
                            <span>{match.homeScore}</span>
                            <span className="text-lg text-ink-soft">×</span>
                            <span>{match.awayScore}</span>
                          </div>
                        ) : (
                          <span className="font-score text-xl font-bold text-ink-soft">×</span>
                        )}
                        {hasPenalties && (
                          <span className="mt-1 rounded bg-gold-100 px-1.5 py-0.5 font-score text-[11px] font-bold tabular-nums text-gold-800">
                            Pên: {match.homePenalties}×{match.awayPenalties}
                          </span>
                        )}
                      </div>

                      {renderTeamSlot(awayTeam, match.awayPlaceholder, 'right')}
                    </div>

                    {/* Discipline & Suspension Alert Row */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {suspendedRows.length > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-card/30 bg-red-100 px-2.5 py-1 text-xs font-bold text-red-800">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          {suspendedRows.length}{' '}
                          {suspendedRows.length === 1 ? 'suspenso' : 'suspensos'} neste jogo
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-lg bg-pitch-50 px-2.5 py-1 text-xs font-semibold text-pitch-800">
                          Sem suspensos
                        </span>
                      )}

                      {pendingCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-card/45 bg-gold-100 px-2 py-1 text-xs font-semibold text-gold-800">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          {pendingCount} pendurado{pendingCount > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    {suspendedRows.length > 0 && (
                      <p className="mt-1.5 truncate text-[11px] font-medium text-red-800">
                        Suspenso(s):{' '}
                        {suspendedRows
                          .map((r) => `${r.athlete.name} (${r.team.shortName})`)
                          .join(', ')}
                      </p>
                    )}
                  </div>

                  {/* Prominent CTA */}
                  <div className="mt-4 pt-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenScoresheet(match.id)
                      }}
                      className="ui-press flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-pitch-700 px-4 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer"
                    >
                      <ClipboardList className="h-4 w-4" />
                      {match.status === 'finished' ? 'Revisar súmula' : 'Abrir súmula'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      {/* OTHER MATCHES FILTERABLE BY STAGE */}
      <section aria-labelledby="other-matches-heading" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 id="other-matches-heading" className="text-base font-bold text-ink">
              Demais partidas do campeonato
            </h3>
            <p className="text-xs text-ink-muted">
              Consulte ou lance súmulas de outras fases e rodadas.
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
              className={`ui-press inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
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
              className={`ui-press inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold cursor-pointer ${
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

        {/* Status quick filter pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { value: 'all', label: 'Todos' },
              { value: 'live', label: 'Em andamento' },
              { value: 'scheduled', label: 'Agendados' },
              { value: 'finished', label: 'Encerrados' },
            ] as Array<{ value: StatusFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatusFilter(opt.value)}
              className={`ui-press min-h-[34px] rounded-full px-3 text-xs font-semibold cursor-pointer ${
                statusFilter === opt.value
                  ? 'bg-pitch-950 text-white'
                  : 'border border-border bg-card text-ink-muted hover:bg-subtle'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Matches List */}
        {filteredListMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center">
            <p className="text-sm font-semibold text-ink-muted">
              Nenhuma partida encontrada neste filtro.
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Altere a fase ou o status acima para visualizar outros confrontos.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {filteredListMatches.map((match) => {
              const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) : undefined
              const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) : undefined
              const groupLabel = match.groupId ? groupNameMap.get(match.groupId) : null
              const hasScore = match.homeScore !== null && match.awayScore !== null
              const awaitingTeams = !homeTeam || !awayTeam
              const { suspendedRows } = !awaitingTeams && match.status !== 'finished'
                ? getMatchDiscipline(match)
                : { suspendedRows: [] }

              return (
                <div
                  key={match.id}
                  onClick={() => onOpenScoresheet(match.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onOpenScoresheet(match.id)
                    }
                  }}
                  className="ui-card-interactive flex flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between cursor-pointer focus-visible:outline-2 focus-visible:outline-pitch-600"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {match.bracketSlot && (
                        <span className="rounded bg-subtle px-1.5 py-0.5 font-score text-[11px] font-bold text-ink">
                          {match.bracketSlot}
                        </span>
                      )}
                      <span className="text-xs font-bold text-ink-muted">
                        {groupLabel ? `${groupLabel} · ${match.roundLabel}` : match.roundLabel}
                      </span>
                      <MatchStatusBadge status={match.status} />
                      {suspendedRows.length > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-800">
                          <ShieldAlert className="h-3 w-3" />
                          {suspendedRows.length} suspenso{suspendedRows.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        {homeTeam ? (
                          <TeamBadge team={homeTeam} size="xs" />
                        ) : (
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-subtle font-score text-[10px] font-bold text-ink-soft">
                            ?
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-ink">
                          {homeTeam?.name ?? match.homePlaceholder ?? 'A definir'}
                        </span>
                      </div>

                      <span className="rounded-md bg-surface px-2 py-0.5 font-score text-base font-bold tabular-nums text-ink ring-1 ring-border">
                        {hasScore ? `${match.homeScore} × ${match.awayScore}` : '×'}
                      </span>

                      <div className="flex min-w-0 items-center gap-1.5">
                        {awayTeam ? (
                          <TeamBadge team={awayTeam} size="xs" />
                        ) : (
                          <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-subtle font-score text-[10px] font-bold text-ink-soft">
                            ?
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-ink">
                          {awayTeam?.name ?? match.awayPlaceholder ?? 'A definir'}
                        </span>
                      </div>
                    </div>

                    {(match.scheduledDate || match.scheduledTime) && (
                      <p className="text-[11px] font-medium text-ink-soft">
                        {formatMatchDayLabel(match.scheduledDate)}
                        {match.scheduledTime ? ` · ${match.scheduledTime}` : ''} · {match.venue}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onOpenScoresheet(match.id)
                    }}
                    className={`ui-press inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                      awaitingTeams
                        ? 'border border-border bg-surface text-ink-muted hover:bg-subtle'
                        : match.status === 'finished'
                          ? 'border border-border bg-card text-ink hover:bg-subtle'
                          : 'bg-pitch-700 text-white hover:bg-pitch-800'
                    }`}
                  >
                    {awaitingTeams
                      ? 'Aguardando'
                      : match.status === 'finished'
                        ? 'Ver súmula'
                        : 'Abrir súmula'}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
