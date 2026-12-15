import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Team } from '../../types/domain'
import { computeBestThirdPlaced, computeGroupStandings } from '../../utils/tournamentEngine'

export interface StandingsViewProps {
  onSelectTeam: (team: Team) => void
}

function formatGoalDiff(value: number): string {
  if (value > 0) return `+${value}`
  return String(value)
}

function buildQualificationLabel(qualifiers: number, eliminated: number): string {
  const qualPart =
    qualifiers === 1
      ? 'Classifica o 1º colocado'
      : `Classificam os ${qualifiers} primeiros`
  if (eliminated <= 0) return qualPart
  const elimPart =
    eliminated === 1 ? '1 eliminado' : `${eliminated} eliminados`
  return `${qualPart} • ${elimPart}`
}

export function StandingsView({ onSelectTeam }: StandingsViewProps) {
  const { activeDataset } = useChampionship()
  const { championship } = activeDataset

  const groupTables = useMemo(
    () =>
      championship.groups.map((group) => ({
        group,
        rows: computeGroupStandings(activeDataset, group.id),
      })),
    [activeDataset, championship.groups],
  )

  const bestThirdLimit = Math.max(0, championship.rules.bestThirdPlaceQualifiers ?? 0)
  const bestThirdRows = useMemo(
    () => (bestThirdLimit > 0 ? computeBestThirdPlaced(activeDataset) : []),
    [activeDataset, bestThirdLimit],
  )

  if (groupTables.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card px-6 py-10 text-center text-sm text-ink-muted">
        Nenhum grupo configurado neste campeonato.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {groupTables.map(({ group, rows }) => (
        <section
          key={group.id}
          className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
        >
          {/* Official LAFPE Stadium Header */}
          <div className="stadium-surface flex flex-col gap-2 border-b border-pitch-800 px-4 py-3.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-4 w-1 shrink-0 rounded-full bg-gold-500"
              />
              <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                {group.name}
              </h2>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-gold-400/35 bg-white/10 px-3 py-1 text-xs font-semibold text-pitch-100">
              {buildQualificationLabel(group.qualifiersCount, group.eliminatedCount)}
            </span>
          </div>

          {/* Compact Mobile Horizontal Scroll Hint */}
          <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-surface/75 px-4 py-1.5 text-[11px] font-semibold text-ink-muted sm:hidden">
            <span>Classificação oficial</span>
            <span className="text-pitch-800">Deslize para ver SG, GM, GS e cartões →</span>
          </div>

          {/* Table with Sticky # and Equipe Columns */}
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[660px] border-separate border-spacing-0 text-left text-sm tabular-nums">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="sticky left-0 z-20 w-10 min-w-[40px] max-w-[40px] border-b border-border bg-surface py-2.5 pl-3 pr-1.5 text-center">
                    #
                  </th>
                  <th className="sticky left-10 z-20 min-w-[164px] max-w-[184px] border-r border-b border-border bg-surface py-2.5 px-2.5 shadow-[6px_0_12px_-8px_rgba(4,35,25,0.22)] sm:min-w-[205px] sm:max-w-[240px]">
                    Equipe
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Jogos">
                    J
                  </th>
                  <th className="w-12 border-b border-border bg-surface/70 py-2.5 px-2 text-center text-ink" title="Pontos ganhos">
                    PG
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Vitórias">
                    V
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Empates">
                    E
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Derrotas">
                    D
                  </th>
                  <th className="w-12 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Saldo de gols">
                    SG
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Gols marcados">
                    GM
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center" title="Gols sofridos">
                    GS
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center text-red-800" title="Cartões vermelhos">
                    CV
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 pl-2 pr-4 text-center text-gold-800" title="Cartões amarelos">
                    CA
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="px-4 py-8 text-center text-sm text-ink-muted"
                    >
                      Nenhuma equipe vinculada a este grupo.
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const isBestThird = row.qualifiedAs === 'best_third'
                    const isDirect = row.qualified && !isBestThird
                    const stickyBg = isDirect
                      ? 'bg-qual-50 group-hover/row:bg-subtle'
                      : isBestThird
                        ? 'bg-gold-100/60 group-hover/row:bg-subtle'
                        : 'bg-card group-hover/row:bg-subtle'
                    const rowBg = isDirect
                      ? 'bg-qual-50/55 hover:bg-subtle/70'
                      : isBestThird
                        ? 'bg-gold-100/35 hover:bg-subtle/70'
                        : 'bg-card hover:bg-subtle/70'

                    return (
                      <tr
                        key={row.teamId}
                        className={`group/row transition-colors ${rowBg}`}
                      >
                        <td
                          className={`sticky left-0 z-10 w-10 min-w-[40px] max-w-[40px] border-b border-border/70 border-l-4 py-3 pl-2 pr-1.5 text-center font-score text-base font-bold text-ink-muted transition-colors group-last/row:border-b-0 ${
                            isDirect
                              ? 'border-l-qual-600'
                              : isBestThird
                                ? 'border-l-gold-500'
                                : 'border-l-transparent'
                          } ${stickyBg}`}
                        >
                          {row.position}º
                        </td>
                        <td
                          className={`sticky left-10 z-10 min-w-[164px] max-w-[184px] border-r border-b border-border/70 py-2.5 px-2.5 shadow-[6px_0_12px_-8px_rgba(4,35,25,0.2)] transition-colors group-last/row:border-b-0 sm:min-w-[205px] sm:max-w-[240px] ${stickyBg}`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTeam(row.team)}
                            className="group inline-flex max-w-full items-center gap-2 text-left cursor-pointer sm:gap-2.5"
                          >
                            <TeamBadge team={row.team} size="xs" />
                            <span className="min-w-0 flex-1">
                              <span
                                className="block truncate text-xs font-bold text-ink group-hover:text-pitch-700 group-hover:underline sm:text-sm"
                                title={row.team.name}
                              >
                                {row.team.name}
                              </span>
                              {isBestThird && (
                                <span className="mt-0.5 inline-block rounded bg-gold-500/20 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-gold-800">
                                  Melhor 3º
                                </span>
                              )}
                            </span>
                            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100 sm:inline-block" />
                          </button>
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                          {row.played}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center font-score text-lg font-extrabold text-ink group-last/row:border-b-0">
                          {row.points}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink group-last/row:border-b-0">
                          {row.wins}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                          {row.draws}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                          {row.losses}
                        </td>
                        <td
                          className={`border-b border-border/70 py-3 px-2 text-center font-semibold group-last/row:border-b-0 ${
                            row.goalDiff > 0
                              ? 'text-qual-700'
                              : row.goalDiff < 0
                                ? 'text-red-800'
                                : 'text-ink-muted'
                          }`}
                        >
                          {formatGoalDiff(row.goalDiff)}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                          {row.goalsFor}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                          {row.goalsAgainst}
                        </td>
                        <td className="border-b border-border/70 py-3 px-2 text-center font-medium text-red-800 group-last/row:border-b-0">
                          {row.redCards}
                        </td>
                        <td className="border-b border-border/70 py-3 pl-2 pr-4 text-center font-medium text-gold-800 group-last/row:border-b-0">
                          {row.yellowCards}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div className="flex flex-col gap-2 border-t border-border bg-surface/40 px-4 py-3 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-1.5 rounded-full bg-qual-600" />
                Classificação direta
              </span>
              {bestThirdLimit > 0 && (
                <span className="inline-flex items-center gap-2">
                  <span className="h-3 w-1.5 rounded-full bg-gold-500" />
                  Melhor 3º colocado
                </span>
              )}
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-1.5 rounded-full bg-border" />
                Eliminados
              </span>
            </div>
            <p className="text-[11px] text-ink-soft">
              Toque na equipe para abrir elenco, gols e cartões.
            </p>
          </div>
        </section>
      ))}

      {/* Best Third-Placed Comparison Table */}
      {bestThirdLimit > 0 && bestThirdRows.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-gold-500/40 bg-card shadow-xs">
          <div className="stadium-surface flex flex-col gap-2 border-b border-pitch-800 px-4 py-3.5 text-white sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="champ-accent-bar h-4 w-1 shrink-0 rounded-full"
              />
              <h2 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Índice Técnico — Melhores 3º Colocados
              </h2>
            </div>
            <span className="inline-flex w-fit items-center rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-1 text-xs font-bold text-gold-400">
              {bestThirdLimit === 1
                ? 'Avança o melhor 3º colocado'
                : `Avançam os ${bestThirdLimit} melhores 3º colocados`}
            </span>
          </div>

          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[660px] border-separate border-spacing-0 text-left text-sm tabular-nums">
              <thead>
                <tr className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="sticky left-0 z-20 w-10 min-w-[40px] max-w-[40px] border-b border-border bg-surface py-2.5 pl-3 pr-1.5 text-center">
                    #
                  </th>
                  <th className="sticky left-10 z-20 min-w-[180px] max-w-[240px] border-r border-b border-border bg-surface py-2.5 px-2.5 shadow-[6px_0_12px_-8px_rgba(4,35,25,0.22)]">
                    Equipe / Grupo
                  </th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">J</th>
                  <th className="w-12 border-b border-border bg-surface/70 py-2.5 px-2 text-center text-ink">PG</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">V</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">E</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">D</th>
                  <th className="w-12 border-b border-border bg-surface/70 py-2.5 px-2 text-center">SG</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">GM</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center">GS</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 px-2 text-center text-red-800">CV</th>
                  <th className="w-11 border-b border-border bg-surface/70 py-2.5 pl-2 pr-4 text-center text-gold-800">CA</th>
                </tr>
              </thead>
              <tbody>
                {bestThirdRows.map((row) => {
                  const stickyBg = row.advancesAsBestThird
                    ? 'bg-gold-100/60 group-hover/row:bg-subtle'
                    : 'bg-card group-hover/row:bg-subtle'
                  const rowBg = row.advancesAsBestThird
                    ? 'bg-gold-100/35 hover:bg-subtle/70'
                    : 'bg-card hover:bg-subtle/70'

                  return (
                    <tr key={row.teamId} className={`group/row transition-colors ${rowBg}`}>
                      <td
                        className={`sticky left-0 z-10 w-10 min-w-[40px] max-w-[40px] border-b border-border/70 border-l-4 py-3 pl-2 pr-1.5 text-center font-score text-base font-bold text-ink-muted group-last/row:border-b-0 ${
                          row.advancesAsBestThird ? 'border-l-gold-500' : 'border-l-transparent'
                        } ${stickyBg}`}
                      >
                        {row.thirdRank}º
                      </td>
                      <td
                        className={`sticky left-10 z-10 min-w-[180px] max-w-[240px] border-r border-b border-border/70 py-2.5 px-2.5 shadow-[6px_0_12px_-8px_rgba(4,35,25,0.2)] group-last/row:border-b-0 ${stickyBg}`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.team)}
                          className="group inline-flex max-w-full items-center gap-2 text-left cursor-pointer"
                        >
                          <TeamBadge team={row.team} size="xs" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-ink group-hover:underline sm:text-sm">
                              {row.team.name}
                            </span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-[10px] font-semibold text-ink-muted">
                              <span>{row.groupName}</span>
                              {row.advancesAsBestThird && (
                                <span className="rounded bg-gold-500/25 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-gold-800">
                                  Classificado
                                </span>
                              )}
                            </span>
                          </span>
                        </button>
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                        {row.played}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center font-score text-lg font-extrabold text-ink group-last/row:border-b-0">
                        {row.points}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink group-last/row:border-b-0">
                        {row.wins}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                        {row.draws}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                        {row.losses}
                      </td>
                      <td
                        className={`border-b border-border/70 py-3 px-2 text-center font-semibold group-last/row:border-b-0 ${
                          row.goalDiff > 0
                            ? 'text-qual-700'
                            : row.goalDiff < 0
                              ? 'text-red-800'
                              : 'text-ink-muted'
                        }`}
                      >
                        {formatGoalDiff(row.goalDiff)}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                        {row.goalsFor}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center text-ink-muted group-last/row:border-b-0">
                        {row.goalsAgainst}
                      </td>
                      <td className="border-b border-border/70 py-3 px-2 text-center font-medium text-red-800 group-last/row:border-b-0">
                        {row.redCards}
                      </td>
                      <td className="border-b border-border/70 py-3 pl-2 pr-4 text-center font-medium text-gold-800 group-last/row:border-b-0">
                        {row.yellowCards}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border bg-surface/40 px-4 py-2.5 text-[11px] text-ink-muted sm:px-5">
            Critérios de desempate: Pontos → Vitórias → Saldo de Gols → Gols Marcados → Menos Vermelhos → Menos Amarelos.
          </div>
        </section>
      )}
    </div>
  )
}
