import { useMemo, useState } from 'react'
import { ChevronDown, ChevronRight, GitBranch, Trophy } from 'lucide-react'
import { FilterChipRail } from '../../components/ui/FilterChipRail'
import { MatchFixtureCard } from '../../components/ui/MatchFixtureCard'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { ComputedDisciplineRow, Match, MatchStage, Team } from '../../types/domain'
import {
  buildTeamMap,
  computeDiscipline,
  formatMatchDayLabel,
  getMatchWinnerTeamId,
} from '../../utils/tournamentEngine'

export interface MatchesAndBracketViewProps {
  onOpenScoresheet: (matchId: string) => void
  onShareMatch?: (matchId: string) => void
  onOpenPhotos?: (matchId: string) => void
  showPhotoActionWhenEmpty?: boolean
  onSelectTeam: (team: Team) => void
}

const STAGE_ORDER: Record<MatchStage, number> = {
  quarter_final: 1,
  semi_final: 2,
  third_place: 3,
  final: 4,
  group_stage: 5,
}

const STAGE_TITLES: Record<Exclude<MatchStage, 'group_stage'>, string> = {
  quarter_final: 'Quartas de Final',
  semi_final: 'Semifinais',
  third_place: 'Disputa de 3º Lugar',
  final: 'Grande Final',
}

function sortKnockoutMatches(a: Match, b: Match): number {
  const stageDiff = STAGE_ORDER[a.stage] - STAGE_ORDER[b.stage]
  if (stageDiff !== 0) return stageDiff
  const dateA = `${a.scheduledDate ?? '9999-99-99'}T${a.scheduledTime ?? '99:99'}`
  const dateB = `${b.scheduledDate ?? '9999-99-99'}T${b.scheduledTime ?? '99:99'}`
  if (dateA !== dateB) return dateA.localeCompare(dateB)
  return (a.bracketSlot ?? a.roundLabel).localeCompare(b.bracketSlot ?? b.roundLabel)
}

