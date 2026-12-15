import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  FileWarning,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserCog,
  Users,
  X,
} from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import type { Athlete, RegistrationSource, Team } from '../../types/domain'
import { computeDiscipline, computeTopScorers } from '../../utils/tournamentEngine'

export interface TeamRosterModalProps {
  team: Team | null
  onClose: () => void
  onOpenAdminRoster?: (teamId: string) => void
}

const SOURCE_LABELS: Record<RegistrationSource, string> = {
  boletim_16: 'Boletim 16',
  official_roster: 'Ficha oficial',
  pre_tournament: 'Pré-campeonato',
  mid_tournament: 'Inscrito em andamento',
  match_scoresheet: 'Inscrito na súmula',
}

function formatShortName(name: string): string {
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

export function TeamRosterModal({
  team,
  onClose,
  onOpenAdminRoster,
}: TeamRosterModalProps) {
  useModalScrollLock(Boolean(team), onClose)

  if (!team || typeof document === 'undefined') return null

  return createPortal(
    <TeamRosterModalContent
      key={team.id}
      team={team}
      onClose={onClose}
      onOpenAdminRoster={onOpenAdminRoster}
    />,
    document.body,
  )
}

function TeamRosterModalContent({
  team,
  onClose,
  onOpenAdminRoster,
}: {
  team: Team
  onClose: () => void
  onOpenAdminRoster?: (teamId: string) => void
}) {
  const { activeDataset } = useChampionship()
  const [search, setSearch] = useState('')

  const { athletes, staff, groupName, suspendedCount, goalsById, disciplineById } = useMemo(() => {
    const { scorers } = computeTopScorers(activeDataset)
    const disciplineRows = computeDiscipline(activeDataset)

    const gMap = new Map(scorers.map((row) => [row.athlete.id, row.goals]))
    const dMap = new Map(disciplineRows.map((row) => [row.athlete.id, row]))

    const teamMembers = activeDataset.athletes.filter((a) => a.teamId === team.id)

    const sortMembers = (list: Athlete[]) =>
      [...list].sort((a, b) => {
        const suspA = dMap.get(a.id)?.isSuspended ? 1 : 0
        const suspB = dMap.get(b.id)?.isSuspended ? 1 : 0
        if (suspB !== suspA) return suspB - suspA
        const goalsA = gMap.get(a.id) ?? 0
        const goalsB = gMap.get(b.id) ?? 0
        if (goalsB !== goalsA) return goalsB - goalsA
        return a.name.localeCompare(b.name, 'pt-BR')
      })

    const grp = activeDataset.championship.groups.find((g) => g.id === team.groupId)
    const sortedAthletes = sortMembers(teamMembers.filter((m) => m.role === 'athlete'))
    const sortedStaff = sortMembers(teamMembers.filter((m) => m.role === 'staff'))
    const suspTotal = teamMembers.filter((m) => dMap.get(m.id)?.isSuspended).length

    return {
      athletes: sortedAthletes,
      staff: sortedStaff,
      groupName: grp?.name ?? '',
      suspendedCount: suspTotal,
      goalsById: gMap,
      disciplineById: dMap,
    }
  }, [activeDataset, team])

  const normalizedQuery = search
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  const matchesQuery = (member: Athlete) => {
    if (!normalizedQuery) return true
    const hay = `${member.name} ${member.position ?? ''} ${member.staffTitle ?? ''} ${member.shirtNumber ?? ''}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
    return hay.includes(normalizedQuery)
  }

  const visibleAthletes = useMemo(
    () => athletes.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [athletes, normalizedQuery],
  )
  const visibleStaff = useMemo(
    () => staff.filter(matchesQuery),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [staff, normalizedQuery],
  )

  const renderMemberRow = (member: Athlete) => {
    const goals = goalsById.get(member.id) ?? 0
    const disc = disciplineById.get(member.id)
    const yellowCount = disc?.totalYellowCount ?? member.baselineYellowCards.length
    const redCount = disc?.totalRedCount ?? member.baselineRedCards.length
    const isSuspended = disc?.isSuspended ?? false
    const isPending = disc?.isPendingSuspension ?? false
    const suspensionReason = disc?.activeSuspensions
      .map((s) => `${s.reason} (${s.gamesRemaining} ${s.gamesRemaining === 1 ? 'jogo' : 'jogos'})`)
      .join(' • ')

    const hasStats = goals > 0 || yellowCount > 0 || redCount > 0

    return (
      <li
        key={member.id}
        className={`rounded-xl border px-3.5 py-3 transition-colors ${
          isSuspended
            ? 'border-red-card/40 bg-red-100/35 dark:bg-red-card/12'
            : 'border-border bg-card'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {/* Name + shirt number + birth year */}
            <div className="flex flex-wrap items-center gap-1.5">
              {member.shirtNumber !== undefined && (
                <span className="inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-md bg-pitch-950 px-1.5 font-score text-xs font-bold text-white tabular-nums dark:bg-gold-500 dark:text-pitch-950">
                  {member.shirtNumber}
                </span>
              )}
              <span className="text-sm font-bold leading-snug text-ink break-words">
                {formatShortName(member.name)}
              </span>
              {member.birthYear && (
                <span className="text-[11px] font-medium text-ink-soft tabular-nums">
                  ({member.birthYear})
                </span>
              )}
            </div>

            {/* Subtle secondary line: position / staffTitle / registration source */}
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-muted">
              {member.staffTitle && (
                <span className="rounded bg-subtle px-1.5 py-0.5 font-bold text-ink">
                  {member.staffTitle}
                </span>
              )}
              {member.position && (
                <span className="font-semibold text-ink-muted">{member.position}</span>
              )}
              {member.eligibilityNote && (
                <span className="truncate max-w-full text-ink-soft">{member.eligibilityNote}</span>
              )}
              {!member.position && !member.staffTitle && !member.eligibilityNote && (
                <span className="text-ink-soft">{SOURCE_LABELS[member.registrationSource]}</span>
              )}
            </div>

            {/* Alert badges (suspended / pending / missing doc) */}
            {(isSuspended || isPending || member.documentNote) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {isSuspended && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-card px-2 py-0.5 text-[10px] font-extrabold tracking-wide text-white">
                    <ShieldAlert className="h-3 w-3" />
                    SUSPENSO
                  </span>
                )}
                {!isSuspended && isPending && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-extrabold text-gold-800 ring-1 ring-gold-500/35">
                    <AlertTriangle className="h-3 w-3" />
                    PENDURADO 2 CA
                  </span>
                )}
                {member.documentNote && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/35 bg-orange-100/70 px-2 py-0.5 text-[10px] font-bold text-orange-800 dark:bg-orange-500/15 dark:text-orange-300">
                    <FileWarning className="h-3 w-3" />
                    {member.documentNote}
                  </span>
                )}
              </div>
            )}

            {isSuspended && suspensionReason && (
              <p className="mt-1.5 text-xs font-medium leading-snug text-red-800">
                {suspensionReason}
              </p>
            )}
          </div>

          {/* Compact aligned stats pills */}
          {hasStats && (
            <div className="flex shrink-0 items-center gap-1.5 pt-0.5 tabular-nums">
              {goals > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-lg bg-qual-100 px-2 py-1 text-xs font-bold text-qual-700"
                  title="Gols marcados"
                >
                  <span className="font-score text-sm leading-none">{goals}</span>
                  <span className="text-[10px] font-semibold">
                    {goals === 1 ? 'gol' : 'gols'}
                  </span>
                </span>
              )}
              {yellowCount > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 text-xs font-bold text-ink ring-1 ring-border"
                  title="Cartões amarelos"
                >
                  <span className="h-3 w-2 rounded-[2px] bg-amber-card ring-1 ring-black/15" />
                  <span className="font-score text-sm leading-none">{yellowCount}</span>
                </span>
              )}
              {redCount > 0 && (
                <span
                  className="inline-flex items-center gap-1 rounded-lg bg-red-100/80 px-2 py-1 text-xs font-bold text-red-800 ring-1 ring-red-card/25"
                  title="Cartões vermelhos"
                >
                  <span className="h-3 w-2 rounded-[2px] bg-red-card ring-1 ring-black/15" />
                  <span className="font-score text-sm leading-none">{redCount}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </li>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-roster-modal-title"
    >
      <div
        className="ui-enter flex h-[88%] max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:h-auto sm:max-h-[86vh] sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Branded Pinned Header */}
        <header className="stadium-surface shrink-0 border-b border-gold-500/30 px-4 py-3.5 text-white sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <TeamBadge team={team} size="lg" />
              <div className="min-w-0">
                <h2
                  id="team-roster-modal-title"
                  className="truncate font-display text-base font-extrabold leading-tight text-white sm:text-lg"
                >
                  {team.name}
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-pitch-100/85">
                  {groupName && <span>{groupName}</span>}
                  {groupName && <span aria-hidden="true">•</span>}
                  <span>
                    {athletes.length} {athletes.length === 1 ? 'atleta' : 'atletas'}
                  </span>
                  {staff.length > 0 && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>{staff.length} comissão</span>
                    </>
                  )}
                  {suspendedCount > 0 && (
                    <span className="rounded-full bg-red-card px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {suspendedCount} suspenso{suspendedCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {onOpenAdminRoster && (
                <button
                  type="button"
                  onClick={() => {
                    onClose()
                    onOpenAdminRoster(team.id)
                  }}
                  className="ui-press hidden h-10 items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20 sm:inline-flex cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Gerenciar</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela do elenco"
                className="ui-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Compact Search Bar pinned inside header for large rosters */}
          {athletes.length + staff.length >= 6 && (
            <div className="relative mt-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-pitch-200/70" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar atleta pelo nome..."
                className="h-10 w-full rounded-xl border border-white/15 bg-black/25 pr-3 pl-9 text-sm text-white placeholder:text-pitch-200/60 focus:border-gold-400 focus:outline-none"
              />
            </div>
          )}
        </header>

        {/* Single Isolated Scrollable Body */}
        <div className="scroll-thin min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-4 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-5">
          {onOpenAdminRoster && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenAdminRoster(team.id)
              }}
              className="ui-press flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-xs font-bold text-ink hover:border-pitch-700 sm:hidden cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Gerenciar elenco no painel da organização</span>
            </button>
          )}

          {/* Athletes */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                <Users className="h-3.5 w-3.5 text-pitch-800 dark:text-gold-400" />
                Atletas inscritos ({visibleAthletes.length}
                {normalizedQuery ? ` de ${athletes.length}` : ''})
              </h3>
            </div>

            {visibleAthletes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-ink-muted">
                {normalizedQuery
                  ? 'Nenhum atleta encontrado com esse nome.'
                  : 'Nenhum atleta cadastrado nesta equipe até o momento.'}
              </div>
            ) : (
              <ul className="space-y-2">{visibleAthletes.map(renderMemberRow)}</ul>
            )}
          </section>

          {/* Staff */}
          {visibleStaff.length > 0 && (
            <section>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-ink-muted">
                <UserCog className="h-3.5 w-3.5 text-pitch-800 dark:text-gold-400" />
                Comissão técnica ({visibleStaff.length})
              </h3>
              <ul className="space-y-2">{visibleStaff.map(renderMemberRow)}</ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
