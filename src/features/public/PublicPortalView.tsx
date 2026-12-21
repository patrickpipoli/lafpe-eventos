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
  Share2,
  ShieldAlert,
  Trophy,
} from 'lucide-react'
import { ChampionshipCarousel } from '../../components/ui/ChampionshipCarousel'
import { FilterChipRail } from '../../components/ui/FilterChipRail'
import { MatchFixtureCard } from '../../components/ui/MatchFixtureCard'
import { MatchPhotosModal } from '../../components/ui/MatchPhotosModal'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { isFirebaseConfigured } from '../../services/firebase'
import type { ComputedDisciplineRow, Match, Team } from '../../types/domain'
import { resolveChampionshipLogo } from '../../utils/championshipTheme'
import {
  buildTeamMap,
  computeDiscipline,
  computeGroupStandings,
  computeTopScorers,
  formatMatchDayLabel,
  formatShortBrDate,
  getMatchWinnerTeamId,
} from '../../utils/tournamentEngine'
import { MatchesAndBracketView } from './MatchesAndBracketView'
import { MatchPhotosGalleryView } from './MatchPhotosGalleryView'
import { RegulationView } from './RegulationView'
import { ScorersAndDisciplineView } from './ScorersAndDisciplineView'
import { StandingsView } from './StandingsView'
import { TeamRosterModal } from './TeamRosterModal'

export interface PublicPortalViewProps {
  onOpenScoresheet: (matchId: string) => void
  onShareMatch: (matchId: string) => void
  onNavigateAdmin: () => void
}

