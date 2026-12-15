import {
  AlertTriangle,
  Calendar,
  Camera,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  Pencil,
  Share2,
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
  onShareMatch?: (matchId: string) => void
  onOpenPhotos?: (matchId: string) => void
  showPhotoActionWhenEmpty?: boolean
  onEditMatch?: (match: Match) => void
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
 * Unified LAFPE Black & Gold broadcast match fixture card.
 * Uses a consistent 2-row team + score layout so short names ("ALOHA")
 * and long names ("ATLÉTICO ICAPARANO", "REAL SINTONIA") always align cleanly.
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
  onShareMatch,
  onOpenPhotos,
  showPhotoActionWhenEmpty = false,
  onEditMatch,
  onSelectTeam,
}: MatchFixtureCardProps) {
  const photosCount = match.photos?.length ?? 0
  const showPhotosButton = Boolean(onOpenPhotos && (photosCount > 0 || showPhotoActionWhenEmpty))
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
        <TeamBadge team={team} size={variant === 'featured' ? 'md' : 'xs'} />
        <span
          className={`truncate leading-tight ${
            variant === 'featured' ? 'text-sm sm:text-[15px]' : 'text-sm'
          } ${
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
          className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-subtle font-score text-xs font-bold text-ink-soft ${
            variant === 'featured' ? 'h-9 w-9' : 'h-6 w-6'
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
        className={`flex items-center justify-between gap-3 px-3.5 ${
          variant === 'featured' ? 'py-2.5' : 'py-2'
        } ${isWinner ? 'bg-gold-100/45' : ''}`}
      >
        {team && onSelectTeam ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onSelectTeam(team)
            }}
            className="group flex min-w-0 flex-1 items-center text-left hover:text-gold-800 cursor-pointer"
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
            className={`min-w-[28px] text-right leading-none ${
              variant === 'featured' ? 'text-2xl' : 'text-xl'
            } ${
              hasScore
                ? isWinner
                  ? 'font-extrabold text-ink'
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
        className="ui-card-interactive flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-gold-500"
      >
        <div>
          {/* LAFPE Broadcast Black & Gold Top Strip */}
          <div className="stadium-surface border-t-[3px] border-t-gold-500 px-3.5 py-2.5 text-white">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {match.bracketSlot && (
                  <span className="shrink-0 rounded-md bg-gold-500 px-2 py-0.5 font-score text-xs font-extrabold tracking-wider text-pitch-950">
                    {match.bracketSlot}
                  </span>
                )}
                <span className="truncate text-xs font-bold text-white">{metaPrimary}</span>
              </div>
              <div className="shrink-0">
                <MatchStatusBadge status={match.status} />
              </div>
            </div>

            {/* Schedule & Venue integrated cleanly inside dark matchday header */}
            {(match.scheduledDate || match.scheduledTime || match.venue) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-white/80">
                {match.scheduledDate && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                    {formatMatchDayLabel(match.scheduledDate)}
                  </span>
                )}
                {match.scheduledTime && (
                  <span className="inline-flex items-center gap-1 font-bold text-gold-400 tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                    {match.scheduledTime}
                  </span>
                )}
                <span className="inline-flex min-w-0 items-center gap-1 truncate text-white/75">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <span className="truncate">{match.venue}</span>
                </span>
              </div>
            )}
          </div>

          {/* Uniform 2-Row Scoreboard */}
          <div className="divide-y divide-border/75 py-1">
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

          {/* Postponed Notice (when postponed) */}
          {match.status === 'postponed' && (
            <div className="mx-3.5 mb-2.5 mt-1 flex items-start gap-2 rounded-xl border border-orange-500/35 bg-orange-100/75 px-3 py-2 text-[11px] font-semibold text-orange-900 dark:border-orange-400/35 dark:bg-orange-500/15 dark:text-orange-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-orange-700 dark:text-orange-300" />
              <span className="min-w-0 leading-snug">
                {match.notes || 'Partida adiada pela organização — nova data a definir.'}
              </span>
            </div>
          )}

          {/* Discipline Alerts (only when relevant) */}
          {(suspendedRows.length > 0 || pendingCount > 0) && (
            <div className="mx-3.5 mb-3 mt-1 space-y-1 rounded-xl border border-red-card/20 bg-red-100/40 px-3 py-2">
              {suspendedRows.length > 0 && (
                <div className="flex items-start gap-1.5 text-[11px] text-red-800">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-card" />
                  <span className="min-w-0 leading-snug">
                    <strong>
                      {suspendedRows.length}{' '}
                      {suspendedRows.length === 1 ? 'suspenso:' : 'suspensos:'}
                    </strong>{' '}
                    {suspendedRows
                      .map((r) => `${formatPersonShort(r.athlete.name)} (${r.team.shortName})`)
                      .join(', ')}
                  </span>
                </div>
              )}
              {pendingCount > 0 && (
                <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-gold-800">
                  <AlertTriangle className="h-3 w-3 shrink-0 text-gold-800" />
                  {pendingCount} pendurado{pendingCount > 1 ? 's' : ''} com 2 amarelos
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sleek Footer with Share Card, Photos + Súmula */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 bg-surface/65 px-3.5 py-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {onShareMatch ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onShareMatch(match.id)
                }}
                className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-gold-500/60 bg-gold-100/90 px-3 text-xs font-extrabold text-gold-800 hover:bg-gold-500 hover:text-pitch-950 cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Compartilhar</span>
              </button>
            ) : (
              <span className="truncate text-[11px] font-medium text-ink-soft">
                {hasPenalties
                  ? `Pênaltis: ${match.homePenalties} × ${match.awayPenalties}`
                  : awaitingTeams
                    ? 'Aguardando definição'
                    : 'Súmula disponível'}
              </span>
            )}

            {showPhotosButton && onOpenPhotos && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenPhotos(match.id)
                }}
                className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-bold text-ink hover:border-gold-500/60 hover:text-gold-800 cursor-pointer"
                title={photosCount > 0 ? `Ver ${photosCount} foto(s) desta partida` : 'Adicionar fotos desta partida'}
              >
                <Camera className="h-3.5 w-3.5 text-gold-800" />
                <span>{photosCount > 0 ? `Fotos (${photosCount})` : 'Fotos'}</span>
              </button>
            )}
          </div>

          {onEditMatch && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEditMatch(match)
              }}
              aria-label="Editar data, horário ou status da partida"
              title="Editar partida"
              className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-bold text-ink hover:border-gold-500 hover:text-gold-800 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>
          )}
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
                  ? 'border border-border bg-card text-ink hover:border-pitch-950'
                  : 'bg-pitch-950 text-white hover:bg-pitch-800'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5 text-gold-400" />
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
      className="ui-card-interactive flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card shadow-2xs cursor-pointer focus-visible:outline-2 focus-visible:outline-gold-500"
    >
      {/* Compact Header Strip */}
      <div className="flex items-center justify-between gap-2 border-b border-border/70 bg-surface/70 px-3 py-2">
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
          {onShareMatch && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onShareMatch(match.id)
              }}
              aria-label="Compartilhar card do jogo"
              title="Compartilhar card"
              className="ui-press inline-flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-gold-500 hover:bg-gold-500 hover:text-pitch-950 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
            </button>
          )}
          {onEditMatch && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onEditMatch(match)
              }}
              aria-label="Editar data, horário ou status da partida"
              title="Editar partida"
              className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-bold text-ink hover:border-gold-500 hover:text-gold-800 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Editar</span>
            </button>
          )}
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
                  ? 'border border-border bg-card text-ink hover:border-pitch-950'
                  : 'bg-pitch-950 text-white hover:bg-pitch-800'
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

      {/* Optional Schedule/Postponed/Penalties/Photos Footnote */}
      {(match.scheduledDate ||
        match.scheduledTime ||
        hasPenalties ||
        match.status === 'postponed' ||
        showPhotosButton) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-surface/40 px-3 py-1.5 text-[11px] font-medium text-ink-soft">
          <span className="truncate">
            {match.status === 'postponed'
              ? match.notes || 'Partida adiada — nova data a definir'
              : `${match.scheduledDate ? formatMatchDayLabel(match.scheduledDate) : ''}${match.scheduledTime ? ` · ${match.scheduledTime}` : ''}${match.venue ? ` · ${match.venue}` : ''}`}
          </span>
          <div className="flex shrink-0 items-center gap-2">
            {hasPenalties && (
              <span className="shrink-0 font-semibold text-gold-800 tabular-nums">
                Pênaltis {match.homePenalties}–{match.awayPenalties}
              </span>
            )}
            {showPhotosButton && onOpenPhotos && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onOpenPhotos(match.id)
                }}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-ink hover:border-gold-500/60 hover:text-gold-800 cursor-pointer"
              >
                <Camera className="h-3 w-3 text-gold-800" />
                <span>{photosCount > 0 ? `Fotos (${photosCount})` : 'Fotos'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
