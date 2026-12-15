import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  Search,
  Share2,
  ShieldAlert,
} from 'lucide-react'
import { FilterChipRail } from '../../components/ui/FilterChipRail'
import {
  ShareScorerCardModal,
  type ShareScorerTarget,
} from '../../components/ui/ShareScorerCardModal'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { BaselineCardEntry, Team } from '../../types/domain'
import { computeDiscipline, computeTopScorers } from '../../utils/tournamentEngine'

export interface ScorersAndDisciplineViewProps {
  onSelectTeam: (team: Team) => void
}

type DisciplineFilter = 'suspended' | 'pending' | 'yellows' | 'reds'
type ActiveSubTab = 'scorers' | 'discipline'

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

export function ScorersAndDisciplineView({
  onSelectTeam,
}: ScorersAndDisciplineViewProps) {
  const { activeDataset } = useChampionship()
  const { teams } = activeDataset

  const [subTab, setSubTab] = useState<ActiveSubTab>('scorers')
  const [scorerSearch, setScorerSearch] = useState('')
  const [scorerTeamId, setScorerTeamId] = useState('all')
  const [disciplineFilter, setDisciplineFilter] =
    useState<DisciplineFilter>('suspended')
  const [disciplineSearch, setDisciplineSearch] = useState('')
  const [shareScorerTarget, setShareScorerTarget] = useState<ShareScorerTarget | null>(null)

  const sortedTeams = useMemo(
    () => [...teams].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [teams],
  )

  const { scorers, ownGoalsCount } = useMemo(
    () => computeTopScorers(activeDataset),
    [activeDataset],
  )

  const disciplineRows = useMemo(
    () => computeDiscipline(activeDataset),
    [activeDataset],
  )

  const activeSuspendedRows = useMemo(
    () =>
      disciplineRows
        .filter((row) => row.isSuspended)
        .sort((a, b) => a.team.name.localeCompare(b.team.name, 'pt-BR')),
    [disciplineRows],
  )

  const pendingRows = useMemo(
    () =>
      disciplineRows
        .filter((row) => row.isPendingSuspension)
        .sort((a, b) => a.team.name.localeCompare(b.team.name, 'pt-BR')),
    [disciplineRows],
  )

  const allYellowRows = useMemo(
    () =>
      disciplineRows
        .filter((row) => row.totalYellowCount > 0)
        .sort((a, b) => {
          if (b.activeYellowCount !== a.activeYellowCount) {
            return b.activeYellowCount - a.activeYellowCount
          }
          if (b.totalYellowCount !== a.totalYellowCount) {
            return b.totalYellowCount - a.totalYellowCount
          }
          return a.athlete.name.localeCompare(b.athlete.name, 'pt-BR')
        }),
    [disciplineRows],
  )

  const allRedRows = useMemo(
    () =>
      disciplineRows
        .filter((row) => row.totalRedCount > 0)
        .sort((a, b) => {
          const activeA = a.isSuspended ? 1 : 0
          const activeB = b.isSuspended ? 1 : 0
          if (activeB !== activeA) return activeB - activeA
          return a.athlete.name.localeCompare(b.athlete.name, 'pt-BR')
        }),
    [disciplineRows],
  )

  // Compute rank map preserving real positions when filtering
  const rankedScorers = useMemo(() => {
    let currentRank = 0
    let prevGoals: number | null = null
    return scorers.map((row, idx) => {
      if (row.goals !== prevGoals) {
        currentRank = idx + 1
        prevGoals = row.goals
      }
      return { ...row, rank: currentRank }
    })
  }, [scorers])

  const filteredScorers = useMemo(() => {
    const query = scorerSearch.trim().toLowerCase()
    return rankedScorers.filter((row) => {
      if (scorerTeamId !== 'all' && row.team.id !== scorerTeamId) return false
      if (
        query &&
        !row.athlete.name.toLowerCase().includes(query) &&
        !row.team.name.toLowerCase().includes(query)
      ) {
        return false
      }
      return true
    })
  }, [rankedScorers, scorerSearch, scorerTeamId])

  const visibleDisciplineRows = useMemo(() => {
    const base =
      disciplineFilter === 'suspended'
        ? activeSuspendedRows
        : disciplineFilter === 'pending'
          ? pendingRows
          : disciplineFilter === 'yellows'
            ? allYellowRows
            : allRedRows

    const query = disciplineSearch.trim().toLowerCase()
    if (!query) return base
    return base.filter(
      (row) =>
        row.athlete.name.toLowerCase().includes(query) ||
        row.team.name.toLowerCase().includes(query),
    )
  }, [
    disciplineFilter,
    activeSuspendedRows,
    pendingRows,
    allYellowRows,
    allRedRows,
    disciplineSearch,
  ])

  const renderCardPill = (card: BaselineCardEntry, kind: 'yellow' | 'red') => {
    const isServed = Boolean(card.served)
    return (
      <span
        key={card.id}
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tabular-nums ${
          isServed
            ? 'border-pitch-600/25 bg-pitch-100 text-pitch-800'
            : kind === 'red'
              ? 'border-red-card/30 bg-red-100 text-red-800'
              : 'border-gold-500/35 bg-gold-100 text-gold-800'
        }`}
      >
        <span
          className={`h-2.5 w-2 rounded-[2px] ${
            kind === 'red' ? 'bg-red-card' : 'bg-amber-card'
          }`}
        />
        <span>{card.date}</span>
        {isServed ? (
          <span className="font-bold">
            • Cumprido{card.servedDate ? ` (${card.servedDate})` : ''}
          </span>
        ) : (
          <span className="font-semibold">• Ativo</span>
        )}
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* TOP ALERT STRIP: Suspensos Ativos */}
      <section
        aria-label="Suspensos ativos"
        className={`overflow-hidden rounded-2xl border shadow-xs ${
          activeSuspendedRows.length > 0
            ? 'border-red-card/35 border-l-4 border-l-red-card bg-card'
            : 'border-pitch-600/25 border-l-4 border-l-pitch-600 bg-card'
        }`}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5 ${
            activeSuspendedRows.length > 0 ? 'bg-red-100/50' : 'bg-pitch-50'
          }`}
        >
          <div className="flex items-center gap-2">
            {activeSuspendedRows.length > 0 ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-card" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-pitch-700" />
            )}
            <h2
              className={`text-sm font-bold uppercase tracking-wider ${
                activeSuspendedRows.length > 0 ? 'text-red-800' : 'text-pitch-800'
              }`}
            >
              Suspensos Ativos ({activeSuspendedRows.length})
            </h2>
          </div>

          {activeSuspendedRows.length > 0 && (
            <span className="text-xs font-medium text-red-800">
              Impedidos de atuar na próxima rodada
            </span>
          )}
        </div>

        {activeSuspendedRows.length === 0 ? (
          <p className="px-4 py-3.5 text-sm text-ink-muted sm:px-5">
            Nenhum atleta ou membro de comissão técnica cumpre suspensão ativa no momento.
          </p>
        ) : (
          <ul className="divide-y divide-border/70">
            {activeSuspendedRows.map((row) => {
              const totalRemaining = row.activeSuspensions.reduce(
                (acc, s) => acc + s.gamesRemaining,
                0,
              )
              const reasons = row.activeSuspensions.map((s) => s.reason).join(' • ')

              return (
                <li
                  key={row.athlete.id}
                  className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectTeam(row.team)}
                      className="mt-0.5 shrink-0"
                      title={`Ver elenco: ${row.team.name}`}
                    >
                      <TeamBadge team={row.team} size="sm" />
                    </button>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-bold text-ink">
                          {formatPersonName(row.athlete.name)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.team)}
                          className="text-xs font-semibold text-pitch-700 hover:underline"
                        >
                          {row.team.name}
                        </button>
                        {row.athlete.role === 'staff' && (
                          <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] font-semibold uppercase text-ink-muted">
                            Comissão
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">{reasons}</p>
                    </div>
                  </div>

                  <span className="inline-flex w-fit shrink-0 items-center rounded-full bg-red-card px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                    {totalRemaining} {totalRemaining === 1 ? 'jogo restante' : 'jogos restantes'}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Sub-tab Switcher */}
      <div
        role="tablist"
        aria-label="Seções de artilharia e disciplina"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-border bg-subtle/70 p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'scorers'}
          onClick={() => setSubTab('scorers')}
          className={`ui-press flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm cursor-pointer ${
            subTab === 'scorers'
              ? 'bg-card text-ink shadow-xs ring-1 ring-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Award className="h-4 w-4 shrink-0 text-pitch-700" />
          <span className="truncate">Artilharia ({scorers.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'discipline'}
          onClick={() => setSubTab('discipline')}
          className={`ui-press flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold sm:gap-2 sm:px-3 sm:text-sm cursor-pointer ${
            subTab === 'discipline'
              ? 'bg-card text-ink shadow-xs ring-1 ring-border'
              : 'text-ink-muted hover:text-ink'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-gold-800" />
          <span className="truncate">Cartões e Disciplina</span>
        </button>
      </div>

      {/* PANEL 1: Artilharia */}
      {subTab === 'scorers' && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="flex flex-col gap-3 border-b border-border bg-surface/60 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:block">
              <div>
                <h3 className="text-base font-bold text-ink sm:text-lg">
                  Ranking de Artilharia
                </h3>
                <p className="text-xs text-ink-muted">
                  Soma oficial do boletim com os gols lançados nas súmulas.
                </p>
              </div>
              {rankedScorers.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setShareScorerTarget({
                      mode: 'top3',
                      entries: rankedScorers.slice(0, 3).map((r) => ({
                        athlete: r.athlete,
                        team: r.team,
                        goals: r.goals,
                        rank: r.rank,
                      })),
                    })
                  }
                  className="ui-press mt-1 inline-flex h-9 items-center gap-1.5 rounded-xl bg-gold-500 px-3 text-xs font-extrabold text-pitch-950 hover:bg-gold-400 sm:mt-2 cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Compartilhar Top 3</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" />
                <input
                  type="search"
                  value={scorerSearch}
                  onChange={(e) => setScorerSearch(e.target.value)}
                  placeholder="Buscar atleta..."
                  className="h-10 w-full rounded-xl border border-border bg-card pr-3 pl-8.5 text-xs font-medium text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </div>

              <div className="relative w-full sm:w-56">
                <select
                  aria-label="Filtrar artilheiros por equipe"
                  value={scorerTeamId}
                  onChange={(e) => setScorerTeamId(e.target.value)}
                  className="select-clean h-10 w-full truncate rounded-xl border border-border bg-card pr-9 pl-3 text-xs font-bold text-ink transition-colors hover:border-pitch-600/40 focus:border-pitch-700 focus:outline-none cursor-pointer"
                >
                  <option value="all">Todas as equipes</option>
                  {sortedTeams.map((t) => (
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
          </div>

          <div className="overflow-x-hidden">
            <table className="w-full table-fixed border-collapse text-left text-sm tabular-nums sm:table-auto">
              <thead>
                <tr className="border-b border-border bg-surface/40 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="w-10 py-2.5 pl-3 pr-1 text-center sm:w-12 sm:pl-4 sm:pr-2">#</th>
                  <th className="py-2.5 px-2">Atleta</th>
                  <th className="hidden py-2.5 px-2 sm:table-cell">Equipe</th>
                  <th className="w-12 py-2.5 px-1.5 text-right sm:w-16 sm:px-2">Gols</th>
                  <th className="w-12 py-2.5 pl-1 pr-2.5 text-center sm:w-16 sm:pr-4">
                    <span className="sr-only">Compartilhar</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filteredScorers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-sm text-ink-muted"
                    >
                      Nenhum artilheiro encontrado para o filtro aplicado.
                    </td>
                  </tr>
                ) : (
                  filteredScorers.map((row) => (
                    <tr
                      key={row.athlete.id}
                      className={`transition-colors hover:bg-subtle/40 ${
                        row.rank === 1 ? 'bg-gold-100/35' : ''
                      }`}
                    >
                      <td className="py-3 pl-3 pr-1.5 text-center align-middle font-score text-base font-bold text-ink-muted sm:pl-4 sm:pr-2">
                        {row.rank}º
                      </td>
                      <td className="min-w-0 py-2.5 px-2 align-middle">
                        <div className="min-w-0">
                          <p className="truncate font-bold text-ink">
                            {formatPersonName(row.athlete.name)}
                          </p>
                          <button
                            type="button"
                            onClick={() => onSelectTeam(row.team)}
                            className="mt-0.5 inline-flex max-w-full items-center gap-1.5 text-left text-xs font-semibold text-ink-muted hover:text-pitch-700 hover:underline sm:hidden cursor-pointer"
                          >
                            <TeamBadge team={row.team} size="xs" />
                            <span className="truncate">{row.team.name}</span>
                          </button>
                        </div>
                      </td>
                      <td className="hidden py-2.5 px-2 align-middle sm:table-cell">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.team)}
                          className="group inline-flex max-w-full items-center gap-2 text-left cursor-pointer"
                        >
                          <TeamBadge team={row.team} size="xs" />
                          <span className="truncate text-xs font-semibold text-ink-muted group-hover:text-pitch-700 group-hover:underline sm:text-sm">
                            {row.team.name}
                          </span>
                        </button>
                      </td>
                      <td className="py-3 px-1.5 text-right align-middle font-score text-xl font-extrabold text-pitch-800 dark:text-gold-400 sm:px-2">
                        {row.goals}
                      </td>
                      <td className="py-2 pl-1 pr-2.5 text-center align-middle sm:pr-4">
                        <button
                          type="button"
                          onClick={() =>
                            setShareScorerTarget({
                              mode: 'single',
                              entry: {
                                athlete: row.athlete,
                                team: row.team,
                                goals: row.goals,
                                rank: row.rank,
                              },
                            })
                          }
                          aria-label={`Compartilhar card de ${formatPersonName(row.athlete.name)}`}
                          title="Gerar e compartilhar card do artilheiro"
                          className="ui-press inline-flex h-9 w-9 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-100/70 text-gold-800 hover:bg-gold-500 hover:text-pitch-950 cursor-pointer"
                        >
                          <Share2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {ownGoalsCount > 0 && (
            <div className="border-t border-border bg-surface/50 px-4 py-3 text-xs text-ink-muted sm:px-5">
              Gols contra registrados no campeonato:{' '}
              <strong className="font-semibold text-ink tabular-nums">
                {ownGoalsCount}
              </strong>{' '}
              (não contabilizados na artilharia individual).
            </div>
          )}
        </section>
      )}

      {/* PANEL 2: Cartões Amarelos e Vermelhos */}
      {subTab === 'discipline' && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="space-y-3 border-b border-border bg-surface/60 px-4 py-4 sm:px-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-ink sm:text-lg">
                  Cartões Amarelos e Vermelhos
                </h3>
                <p className="text-xs text-ink-muted">
                  Cartões em verde já tiveram suspensão cumprida; cartões em destaque seguem ativos.
                </p>
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" />
                <input
                  type="search"
                  value={disciplineSearch}
                  onChange={(e) => setDisciplineSearch(e.target.value)}
                  placeholder="Buscar atleta ou equipe..."
                  className="h-10 w-full rounded-xl border border-border bg-card pr-3 pl-8.5 text-xs font-medium text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </div>
            </div>

            {/* Single-row horizontal FilterChipRail — zero orphan wraps on 360px */}
            <FilterChipRail<DisciplineFilter>
              options={[
                {
                  value: 'suspended',
                  label: 'Suspensos',
                  count: activeSuspendedRows.length,
                },
                {
                  value: 'pending',
                  label: 'Pendurados (2 CA)',
                  count: pendingRows.length,
                },
                {
                  value: 'yellows',
                  label: 'Todos os Amarelos',
                  count: allYellowRows.length,
                },
                {
                  value: 'reds',
                  label: 'Cartões Vermelhos',
                  count: allRedRows.length,
                },
              ]}
              value={disciplineFilter}
              onChange={setDisciplineFilter}
              ariaLabel="Filtrar registros disciplinares"
              tone="pitch"
              bleedMobile
            />
          </div>

          {visibleDisciplineRows.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-ink-muted">
              Nenhum registro disciplinar encontrado neste filtro.
            </div>
          ) : (
            <ul className="divide-y divide-border/70">
              {visibleDisciplineRows.map((row) => (
                <li key={row.athlete.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        <span className="max-w-full truncate text-sm font-bold text-ink">
                          {formatPersonName(row.athlete.name)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.team)}
                          className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-subtle px-2 py-0.5 text-xs font-semibold text-ink-muted hover:bg-pitch-50 hover:text-pitch-800 cursor-pointer"
                        >
                          <TeamBadge team={row.team} size="xs" />
                          <span className="truncate">{row.team.name}</span>
                        </button>
                        {row.isSuspended && (
                          <span className="shrink-0 rounded-full bg-red-card px-2 py-0.5 text-[10px] font-bold tracking-wide text-white">
                            SUSPENSO
                          </span>
                        )}
                        {!row.isSuspended && row.isPendingSuspension && (
                          <span className="shrink-0 rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-gold-800 ring-1 ring-gold-500/30">
                            PENDURADO 2 CA
                          </span>
                        )}
                      </div>

                      {row.activeSuspensions.length > 0 && (
                        <p className="mt-1 text-xs font-medium text-red-800">
                          {row.activeSuspensions
                            .map(
                              (s) =>
                                `${s.reason} (${s.gamesRemaining} ${s.gamesRemaining === 1 ? 'jogo' : 'jogos'})`,
                            )
                            .join(' • ')}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {row.yellowCards.map((card) =>
                          renderCardPill(card, 'yellow'),
                        )}
                        {row.redCards.map((card) => renderCardPill(card, 'red'))}
                      </div>
                    </div>

                    <div className="flex flex-wrap shrink-0 items-center gap-2 text-xs tabular-nums">
                      <span className="rounded-lg bg-surface px-2.5 py-1 font-semibold text-ink-muted ring-1 ring-border">
                        CA ativos:{' '}
                        <strong className="text-ink">{row.activeYellowCount}</strong>
                      </span>
                      {row.totalRedCount > 0 && (
                        <span className="rounded-lg bg-red-100/60 px-2.5 py-1 font-semibold text-red-800">
                          CV: <strong>{row.totalRedCount}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <ShareScorerCardModal
        target={shareScorerTarget}
        onClose={() => setShareScorerTarget(null)}
      />
    </div>
  )
}
