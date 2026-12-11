import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  GitBranch,
  MapPin,
  Plus,
} from 'lucide-react'
import { MatchStatusBadge } from '../../components/ui/StatusBadge'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Match, MatchStage, MatchStatus } from '../../types/domain'
import {
  buildTeamMap,
  computeGroupStandings,
  formatMatchDayLabel,
} from '../../utils/tournamentEngine'

interface MatchScheduleManagerProps {
  onOpenScoresheet: (matchId: string) => void
}

type StageFilter = 'all' | 'knockout' | 'group_stage'
type StatusFilter = 'all' | MatchStatus

const STAGE_LABELS: Record<MatchStage, string> = {
  group_stage: '1ª Fase (Grupos)',
  quarter_final: 'Quartas de Final',
  semi_final: 'Semifinal',
  final: 'Final',
  third_place: 'Disputa de 3º lugar',
}

export function MatchScheduleManager({ onOpenScoresheet }: MatchScheduleManagerProps) {
  const { activeDataset, createMatch, generateKnockoutStage, notify } = useChampionship()
  const { championship, teams, matches } = activeDataset

  // Filters
  const [stageFilter, setStageFilter] = useState<StageFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')

  // Knockout generator state
  const [knockoutVenue, setKnockoutVenue] = useState('Estádio Mangueirão')
  const [knockoutStartDate, setKnockoutStartDate] = useState('')
  const [confirmOverwriteKnockout, setConfirmOverwriteKnockout] = useState(false)

  // Schedule new match collapsible form state
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newStage, setNewStage] = useState<MatchStage>('group_stage')
  const [newGroupId, setNewGroupId] = useState<string>(championship.groups[0]?.id ?? '')
  const [newHomeTeamId, setNewHomeTeamId] = useState<string>('')
  const [newAwayTeamId, setNewAwayTeamId] = useState<string>('')
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('15:00')
  const [newVenue, setNewVenue] = useState('Estádio Mangueirão')
  const [newRoundLabel, setNewRoundLabel] = useState('')

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])
  const groupNameMap = useMemo(
    () => new Map(championship.groups.map((g) => [g.id, g.name])),
    [championship.groups],
  )

  const existingKnockoutMatches = useMemo(
    () => matches.filter((m) => m.stage !== 'group_stage'),
    [matches],
  )

  const qualifiedPreviewByGroup = useMemo(() => {
    return championship.groups.map((group) => {
      const standings = computeGroupStandings(activeDataset, group.id)
      const qualified = standings.filter((row) => row.qualified)
      const eliminated = standings.filter((row) => !row.qualified)
      return {
        group,
        qualified,
        eliminatedCount: Math.max(0, group.teamIds.length - group.qualifiersCount),
        eliminated,
      }
    })
  }, [activeDataset, championship.groups])

  const totalQualifiedCount = useMemo(
    () => qualifiedPreviewByGroup.reduce((acc, g) => acc + g.qualified.length, 0),
    [qualifiedPreviewByGroup],
  )

  const effectiveGroupId = useMemo(() => {
    if (championship.groups.some((g) => g.id === newGroupId)) return newGroupId
    return championship.groups[0]?.id ?? ''
  }, [championship.groups, newGroupId])

  const availableTeamsForForm = useMemo(() => {
    if (newStage !== 'group_stage') return teams
    const grp = championship.groups.find((g) => g.id === effectiveGroupId)
    if (!grp) return teams
    const allowed = new Set(grp.teamIds)
    return teams.filter((t) => allowed.has(t.id))
  }, [newStage, effectiveGroupId, championship.groups, teams])

  const effectiveHomeId = useMemo(() => {
    if (availableTeamsForForm.some((t) => t.id === newHomeTeamId)) return newHomeTeamId
    return availableTeamsForForm[0]?.id ?? ''
  }, [availableTeamsForForm, newHomeTeamId])

  const effectiveAwayId = useMemo(() => {
    if (
      availableTeamsForForm.some((t) => t.id === newAwayTeamId) &&
      newAwayTeamId !== effectiveHomeId
    ) {
      return newAwayTeamId
    }
    return availableTeamsForForm.find((t) => t.id !== effectiveHomeId)?.id ?? ''
  }, [availableTeamsForForm, newAwayTeamId, effectiveHomeId])

  const filteredMatches = useMemo(() => {
    return matches.filter((m) => {
      if (stageFilter === 'knockout' && m.stage === 'group_stage') return false
      if (stageFilter === 'group_stage' && m.stage !== 'group_stage') return false
      if (statusFilter !== 'all' && m.status !== statusFilter) return false
      return true
    })
  }, [matches, stageFilter, statusFilter])

  const handleGenerateKnockout = () => {
    if (existingKnockoutMatches.length > 0 && !confirmOverwriteKnockout) {
      setConfirmOverwriteKnockout(true)
      return
    }
    generateKnockoutStage(
      championship.id,
      knockoutVenue.trim() || championship.city,
      knockoutStartDate,
    )
    setConfirmOverwriteKnockout(false)
  }

  const handleCreateMatch = (event: FormEvent) => {
    event.preventDefault()
    if (!effectiveHomeId || !effectiveAwayId) {
      notify('Selecione as equipes mandante e visitante.', 'error')
      return
    }
    if (effectiveHomeId === effectiveAwayId) {
      notify('Mandante e visitante precisam ser equipes diferentes.', 'error')
      return
    }

    const defaultLabel =
      newStage === 'group_stage'
        ? `${groupNameMap.get(effectiveGroupId) ?? '1ª Fase'} — Rodada extra`
        : STAGE_LABELS[newStage]

    createMatch({
      championshipId: championship.id,
      stage: newStage,
      groupId: newStage === 'group_stage' ? effectiveGroupId : undefined,
      roundLabel: newRoundLabel.trim() || defaultLabel,
      homeTeamId: effectiveHomeId,
      awayTeamId: effectiveAwayId,
      scheduledDate: newDate || null,
      scheduledTime: newTime || null,
      venue: newVenue.trim() || championship.city,
    })

    setNewRoundLabel('')
    setShowCreateForm(false)
  }

  const renderTeamSlot = (match: Match, side: 'home' | 'away') => {
    const teamId = side === 'home' ? match.homeTeamId : match.awayTeamId
    const placeholder = side === 'home' ? match.homePlaceholder : match.awayPlaceholder
    const team = teamId ? teamMap.get(teamId) : undefined

    if (team) {
      return (
        <div
          className={`flex min-w-0 items-center gap-2 ${
            side === 'home' ? 'sm:flex-row-reverse sm:text-right' : ''
          }`}
        >
          <TeamBadge team={team} size="sm" />
          <span className="truncate text-sm font-bold text-ink">{team.name}</span>
        </div>
      )
    }

    return (
      <div
        className={`flex min-w-0 items-center gap-2 ${
          side === 'home' ? 'sm:flex-row-reverse sm:text-right' : ''
        }`}
      >
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-surface text-[10px] font-bold text-ink-soft">
          ?
        </span>
        <span className="truncate text-xs font-semibold italic text-ink-soft">
          {placeholder || 'A definir'}
        </span>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Panel 1: Avançar grupos para o Mata-Mata */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-900 text-gold-500">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-ink">Avançar grupos para o Mata-Mata</h2>
              <p className="text-xs text-ink-muted">
                Classificados calculados automaticamente conforme a tabela atual e a regra de corte
                de cada grupo.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full bg-pitch-100 px-3 py-1 text-xs font-bold text-pitch-800 tabular-nums">
            {totalQualifiedCount} classificado{totalQualifiedCount !== 1 ? 's' : ''} no total
          </span>
        </div>

        {/* Qualified teams preview grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {qualifiedPreviewByGroup.map(({ group, qualified, eliminatedCount }) => (
            <div key={group.id} className="rounded-xl border border-border bg-surface p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wide text-pitch-800">
                  {group.name}
                </h3>
                <span className="text-[11px] font-semibold text-ink-muted tabular-nums">
                  {group.qualifiersCount} avança{group.qualifiersCount !== 1 ? 'm' : ''} •{' '}
                  {eliminatedCount} fora
                </span>
              </div>

              {qualified.length === 0 ? (
                <p className="text-xs text-ink-soft">Nenhuma equipe cadastrada neste grupo.</p>
              ) : (
                <ul className="space-y-1.5">
                  {qualified.map((row) => (
                    <li
                      key={row.team.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="font-score w-5 text-center text-sm font-bold text-pitch-800 tabular-nums">
                          {row.position}º
                        </span>
                        <TeamBadge team={row.team} size="xs" />
                        <span className="truncate text-xs font-bold text-ink">{row.team.name}</span>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold text-ink-muted tabular-nums">
                        {row.points} pts
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>

        {/* Existing knockout warning */}
        {existingKnockoutMatches.length > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-gold-500/40 bg-gold-100 px-3.5 py-3 text-xs text-gold-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">
                Já existem {existingKnockoutMatches.length} jogo(s) de mata-mata neste campeonato.
              </p>
              <p className="mt-0.5">
                Gerar um novo chaveamento substitui os jogos atuais do mata-mata (os jogos da 1ª
                Fase são mantidos).
              </p>
            </div>
          </div>
        )}

        {/* Controls to generate knockout */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-12">
          <label className="block sm:col-span-5">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Local / Estádio padrão
            </span>
            <input
              type="text"
              value={knockoutVenue}
              onChange={(e) => setKnockoutVenue(e.target.value)}
              placeholder="Ex.: Estádio Mangueirão"
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-3">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Data de início</span>
            <input
              type="date"
              value={knockoutStartDate}
              onChange={(e) => setKnockoutStartDate(e.target.value)}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <div className="flex items-end gap-2 sm:col-span-4">
            {confirmOverwriteKnockout ? (
              <>
                <button
                  type="button"
                  onClick={handleGenerateKnockout}
                  className="ui-press inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-red-card px-3 text-xs font-bold text-white hover:bg-red-800"
                >
                  Confirmar substituição
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOverwriteKnockout(false)}
                  className="ui-press inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleGenerateKnockout}
                disabled={totalQualifiedCount < 2}
                className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <GitBranch className="h-4 w-4 text-gold-500" />
                Gerar chaveamento do mata-mata
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Panel 2: Agendar nova partida (collapsible) */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Agendar nova partida</h2>
            <p className="text-xs text-ink-muted">
              Crie jogos da 1ª Fase ou partidas avulsas das fases eliminatórias.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-50 px-4 text-xs font-bold text-pitch-800 hover:bg-pitch-100"
          >
            <Plus className="h-4 w-4" />
            {showCreateForm ? 'Ocultar formulário' : 'Nova partida'}
            {showCreateForm ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateMatch}
            className="mt-4 grid grid-cols-1 gap-3.5 border-t border-border pt-4 sm:grid-cols-12"
          >
            <label className="block sm:col-span-4">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Fase</span>
              <select
                value={newStage}
                onChange={(e) => setNewStage(e.target.value as MatchStage)}
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
              >
                <option value="group_stage">1ª Fase (Grupos)</option>
                <option value="quarter_final">Quartas de Final</option>
                <option value="semi_final">Semifinal</option>
                <option value="final">Final</option>
                <option value="third_place">Disputa de 3º lugar</option>
              </select>
            </label>

            {newStage === 'group_stage' && (
              <label className="block sm:col-span-4">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Grupo</span>
                <select
                  value={effectiveGroupId}
                  onChange={(e) => setNewGroupId(e.target.value)}
                  className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                >
                  {championship.groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label
              className={`block ${newStage === 'group_stage' ? 'sm:col-span-4' : 'sm:col-span-8'}`}
            >
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                Identificação da rodada / jogo
              </span>
              <input
                type="text"
                value={newRoundLabel}
                onChange={(e) => setNewRoundLabel(e.target.value)}
                placeholder="Ex.: Rodada 6 ou Quartas — Jogo 1"
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-6">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Mandante *</span>
              <select
                value={effectiveHomeId}
                onChange={(e) => setNewHomeTeamId(e.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
              >
                {availableTeamsForForm.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-6">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Visitante *</span>
              <select
                value={effectiveAwayId}
                onChange={(e) => setNewAwayTeamId(e.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
              >
                {availableTeamsForForm.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block sm:col-span-3">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Data</span>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Horário</span>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-4">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Local</span>
              <input
                type="text"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                placeholder="Estádio Mangueirão"
                className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={availableTeamsForForm.length < 2}
                className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-sm font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Calendar className="h-4 w-4" />
                Agendar jogo
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Panel 3: Match List with Filters & Súmula Trigger */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-base font-bold text-ink">Tabela de partidas e súmulas</h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {filteredMatches.length} partida{filteredMatches.length !== 1 ? 's' : ''} exibida
              {filteredMatches.length !== 1 ? 's' : ''} de {matches.length} no campeonato
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            {/* Stage Filter */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', 'Todos'],
                  ['knockout', 'Mata-Mata'],
                  ['group_stage', '1ª Fase'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStageFilter(key)}
                  className={`ui-press min-h-[44px] rounded-xl border px-3.5 text-xs font-bold ${
                    stageFilter === key
                      ? 'border-pitch-900 bg-pitch-900 text-white'
                      : 'border-border bg-surface text-ink-muted hover:border-pitch-700 hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filtrar por situação da partida"
              className="h-11 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            >
              <option value="all">Todas as situações</option>
              <option value="scheduled">Agendados</option>
              <option value="live">Em andamento</option>
              <option value="finished">Encerrados</option>
            </select>
          </div>
        </div>

        {/* Matches List */}
        {filteredMatches.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-surface px-4 py-10 text-center">
            <p className="text-sm font-semibold text-ink">Nenhuma partida encontrada.</p>
            <p className="mt-1 text-xs text-ink-muted">
              Ajuste os filtros acima ou agende uma nova partida.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {filteredMatches.map((match) => {
              const hasScore = match.homeScore !== null && match.awayScore !== null
              const hasPenalties =
                match.homePenalties !== null &&
                match.homePenalties !== undefined &&
                match.awayPenalties !== null &&
                match.awayPenalties !== undefined
              const groupLabel = match.groupId ? groupNameMap.get(match.groupId) : undefined

              return (
                <article
                  key={match.id}
                  className="ui-card-interactive rounded-xl border border-border bg-surface/50 p-3.5 sm:p-4"
                >
                  {/* Top metadata line */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 pb-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md bg-pitch-100 px-2 py-0.5 font-bold text-pitch-800">
                        {match.roundLabel}
                      </span>
                      {groupLabel && (
                        <span className="rounded-md bg-subtle px-2 py-0.5 font-semibold text-ink-muted">
                          {groupLabel}
                        </span>
                      )}
                      {match.bracketSlot && (
                        <span className="rounded-md bg-gold-100 px-2 py-0.5 font-bold text-gold-800">
                          {match.bracketSlot}
                        </span>
                      )}
                    </div>
                    <MatchStatusBadge status={match.status} />
                  </div>

                  {/* Teams + Score + CTA */}
                  <div className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="grid flex-1 grid-cols-1 items-center gap-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-3">
                      {renderTeamSlot(match, 'home')}

                      <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-card px-3.5 py-1.5">
                        <div className="font-score text-xl font-bold leading-none text-pitch-900 tabular-nums">
                          {hasScore ? `${match.homeScore} × ${match.awayScore}` : '×'}
                        </div>
                        {hasPenalties && (
                          <span className="mt-1 text-[10px] font-bold text-ink-muted tabular-nums">
                            Pênaltis {match.homePenalties}–{match.awayPenalties}
                          </span>
                        )}
                      </div>

                      {renderTeamSlot(match, 'away')}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3 lg:border-t-0 lg:pt-0">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-ink-soft" />
                          {formatMatchDayLabel(match.scheduledDate)}
                        </span>
                        {match.scheduledTime && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3.5 w-3.5 text-ink-soft" />
                            {match.scheduledTime}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-ink-soft" />
                          {match.venue}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenScoresheet(match.id)}
                        className="ui-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800"
                      >
                        <ClipboardList className="h-4 w-4 text-gold-500" />
                        Abrir súmula
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
