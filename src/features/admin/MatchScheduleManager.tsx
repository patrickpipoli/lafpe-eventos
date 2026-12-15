import { useMemo, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Plus,
} from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { MatchFixtureCard } from '../../components/ui/MatchFixtureCard'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Match, MatchStage, MatchStatus } from '../../types/domain'
import {
  buildTeamMap,
  computeBestThirdPlaced,
  computeGroupStandings,
} from '../../utils/tournamentEngine'
import { MatchEditModal } from './MatchEditModal'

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
  const [editingMatch, setEditingMatch] = useState<Match | null>(null)

  // Knockout generator state
  const [knockoutVenue, setKnockoutVenue] = useState(championship.city || '')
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
  const [newVenue, setNewVenue] = useState(championship.city || '')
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
      const qualified = standings.filter((row) => row.qualifiedAs === 'direct')
      const eliminated = standings.filter((row) => !row.qualified)
      return {
        group,
        qualified,
        eliminatedCount: Math.max(0, group.teamIds.length - group.qualifiersCount),
        eliminated,
      }
    })
  }, [activeDataset, championship.groups])

  const bestThirdLimit = Math.max(0, championship.rules.bestThirdPlaceQualifiers ?? 0)
  const bestThirdPreview = useMemo(
    () => (bestThirdLimit > 0 ? computeBestThirdPlaced(activeDataset) : []),
    [activeDataset, bestThirdLimit],
  )
  const advancingBestThirds = useMemo(
    () => bestThirdPreview.filter((r) => r.advancesAsBestThird),
    [bestThirdPreview],
  )

  const totalQualifiedCount = useMemo(
    () =>
      qualifiedPreviewByGroup.reduce((acc, g) => acc + g.qualified.length, 0) +
      advancingBestThirds.length,
    [qualifiedPreviewByGroup, advancingBestThirds.length],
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

  const stageScopedMatches = useMemo(() => {
    return matches.filter((m) => {
      if (stageFilter === 'knockout' && m.stage === 'group_stage') return false
      if (stageFilter === 'group_stage' && m.stage !== 'group_stage') return false
      return true
    })
  }, [matches, stageFilter])

  const filteredMatches = useMemo(() => {
    if (statusFilter === 'all') return stageScopedMatches
    return stageScopedMatches.filter((m) => m.status === statusFilter)
  }, [stageScopedMatches, statusFilter])

  const stageFilterOptions = useMemo<Array<FilterChipOption<StageFilter>>>(() => {
    const knockoutCount = existingKnockoutMatches.length
    const groupStageCount = matches.length - knockoutCount
    return [
      { value: 'all', label: 'Todos', count: matches.length },
      { value: 'knockout', label: 'Mata-Mata', count: knockoutCount },
      { value: 'group_stage', label: '1ª Fase', count: groupStageCount },
    ]
  }, [matches.length, existingKnockoutMatches.length])

  const statusFilterOptions = useMemo<Array<FilterChipOption<StatusFilter>>>(() => {
    let scheduled = 0
    let live = 0
    let postponed = 0
    let finished = 0
    for (const m of stageScopedMatches) {
      if (m.status === 'scheduled') scheduled += 1
      else if (m.status === 'live') live += 1
      else if (m.status === 'postponed') postponed += 1
      else if (m.status === 'finished') finished += 1
    }
    return [
      { value: 'all', label: 'Todas as situações', count: stageScopedMatches.length },
      { value: 'scheduled', label: 'Agendados', count: scheduled },
      { value: 'live', label: 'Em andamento', count: live },
      { value: 'postponed', label: 'Adiados', count: postponed },
      { value: 'finished', label: 'Encerrados', count: finished },
    ]
  }, [stageScopedMatches])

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

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Panel 1: Avançar grupos para o Mata-Mata */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-900 text-gold-400">
              <GitBranch className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-ink">Avançar grupos para o Mata-Mata</h2>
              <p className="text-xs text-ink-muted">
                Classificados calculados automaticamente conforme a tabela atual e a regra de corte
                de cada grupo.
              </p>
            </div>
          </div>
          <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-pitch-100 px-3 py-1 text-xs font-bold text-pitch-800 tabular-nums">
            {totalQualifiedCount} classificado{totalQualifiedCount !== 1 ? 's' : ''} →{' '}
            {championship.rules.knockoutStartStage === 'quarter_final' ||
            ((!championship.rules.knockoutStartStage ||
              championship.rules.knockoutStartStage === 'auto') &&
              totalQualifiedCount >= 8)
              ? 'Quartas de Final'
              : championship.rules.knockoutStartStage === 'semi_final' ||
                  totalQualifiedCount >= 4
                ? 'Semifinais'
                : 'Final'}
          </span>
        </div>

        {/* Qualified teams preview grid */}
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {qualifiedPreviewByGroup.map(({ group, qualified, eliminatedCount }) => (
            <div key={group.id} className="min-w-0 rounded-xl border border-border bg-surface p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="truncate text-xs font-bold uppercase tracking-wide text-pitch-800">
                  {group.name}
                </h3>
                <span className="shrink-0 text-[11px] font-semibold text-ink-muted tabular-nums">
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
                        <span className="font-score w-5 shrink-0 text-center text-sm font-bold text-pitch-800 tabular-nums">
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

          {/* Best Third-Placed Qualifiers Preview */}
          {bestThirdLimit > 0 && bestThirdPreview.length > 0 && (
            <div className="min-w-0 rounded-xl border border-gold-500/40 bg-gold-100/35 p-3.5 md:col-span-2">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h3 className="truncate text-xs font-bold uppercase tracking-wide text-ink">
                  Melhores 3º Colocados (vagas extras)
                </h3>
                <span className="shrink-0 text-[11px] font-bold text-gold-800 tabular-nums">
                  {advancingBestThirds.length} de {bestThirdLimit} vaga
                  {bestThirdLimit !== 1 ? 's' : ''} preenchida
                  {bestThirdLimit !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {bestThirdPreview.map((row) => (
                  <div
                    key={row.team.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 ${
                      row.advancesAsBestThird
                        ? 'border-gold-500/50 bg-card'
                        : 'border-border bg-surface/70 opacity-65'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-score w-5 shrink-0 text-center text-sm font-bold text-gold-800 tabular-nums">
                        {row.thirdRank}º
                      </span>
                      <TeamBadge team={row.team} size="xs" />
                      <div className="min-w-0">
                        <span className="block truncate text-xs font-bold text-ink">
                          {row.team.name}
                        </span>
                        <span className="block text-[10px] font-semibold text-ink-muted">
                          {row.groupName} • {row.advancesAsBestThird ? 'Classificado' : 'Fora'}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[11px] font-semibold text-ink-muted tabular-nums">
                      {row.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Existing knockout warning */}
        {existingKnockoutMatches.length > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-gold-500/40 bg-gold-100 px-3.5 py-3 text-xs text-gold-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0">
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
          <label className="block min-w-0 sm:col-span-5">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Local / Estádio padrão
            </span>
            <input
              type="text"
              value={knockoutVenue}
              onChange={(e) => setKnockoutVenue(e.target.value)}
              placeholder="Ex.: Campo Municipal / Estádio"
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block min-w-0 sm:col-span-3">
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
                  className="ui-press inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-red-card px-3 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                >
                  Confirmar substituição
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOverwriteKnockout(false)}
                  className="ui-press inline-flex h-11 items-center justify-center rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle cursor-pointer"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleGenerateKnockout}
                disabled={totalQualifiedCount < 2}
                className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <GitBranch className="h-4 w-4 shrink-0 text-gold-400" />
                <span>Gerar chaveamento do mata-mata</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Panel 2: Agendar nova partida (collapsible) */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">Agendar nova partida</h2>
            <p className="text-xs text-ink-muted">
              Crie jogos da 1ª Fase ou partidas avulsas das fases eliminatórias.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="ui-press inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-pitch-700 bg-pitch-50 px-4 text-xs font-bold text-pitch-800 hover:bg-pitch-100 sm:w-auto cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>{showCreateForm ? 'Ocultar formulário' : 'Nova partida'}</span>
            {showCreateForm ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateMatch}
            className="mt-4 grid grid-cols-1 gap-3.5 border-t border-border pt-4 sm:grid-cols-12"
          >
            <label className="block min-w-0 sm:col-span-4">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Fase</span>
              <div className="relative">
                <select
                  value={newStage}
                  onChange={(e) => setNewStage(e.target.value as MatchStage)}
                  className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                >
                  <option value="group_stage">1ª Fase (Grupos)</option>
                  <option value="quarter_final">Quartas de Final</option>
                  <option value="semi_final">Semifinal</option>
                  <option value="final">Final</option>
                  <option value="third_place">Disputa de 3º lugar</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>

            {newStage === 'group_stage' && (
              <label className="block min-w-0 sm:col-span-4">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Grupo</span>
                <div className="relative">
                  <select
                    value={effectiveGroupId}
                    onChange={(e) => setNewGroupId(e.target.value)}
                    className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                  >
                    {championship.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>
            )}

            <label
              className={`block min-w-0 ${newStage === 'group_stage' ? 'sm:col-span-4' : 'sm:col-span-8'}`}
            >
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                Identificação da rodada / jogo
              </span>
              <input
                type="text"
                value={newRoundLabel}
                onChange={(e) => setNewRoundLabel(e.target.value)}
                placeholder="Ex.: Rodada 6 ou Quartas — Jogo 1"
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block min-w-0 sm:col-span-6">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Mandante *</span>
              <div className="relative">
                <select
                  value={effectiveHomeId}
                  onChange={(e) => setNewHomeTeamId(e.target.value)}
                  className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-3 pr-9 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                >
                  {availableTeamsForForm.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>

            <label className="block min-w-0 sm:col-span-6">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Visitante *</span>
              <div className="relative">
                <select
                  value={effectiveAwayId}
                  onChange={(e) => setNewAwayTeamId(e.target.value)}
                  className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-3 pr-9 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                >
                  {availableTeamsForForm.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>

            <label className="block min-w-0 sm:col-span-3">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Data</span>
              <input
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block min-w-0 sm:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Horário</span>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <label className="block min-w-0 sm:col-span-4">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Local</span>
              <input
                type="text"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                placeholder="Ex.: Campo Municipal / Estádio"
                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </label>

            <div className="flex items-end sm:col-span-3">
              <button
                type="submit"
                disabled={availableTeamsForForm.length < 2}
                className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-sm font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <Calendar className="h-4 w-4 shrink-0" />
                <span>Agendar jogo</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Panel 3: Match List with Filters & Súmula Trigger */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="space-y-3 border-b border-border pb-4">
          <div>
            <h2 className="text-base font-bold text-ink">Tabela de partidas e súmulas</h2>
            <p className="text-xs text-ink-muted tabular-nums">
              {filteredMatches.length} partida{filteredMatches.length !== 1 ? 's' : ''} exibida
              {filteredMatches.length !== 1 ? 's' : ''} de {matches.length} no campeonato
            </p>
          </div>

          <div className="space-y-2">
            {/* Stage Filter Rail */}
            <FilterChipRail<StageFilter>
              options={stageFilterOptions}
              value={stageFilter}
              onChange={setStageFilter}
              ariaLabel="Filtrar partidas por fase"
              tone="dark"
              bleedMobile={true}
            />

            {/* Status Filter Rail */}
            <FilterChipRail<StatusFilter>
              options={statusFilterOptions}
              value={statusFilter}
              onChange={setStatusFilter}
              ariaLabel="Filtrar partidas por situação"
              tone="pitch"
              bleedMobile={true}
            />
          </div>
        </div>

        {/* Matches Grid */}
        {filteredMatches.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-surface px-4 py-10 text-center">
            <p className="text-sm font-semibold text-ink">Nenhuma partida encontrada.</p>
            <p className="mt-1 text-xs text-ink-muted">
              Ajuste os filtros acima ou agende uma nova partida.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {filteredMatches.map((match) => (
              <MatchFixtureCard
                key={match.id}
                match={match}
                homeTeam={match.homeTeamId ? teamMap.get(match.homeTeamId) : null}
                awayTeam={match.awayTeamId ? teamMap.get(match.awayTeamId) : null}
                groupLabel={match.groupId ? groupNameMap.get(match.groupId) : null}
                variant="compact"
                onOpenScoresheet={onOpenScoresheet}
                onEditMatch={setEditingMatch}
              />
            ))}
          </div>
        )}
      </section>

      {editingMatch && (
        <MatchEditModal
          key={editingMatch.id}
          match={editingMatch}
          homeTeam={editingMatch.homeTeamId ? teamMap.get(editingMatch.homeTeamId) : null}
          awayTeam={editingMatch.awayTeamId ? teamMap.get(editingMatch.awayTeamId) : null}
          onClose={() => setEditingMatch(null)}
        />
      )}
    </div>
  )
}
