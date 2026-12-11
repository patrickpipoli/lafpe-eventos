import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Award,
  Calendar,
  ClipboardList,
  Clock,
  FileText,
  MapPin,
  Settings2,
  ShieldAlert,
  Trophy,
} from 'lucide-react'
import { MatchStatusBadge } from '../../components/ui/StatusBadge'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { ComputedDisciplineRow, Match, Team } from '../../types/domain'
import {
  buildTeamMap,
  computeDiscipline,
  computeGroupStandings,
  computeTopScorers,
  formatMatchDayLabel,
  formatShortBrDate,
} from '../../utils/tournamentEngine'
import { MatchesAndBracketView } from './MatchesAndBracketView'
import { ScorersAndDisciplineView } from './ScorersAndDisciplineView'
import { StandingsView } from './StandingsView'
import { TeamRosterModal } from './TeamRosterModal'

export interface PublicPortalViewProps {
  onOpenScoresheet: (matchId: string) => void
  onNavigateAdmin: () => void
}

type PortalTab = 'overview' | 'standings' | 'matches' | 'stats'

function formatPersonName(name: string): string {
  const lowerWords = new Set(['da', 'de', 'do', 'das', 'dos', 'e'])
  return name
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, idx) =>
      idx > 0 && lowerWords.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ')
}

function formatPersonShort(name: string): string {
  const formatted = formatPersonName(name)
  const parts = formatted.split(' ')
  if (parts.length <= 2) return formatted
  return `${parts[0]} ${parts[1]}`
}

function formatBulletinBadge(label?: string, date?: string | null): string | null {
  if (!label && !date) return null
  const shortLabel = label?.replace(/\s+Amador Livre$/i, '').trim()
  if (shortLabel && date) {
    return `${shortLabel} • ${formatShortBrDate(date)}`
  }
  return shortLabel || (date ? formatShortBrDate(date) : null)
}

function sortBySchedule(a: Match, b: Match): number {
  const keyA = `${a.scheduledDate ?? '9999-99-99'}T${a.scheduledTime ?? '99:99'}`
  const keyB = `${b.scheduledDate ?? '9999-99-99'}T${b.scheduledTime ?? '99:99'}`
  return keyA.localeCompare(keyB)
}

