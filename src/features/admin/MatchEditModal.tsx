import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowLeftRight, Calendar, Clock, MapPin, Save, X } from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Match, MatchStatus, Team } from '../../types/domain'

export interface MatchEditModalProps {
  match: Match
  homeTeam?: Team | null
  awayTeam?: Team | null
  onClose: () => void
}

const STATUS_CHOICES: Array<{ value: MatchStatus; label: string }> = [
  { value: 'scheduled', label: 'Agendado' },
  { value: 'live', label: 'Em andamento' },
  { value: 'postponed', label: 'Adiado' },
  { value: 'finished', label: 'Encerrado' },
]

function parseScoreField(raw: string): number | null {
  const clean = raw.trim()
  if (!clean) return null
  const num = Number.parseInt(clean, 10)
  if (!Number.isFinite(num) || num < 0 || num > 99) return null
  return num
}

export function MatchEditModal({
  match,
  homeTeam,
  awayTeam,
  onClose,
}: MatchEditModalProps) {
  const { activeDataset, updateMatch } = useChampionship()
  const allTeams = activeDataset.teams

  const [homeTeamId, setHomeTeamId] = useState<string>(match.homeTeamId ?? '')
  const [awayTeamId, setAwayTeamId] = useState<string>(match.awayTeamId ?? '')
  const [roundLabel, setRoundLabel] = useState(match.roundLabel)
  const [scheduledDate, setScheduledDate] = useState(match.scheduledDate ?? '')
  const [scheduledTime, setScheduledTime] = useState(match.scheduledTime ?? '')
  const [venue, setVenue] = useState(match.venue)
  const [status, setStatus] = useState<MatchStatus>(match.status)
  const [homeScore, setHomeScore] = useState(
    match.homeScore !== null ? String(match.homeScore) : '',
  )
  const [awayScore, setAwayScore] = useState(
    match.awayScore !== null ? String(match.awayScore) : '',
  )
  const [homePenalties, setHomePenalties] = useState(
    match.homePenalties !== null && match.homePenalties !== undefined
      ? String(match.homePenalties)
      : '',
  )
  const [awayPenalties, setAwayPenalties] = useState(
    match.awayPenalties !== null && match.awayPenalties !== undefined
      ? String(match.awayPenalties)
      : '',
  )
  const [notes, setNotes] = useState(match.notes ?? '')

  useEffect(() => {
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const isKnockout = match.stage !== 'group_stage'

  const handleSelectStatus = (nextStatus: MatchStatus) => {
    setStatus(nextStatus)
    if (nextStatus === 'postponed' && !notes.trim()) {
      setNotes('Partida adiada pela organização — nova data e horário a definir.')
    } else if (
      nextStatus !== 'postponed' &&
      /^partida adiada/i.test(notes.trim())
    ) {
      setNotes('')
    }
  }

  const handleMarkPostponed = () => {
    handleSelectStatus('postponed')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const parsedHome = parseScoreField(homeScore)
    const parsedAway = parseScoreField(awayScore)
    const parsedHomePen = parseScoreField(homePenalties)
    const parsedAwayPen = parseScoreField(awayPenalties)
    const cleanTime = scheduledTime.trim() ? scheduledTime.trim().slice(0, 5) : null

    updateMatch(match.championshipId, match.id, {
      roundLabel: roundLabel.trim() || match.roundLabel,
      homeTeamId: homeTeamId || null,
      awayTeamId: awayTeamId || null,
      scheduledDate: scheduledDate.trim() || null,
      scheduledTime: cleanTime,
      venue: venue.trim() || match.venue,
      status,
      homeScore: parsedHome,
      awayScore: parsedAway,
      homePenalties:
        isKnockout && parsedHomePen !== null && parsedAwayPen !== null
          ? parsedHomePen
          : null,
      awayPenalties:
        isKnockout && parsedHomePen !== null && parsedAwayPen !== null
          ? parsedAwayPen
          : null,
      notes: notes.trim(),
    })
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-edit-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/70 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="ui-enter flex max-h-full w-full max-w-xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:max-h-[92vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="stadium-surface flex items-center justify-between gap-3 border-b border-gold-500/30 px-4 py-3.5 text-white sm:px-5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
              Edição rápida de partida
            </p>
            <h2
              id="match-edit-modal-title"
              className="truncate text-base font-extrabold text-white"
            >
              {homeTeam?.name ?? match.homePlaceholder ?? 'A definir'} ×{' '}
              {awayTeam?.name ?? match.awayPlaceholder ?? 'A definir'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar edição de partida"
            className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <form
          id="match-edit-form"
          noValidate
          onSubmit={handleSubmit}
          className="scroll-thin flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
        >
          {/* Status Selector */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Situação da partida
              </span>
              {status !== 'postponed' && (
                <button
                  type="button"
                  onClick={handleMarkPostponed}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-700 hover:underline dark:text-orange-300 cursor-pointer"
                >
                  <AlertTriangle className="h-3 w-3" />
                  Adiar jogo rapidamente
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STATUS_CHOICES.map((opt) => {
                const active = status === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSelectStatus(opt.value)}
                    className={`ui-press min-h-[40px] rounded-xl border px-2.5 text-xs font-bold cursor-pointer ${
                      active
                        ? opt.value === 'postponed'
                          ? 'border-orange-500 bg-orange-100 text-orange-900 dark:bg-orange-500/25 dark:text-orange-200'
                          : opt.value === 'live'
                            ? 'border-red-card bg-red-card text-white'
                            : opt.value === 'finished'
                              ? 'border-qual-600 bg-qual-600 text-white'
                              : 'border-gold-500 bg-gold-500 text-pitch-950'
                        : 'border-border bg-card text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Teams / Matchup Order Adjustment (allows reordering any knockout or group fixture) */}
          <div className="rounded-xl border border-border bg-card p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                Confronto (mandante × visitante)
              </span>
              <button
                type="button"
                onClick={() => {
                  const prevHome = homeTeamId
                  setHomeTeamId(awayTeamId)
                  setAwayTeamId(prevHome)
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-pitch-800 hover:underline dark:text-gold-400 cursor-pointer"
              >
                <ArrowLeftRight className="h-3 w-3" />
                Inverter mando
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink-muted">Mandante</span>
                <select
                  value={homeTeamId}
                  onChange={(e) => setHomeTeamId(e.target.value)}
                  className="select-clean h-10 w-full rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-pitch-700 focus:outline-none"
                >
                  <option value="">{match.homePlaceholder ?? 'A definir'}</option>
                  {allTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink-muted">Visitante</span>
                <select
                  value={awayTeamId}
                  onChange={(e) => setAwayTeamId(e.target.value)}
                  className="select-clean h-10 w-full rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink focus:border-pitch-700 focus:outline-none"
                >
                  <option value="">{match.awayPlaceholder ?? 'A definir'}</option>
                  {allTeams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Schedule & Venue */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <label className="block sm:col-span-6">
              <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-muted">
                <Calendar className="h-3.5 w-3.5 text-gold-800" />
                Data
              </span>
              <input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-6">
              <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-muted">
                <Clock className="h-3.5 w-3.5 text-gold-800" />
                Horário
              </span>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-ink tabular-nums focus:border-pitch-700 focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-7">
              <span className="mb-1 flex items-center gap-1 text-xs font-semibold text-ink-muted">
                <MapPin className="h-3.5 w-3.5 text-gold-800" />
                Local / Estádio
              </span>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Estádio Mangueirão"
                className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-pitch-700 focus:outline-none"
              />
            </label>

            <label className="block sm:col-span-5">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                Identificação da rodada
              </span>
              <input
                type="text"
                value={roundLabel}
                onChange={(e) => setRoundLabel(e.target.value)}
                className="h-11 w-full rounded-xl border border-border bg-card px-3 text-sm text-ink focus:border-pitch-700 focus:outline-none"
              />
            </label>
          </div>

          {/* Scoreboard quick override */}
          <div className="rounded-xl border border-border bg-card p-3.5 space-y-3">
            <span className="block text-xs font-bold uppercase tracking-wide text-ink-muted">
              Placar (deixe em branco se ainda não iniciado)
            </span>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink">
                  {homeTeam && <TeamBadge team={homeTeam} size="xs" />}
                  <span className="truncate">
                    {homeTeam?.name ?? match.homePlaceholder ?? 'Mandante'}
                  </span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={homeScore}
                  onChange={(e) => setHomeScore(e.target.value)}
                  placeholder="—"
                  className="font-score h-11 w-full rounded-xl border border-border bg-surface text-center text-xl font-bold text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink">
                  {awayTeam && <TeamBadge team={awayTeam} size="xs" />}
                  <span className="truncate">
                    {awayTeam?.name ?? match.awayPlaceholder ?? 'Visitante'}
                  </span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={99}
                  value={awayScore}
                  onChange={(e) => setAwayScore(e.target.value)}
                  placeholder="—"
                  className="font-score h-11 w-full rounded-xl border border-border bg-surface text-center text-xl font-bold text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                />
              </label>
            </div>

            {isKnockout && (
              <div className="grid grid-cols-2 gap-3 border-t border-border/70 pt-3">
                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                    Pênaltis ({homeTeam?.shortName ?? 'Mand.'})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={homePenalties}
                    onChange={(e) => setHomePenalties(e.target.value)}
                    placeholder="Opcional"
                    className="font-score h-10 w-full rounded-lg border border-border bg-surface text-center text-base font-bold text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                    Pênaltis ({awayTeam?.shortName ?? 'Visit.'})
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={99}
                    value={awayPenalties}
                    onChange={(e) => setAwayPenalties(e.target.value)}
                    placeholder="Opcional"
                    className="font-score h-10 w-full rounded-lg border border-border bg-surface text-center text-base font-bold text-ink tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Notes */}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Observação / aviso público (ex.: motivo do adiamento ou nova data)
            </span>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Jogo adiado — nova data a definir pela organização."
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
            />
          </label>

        </form>

        {/* Pinned Footer Actions — always tappable on mobile */}
        <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border bg-card px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-3">
          <button
            type="button"
            onClick={onClose}
            className="ui-press min-h-[44px] rounded-xl border border-border bg-card px-4 text-xs font-bold text-ink-muted hover:bg-subtle cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="match-edit-form"
            className="ui-press inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-pitch-950 px-5 text-xs font-extrabold text-gold-400 hover:bg-pitch-800 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>Salvar alterações</span>
          </button>
        </footer>
      </div>
    </div>
  )
}
