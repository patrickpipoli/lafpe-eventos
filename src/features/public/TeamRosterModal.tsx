import { useEffect, useMemo } from 'react'
import { AlertTriangle, ShieldAlert, UserCog, Users, X } from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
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
  mid_tournament: 'Inscrito durante o campeonato',
  match_scoresheet: 'Inscrito na súmula',
}

const SOURCE_STYLES: Record<RegistrationSource, string> = {
  boletim_16: 'bg-subtle text-ink-muted border-border',
  official_roster: 'bg-subtle text-ink-muted border-border',
  pre_tournament: 'bg-subtle text-ink-muted border-border',
  mid_tournament: 'bg-pitch-50 text-pitch-800 border-pitch-600/25',
  match_scoresheet: 'bg-gold-100 text-gold-800 border-gold-500/30',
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
  const { activeDataset } = useChampionship()

  useEffect(() => {
    if (!team) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [team, onClose])

  const { athletes, staff, groupName, hasBoletim16Members, goalsById, disciplineById } =
    useMemo(() => {
      if (!team) {
        return {
          athletes: [] as Athlete[],
          staff: [] as Athlete[],
          groupName: '',
          hasBoletim16Members: false,
          goalsById: new Map<string, number>(),
          disciplineById: new Map<
            string,
            ReturnType<typeof computeDiscipline>[number]
          >(),
        }
      }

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

      return {
        athletes: sortMembers(teamMembers.filter((m) => m.role === 'athlete')),
        staff: sortMembers(teamMembers.filter((m) => m.role === 'staff')),
        groupName: grp?.name ?? '',
        hasBoletim16Members: teamMembers.some(
          (m) => m.registrationSource === 'boletim_16',
        ),
        goalsById: gMap,
        disciplineById: dMap,
      }
    }, [activeDataset, team])

  if (!team) return null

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

    return (
      <li
        key={member.id}
        className={`rounded-xl border px-3.5 py-3 transition-colors ${
          isSuspended
            ? 'border-red-card/35 bg-red-100/35'
            : 'border-border bg-card'
        }`}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {member.shirtNumber !== undefined && (
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-pitch-950 px-1.5 font-score text-xs font-bold text-white tabular-nums">
                  {member.shirtNumber}
                </span>
              )}
              <span className="font-semibold text-sm text-ink break-words">
                {formatShortName(member.name)}
              </span>
              {member.staffTitle && (
                <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] font-semibold text-ink-muted">
                  {member.staffTitle}
                </span>
              )}
              {member.birthYear && (
                <span className="text-xs text-ink-soft tabular-nums">({member.birthYear})</span>
              )}
              {member.position && (
                <span className="text-xs text-ink-muted">• {member.position}</span>
              )}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${SOURCE_STYLES[member.registrationSource]}`}
              >
                {SOURCE_LABELS[member.registrationSource]}
              </span>

              {member.eligibilityNote && (
                <span className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                  {member.eligibilityNote}
                </span>
              )}

              {isSuspended && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-card px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
                  <ShieldAlert className="h-3 w-3" />
                  SUSPENSO
                </span>
              )}

              {!isSuspended && isPending && (
                <span className="inline-flex items-center gap-1 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-gold-800 ring-1 ring-gold-500/30">
                  <AlertTriangle className="h-3 w-3" />
                  PENDURADO 2 CA
                </span>
              )}
            </div>

            {isSuspended && suspensionReason && (
              <p className="mt-1.5 text-xs font-medium text-red-800">
                {suspensionReason}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
            <div
              className="flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1.5 text-xs tabular-nums"
              title="Gols marcados"
            >
              <span className="text-ink-muted">Gols</span>
              <span className="font-score text-base font-bold text-ink leading-none">
                {goals}
              </span>
            </div>

            <div
              className="flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs tabular-nums"
              title="Cartões amarelos"
            >
              <span className="h-3.5 w-2.5 rounded-[2px] bg-amber-card ring-1 ring-black/10" />
              <span className="font-score text-base font-bold text-ink leading-none">
                {yellowCount}
              </span>
            </div>

            <div
              className="flex items-center gap-1.5 rounded-lg bg-surface px-2.5 py-1.5 text-xs tabular-nums"
              title="Cartões vermelhos"
            >
              <span className="h-3.5 w-2.5 rounded-[2px] bg-red-card ring-1 ring-black/10" />
              <span className="font-score text-base font-bold text-ink leading-none">
                {redCount}
              </span>
            </div>
          </div>
        </div>
      </li>
    )
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/60 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-roster-modal-title"
    >
      <div
        className="ui-enter flex max-h-[calc(100dvh-env(safe-area-inset-top)-1rem)] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:max-h-[85vh] sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <TeamBadge team={team} size="lg" />
            <div className="min-w-0">
              <h2
                id="team-roster-modal-title"
                className="truncate text-lg font-bold text-ink sm:text-xl"
              >
                {team.name}
              </h2>
              <p className="text-xs text-ink-muted">
                {groupName ? `${groupName} • ` : ''}
                {athletes.length} {athletes.length === 1 ? 'atleta' : 'atletas'}
                {staff.length > 0
                  ? ` • ${staff.length} comissão técnica`
                  : ''}
              </p>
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
                className="ui-press hidden h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-pitch-600/40 hover:bg-pitch-50 sm:inline-flex"
              >
                Gerenciar elenco
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela do elenco"
              className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="scroll-thin flex-1 space-y-5 overflow-y-auto px-4 pt-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
          {hasBoletim16Members && (
            <div className="rounded-xl border border-pitch-600/20 bg-pitch-50 px-3.5 py-2.5 text-xs text-pitch-900">
              Elenco consolidado com ficha oficial, estatísticas do Boletim 16 e inscrições
              contínuas do campeonato (sem duplicidades).
            </div>
          )}

          {onOpenAdminRoster && (
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenAdminRoster(team.id)
              }}
              className="ui-press flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border bg-card text-xs font-semibold text-ink sm:hidden"
            >
              Gerenciar elenco no painel da organização
            </button>
          )}

          {/* Athletes */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <Users className="h-3.5 w-3.5 text-pitch-700" />
                Atletas inscritos ({athletes.length})
              </h3>
            </div>

            {athletes.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-card px-4 py-8 text-center text-sm text-ink-muted">
                Nenhum atleta cadastrado nesta equipe até o momento.
              </div>
            ) : (
              <ul className="space-y-2">{athletes.map(renderMemberRow)}</ul>
            )}
          </section>

          {/* Staff */}
          {staff.length > 0 && (
            <section>
              <h3 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-muted">
                <UserCog className="h-3.5 w-3.5 text-pitch-700" />
                Comissão técnica ({staff.length})
              </h3>
              <ul className="space-y-2">{staff.map(renderMemberRow)}</ul>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