export function PublicPortalView({
  onOpenScoresheet,
  onNavigateAdmin,
}: PublicPortalViewProps) {
  const { activeDataset } = useChampionship()
  const { championship, teams, matches } = activeDataset

  const [activeTab, setActiveTab] = useState<PortalTab>('overview')
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])

  const { scorers } = useMemo(
    () => computeTopScorers(activeDataset),
    [activeDataset],
  )
  const topFiveScorers = useMemo(() => scorers.slice(0, 5), [scorers])

  const disciplineRows = useMemo(
    () => computeDiscipline(activeDataset),
    [activeDataset],
  )

  const activeSuspensions = useMemo(
    () =>
      disciplineRows
        .filter((row) => row.isSuspended)
        .sort((a, b) => a.team.name.localeCompare(b.team.name, 'pt-BR')),
    [disciplineRows],
  )

  const suspendedByTeam = useMemo(() => {
    const map = new Map<string, ComputedDisciplineRow[]>()
    for (const row of activeSuspensions) {
      const list = map.get(row.team.id) ?? []
      list.push(row)
      map.set(row.team.id, list)
    }
    return map
  }, [activeSuspensions])

  const groupSnapshots = useMemo(
    () =>
      championship.groups.map((group) => ({
        group,
        rows: computeGroupStandings(activeDataset, group.id).slice(0, 4),
      })),
    [activeDataset, championship.groups],
  )

  // Featured next match: live match first, then earliest scheduled knockout with defined teams, then earliest scheduled match
  const spotlightMatch = useMemo(() => {
    const live = matches.find((m) => m.status === 'live')
    if (live) return live

    const scheduledKnockout = matches
      .filter(
        (m) =>
          m.stage !== 'group_stage' &&
          m.status === 'scheduled' &&
          m.homeTeamId &&
          m.awayTeamId,
      )
      .sort(sortBySchedule)
    if (scheduledKnockout.length > 0) return scheduledKnockout[0]

    const scheduledAny = matches
      .filter((m) => m.status === 'scheduled' && m.homeTeamId && m.awayTeamId)
      .sort(sortBySchedule)
    if (scheduledAny.length > 0) return scheduledAny[0]

    return matches[0] ?? null
  }, [matches])

  // Quarter-final fixtures (or primary upcoming matches if custom championship has no QFs)
  const overviewFixtures = useMemo(() => {
    const qfs = matches
      .filter((m) => m.stage === 'quarter_final')
      .sort(sortBySchedule)
    if (qfs.length > 0) return { title: 'Quartas de Final', items: qfs }

    const otherKo = matches
      .filter((m) => m.stage !== 'group_stage' && (m.homeTeamId || m.awayTeamId))
      .sort(sortBySchedule)
    if (otherKo.length > 0) return { title: 'Mata-Mata', items: otherKo }

    return {
      title: 'Próximos Jogos',
      items: matches.filter((m) => m.stage === 'group_stage').slice(0, 4),
    }
  }, [matches])

  const bulletinBadge = formatBulletinBadge(
    championship.bulletinLabel,
    championship.bulletinDate,
  )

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

  const spotlightHome = spotlightMatch?.homeTeamId
    ? teamMap.get(spotlightMatch.homeTeamId) ?? null
    : null
  const spotlightAway = spotlightMatch?.awayTeamId
    ? teamMap.get(spotlightMatch.awayTeamId) ?? null
    : null
  const spotlightSuspended = spotlightMatch ? getMatchSuspended(spotlightMatch) : []

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'standings', label: 'Classificação' },
    { id: 'matches', label: 'Jogos & Mata-Mata' },
    { id: 'stats', label: 'Artilharia & Disciplina' },
  ]

  return (
    <div className="space-y-6">
      {/* STADIUM HEADER BANNER */}
      <header className="relative overflow-hidden rounded-2xl bg-pitch-950 text-white shadow-sm ring-1 ring-white/10">
        {/* Subtle geometric pitch lines accent (no violet, no gradient spam) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 320"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]"
        >
          <rect
            x="24"
            y="24"
            width="752"
            height="272"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <line
            x1="400"
            y1="24"
            x2="400"
            y2="296"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle
            cx="400"
            cy="160"
            r="64"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <circle cx="400" cy="160" r="4" fill="currentColor" />
          <rect
            x="24"
            y="92"
            width="92"
            height="136"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <rect
            x="684"
            y="92"
            width="92"
            height="136"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
        </svg>

        <div className="relative grid gap-5 p-5 sm:p-6 lg:grid-cols-12 lg:items-center lg:gap-6 lg:p-7">
          {/* Left: Championship title & institutional metadata */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              {bulletinBadge && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-pitch-100">
                  <FileText className="h-3.5 w-3.5 text-gold-500" />
                  {bulletinBadge}
                </span>
              )}
              <span className="inline-flex items-center rounded-full border border-pitch-500/35 bg-pitch-800/80 px-2.5 py-1 text-[11px] font-semibold text-pitch-100">
                {championship.city}
              </span>
            </div>

            <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
              {championship.name}
            </h1>

            <div className="space-y-1 text-xs text-pitch-100/85 sm:text-sm">
              <p>
                <span className="font-semibold text-white">Realização:</span>{' '}
                {championship.realization}
              </p>
              <p>
                <span className="font-semibold text-white">Organização:</span>{' '}
                {championship.organizer}
                {championship.instagramHandle
                  ? ` • ${championship.instagramHandle}`
                  : ''}
              </p>
            </div>

            <div className="pt-1">
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15"
              >
                <Settings2 className="h-3.5 w-3.5" />
                Painel da organização
              </button>
            </div>
          </div>

          {/* Right: Featured Next Match Spotlight */}
          {spotlightMatch && (
            <div className="rounded-2xl border border-white/15 bg-pitch-900/90 p-4 lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gold-500">
                  {spotlightMatch.status === 'live'
                    ? 'Em andamento agora'
                    : 'Próximo jogo em destaque'}
                </span>
                <span className="text-[11px] font-medium text-pitch-100/85">
                  {spotlightMatch.roundLabel}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-pitch-100/90">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-gold-500" />
                  {formatMatchDayLabel(spotlightMatch.scheduledDate)}
                </span>
                {spotlightMatch.scheduledTime && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-gold-500" />
                    {spotlightMatch.scheduledTime}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-gold-500" />
                  {spotlightMatch.venue}
                </span>
              </div>

              <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <div className="min-w-0">
                  {spotlightHome ? (
                    <button
                      type="button"
                      onClick={() => setSelectedTeam(spotlightHome)}
                      className="flex w-full flex-col items-center gap-1.5 text-center hover:opacity-90"
                    >
                      <TeamBadge team={spotlightHome} size="md" />
                      <span className="line-clamp-2 text-xs font-bold text-white">
                        {spotlightHome.name}
                      </span>
                    </button>
                  ) : (
                    <span className="block text-center text-xs text-pitch-100/70">
                      {spotlightMatch.homePlaceholder ?? 'A definir'}
                    </span>
                  )}
                </div>

                <div className="rounded-xl bg-pitch-950/80 px-3 py-1.5 text-center font-score text-2xl font-bold leading-none text-white tabular-nums ring-1 ring-white/10">
                  {spotlightMatch.homeScore !== null &&
                  spotlightMatch.awayScore !== null
                    ? `${spotlightMatch.homeScore} × ${spotlightMatch.awayScore}`
                    : 'x'}
                </div>

                <div className="min-w-0">
                  {spotlightAway ? (
                    <button
                      type="button"
                      onClick={() => setSelectedTeam(spotlightAway)}
                      className="flex w-full flex-col items-center gap-1.5 text-center hover:opacity-90"
                    >
                      <TeamBadge team={spotlightAway} size="md" />
                      <span className="line-clamp-2 text-xs font-bold text-white">
                        {spotlightAway.name}
                      </span>
                    </button>
                  ) : (
                    <span className="block text-center text-xs text-pitch-100/70">
                      {spotlightMatch.awayPlaceholder ?? 'A definir'}
                    </span>
                  )}
                </div>
              </div>

              {spotlightSuspended.length > 0 && (
                <p className="mt-3 rounded-lg border border-red-card/40 bg-red-800/35 px-2.5 py-1.5 text-[11px] text-red-100">
                  <strong className="font-bold">
                    {spotlightSuspended.length}{' '}
                    {spotlightSuspended.length === 1 ? 'suspenso:' : 'suspensos:'}
                  </strong>{' '}
                  {spotlightSuspended
                    .map((s) => formatPersonShort(s.athlete.name))
                    .join(', ')}
                </p>
              )}

              <div className="mt-3.5">
                <button
                  type="button"
                  onClick={() => onOpenScoresheet(spotlightMatch.id)}
                  className="ui-press flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-bold text-pitch-950 hover:bg-pitch-50"
                >
                  <ClipboardList className="h-4 w-4 text-pitch-800" />
                  Abrir súmula
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* SEGMENTED NAVIGATION TABS */}
      <nav
        aria-label="Seções do campeonato"
        className="rounded-2xl border border-border bg-card p-1.5 shadow-xs"
      >
        <div
          role="tablist"
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`ui-press flex h-11 min-w-0 items-center justify-center rounded-xl px-2.5 text-center text-xs font-semibold leading-tight sm:text-sm ${
                  isActive
                    ? 'bg-pitch-900 text-white shadow-xs'
                    : 'text-ink-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                <span className="truncate">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* TAB CONTENT */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Active Suspensions Compact Banner */}
          {activeSuspensions.length > 0 && (
            <section className="flex flex-col gap-3 rounded-2xl border border-red-card/30 border-l-4 border-l-red-card bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-card">
                  <ShieldAlert className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-red-800">
                    {activeSuspensions.length}{' '}
                    {activeSuspensions.length === 1
                      ? 'suspenso ativo para a próxima rodada'
                      : 'suspensos ativos para a próxima rodada'}
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {activeSuspensions
                      .map(
                        (row) =>
                          `${formatPersonShort(row.athlete.name)} (${row.team.shortName})`,
                      )
                      .join(' • ')}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-lg border border-red-card/30 bg-red-100/50 px-3 text-xs font-semibold text-red-800 hover:bg-red-100 sm:self-center"
              >
                Ver disciplina
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </section>
          )}

          {/* Quarter-Finals / Next Fixtures right away */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-pitch-700" />
                <h2 className="text-lg font-bold text-ink">
                  {overviewFixtures.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-700 hover:underline"
              >
                Ver chaveamento e jogos
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {overviewFixtures.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-8 text-center text-sm text-ink-muted">
                Nenhuma partida cadastrada neste campeonato ainda.
              </div>
            ) : (
              <div className="grid gap-3.5 md:grid-cols-2">
                {overviewFixtures.items.map((match) => {
                  const home = match.homeTeamId
                    ? teamMap.get(match.homeTeamId) ?? null
                    : null
                  const away = match.awayTeamId
                    ? teamMap.get(match.awayTeamId) ?? null
                    : null
                  const suspended = getMatchSuspended(match)
                  const hasScore =
                    match.homeScore !== null && match.awayScore !== null

                  return (
                    <article
                      key={match.id}
                      className="ui-card-interactive flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-xs"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-pitch-800">
                            {match.roundLabel}
                          </span>
                          <MatchStatusBadge status={match.status} />
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-muted">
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

                        <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                          <div className="min-w-0">
                            {home ? (
                              <button
                                type="button"
                                onClick={() => setSelectedTeam(home)}
                                className="group flex w-full items-center justify-end gap-2 text-right"
                              >
                                <span className="truncate text-xs font-bold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                                  {home.name}
                                </span>
                                <TeamBadge team={home} size="sm" />
                              </button>
                            ) : (
                              <span className="block text-right text-xs italic text-ink-soft">
                                {match.homePlaceholder ?? 'A definir'}
                              </span>
                            )}
                          </div>

                          <div className="rounded-lg bg-surface px-2.5 py-1 text-center font-score text-xl font-bold leading-none text-ink tabular-nums ring-1 ring-border">
                            {hasScore
                              ? `${match.homeScore} × ${match.awayScore}`
                              : 'x'}
                          </div>

                          <div className="min-w-0">
                            {away ? (
                              <button
                                type="button"
                                onClick={() => setSelectedTeam(away)}
                                className="group flex w-full items-center gap-2 text-left"
                              >
                                <TeamBadge team={away} size="sm" />
                                <span className="truncate text-xs font-bold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                                  {away.name}
                                </span>
                              </button>
                            ) : (
                              <span className="block text-left text-xs italic text-ink-soft">
                                {match.awayPlaceholder ?? 'A definir'}
                              </span>
                            )}
                          </div>
                        </div>

                        {suspended.length > 0 && (
                          <p className="mt-3 rounded-lg bg-red-100/55 px-2.5 py-1.5 text-[11px] text-red-800">
                            <strong>
                              {suspended.length}{' '}
                              {suspended.length === 1 ? 'suspenso:' : 'suspensos:'}
                            </strong>{' '}
                            {suspended
                              .map((row) => formatPersonShort(row.athlete.name))
                              .join(', ')}
                          </p>
                        )}
                      </div>

                      <div className="mt-3.5 flex justify-end border-t border-border/70 pt-3">
                        <button
                          type="button"
                          onClick={() => onOpenScoresheet(match.id)}
                          className="ui-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-pitch-600/40 hover:bg-pitch-50 hover:text-pitch-800"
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

          {/* Lower Snapshot Grid: Group Leaders + Top 5 Scorers */}
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Compact Group Leaders Preview */}
            <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-7">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 py-3.5 sm:px-5">
                <h2 className="text-base font-bold text-ink">
                  Classificados por Grupo
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('standings')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-700 hover:underline"
                >
                  Tabela completa
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {groupSnapshots.map(({ group, rows }) => (
                  <div key={group.id} className="p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-pitch-800">
                        {group.name}
                      </h3>
                      <span className="text-[11px] text-ink-soft">
                        Top {Math.min(4, group.qualifiersCount)} • PG / SG
                      </span>
                    </div>

                    <ul className="space-y-1.5">
                      {rows.map((row) => (
                        <li
                          key={row.teamId}
                          className="flex items-center justify-between gap-2 rounded-lg border-l-4 border-l-pitch-600 bg-pitch-50/45 px-2.5 py-1.5 text-xs tabular-nums"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedTeam(row.team)}
                            className="group flex min-w-0 items-center gap-2 text-left"
                          >
                            <span className="w-4 font-score text-sm font-bold text-ink-muted">
                              {row.position}º
                            </span>
                            <TeamBadge team={row.team} size="xs" />
                            <span className="truncate font-semibold text-ink group-hover:text-pitch-700 group-hover:underline">
                              {row.team.name}
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-score text-base font-bold text-ink">
                              {row.points}
                            </span>
                            <span className="w-7 text-right text-[11px] font-medium text-ink-muted">
                              {row.goalDiff > 0
                                ? `+${row.goalDiff}`
                                : row.goalDiff}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            {/* Top 5 Scorers Snapshot */}
            <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 py-3.5 sm:px-5">
                <h2 className="flex items-center gap-2 text-base font-bold text-ink">
                  <Award className="h-4 w-4 text-pitch-700" />
                  Top 5 Artilheiros
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-pitch-700 hover:underline"
                >
                  Lista completa
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {topFiveScorers.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-muted">
                  Nenhum gol registrado até o momento.
                </p>
              ) : (
                <ul className="divide-y divide-border/70">
                  {topFiveScorers.map((row, idx) => (
                    <li
                      key={row.athlete.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-score text-sm font-bold tabular-nums ${
                            idx === 0
                              ? 'bg-gold-100 text-gold-800'
                              : 'bg-subtle text-ink-muted'
                          }`}
                        >
                          {idx + 1}º
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">
                            {formatPersonName(row.athlete.name)}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSelectedTeam(row.team)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-pitch-700 hover:underline"
                          >
                            <TeamBadge team={row.team} size="xs" />
                            <span className="truncate">{row.team.name}</span>
                          </button>
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <span className="font-score text-2xl font-bold leading-none text-pitch-800">
                          {row.goals}
                        </span>
                        <span className="block text-[10px] font-semibold uppercase text-ink-soft">
                          {row.goals === 1 ? 'gol' : 'gols'}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {activeTab === 'standings' && (
        <StandingsView onSelectTeam={setSelectedTeam} />
      )}

      {activeTab === 'matches' && (
        <MatchesAndBracketView
          onOpenScoresheet={onOpenScoresheet}
          onSelectTeam={setSelectedTeam}
        />
      )}

      {activeTab === 'stats' && (
        <ScorersAndDisciplineView onSelectTeam={setSelectedTeam} />
      )}

      {/* TEAM ROSTER MODAL */}
      <TeamRosterModal
        team={selectedTeam}
        onClose={() => setSelectedTeam(null)}
      />
    </div>
  )
}
