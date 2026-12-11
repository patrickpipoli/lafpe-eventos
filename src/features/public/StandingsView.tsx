import { useMemo } from 'react'
import { ChevronRight } from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Team } from '../../types/domain'
import { computeGroupStandings } from '../../utils/tournamentEngine'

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
          {/* Card Header */}
          <div className="flex flex-col gap-2 border-b border-border bg-surface/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <h2 className="text-base font-bold text-ink sm:text-lg">
              {group.name}
            </h2>
            <span className="inline-flex w-fit items-center rounded-full border border-pitch-600/20 bg-pitch-50 px-3 py-1 text-xs font-semibold text-pitch-800">
              {buildQualificationLabel(group.qualifiersCount, group.eliminatedCount)}
            </span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border bg-surface/40 text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  <th className="w-10 py-2.5 pl-4 pr-2 text-center">#</th>
                  <th className="py-2.5 px-2">Equipe</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Jogos">J</th>
                  <th className="w-12 py-2.5 px-2 text-center text-ink" title="Pontos ganhos">PG</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Vitórias">V</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Empates">E</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Derrotas">D</th>
                  <th className="w-12 py-2.5 px-2 text-center" title="Saldo de gols">SG</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Gols marcados">GM</th>
                  <th className="w-11 py-2.5 px-2 text-center" title="Gols sofridos">GS</th>
                  <th className="w-11 py-2.5 px-2 text-center text-red-800" title="Cartões vermelhos">CV</th>
                  <th className="w-11 py-2.5 pl-2 pr-4 text-center text-gold-800" title="Cartões amarelos">CA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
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
                  rows.map((row) => (
                    <tr
                      key={row.teamId}
                      className={`border-l-4 transition-colors hover:bg-subtle/50 ${
                        row.qualified
                          ? 'border-l-pitch-600 bg-pitch-50/40'
                          : 'border-l-transparent bg-card'
                      }`}
                    >
                      <td className="py-3 pl-3 pr-2 text-center font-score text-base font-bold text-ink-muted">
                        {row.position}º
                      </td>
                      <td className="py-2.5 px-2">
                        <button
                          type="button"
                          onClick={() => onSelectTeam(row.team)}
                          className="group inline-flex max-w-full items-center gap-2.5 text-left"
                        >
                          <TeamBadge team={row.team} size="sm" />
                          <span className="truncate font-semibold text-ink group-hover:text-pitch-700 group-hover:underline">
                            {row.team.name}
                          </span>
                          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-soft opacity-0 transition-opacity group-hover:opacity-100" />
                        </button>
                      </td>
                      <td className="py-3 px-2 text-center text-ink-muted">
                        {row.played}
                      </td>
                      <td className="py-3 px-2 text-center font-score text-lg font-bold text-ink">
                        {row.points}
                      </td>
                      <td className="py-3 px-2 text-center text-ink">
                        {row.wins}
                      </td>
                      <td className="py-3 px-2 text-center text-ink-muted">
                        {row.draws}
                      </td>
                      <td className="py-3 px-2 text-center text-ink-muted">
                        {row.losses}
                      </td>
                      <td
                        className={`py-3 px-2 text-center font-semibold ${
                          row.goalDiff > 0
                            ? 'text-pitch-700'
                            : row.goalDiff < 0
                              ? 'text-red-800'
                              : 'text-ink-muted'
                        }`}
                      >
                        {formatGoalDiff(row.goalDiff)}
                      </td>
                      <td className="py-3 px-2 text-center text-ink-muted">
                        {row.goalsFor}
                      </td>
                      <td className="py-3 px-2 text-center text-ink-muted">
                        {row.goalsAgainst}
                      </td>
                      <td className="py-3 px-2 text-center font-medium text-red-800">
                        {row.redCards}
                      </td>
                      <td className="py-3 pl-2 pr-4 text-center font-medium text-gold-800">
                        {row.yellowCards}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div className="flex flex-col gap-2 border-t border-border bg-surface/40 px-4 py-3 text-xs text-ink-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-1.5 rounded-full bg-pitch-600" />
                Zona de classificação
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="h-3 w-1.5 rounded-full bg-border" />
                Eliminados
              </span>
            </div>
            <p className="text-[11px] text-ink-soft">
              Clique na equipe para abrir elenco, gols e cartões.
            </p>
          </div>
        </section>
      ))}
    </div>
  )
}