type PortalTab = 'overview' | 'standings' | 'matches' | 'stats' | 'photos' | 'regulation'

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
  onShareMatch,
  onNavigateAdmin,
}: PublicPortalViewProps) {
  const { datasets, activeDataset, activeChampionshipId, selectChampionship } = useChampionship()
  const { user, isAdmin, loading: authLoading, checkingAdmin, adminStatus } = useAuth()
  const canManagePhotos = Boolean(
    isAdmin && (!isFirebaseConfigured || (user && !authLoading && !checkingAdmin && adminStatus === 'granted')),
  )
  const { championship, teams, matches } = activeDataset

  const [activeTab, setActiveTab] = useState<PortalTab>('overview')
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [photosMatchId, setPhotosMatchId] = useState<string | null>(null)

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])
  const groupNameMap = useMemo(
    () => new Map(championship.groups.map((g) => [g.id, g.name])),
    [championship.groups],
  )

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
  const spotlightWinnerId = spotlightMatch ? getMatchWinnerTeamId(spotlightMatch) : null
  const spotlightHasPenalties = Boolean(
    spotlightMatch &&
      spotlightMatch.homePenalties !== null &&
      spotlightMatch.homePenalties !== undefined &&
      spotlightMatch.awayPenalties !== null &&
      spotlightMatch.awayPenalties !== undefined,
  )

  const renderSpotlightTeamRow = (
    team: Team | null,
    placeholder: string | undefined,
    score: number | null,
    penalties: number | null | undefined,
    isWinner: boolean,
  ) => {
    const content = team ? (
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <TeamBadge team={team} size="sm" />
        <span
          className={`truncate text-sm leading-tight ${
            isWinner ? 'font-extrabold text-white' : 'font-bold text-white/95'
          }`}
          title={team.name}
        >
          {team.name}
        </span>
      </div>
    ) : (
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-dashed border-white/25 bg-white/5 font-score text-[11px] font-bold text-pitch-200/75">
          ?
        </span>
        <span className="truncate text-xs font-semibold italic text-pitch-200/75">
          {placeholder ?? 'A definir'}
        </span>
      </div>
    )

    return (
      <div
        className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
          isWinner ? 'bg-pitch-800/45' : ''
        }`}
      >
        {team ? (
          <button
            type="button"
            onClick={() => setSelectedTeam(team)}
            className="group flex min-w-0 flex-1 items-center text-left hover:opacity-90 cursor-pointer"
          >
            {content}
          </button>
        ) : (
          content
        )}

        <div className="flex shrink-0 items-baseline gap-1.5 font-score tabular-nums">
          {spotlightHasPenalties && penalties !== null && penalties !== undefined && (
            <span className="rounded bg-gold-500/20 px-1.5 py-0.5 text-[11px] font-bold leading-none text-gold-400">
              ({penalties})
            </span>
          )}
          <span
            className={`min-w-[24px] text-right text-2xl leading-none ${
              score !== null
                ? isWinner
                  ? 'font-extrabold text-gold-400'
                  : 'font-bold text-white'
                : 'font-semibold text-pitch-200/55'
            }`}
          >
            {score !== null ? score : '—'}
          </span>
        </div>
      </div>
    )
  }

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'standings', label: 'Classificação' },
    { id: 'matches', label: 'Jogos & Chaves' },
    { id: 'stats', label: 'Artilharia & Cartões' },
    { id: 'photos', label: 'Fotos' },
    { id: 'regulation', label: 'Regulamento' },
  ]

  const photosModalMatch = useMemo(
    () => (photosMatchId ? matches.find((m) => m.id === photosMatchId) ?? null : null),
    [matches, photosMatchId],
  )

  return (
    <div className="space-y-5">
      {/* CHAMPIONSHIPS LARGE CARD CAROUSEL */}
      <ChampionshipCarousel
        datasets={datasets}
        activeChampionshipId={activeChampionshipId}
        onSelectChampionship={selectChampionship}
      />

      {/* STADIUM HEADER BANNER */}
      <header className="stadium-surface relative overflow-hidden rounded-2xl border border-pitch-800/80 text-white shadow-sm">
        <span
          aria-hidden="true"
          className="champ-accent-bar absolute inset-x-0 top-0 h-1"
        />
        {/* Subtle geometric pitch lines accent */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 320"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.08]"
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

        <div className="relative grid gap-5 p-5 sm:p-6 lg:grid-cols-12 lg:items-center lg:gap-6 lg:p-6">
          {/* Left: Championship title, City Crest & LAFPE institutional metadata */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center gap-3">
              {(() => {
                const champLogo = resolveChampionshipLogo(championship)
                if (!champLogo) return null
                return (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/95 p-1.5 shadow-sm sm:h-16 sm:w-16">
                    <img
                      src={champLogo}
                      alt={`Logo oficial — ${championship.shortName}`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )
              })()}
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-pitch-900/90 p-1.5 shadow-sm sm:h-16 sm:w-16">
                <img
                  src="/lafpe-logo.png"
                  alt="Logo oficial LAFPE Eventos Esportivos"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                {bulletinBadge && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-1 text-xs font-bold tracking-wide text-gold-400 tabular-nums">
                    <FileText className="h-3.5 w-3.5 text-gold-400" />
                    {bulletinBadge}
                  </span>
                )}
                <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                  {championship.city}
                </span>
              </div>
            </div>

            <h1 className="font-display text-2xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-3xl lg:text-[2rem]">
              {championship.name}
            </h1>

            <div className="space-y-1 text-xs leading-relaxed text-pitch-100/85 sm:text-sm">
              <p>
                <span className="font-bold text-white">Realização:</span>{' '}
                {championship.realization}
              </p>
              <p>
                <span className="font-bold text-white">Organização:</span>{' '}
                {championship.organizer}
                {championship.instagramHandle
                  ? ` • ${championship.instagramHandle}`
                  : ''}
              </p>
            </div>

            <div className="pt-0.5">
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="ui-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer"
              >
                <Settings2 className="h-3.5 w-3.5 text-gold-400" />
                Painel da organização
              </button>
            </div>
          </div>

          {/* Right: Featured Next Match Spotlight (uniform 2-row scoreboard) */}
          {spotlightMatch && (
            <div className="rounded-2xl border border-white/15 bg-pitch-900/95 p-4 shadow-xs lg:col-span-5">
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gold-400">
                  {spotlightMatch.status === 'live' && (
                    <span className="h-2 w-2 rounded-full bg-pitch-500 animate-pulse" />
                  )}
                  {spotlightMatch.status === 'live'
                    ? 'Em andamento agora'
                    : 'Próximo jogo em destaque'}
                </span>
                <div className="flex min-w-0 items-center gap-1.5">
                  {spotlightMatch.bracketSlot && (
                    <span className="shrink-0 rounded bg-pitch-950 px-1.5 py-0.5 font-score text-[11px] font-bold tracking-wider text-gold-400">
                      {spotlightMatch.bracketSlot}
                    </span>
                  )}
                  <span className="truncate text-[11px] font-semibold text-pitch-100/85">
                    {spotlightMatch.roundLabel}
                  </span>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-pitch-100/90">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  {formatMatchDayLabel(spotlightMatch.scheduledDate)}
                </span>
                {spotlightMatch.scheduledTime && (
                  <span className="inline-flex items-center gap-1 font-bold text-white tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                    {spotlightMatch.scheduledTime}
                  </span>
                )}
                <span className="inline-flex min-w-0 items-center gap-1 truncate">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <span className="truncate">{spotlightMatch.venue}</span>
                </span>
              </div>

              <div className="mt-3 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-pitch-950/75">
                {renderSpotlightTeamRow(
                  spotlightHome,
                  spotlightMatch.homePlaceholder,
                  spotlightMatch.homeScore,
                  spotlightMatch.homePenalties,
                  Boolean(spotlightWinnerId && spotlightHome && spotlightWinnerId === spotlightHome.id),
                )}
                {renderSpotlightTeamRow(
                  spotlightAway,
                  spotlightMatch.awayPlaceholder,
                  spotlightMatch.awayScore,
                  spotlightMatch.awayPenalties,
                  Boolean(spotlightWinnerId && spotlightAway && spotlightWinnerId === spotlightAway.id),
                )}
              </div>

              {spotlightSuspended.length > 0 && (
                <p className="mt-3 flex items-start gap-2 rounded-xl border border-red-card/45 bg-red-800/35 px-2.5 py-2 text-[11px] leading-snug text-red-100">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-100" />
                  <span className="min-w-0">
                    <strong className="font-bold">
                      {spotlightSuspended.length}{' '}
                      {spotlightSuspended.length === 1 ? 'suspenso:' : 'suspensos:'}
                    </strong>{' '}
                    {spotlightSuspended
                      .map((s) => `${formatPersonShort(s.athlete.name)} (${s.team.shortName})`)
                      .join(', ')}
                  </span>
                </p>
              )}

              <div className="mt-3.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onShareMatch(spotlightMatch.id)}
                  className="ui-press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-gold-500 px-3 text-xs font-extrabold text-pitch-950 hover:bg-gold-400 cursor-pointer"
                >
                  <Share2 className="h-4 w-4" />
                  Compartilhar
                </button>
                <button
                  type="button"
                  onClick={() => onOpenScoresheet(spotlightMatch.id)}
                  className="ui-press flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-extrabold text-white hover:bg-white/15 cursor-pointer"
                >
                  <ClipboardList className="h-4 w-4 text-gold-400" />
                  Abrir súmula
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* PORTAL NAVIGATION TABS: scrollable pill rail on mobile, 4-col segmented bar on sm+ */}
      <nav aria-label="Seções do campeonato">
        <div className="sm:hidden">
          <FilterChipRail
            options={tabs.map((tab) => ({ value: tab.id, label: tab.label }))}
            value={activeTab}
            onChange={setActiveTab}
            ariaLabel="Seções do campeonato"
            tone="dark"
            bleedMobile
          />
        </div>

        <div
          role="tablist"
          className="hidden grid-cols-6 gap-1.5 rounded-2xl border border-border bg-card p-1.5 shadow-xs sm:grid"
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
                className={`ui-press flex h-11 min-w-0 items-center justify-center rounded-xl px-3 text-center text-sm font-bold leading-tight cursor-pointer ${
                  isActive
                    ? 'bg-pitch-950 text-white shadow-xs dark:bg-gold-500 dark:text-pitch-950'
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
                <Trophy className="h-5 w-5 text-gold-800" />
                <h2 className="text-lg font-bold text-ink">
                  {overviewFixtures.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('matches')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-gold-800 hover:underline cursor-pointer"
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
              <div className="grid items-stretch gap-4 md:grid-cols-2">
                {overviewFixtures.items.map((match) => {
                  const home = match.homeTeamId
                    ? teamMap.get(match.homeTeamId) ?? null
                    : null
                  const away = match.awayTeamId
                    ? teamMap.get(match.awayTeamId) ?? null
                    : null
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
                      variant="featured"
                      suspendedRows={getMatchSuspended(match)}
                      onOpenScoresheet={onOpenScoresheet}
                      onShareMatch={onShareMatch}
                      onOpenPhotos={(matchId) => setPhotosMatchId(matchId)}
                      showPhotoActionWhenEmpty={canManagePhotos}
                      onSelectTeam={setSelectedTeam}
                    />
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
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gold-800 hover:underline cursor-pointer"
                >
                  Tabela completa
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {groupSnapshots.map(({ group, rows }) => (
                  <div key={group.id} className="p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-gold-800">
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
                          className="flex items-center justify-between gap-2 rounded-lg border-l-4 border-l-qual-600 bg-qual-50/75 px-2.5 py-1.5 text-xs tabular-nums"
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
                  <Award className="h-4 w-4 text-gold-800" />
                  Top 5 Artilheiros
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('stats')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-gold-800 hover:underline cursor-pointer"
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
                        <span className="font-score text-2xl font-bold leading-none text-gold-800">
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
          onShareMatch={onShareMatch}
          onOpenPhotos={(matchId) => setPhotosMatchId(matchId)}
          showPhotoActionWhenEmpty={canManagePhotos}
          onSelectTeam={setSelectedTeam}
        />
      )}

      {activeTab === 'stats' && (
        <ScorersAndDisciplineView onSelectTeam={setSelectedTeam} />
      )}

      {activeTab === 'photos' && (
        <MatchPhotosGalleryView
          dataset={activeDataset}
          teamMap={teamMap}
          onOpenMatchPhotos={(matchId) => setPhotosMatchId(matchId)}
        />
      )}

      {activeTab === 'regulation' && (
        <RegulationView onNavigateAdmin={onNavigateAdmin} />
      )}

      {/* TEAM ROSTER MODAL */}
      <TeamRosterModal
        team={selectedTeam}
        onClose={() => setSelectedTeam(null)}
      />

      {/* MATCH PHOTOS MODAL */}
      <MatchPhotosModal
        match={photosModalMatch}
        homeTeam={
          photosModalMatch?.homeTeamId
            ? teamMap.get(photosModalMatch.homeTeamId) ?? null
            : null
        }
        awayTeam={
          photosModalMatch?.awayTeamId
            ? teamMap.get(photosModalMatch.awayTeamId) ?? null
            : null
        }
        onClose={() => setPhotosMatchId(null)}
      />
    </div>
  )
}
