import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  ShieldAlert,
} from 'lucide-react'
import type { ComputedDisciplineRow, Match, Team } from '../../types/domain'
import { formatMatchDayLabel, getMatchWinnerTeamId } from '../../utils/tournamentEngine'
import { MatchStatusBadge } from './StatusBadge'
import { TeamBadge } from './TeamBadge'

export interface MatchFixtureCardProps {
  match: Match
  homeTeam?: Team | null
  awayTeam?: Team | null
  groupLabel?: string | null
  variant?: 'featured' | 'compact'
  suspendedRows?: ComputedDisciplineRow[]
  pendingCount?: number
  actionLabel?: string
  onOpenScoresheet: (matchId: string) => void
  onSelectTeam?: (team: Team) => void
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

/**
 * Unified broadcast-grade match fixture card.
 * Always renders a consistent 2-row team + score grid so short names ("ALOHA")
 * and long names ("ATLÉTICO ICAPARANO", "REAL SINTONIA") share the exact same
 * predictable mobile and desktop layout with zero wrapping distortion.
 */
export function MatchFixtureCard({
  match,
  homeTeam,
  awayTeam,
  groupLabel,
  variant = 'compact',
  suspendedRows = [],
  pendingCount = 0,
  actionLabel,
  onOpenScoresheet,
  onSelectTeam,
}: MatchFixtureCardProps) {
  const hasScore = match.homeScore !== null && match.awayScore !== null
  const hasPenalties =
    match.homePenalties !== null &&
    match.homePenalties !== undefined &&
    match.awayPenalties !== null &&
    match.awayPenalties !== undefined
  const awaitingTeams = !homeTeam || !awayTeam
  const winnerId = getMatchWinnerTeamId(match)

  const resolvedActionLabel =
    actionLabel ??
    (awaitingTeams
      ? 'Aguardando'
      : match.status === 'finished'
        ? 'Súmula'
        : variant === 'featured'
          ? 'Abrir súmula'
          : 'Súmula')

  const renderTeamRow = (
    team: Team | null | undefined,
    placeholder: string | undefined,
    score: number | null,
    penalties: number | null | undefined,
    isWinner: boolean,
    isLoser: boolean,
  ) => {
    const teamContent = team ? (
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <TeamBadge team={team} size={variant === 'featured' ? 'sm' : 'xs'} />
        <span
          className={`truncate text-sm leading-tight ${
            isWinner
              ? 'font-extrabold text-ink'
              : isLoser
                ? 'font-semibold text-ink-muted'
                : 'font-bold text-ink'
          }`}
          title={team.name}
        >
          {team.name}
        </span>
      </div>
    ) : (
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-md border border-dashed border-border bg-subtle font-score text-[11px] font-bold text-ink-soft ${
            variant === 'featured' ? 'h-7 w-7' : 'h-6 w-6'
          }`}
        >
          ?
        </span>
        <span className="truncate text-xs font-semibold italic text-ink-soft">
          {placeholder ?? 'A definir'}
        </span>
      </div>
    )

    return (
      <div
        className={`flex items-center justify-between gap-3 px-3 ${
          variant === 'featured' ? 'py-2.5' : 'py-2'
        } ${isWinner ? 'bg-pitch-50/70' : ''}`}
      >
        {team && onSelectTeam ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectTeam(team)
            }}
            className="group flex min-w-0 flex-1 items-center text-left hover:text-pitch-700 cursor-pointer"
          >
            {teamContent}
          </button>
        ) : (
          teamContent
        )}

        <div className="flex shrink-0 items-baseline gap-1.5 font-score tabular-nums">
          {hasPenalties && penalties !== null && penalties !== undefined && (
            <span className="rounded bg-gold-100 px-1.5 py-0.5 text-[11px] font-bold leading-none text-gold-800">
              ({penalties})
            </span>
          )}
          <span
            className={`min-w-[26px] text-right leading-none ${
              variant === 'featured' ? 'text-2xl' : 'text-xl'
            } ${
              hasScore
                ? isWinner
                  ? 'font-extrabold text-pitch-800'
                  : isLoser
                    ? 'font-bold text-ink-muted'
                    : 'font-bold text-ink'
                : 'font-semibold text-ink-soft'
            }`}
          >
            {score !== null ? score : '—'}
          </span>
        </div>
      </div>
    )
  }

  const homeIsWinner = Boolean(winnerId && homeTeam && winnerId === homeTeam.id)
  const awayIsWinner = Boolean(winnerId && awayTeam && winnerId === awayTeam.id)
  const metaPrimary = groupLabel ? `${groupLabel} · ${match.roundLabel}` : match.roundLabel

  if (variant === 'featured') {
    return (
      <article
        onClick={() => onOpenScoresheet(match.id)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpenScoresheet(match.id)
          }
        }}
        className="ui-card-interactive flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-pitch-700"
      >
        <div>
          {/* Top Stadium Metadata Bar */}
          <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-surface/75 px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              {match.bracketSlot && (
                <span className="shrink-0 rounded-md bg-pitch-950 px-2 py-0.5 font-score text-xs font-bold tracking-wider text-gold-400">
                  {match.bracketSlot}
                </span>
              )}
              <span className="truncate text-xs font-bold text-ink">{metaPrimary}</span>
            </div>
            <div className="shrink-0">
              <MatchStatusBadge status={match.status} />
            </div>
          </div>

          {/* Schedule & Venue Strip */}
          {(match.scheduledDate || match.scheduledTime || match.venue) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border/50 px-3.5 py-2 text-[11px] font-semibold text-ink-muted">
              {match.scheduledDate && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-pitch-700" />
                  {formatMatchDayLabel(match.scheduledDate)}
                </span>
              )}
              {match.scheduledTime && (
                <span className="inline-flex items-center gap-1 font-bold text-ink tabular-nums">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-pitch-700" />
                  {match.scheduledTime}
                </span>
              )}
              <span className="inline-flex min-w-0 items-center gap-1 truncate">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                <span className="truncate">{match.venue}</span>
              </span>
            </div>
          )}

          {/* Uniform 2-Row Scoreboard */}
          <div className="divide-y divide-border/70 px-0.5 py-1">
            {renderTeamRow(
              homeTeam,
              match.homePlaceholder,
              match.homeScore,
              match.homePenalties,
              homeIsWinner,
              awayIsWinner,
            )}
            {renderTeamRow(
              awayTeam,
              match.awayPlaceholder,
              match.awayScore,
              match.awayPenalties,
              awayIsWinner,
              homeIsWinner,
            )}
          </div>

          {/* Discipline Alerts (only when relevant) */}
          {(suspendedRows.length > 0 || pendingCount > 0) && (
            <div className="mx-3.5 mb-3 mt-1 space-y-1.5 rounded-xl border border-border/80 bg-surface/70 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {suspendedRows.length > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-red-card" />
                    {suspendedRows.length}{' '}
                    {suspendedRows.length === 1 ? 'suspenso:' : 'suspensos:'}
                  </span>
                )}
                {suspendedRows.length > 0 && (
                  <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-red-800/90">
                    {suspendedRows
                      .map((r) => `${formatPersonShort(r.athlete.name)} (${r.team.shortName})`)
                      .join(', ')}
                  </span>
                )}
              </div>
              {pendingCount > 0 && (
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-800">
                  <AlertTriangle className="h-3 w-3 shrink-0 text-gold-500" />
                  {pendingCount} pendurado{pendingCount > 1 ? 's' : ''} com 2 amarelos
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sleek Compact Footer CTA */}
        <div className="flex items-center justify-between gap-2 border-t border-border/80 bg-surface/45 px-3.5 py-2.5">
          <span className="text-[11px] font-medium text-ink-soft">
            {hasPenalties
              ? `Pênaltis: ${match.homePenalties} × ${match.awayPenalties}`
              : match.events.length > 0
                ? `${match.events.length} evento${match.events.length > 1 ? 's' : ''} na súmula`
                : awaitingTeams
                  ? 'Aguardando definição'
                  : 'Toque para abrir a súmula'}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenScoresheet(match.id)
            }}
            className={`ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold cursor-pointer ${
              awaitingTeams
                ? 'border border-border bg-card text-ink-muted'
                : match.status === 'finished'
                  ? 'border border-border bg-card text-ink hover:border-pitch-700 hover:text-pitch-800'
                  : 'bg-pitch-900 text-white hover:bg-pitch-800'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>{resolvedActionLabel}</span>
            <ChevronRight className="h-3.5 w-3.5 opacity-80" />
          </button>
        </div>
      </article>
    )
  }

  // COMPACT VARIANT — consistent across 1ª Fase, Demais Partidas, and Admin Table
  return (
    <article
      onClick={() => onOpenScoresheet(match.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpenScoresheet(match.id)
        }
      }}
      className="ui-card-interactive overflow-hidden rounded-2xl border border-border bg-card shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-pitch-700"
    >
      {/* Compact Header Strip: Metadata + Status + Compact Súmula Action */}
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface/60 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {match.bracketSlot && (
            <span className="shrink-0 rounded bg-pitch-950 px-1.5 py-0.5 font-score text-[11px] font-bold tracking-wide text-gold-400">
              {match.bracketSlot}
            </span>
          )}
          <span className="truncate text-[11px] font-bold text-ink-muted">{metaPrimary}</span>
          {suspendedRows.length > 0 && (
            <span
              className="inline-flex shrink-0 items-center gap-0.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-800"
              title={`${suspendedRows.length} suspenso(s)`}
            >
              <ShieldAlert className="h-3 w-3" />
              {suspendedRows.length}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <MatchStatusBadge status={match.status} />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenScoresheet(match.id)
            }}
            className={`ui-press inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold cursor-pointer ${
              awaitingTeams
                ? 'border border-border bg-card text-ink-soft'
                : match.status === 'finished'
                  ? 'border border-border bg-card text-ink hover:border-pitch-700 hover:text-pitch-800'
                  : 'bg-pitch-900 text-white hover:bg-pitch-800'
            }`}
          >
            <span>{resolvedActionLabel}</span>
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Uniform 2-Row Team + Score Block */}
      <div className="divide-y divide-border/60 py-0.5">
        {renderTeamRow(
          homeTeam,
          match.homePlaceholder,
          match.homeScore,
          match.homePenalties,
          homeIsWinner,
          awayIsWinner,
        )}
        {renderTeamRow(
          awayTeam,
          match.awayPlaceholder,
          match.awayScore,
          match.awayPenalties,
          awayIsWinner,
          homeIsWinner,
        )}
      </div>

      {/* Optional Schedule/Penalties Footnote (only rendered when populated) */}
      {(match.scheduledDate || match.scheduledTime || hasPenalties) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-surface/35 px-3 py-1.5 text-[11px] font-medium text-ink-soft">
          <span className="truncate">
            {match.scheduledDate ? formatMatchDayLabel(match.scheduledDate) : ''}
            {match.scheduledTime ? ` · ${match.scheduledTime}` : ''}
            {match.venue ? ` · ${match.venue}` : ''}
          </span>
          {hasPenalties && (
            <span className="shrink-0 font-semibold text-gold-800 tabular-nums">
              Pênaltis {match.homePenalties}–{match.awayPenalties}
            </span>
          )}
        </div>
      )}
    </article>
  )
}