export function MatchesAndBracketView({
  onOpenScoresheet,
  onShareMatch,
  onOpenPhotos,
  showPhotoActionWhenEmpty = false,
  onSelectTeam,
}: MatchesAndBracketViewProps) {
  const { activeDataset } = useChampionship()
  const { championship, teams, matches } = activeDataset

  const [selectedGroupId, setSelectedGroupId] = useState<string>('all')
  const [selectedTeamId, setSelectedTeamId] = useState<string>('all')

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])
  const groupNameMap = useMemo(
    () => new Map(championship.groups.map((g) => [g.id, g.name])),
    [championship.groups],
  )

  const suspendedByTeam = useMemo(() => {
    const rows = computeDiscipline(activeDataset)
    const map = new Map<string, ComputedDisciplineRow[]>()
    for (const row of rows) {
      if (!row.isSuspended) continue
      const existing = map.get(row.team.id) ?? []
      existing.push(row)
      map.set(row.team.id, existing)
    }
    return map
  }, [activeDataset])

  const knockoutMatches = useMemo(
    () =>
      matches
        .filter((m) => m.stage !== 'group_stage')
        .sort(sortKnockoutMatches),
    [matches],
  )

  const activeKnockoutCards = useMemo(() => {
    const defined = knockoutMatches.filter(
      (m) => m.homeTeamId !== null || m.awayTeamId !== null || m.status !== 'scheduled',
    )
    return defined.length > 0 ? defined : knockoutMatches
  }, [knockoutMatches])

  const bracketColumns = useMemo(() => {
    const qf = knockoutMatches.filter((m) => m.stage === 'quarter_final')
    const sf = knockoutMatches.filter((m) => m.stage === 'semi_final')
    const finalMatches = knockoutMatches.filter(
      (m) => m.stage === 'final' || m.stage === 'third_place',
    )
    return { qf, sf, finalMatches }
  }, [knockoutMatches])

  const groupMatches = useMemo(
    () => matches.filter((m) => m.stage === 'group_stage'),
    [matches],
  )

  const groupMatchCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const m of groupMatches) {
      if (!m.groupId) continue
      counts.set(m.groupId, (counts.get(m.groupId) ?? 0) + 1)
    }
    return counts
  }, [groupMatches])

  const groupFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Todos os grupos', count: groupMatches.length },
      ...championship.groups.map((grp) => ({
        value: grp.id,
        label: grp.name,
        count: groupMatchCounts.get(grp.id) ?? 0,
      })),
    ],
    [championship.groups, groupMatches.length, groupMatchCounts],
  )

  const selectableTeams = useMemo(() => {
    const filtered =
      selectedGroupId === 'all'
        ? teams
        : teams.filter((t) => t.groupId === selectedGroupId)
    return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [teams, selectedGroupId])

  const filteredGroupMatches = useMemo(() => {
    return groupMatches.filter((m) => {
      if (selectedGroupId !== 'all' && m.groupId !== selectedGroupId) return false
      if (
        selectedTeamId !== 'all' &&
        m.homeTeamId !== selectedTeamId &&
        m.awayTeamId !== selectedTeamId
      ) {
        return false
      }
      return true
    })
  }, [groupMatches, selectedGroupId, selectedTeamId])

  const getMatchSuspended = (match: Match): ComputedDisciplineRow[] => {
    const list: ComputedDisciplineRow[] = []
    if (match.homeTeamId) {
      list.push(...(suspendedByTeam.get(match.homeTeamId) ?? []))
    }
    if (match.awayTeamId) {
      list.push(...(suspendedByTeam.get(match.awayTeamId) ?? []))
    }
    return list
  }

  const renderBracketMatchCard = (match: Match) => {
    const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
    const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
    const winnerId = getMatchWinnerTeamId(match)
    const hasPenalties =
      match.homePenalties !== null &&
      match.homePenalties !== undefined &&
      match.awayPenalties !== null &&
      match.awayPenalties !== undefined
    const isFinal = match.stage === 'final'
    const isThirdPlace = match.stage === 'third_place'
    const canOpenScoresheet = Boolean(home && away)

    const renderBracketSide = (
      team: Team | null,
      placeholder: string | undefined,
      score: number | null,
      penalties: number | null | undefined,
      isWinner: boolean,
      isLoser: boolean,
    ) => (
      <div
        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 ${
          isWinner ? 'bg-pitch-50/90' : 'bg-card'
        }`}
      >
        {team ? (
          <button
            type="button"
            onClick={() => onSelectTeam(team)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left hover:text-pitch-700 cursor-pointer"
          >
            <TeamBadge team={team} size="xs" />
            <span
              className={`truncate text-xs sm:text-sm ${
                isWinner
                  ? 'font-extrabold text-pitch-900'
                  : isLoser
                    ? 'font-semibold text-ink-muted'
                    : 'font-bold text-ink'
              }`}
              title={team.name}
            >
              {team.name}
            </span>
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-dashed border-border bg-subtle font-score text-[10px] font-bold text-ink-soft">
              ?
            </span>
            <span className="truncate text-xs font-medium italic text-ink-soft">
              {placeholder ?? 'A definir'}
            </span>
          </div>
        )}

        <div className="flex shrink-0 items-baseline gap-1 font-score tabular-nums">
          {hasPenalties && penalties !== null && penalties !== undefined && (
            <span className="rounded bg-gold-100 px-1 py-0.5 text-[10px] font-bold leading-none text-gold-800">
              ({penalties})
            </span>
          )}
          <span
            className={`min-w-[20px] text-right text-lg font-bold leading-none ${
              score !== null
                ? isWinner
                  ? 'text-pitch-800'
                  : isLoser
                    ? 'text-ink-muted'
                    : 'text-ink'
                : 'text-ink-soft'
            }`}
          >
            {score !== null ? score : '—'}
          </span>
        </div>
      </div>
    )

    const homeIsWinner = Boolean(winnerId && home && winnerId === home.id)
    const awayIsWinner = Boolean(winnerId && away && winnerId === away.id)

    return (
      <div
        key={match.id}
        className={`overflow-hidden rounded-xl border bg-card shadow-xs ${
          isFinal
            ? 'border-gold-500/60 ring-1 ring-gold-500/25'
            : 'border-border'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 border-b px-3 py-2 text-[11px] font-bold ${
            isFinal
              ? 'border-gold-500/30 bg-gold-100/80 text-gold-800'
              : 'border-border/80 bg-surface/80 text-ink-muted'
          }`}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            {isFinal && <Trophy className="h-3.5 w-3.5 shrink-0 text-gold-800" />}
            {match.bracketSlot && (
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 font-score text-[10px] font-bold tracking-wider ${
                  isFinal
                    ? 'bg-gold-800 text-white'
                    : 'bg-pitch-950 text-gold-400'
                }`}
              >
                {match.bracketSlot}
              </span>
            )}
            <span className="truncate">
              {match.status === 'postponed'
                ? 'Adiado · Nova data'
                : isThirdPlace
                  ? STAGE_TITLES.third_place
                  : match.scheduledDate
                    ? `${formatMatchDayLabel(match.scheduledDate)}${match.scheduledTime ? ` · ${match.scheduledTime}` : ''}`
                    : match.roundLabel}
            </span>
          </span>

          {canOpenScoresheet && (
            <button
              type="button"
              onClick={() => onOpenScoresheet(match.id)}
              className="ui-press inline-flex shrink-0 items-center gap-0.5 rounded-md bg-card px-2 py-0.5 text-[11px] font-bold text-pitch-800 ring-1 ring-border hover:border-pitch-700 hover:text-ink cursor-pointer"
            >
              <span>Súmula</span>
              <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="divide-y divide-border/70">
          {renderBracketSide(
            home,
            match.homePlaceholder,
            match.homeScore,
            match.homePenalties,
            homeIsWinner,
            awayIsWinner,
          )}
          {renderBracketSide(
            away,
            match.awayPlaceholder,
            match.awayScore,
            match.awayPenalties,
            awayIsWinner,
            homeIsWinner,
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* SECTION 1: Próximos Jogos — Mata-Mata */}
      <section className="space-y-4">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-ink sm:text-xl">
              Próximos Jogos — Mata-Mata
            </h2>
            <p className="text-xs text-ink-muted">
              Confrontos eliminatórios com alertas de suspensos e acesso direto à súmula.
            </p>
          </div>
          {knockoutMatches.length > 0 && (
            <span className="inline-flex w-fit items-center rounded-full border border-pitch-600/20 bg-pitch-50 px-2.5 py-1 text-xs font-bold text-pitch-800 tabular-nums">
              {activeKnockoutCards.length}{' '}
              {activeKnockoutCards.length === 1 ? 'confronto' : 'confrontos'}
            </span>
          )}
        </div>

        {activeKnockoutCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center text-sm text-ink-muted">
            O mata-mata ainda não foi gerado para este campeonato.
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {activeKnockoutCards.map((match) => {
              const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
              const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null

              return (
                <MatchFixtureCard
                  key={match.id}
                  match={match}
                  homeTeam={home}
                  awayTeam={away}
                  variant="featured"
                  suspendedRows={getMatchSuspended(match)}
                  onOpenScoresheet={onOpenScoresheet}
                  onShareMatch={onShareMatch}
                  onOpenPhotos={onOpenPhotos}
                  showPhotoActionWhenEmpty={showPhotoActionWhenEmpty}
                  onSelectTeam={onSelectTeam}
                />
              )
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Chaveamento do Mata-Mata */}
      {knockoutMatches.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="stadium-surface flex flex-col gap-2 border-b border-pitch-800 px-4 py-3.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-gold-400">
                <GitBranch className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                  Chaveamento do Mata-Mata
                </h2>
                <p className="text-xs text-pitch-100/80">
                  Cruzamento oficial (Art. 8º): QF1 × QF3 → SF1 • QF2 × QF4 → SF2. Vencedores avançam ao encerrar cada súmula.
                </p>
              </div>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-gold-400/35 bg-white/10 px-3 py-1 text-[11px] font-bold text-gold-100">
              Eliminatória direta
            </span>
          </div>

          <div
            className={`grid gap-6 p-4 sm:p-5 ${
              bracketColumns.qf.length > 0
                ? 'lg:grid-cols-3'
                : bracketColumns.sf.length > 0
                  ? 'lg:grid-cols-2'
                  : 'lg:grid-cols-1 max-w-md'
            }`}
          >
            {bracketColumns.qf.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-pitch-800">
                    {STAGE_TITLES.quarter_final}
                  </h3>
                  <span className="text-[11px] font-semibold text-ink-soft">
                    Vencedor → Semi
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3">
                  {bracketColumns.qf.map(renderBracketMatchCard)}
                </div>
              </div>
            )}

            {bracketColumns.sf.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 border-b border-border/80 pb-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-pitch-800">
                    {STAGE_TITLES.semi_final}
                  </h3>
                  <span className="text-[11px] font-semibold text-ink-soft">
                    Vencedor → Final
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-around gap-4 lg:py-6">
                  {bracketColumns.sf.map(renderBracketMatchCard)}
                </div>
              </div>
            )}

            {bracketColumns.finalMatches.length > 0 && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2 border-b border-gold-500/30 pb-2">
                  <h3 className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gold-800">
                    <Trophy className="h-3.5 w-3.5 text-gold-500" />
                    {STAGE_TITLES.final}
                  </h3>
                  <span className="text-[11px] font-semibold text-gold-800">
                    Título oficial
                  </span>
                </div>
                <div className="flex flex-1 flex-col justify-center gap-4">
                  {bracketColumns.finalMatches.map(renderBracketMatchCard)}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* SECTION 3: Jogos Realizados — 1ª Fase */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="space-y-3 border-b border-border bg-surface/60 px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Jogos Realizados — 1ª Fase
              </h2>
              <p className="text-xs text-ink-muted tabular-nums">
                {filteredGroupMatches.length} de {groupMatches.length} partidas exibidas
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <label htmlFor="group-stage-team-filter" className="sr-only">
                Filtrar por equipe
              </label>
              <select
                id="group-stage-team-filter"
                aria-label="Filtrar por equipe"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="select-clean h-10 w-full truncate rounded-xl border border-border bg-card pr-9 pl-3 text-xs font-bold text-ink transition-colors hover:border-pitch-600/40 focus:border-pitch-700 focus:outline-none cursor-pointer"
              >
                <option value="all">Todas as equipes</option>
                {selectableTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
            </div>
          </div>

          <FilterChipRail
            options={groupFilterOptions}
            value={selectedGroupId}
            onChange={(value) => {
              setSelectedGroupId(value)
              setSelectedTeamId('all')
            }}
            ariaLabel="Filtrar jogos por grupo"
            tone="dark"
            bleedMobile
          />
        </div>

        {filteredGroupMatches.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-ink-muted">
            Nenhuma partida da 1ª fase encontrada para o filtro selecionado.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 bg-surface/30 p-3.5 sm:p-5 lg:grid-cols-2">
            {filteredGroupMatches.map((match) => {
              const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
              const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
              const groupLabel = match.groupId
                ? groupNameMap.get(match.groupId) ?? null
                : null

              return (
                <MatchFixtureCard
                  key={match.id}
                  match={match}
                  homeTeam={home}
                  awayTeam={away}
                  groupLabel={groupLabel}
                  variant="compact"
                  onOpenScoresheet={onOpenScoresheet}
                  onShareMatch={onShareMatch}
                  onOpenPhotos={onOpenPhotos}
                  showPhotoActionWhenEmpty={showPhotoActionWhenEmpty}
                  onSelectTeam={onSelectTeam}
                />
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
