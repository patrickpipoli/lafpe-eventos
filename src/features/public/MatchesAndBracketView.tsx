import { useMemo, useState } from 'react'
import {
  Calendar,
  ClipboardList,
  Clock,
  Filter,
  MapPin,
  ShieldAlert,
  Trophy,
} from 'lucide-react'
import { MatchStatusBadge } from '../../components/ui/StatusBadge'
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

function formatPersonShort(fullName: string): string {
  const lowerWords = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
  const parts = fullName
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) =>
      idx > 0 && lowerWords.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
  if (parts.length <= 2) return parts.join(' ')
  return `${parts[0]} ${parts[1]}`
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
    const canOpenScoresheet = Boolean(home && away)

    const renderBracketSide = (
      team: Team | null,
      placeholder: string | undefined,
      score: number | null,
      penalties: number | null | undefined,
      isWinner: boolean,
    ) => (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2.5 ${
          isWinner ? 'bg-pitch-50/90' : 'bg-card'
        }`}
      >
        {team ? (
          <button
            type="button"
            onClick={() => onSelectTeam(team)}
            className="flex min-w-0 items-center gap-2 text-left hover:text-pitch-700"
          >
            <TeamBadge team={team} size="xs" />
            <span
              className={`truncate text-xs sm:text-sm ${
                isWinner ? 'font-bold text-pitch-900' : 'font-semibold text-ink'
              }`}
            >
              {team.name}
            </span>
          </button>
        ) : (
          <span className="truncate text-xs font-medium italic text-ink-soft">
            {placeholder ?? 'A definir'}
          </span>
        )}

        <div className="flex shrink-0 items-baseline gap-1 font-score tabular-nums">
          <span
            className={`text-lg font-bold leading-none ${
              isWinner ? 'text-pitch-700' : 'text-ink'
            }`}
          >
            {score !== null ? score : '—'}
          </span>
          {hasPenalties && penalties !== null && penalties !== undefined && (
            <span className="text-xs font-semibold text-ink-muted">
              ({penalties})
            </span>
          )}
        </div>
      </div>
    )

    return (
      <div
        key={match.id}
        className={`overflow-hidden rounded-xl border bg-card shadow-xs ${
          isFinal ? 'border-gold-500/50 ring-1 ring-gold-500/20' : 'border-border'
        }`}
      >
        <div
          className={`flex items-center justify-between gap-2 border-b px-3 py-1.5 text-[11px] font-semibold ${
            isFinal
              ? 'border-gold-500/25 bg-gold-100/70 text-gold-800'
              : 'border-border bg-surface/70 text-ink-muted'
          }`}
        >
          <span className="flex items-center gap-1.5 truncate">
            {isFinal && <Trophy className="h-3.5 w-3.5 shrink-0" />}
            {match.bracketSlot ? `${match.bracketSlot} • ` : ''}
            {match.scheduledDate
              ? `${formatMatchDayLabel(match.scheduledDate)}${match.scheduledTime ? ` ${match.scheduledTime}` : ''}`
              : match.roundLabel}
          </span>
          {canOpenScoresheet && (
            <button
              type="button"
              onClick={() => onOpenScoresheet(match.id)}
              className="shrink-0 font-semibold text-pitch-700 hover:underline"
            >
              Súmula
            </button>
          )}
        </div>

        <div className="divide-y divide-border/70">
          {renderBracketSide(
            home,
            match.homePlaceholder,
            match.homeScore,
            match.homePenalties,
            Boolean(winnerId && home && winnerId === home.id),
          )}
          {renderBracketSide(
            away,
            match.awayPlaceholder,
            match.awayScore,
            match.awayPenalties,
            Boolean(winnerId && away && winnerId === away.id),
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
              Confrontos eliminatórios com status de suspensos e acesso direto à súmula.
            </p>
          </div>
          {knockoutMatches.length > 0 && (
            <span className="text-xs font-semibold text-pitch-700">
              {activeKnockoutCards.length} confronto(s) em destaque
            </span>
          )}
        </div>

        {activeKnockoutCards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center text-sm text-ink-muted">
            O mata-mata ainda não foi gerado para este campeonato.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {activeKnockoutCards.map((match) => {
              const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
              const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
              const suspended = getMatchSuspended(match)
              const hasScore = match.homeScore !== null && match.awayScore !== null
              const hasPenalties =
                match.homePenalties !== null &&
                match.homePenalties !== undefined &&
                match.awayPenalties !== null &&
                match.awayPenalties !== undefined

              return (
                <article
                  key={match.id}
                  className="ui-card-interactive flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs"
                >
                  <div>
                    {/* Top metadata */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-pitch-800">
                        {match.roundLabel}
                      </span>
                      <MatchStatusBadge status={match.status} />
                    </div>

                    {/* Date, time & venue */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-pitch-700" />
                        {formatMatchDayLabel(match.scheduledDate)}
                      </span>
                      {match.scheduledTime && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-pitch-700" />
                          {match.scheduledTime}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-pitch-700" />
                        {match.venue}
                      </span>
                    </div>

                    {/* Scoreboard row */}
                    <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
                      <div className="min-w-0">
                        {home ? (
                          <button
                            type="button"
                            onClick={() => onSelectTeam(home)}
                            className="group flex w-full flex-col items-center gap-1.5 text-center sm:flex-row sm:justify-end sm:text-right"
                          >
                            <span className="order-2 line-clamp-2 text-xs font-bold text-ink group-hover:text-pitch-700 group-hover:underline sm:order-1 sm:text-sm">
                              {home.name}
                            </span>
                            <div className="order-1 sm:order-2">
                              <TeamBadge team={home} size="md" />
                            </div>
                          </button>
                        ) : (
                          <div className="text-center text-xs font-medium italic text-ink-soft sm:text-right">
                            {match.homePlaceholder ?? 'A definir'}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-center justify-center rounded-xl bg-surface px-3 py-1.5 text-center">
                        {hasScore ? (
                          <div className="flex items-center gap-1.5 font-score text-2xl font-bold leading-none text-ink tabular-nums">
                            <span>{match.homeScore}</span>
                            <span className="text-base text-ink-soft">×</span>
                            <span>{match.awayScore}</span>
                          </div>
                        ) : (
                          <span className="font-score text-xl font-bold leading-none text-ink-muted">
                            x
                          </span>
                        )}
                        {hasPenalties && (
                          <span className="mt-1 text-[10px] font-bold uppercase tracking-wide text-pitch-800 tabular-nums">
                            Pênaltis {match.homePenalties}–{match.awayPenalties}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        {away ? (
                          <button
                            type="button"
                            onClick={() => onSelectTeam(away)}
                            className="group flex w-full flex-col items-center gap-1.5 text-center sm:flex-row sm:text-left"
                          >
                            <TeamBadge team={away} size="md" />
                            <span className="line-clamp-2 text-xs font-bold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                              {away.name}
                            </span>
                          </button>
                        ) : (
                          <div className="text-center text-xs font-medium italic text-ink-soft sm:text-left">
                            {match.awayPlaceholder ?? 'A definir'}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Suspended players alert chip */}
                    {suspended.length > 0 && (
                      <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-red-card/25 bg-red-100/55 px-3 py-2 text-xs text-red-800">
                        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-card" />
                        <span className="leading-snug">
                          <strong>
                            {suspended.length}{' '}
                            {suspended.length === 1
                              ? 'suspenso neste jogo:'
                              : 'suspensos neste jogo:'}
                          </strong>{' '}
                          {suspended
                            .map((row) => formatPersonShort(row.athlete.name))
                            .join(', ')}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Footer CTA */}
                  <div className="mt-4 flex items-center justify-end border-t border-border/70 pt-3">
                    <button
                      type="button"
                      onClick={() => onOpenScoresheet(match.id)}
                      className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg bg-pitch-900 px-3.5 text-xs font-semibold text-white hover:bg-pitch-800"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Abrir súmula
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Chaveamento do Mata-Mata */}
      {knockoutMatches.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
          <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Chaveamento do Mata-Mata
              </h2>
              <p className="text-xs text-ink-muted">
                Os vencedores avançam automaticamente ao salvar cada súmula encerrada.
              </p>
            </div>
          </div>

          <div
            className={`grid gap-6 ${
              bracketColumns.qf.length > 0
                ? 'lg:grid-cols-3'
                : bracketColumns.sf.length > 0
                  ? 'lg:grid-cols-2'
                  : 'lg:grid-cols-1 max-w-md'
            }`}
          >
            {bracketColumns.qf.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-pitch-800">
                  {STAGE_TITLES.quarter_final}
                </h3>
                <div className="flex flex-1 flex-col justify-between gap-3">
                  {bracketColumns.qf.map(renderBracketMatchCard)}
                </div>
              </div>
            )}

            {bracketColumns.sf.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-pitch-800">
                  {STAGE_TITLES.semi_final}
                </h3>
                <div className="flex flex-1 flex-col justify-around gap-4 lg:py-8">
                  {bracketColumns.sf.map(renderBracketMatchCard)}
                </div>
              </div>
            )}

            {bracketColumns.finalMatches.length > 0 && (
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gold-800">
                  {STAGE_TITLES.final}
                </h3>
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
        <div className="flex flex-col gap-3 border-b border-border bg-surface/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Jogos Realizados — 1ª Fase
            </h2>
            <p className="text-xs text-ink-muted">
              {filteredGroupMatches.length} de {groupMatches.length} partidas exibidas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5">
              <Filter className="h-3.5 w-3.5 text-ink-muted" />
              <select
                aria-label="Filtrar por grupo"
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value)
                  setSelectedTeamId('all')
                }}
                className="bg-transparent text-xs font-semibold text-ink focus:outline-none"
              >
                <option value="all">Todos os grupos</option>
                {championship.groups.map((grp) => (
                  <option key={grp.id} value={grp.id}>
                    {grp.name}
                  </option>
                ))}
              </select>
            </div>

            <select
              aria-label="Filtrar por equipe"
              value={selectedTeamId}
              onChange={(e) => setSelectedTeamId(e.target.value)}
              className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink focus:border-pitch-600 focus:outline-none"
            >
              <option value="all">Todas as equipes</option>
              {selectableTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredGroupMatches.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-ink-muted">
            Nenhuma partida da 1ª fase encontrada para o filtro selecionado.
          </div>
        ) : (
          <ul className="divide-y divide-border/70">
            {filteredGroupMatches.map((match) => {
              const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
              const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
              const groupLabel = match.groupId ? groupNameMap.get(match.groupId) : undefined
              const hasScore = match.homeScore !== null && match.awayScore !== null

              return (
                <li
                  key={match.id}
                  className="flex flex-col gap-2.5 px-4 py-3 transition-colors hover:bg-subtle/40 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex items-center justify-between gap-2 sm:w-28 sm:shrink-0 sm:justify-start">
                    <span className="inline-flex items-center rounded-md bg-subtle px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                      {groupLabel ?? match.roundLabel}
                    </span>
                    {match.status !== 'finished' && (
                      <div className="sm:hidden">
                        <MatchStatusBadge status={match.status} />
                      </div>
                    )}
                  </div>

                  <div className="grid flex-1 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-3">
                    <div className="flex min-w-0 justify-end">
                      {home ? (
                        <button
                          type="button"
                          onClick={() => onSelectTeam(home)}
                          className="group inline-flex min-w-0 items-center gap-2 text-right"
                        >
                          <span className="truncate text-xs font-semibold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                            {home.name}
                          </span>
                          <TeamBadge team={home} size="xs" />
                        </button>
                      ) : (
                        <span className="text-xs italic text-ink-soft">A definir</span>
                      )}
                    </div>

                    <div className="inline-flex min-w-[64px] items-center justify-center rounded-lg bg-surface px-2.5 py-1 font-score text-base font-bold text-ink tabular-nums ring-1 ring-border">
                      {hasScore ? `${match.homeScore} × ${match.awayScore}` : '— × —'}
                    </div>

                    <div className="flex min-w-0 justify-start">
                      {away ? (
                        <button
                          type="button"
                          onClick={() => onSelectTeam(away)}
                          className="group inline-flex min-w-0 items-center gap-2 text-left"
                        >
                          <TeamBadge team={away} size="xs" />
                          <span className="truncate text-xs font-semibold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                            {away.name}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs italic text-ink-soft">A definir</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 sm:w-28 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenScoresheet(match.id)}
                      className="ui-press inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-ink hover:border-pitch-600/40 hover:bg-pitch-50 hover:text-pitch-800"
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      Súmula
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
