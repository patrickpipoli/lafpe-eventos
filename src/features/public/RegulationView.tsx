import { useMemo } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  GitBranch,
  Scale,
  Settings2,
  ShieldAlert,
  Trophy,
} from 'lucide-react'
import { useChampionship } from '../../context/ChampionshipContext'
import { buildTeamMap, formatMatchDayLabel } from '../../utils/tournamentEngine'

export interface RegulationViewProps {
  onNavigateAdmin?: () => void
}

export function RegulationView({ onNavigateAdmin }: RegulationViewProps) {
  const { activeDataset } = useChampionship()
  const { championship, teams, matches } = activeDataset
  const regulation = championship.regulation

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])

  const bracketBySlot = useMemo(() => {
    const map = new Map<string, (typeof matches)[number]>()
    for (const m of matches) {
      if (m.bracketSlot) map.set(m.bracketSlot, m)
    }
    return map
  }, [matches])

  const formatSlotMatchup = (slot: string, fallback: string): string => {
    const m = bracketBySlot.get(slot)
    if (!m) return fallback
    const home = m.homeTeamId
      ? teamMap.get(m.homeTeamId)?.name ?? m.homePlaceholder ?? 'A definir'
      : m.homePlaceholder ?? 'A definir'
    const away = m.awayTeamId
      ? teamMap.get(m.awayTeamId)?.name ?? m.awayPlaceholder ?? 'A definir'
      : m.awayPlaceholder ?? 'A definir'
    return `${home} × ${away}`
  }

  const sf1 = bracketBySlot.get('SF1')
  const sf2 = bracketBySlot.get('SF2')
  const finalMatch = bracketBySlot.get('F1')

  if (!regulation) {
    return (
      <section className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center shadow-xs">
        <BookOpen className="mx-auto h-9 w-9 text-ink-soft" />
        <h2 className="mt-3 text-base font-bold text-ink">
          Regulamento ainda não publicado
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-ink-muted">
          A organização pode cadastrar ou editar os artigos, critérios de desempate e
          avisos oficiais deste campeonato no Painel Admin.
        </p>
        {onNavigateAdmin && (
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="ui-press mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-pitch-950 px-4 text-xs font-bold text-gold-400 hover:bg-pitch-800 cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Configurar regulamento no painel
          </button>
        )}
      </section>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="stadium-surface relative overflow-hidden rounded-2xl border border-pitch-800/80 p-5 text-white shadow-sm sm:p-6">
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gold-500" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-500/15 px-3 py-0.5 text-[11px] font-bold text-gold-400">
                <BookOpen className="h-3.5 w-3.5" />
                Documento Oficial
              </span>
              {regulation.approvedDate && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/85 tabular-nums">
                  Aprovado em {regulation.approvedDate}
                </span>
              )}
              {regulation.updatedLabel && (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white/85 tabular-nums">
                  Tabela / Fórmula: {regulation.updatedLabel}
                </span>
              )}
            </div>

            <h2 className="font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">
              {regulation.title}
            </h2>

            {regulation.summary && (
              <p className="max-w-3xl text-xs leading-relaxed text-pitch-100/85 sm:text-sm">
                {regulation.summary}
              </p>
            )}
          </div>

          {onNavigateAdmin && (
            <button
              type="button"
              onClick={onNavigateAdmin}
              className="ui-press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5 text-gold-400" />
              Editar no Admin
            </button>
          )}
        </div>
      </section>

      {/* Official Knockout Crossing Visual Map */}
      {bracketBySlot.size > 0 && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          <div className="flex flex-col gap-1 border-b border-border bg-surface/60 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-gold-800" />
              <h3 className="text-base font-bold text-ink">
                Cruzamento Oficial das Chaves
              </h3>
            </div>
            <span className="text-xs font-semibold text-ink-muted">
              Artigos 6º, 8º e 10º • Eliminatória única sem vantagem
            </span>
          </div>

          <div className="grid gap-3.5 p-4 sm:p-5 lg:grid-cols-3">
            {/* Semifinal 1 Path */}
            <div className="rounded-xl border border-border bg-surface/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-pitch-950 px-2 py-0.5 font-score text-xs font-bold tracking-wider text-gold-400">
                  SF1 · JOGO 41
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted tabular-nums">
                  <Calendar className="h-3 w-3 text-gold-800" />
                  {sf1?.scheduledDate
                    ? `${formatMatchDayLabel(sf1.scheduledDate)}${sf1.scheduledTime ? ` · ${sf1.scheduledTime}` : ''}`
                    : 'Dom, 20/12 · 13:00'}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-bold text-ink">
                Vencedor QF1 (Jogo 37) × Vencedor QF3 (Jogo 39)
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-ink-muted">
                <li className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                  <strong className="text-ink">QF1 (Jogo 37):</strong>{' '}
                  {formatSlotMatchup('QF1', '4º Grupo I × 1º Grupo II')}
                </li>
                <li className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                  <strong className="text-ink">QF3 (Jogo 39):</strong>{' '}
                  {formatSlotMatchup('QF3', '2º Grupo I × 3º Grupo II')}
                </li>
              </ul>
            </div>

            {/* Semifinal 2 Path */}
            <div className="rounded-xl border border-border bg-surface/60 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-pitch-950 px-2 py-0.5 font-score text-xs font-bold tracking-wider text-gold-400">
                  SF2 · JOGO 42
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted tabular-nums">
                  <Calendar className="h-3 w-3 text-gold-800" />
                  {sf2?.scheduledDate
                    ? `${formatMatchDayLabel(sf2.scheduledDate)}${sf2.scheduledTime ? ` · ${sf2.scheduledTime}` : ''}`
                    : 'Dom, 20/12 · 15:00'}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-bold text-ink">
                Vencedor QF2 (Jogo 38) × Vencedor QF4 (Jogo 40)
              </p>
              <ul className="mt-2 space-y-1.5 text-[11px] text-ink-muted">
                <li className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                  <strong className="text-ink">QF2 (Jogo 38):</strong>{' '}
                  {formatSlotMatchup('QF2', '3º Grupo I × 2º Grupo II')}
                </li>
                <li className="rounded-lg border border-border bg-card px-2.5 py-1.5">
                  <strong className="text-ink">QF4 (Jogo 40):</strong>{' '}
                  {formatSlotMatchup('QF4', '1º Grupo I × 4º Grupo II')}
                </li>
              </ul>
            </div>

            {/* Grand Final */}
            <div className="rounded-xl border border-gold-500/50 bg-gold-100/45 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-gold-500 px-2 py-0.5 font-score text-xs font-extrabold tracking-wider text-pitch-950">
                  <Trophy className="h-3 w-3" />
                  FINAL · JOGO 49
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gold-800 tabular-nums">
                  <Calendar className="h-3 w-3" />
                  {finalMatch?.scheduledDate
                    ? `${formatMatchDayLabel(finalMatch.scheduledDate)}${finalMatch.scheduledTime ? ` · ${finalMatch.scheduledTime}` : ''}`
                    : 'Dom, 27/12 · 10:00'}
                </span>
              </div>
              <p className="mt-2.5 text-xs font-extrabold text-ink">
                Vencedor SF1 (Jogo 41) × Vencedor SF2 (Jogo 42)
              </p>
              <p className="mt-2 rounded-lg border border-gold-500/30 bg-card/85 px-2.5 py-2 text-[11px] leading-relaxed text-ink-muted">
                Estádio Mangueirão • Jogo único sem vantagem. Empate no tempo normal
                decide-se nos pênaltis (5 cobranças + alternadas).
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Notices & Discipline Row */}
      <div className="grid gap-4 lg:grid-cols-12">
        {regulation.notices.length > 0 && (
          <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5 lg:col-span-7">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-gold-800" />
              <h3 className="text-base font-bold text-ink">
                Observações e Avisos Importantes
              </h3>
            </div>
            <ul className="mt-3 space-y-2.5">
              {regulation.notices.map((notice, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 rounded-xl border border-border bg-surface/65 px-3.5 py-2.5 text-xs leading-relaxed text-ink"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-gold-100 font-score text-xs font-bold text-gold-800 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{notice}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {regulation.disciplineSummary && (
          <section className="rounded-2xl border border-red-card/25 bg-card p-4 shadow-xs sm:p-5 lg:col-span-5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 text-red-card" />
              <h3 className="text-base font-bold text-ink">Disciplina e Suspensões</h3>
            </div>
            <p className="mt-3 rounded-xl border border-red-card/20 bg-red-100/40 px-3.5 py-3 text-xs leading-relaxed text-ink">
              {regulation.disciplineSummary}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
              <div className="rounded-xl border border-border bg-surface p-2.5">
                <span className="font-score text-xl font-extrabold text-gold-800 tabular-nums">
                  {championship.rules.yellowCardSuspensionLimit} CA
                </span>
                <span className="mt-0.5 block text-[11px] font-medium text-ink-muted">
                  Suspende 1 jogo
                </span>
              </div>
              <div className="rounded-xl border border-border bg-surface p-2.5">
                <span className="font-score text-xl font-extrabold text-red-800 tabular-nums">
                  1 CV
                </span>
                <span className="mt-0.5 block text-[11px] font-medium text-ink-muted">
                  Suspende {championship.rules.redCardSuspensionGames}{' '}
                  {championship.rules.redCardSuspensionGames === 1 ? 'jogo' : 'jogos'}
                </span>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Articles List */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2">
            <Scale className="h-4 w-4 text-gold-800" />
            <h3 className="text-base font-bold text-ink">Artigos da Fórmula de Disputa</h3>
          </div>
          <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums">
            {regulation.articles.length}{' '}
            {regulation.articles.length === 1 ? 'artigo' : 'artigos'}
          </span>
        </div>

        <ol className="divide-y divide-border/80">
          {regulation.articles.map((art, idx) => (
            <li key={`${art.number}-${idx}`} className="px-4 py-3.5 sm:px-5 sm:py-4">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="inline-flex shrink-0 items-center rounded-md bg-pitch-950 px-2 py-0.5 font-score text-xs font-bold tracking-wide text-gold-400">
                  {art.number}
                </span>
                {art.title && (
                  <h4 className="text-sm font-bold text-ink">{art.title}</h4>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink-muted sm:text-sm">
                {art.body}
              </p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
