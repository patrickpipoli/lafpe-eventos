import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  FileDown,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { createPortal } from 'react-dom'
import { AdminLoginGate } from '../../components/auth/AdminLoginGate'
import { MatchStatusBadge } from '../../components/ui/StatusBadge'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import { isFirebaseConfigured } from '../../services/firebase'
import type {
  Athlete,
  ComputedDisciplineRow,
  Match,
  MatchEvent,
  MatchEventType,
  MatchStatus,
  Team,
} from '../../types/domain'
import {
  buildTeamMap,
  computeDiscipline,
  formatMatchDayLabel,
} from '../../utils/tournamentEngine'

export interface DigitalScoresheetModalProps {
  matchId: string | null
  onClose: () => void
}

const KNOCKOUT_STAGES = new Set<Match['stage']>([
  'quarter_final',
  'semi_final',
  'final',
  'third_place',
])

const BRACKET_DEPENDENCIES: Record<string, [string, string]> = {
  SF1: ['QF1', 'QF3'],
  SF2: ['QF2', 'QF4'],
  F1: ['SF1', 'SF2'],
}

function makeEventId(): string {
  return `ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function parseOptionalInt(raw: string, min = 0, max = 150): number | null {
  const clean = raw.trim()
  if (!clean) return null
  const num = Number.parseInt(clean, 10)
  if (!Number.isFinite(num) || num < min || num > max) return null
  return num
}

function CardGlyph({ color }: { color: 'yellow' | 'red' }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] shadow-2xs ${
        color === 'yellow' ? 'bg-amber-card ring-1 ring-gold-800/30' : 'bg-red-card ring-1 ring-red-800/40'
      }`}
    />
  )
}

interface AthleteMatchTally {
  goals: number
  yellows: number
  reds: number
}

interface TeamRosterPanelProps {
  side: 'home' | 'away'
  team: Team
  athletes: Athlete[]
  recentlyAddedIds: Set<string>
  disciplineMap: Map<string, ComputedDisciplineRow>
  matchTallyByAthlete: Map<string, AthleteMatchTally>
  searchQuery: string
  onSearchChange: (value: string) => void
  onRecordEvent: (
    side: 'home' | 'away',
    type: MatchEventType,
    athlete?: Athlete,
  ) => void
  onQuickRegisterAthlete: (payload: {
    teamId: string
    name: string
    role?: 'athlete' | 'staff'
    shirtNumber?: number
    position?: string
    staffTitle?: string
  }) => void
}

const SCORESHEET_STAFF_TITLES = [
  'Técnico',
  'Auxiliar Técnico',
  'Preparador Físico',
  'Preparador de Goleiros',
  'Massagista',
  'Dirigente',
  'Comissão Técnica',
] as const

function TeamRosterPanel({
  side,
  team,
  athletes,
  recentlyAddedIds,
  disciplineMap,
  matchTallyByAthlete,
  searchQuery,
  onSearchChange,
  onRecordEvent,
  onQuickRegisterAthlete,
}: TeamRosterPanelProps) {
  const [formOpen, setFormOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newRole, setNewRole] = useState<'athlete' | 'staff'>('athlete')
  const [newShirt, setNewShirt] = useState('')
  const [newPosition, setNewPosition] = useState('')
  const [newStaffTitle, setNewStaffTitle] = useState('Técnico')
  const [formError, setFormError] = useState<string | null>(null)
  const nameInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (formOpen) {
      nameInputRef.current?.focus()
    }
  }, [formOpen])

  const normalizedQuery = normalizeText(searchQuery)

  const { playerRows, staffRows, suspendedCount } = useMemo(() => {
    let suspended = 0
    for (const a of athletes) {
      if (disciplineMap.get(a.id)?.isSuspended) suspended += 1
    }

    const matchesSearch = (a: Athlete) => {
      if (!normalizedQuery) return true
      const nameMatch = normalizeText(a.name).includes(normalizedQuery)
      const shirtMatch = a.shirtNumber !== undefined && String(a.shirtNumber).includes(normalizedQuery)
      const posMatch = a.position ? normalizeText(a.position).includes(normalizedQuery) : false
      const staffMatch = a.staffTitle ? normalizeText(a.staffTitle).includes(normalizedQuery) : false
      return nameMatch || shirtMatch || posMatch || staffMatch
    }

    const sortList = (list: Athlete[]) =>
      [...list].sort((a, b) => {
        const aRecent = recentlyAddedIds.has(a.id) ? 0 : 1
        const bRecent = recentlyAddedIds.has(b.id) ? 0 : 1
        if (aRecent !== bRecent) return aRecent - bRecent
        return a.name.localeCompare(b.name, 'pt-BR')
      })

    const players = sortList(athletes.filter((a) => a.role === 'athlete' && matchesSearch(a)))
    const staff = sortList(athletes.filter((a) => a.role === 'staff' && matchesSearch(a)))

    return { playerRows: players, staffRows: staff, suspendedCount: suspended }
  }, [athletes, disciplineMap, normalizedQuery, recentlyAddedIds])

  const handleSubmitNewAthlete = (e: React.FormEvent) => {
    e.preventDefault()
    const cleanName = newName.trim()
    if (cleanName.length < 2) {
      setFormError(
        newRole === 'staff'
          ? 'Informe o nome completo do integrante da comissão.'
          : 'Informe o nome completo do atleta.',
      )
      return
    }

    const isStaff = newRole === 'staff'
    const parsedShirt = !isStaff ? parseOptionalInt(newShirt, 1, 99) : null
    onQuickRegisterAthlete({
      teamId: team.id,
      name: cleanName,
      role: newRole,
      shirtNumber: parsedShirt ?? undefined,
      position: isStaff ? undefined : newPosition.trim() || undefined,
      staffTitle: isStaff ? newStaffTitle.trim() || 'Comissão Técnica' : undefined,
    })

    setNewName('')
    setNewShirt('')
    setNewPosition('')
    setNewStaffTitle('Técnico')
    setNewRole('athlete')
    setFormError(null)
    setFormOpen(false)
    onSearchChange('')
  }

  const renderMemberRow = (athlete: Athlete) => {
    const disc = disciplineMap.get(athlete.id)
    const isSuspended = disc?.isSuspended ?? false
    const isPending = disc?.isPendingSuspension ?? false
    const suspensionReason = disc?.activeSuspensions[0]?.reason ?? 'Suspensão ativa'
    const tally = matchTallyByAthlete.get(athlete.id)
    const isNew = recentlyAddedIds.has(athlete.id)

    return (
      <div
        key={athlete.id}
        className={`flex flex-col gap-2 rounded-xl border p-2.5 sm:flex-row sm:items-center sm:justify-between ${
          isSuspended
            ? 'border-red-card/35 bg-red-100/55'
            : isNew
              ? 'border-pitch-500/50 bg-pitch-50'
              : 'border-border bg-card'
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {athlete.shirtNumber !== undefined && (
              <span className="inline-flex h-5 min-w-[24px] items-center justify-center rounded bg-subtle px-1 font-score text-xs font-bold tabular-nums text-ink">
                #{athlete.shirtNumber}
              </span>
            )}
            <span className="truncate text-sm font-semibold text-ink">{athlete.name}</span>
            {athlete.role === 'staff' && (
              <span className="inline-flex items-center rounded-md bg-gold-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gold-800">
                {athlete.staffTitle && athlete.staffTitle !== 'Comissão Técnica'
                  ? `Comissão · ${athlete.staffTitle}`
                  : 'Comissão'}
              </span>
            )}
            {athlete.registrationSource === 'match_scoresheet' && (
              <span className="inline-flex items-center rounded-md bg-pitch-100 px-1.5 py-0.5 text-[10px] font-bold text-pitch-800">
                Na súmula
              </span>
            )}
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            {athlete.position && (
              <span className="text-[11px] font-medium text-ink-soft">{athlete.position}</span>
            )}

            {isSuspended && (
              <span
                title={`SUSPENSO — ${suspensionReason}`}
                className="inline-flex items-center gap-1 rounded-md bg-red-card px-1.5 py-0.5 text-[11px] font-bold text-white"
              >
                <ShieldAlert className="h-3 w-3 shrink-0" />
                <span>SUSPENSO — {suspensionReason}</span>
              </span>
            )}

            {!isSuspended && isPending && (
              <span
                title={`Pendurado com ${disc?.activeYellowCount ?? 2} cartões amarelos`}
                className="inline-flex items-center gap-1 rounded-md border border-amber-card/50 bg-gold-100 px-1.5 py-0.5 text-[11px] font-bold text-gold-800"
              >
                <AlertTriangle className="h-3 w-3 shrink-0" />
                PENDURADO ({disc?.activeYellowCount ?? 2} CA)
              </span>
            )}

            {!isSuspended && !isPending && (disc?.activeYellowCount ?? 0) > 0 && (
              <span className="inline-flex items-center rounded-md bg-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                {disc?.activeYellowCount} CA no torneio
              </span>
            )}

            {tally && tally.goals > 0 && (
              <span className="inline-flex items-center rounded-md bg-pitch-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-pitch-800">
                {tally.goals}G
              </span>
            )}
            {tally && tally.yellows > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-gold-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-gold-800">
                <CardGlyph color="yellow" />
                {tally.yellows}
              </span>
            )}
            {tally && tally.reds > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-red-100 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-red-800">
                <CardGlyph color="red" />
                {tally.reds}
              </span>
            )}
          </div>
        </div>

        {/* Fast 1-tap sideline buttons: instant snap feedback, zero lag, min-h-[40px] touch targets */}
        <div className="flex shrink-0 items-center gap-1.5">
          {athlete.role === 'athlete' && (
            <button
              type="button"
              onClick={() => onRecordEvent(side, 'goal', athlete)}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-lg bg-pitch-700 px-3 text-xs font-bold text-white hover:bg-pitch-800 active:scale-[0.96] sm:flex-none cursor-pointer"
              aria-label={`Registrar gol de ${athlete.name}`}
            >
              <Plus className="h-3.5 w-3.5" />
              Gol
            </button>
          )}
          <button
            type="button"
            onClick={() => onRecordEvent(side, 'yellow_card', athlete)}
            className="inline-flex min-h-[40px] min-w-[52px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-amber-card/60 bg-gold-100 px-2.5 text-xs font-bold text-gold-800 hover:bg-amber-card/25 active:scale-[0.96] sm:flex-none cursor-pointer"
            aria-label={`Cartão amarelo para ${athlete.name}`}
          >
            <CardGlyph color="yellow" />
            CA
          </button>
          <button
            type="button"
            onClick={() => onRecordEvent(side, 'red_card', athlete)}
            className="inline-flex min-h-[40px] min-w-[52px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-card/35 bg-red-100 px-2.5 text-xs font-bold text-red-800 hover:bg-red-200/80 active:scale-[0.96] sm:flex-none cursor-pointer"
            aria-label={`Cartão vermelho para ${athlete.name}`}
          >
            <CardGlyph color="red" />
            CV
          </button>
        </div>
      </div>
    )
  }

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-card shadow-xs">
      {/* Team panel header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-subtle/50 px-3.5 py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <TeamBadge team={team} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-bold text-ink">{team.name}</h3>
              <span className="shrink-0 rounded-md bg-card px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted ring-1 ring-border">
                {side === 'home' ? 'Mandante' : 'Visitante'}
              </span>
            </div>
            <p className="text-[11px] font-medium text-ink-muted">
              {athletes.length} vinculado(s)
              {suspendedCount > 0 && (
                <span className="ml-1.5 font-bold text-red-800">
                  · {suspendedCount} suspenso{suspendedCount > 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormOpen((prev) => !prev)
            setFormError(null)
          }}
          className="ui-press inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-pitch-700/25 bg-pitch-50 px-2.5 text-xs font-bold text-pitch-800 hover:bg-pitch-100 cursor-pointer"
        >
          <UserPlus className="h-3.5 w-3.5 shrink-0" />
          {formOpen ? 'Fechar' : 'Inscrever'}
        </button>
      </div>

      {/* Inline Mid-Match Athlete & Technical Staff Registration */}
      {formOpen && (
        <form
          onSubmit={handleSubmitNewAthlete}
          className="border-b border-border bg-pitch-50/70 p-3 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-pitch-900">
              Inscrição rápida — {team.shortName}
            </p>
            <div className="inline-flex rounded-lg border border-border bg-card p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setNewRole('athlete')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  newRole === 'athlete'
                    ? 'bg-pitch-900 text-white'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Atleta
              </button>
              <button
                type="button"
                onClick={() => setNewRole('staff')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  newRole === 'staff'
                    ? 'bg-gold-500 text-pitch-950'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Comissão técnica
              </button>
            </div>
          </div>

          {newRole === 'staff' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_180px]">
              <input
                ref={nameInputRef}
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value)
                  if (formError) setFormError(null)
                }}
                placeholder="Nome completo do integrante *"
                className="min-h-[40px] w-full rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-600 focus:outline-none"
              />
              <select
                value={newStaffTitle}
                onChange={(e) => setNewStaffTitle(e.target.value)}
                aria-label="Cargo na comissão técnica"
                className="min-h-[40px] w-full rounded-lg border border-border bg-card px-2.5 text-sm text-ink focus:border-pitch-600 focus:outline-none"
              >
                {SCORESHEET_STAFF_TITLES.map((title) => (
                  <option key={title} value={title}>
                    {title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="grid grid-cols-[96px_1fr] gap-2 sm:grid-cols-[1fr_84px_120px]">
              <input
                ref={nameInputRef}
                type="text"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value)
                  if (formError) setFormError(null)
                }}
                placeholder="Nome completo do atleta *"
                className="col-span-2 min-h-[40px] w-full rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-600 focus:outline-none sm:col-span-1"
              />
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                value={newShirt}
                onChange={(e) => setNewShirt(e.target.value)}
                placeholder="Camisa"
                className="min-h-[40px] w-full rounded-lg border border-border bg-card px-2.5 text-sm tabular-nums text-ink placeholder:text-ink-soft focus:border-pitch-600 focus:outline-none"
              />
              <input
                type="text"
                value={newPosition}
                onChange={(e) => setNewPosition(e.target.value)}
                placeholder="Posição (opc.)"
                className="min-h-[40px] w-full rounded-lg border border-border bg-card px-2.5 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-600 focus:outline-none"
              />
            </div>
          )}

          {formError && <p className="text-xs font-semibold text-red-800">{formError}</p>}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false)
                setFormError(null)
              }}
              className="ui-press min-h-[38px] rounded-lg border border-border bg-card px-3 text-xs font-semibold text-ink-muted hover:bg-subtle cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="ui-press inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-pitch-700 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              Inscrever atleta
            </button>
          </div>
        </form>
      )}

      {/* Search + Own Goal action */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3.5 py-2.5">
        <div className="relative min-w-[140px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={`Buscar em ${team.shortName}...`}
            className="min-h-[38px] w-full rounded-lg border border-border bg-surface pl-8 pr-7 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-600 focus:bg-card focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-soft hover:text-ink cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onRecordEvent(side, 'own_goal')}
          className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 text-xs font-semibold text-ink hover:border-pitch-600/40 hover:bg-pitch-50 active:scale-[0.97] cursor-pointer"
          title={`Soma 1 gol contra a favor de ${team.name}`}
        >
          <Plus className="h-3.5 w-3.5 text-pitch-700" />
          Gol contra ({team.shortName})
        </button>
      </div>

      {/* Athletes & Staff list */}
      <div className="space-y-2 p-3">
        {playerRows.length === 0 && staffRows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-surface/60 px-4 py-6 text-center">
            <p className="text-sm font-semibold text-ink-muted">
              {searchQuery
                ? `Nenhum nome encontrado para "${searchQuery}".`
                : 'Nenhum atleta listado nesta equipe.'}
            </p>
            <p className="mt-1 text-xs text-ink-soft">
              Use &ldquo;Inscrever atleta&rdquo; acima para incluir um jogador na hora.
            </p>
          </div>
        ) : (
          <>
            {playerRows.map(renderMemberRow)}

            {staffRows.length > 0 && (
              <div className="pt-2">
                <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-ink-soft">
                  Comissão Técnica ({staffRows.length})
                </p>
                <div className="space-y-2">{staffRows.map(renderMemberRow)}</div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}

export function DigitalScoresheetModal({ matchId, onClose }: DigitalScoresheetModalProps) {
  const { activeDataset, notify } = useChampionship()
  const { isAdmin } = useAuth()
  const [exportingPublicPdf, setExportingPublicPdf] = useState(false)

  const match = useMemo(
    () => (matchId ? activeDataset.matches.find((m) => m.id === matchId) ?? null : null),
    [activeDataset.matches, matchId],
  )

  useModalScrollLock(Boolean(matchId && match), onClose)

  if (!matchId || !match || typeof document === 'undefined') return null

  if (isFirebaseConfigured && !isAdmin) {
    const teamMap = buildTeamMap(activeDataset.teams)
    const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
    const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
    const canDownloadPdf = Boolean(homeTeam && awayTeam)

    const handleDownloadPublicPdf = async () => {
      if (!homeTeam || !awayTeam || exportingPublicPdf) return
      setExportingPublicPdf(true)
      try {
        const { exportScoresheetPdf } = await import('../../utils/scoresheetPdf')
        const disciplineRows = computeDiscipline(activeDataset)
        const disciplineMap = new Map(disciplineRows.map((r) => [r.athlete.id, r]))
        const fileName = await exportScoresheetPdf({
          championship: activeDataset.championship,
          match,
          homeTeam,
          awayTeam,
          homeAthletes: activeDataset.athletes.filter((a) => a.teamId === homeTeam.id),
          awayAthletes: activeDataset.athletes.filter((a) => a.teamId === awayTeam.id),
          disciplineMap,
        })
        notify(`Súmula exportada: ${fileName}`)
      } catch {
        notify('Não foi possível gerar o PDF da súmula.', 'error')
      } finally {
        setExportingPublicPdf(false)
      }
    }

    return createPortal(
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Súmula Digital — Acesso e Download em PDF"
        className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 p-0 backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="ui-enter relative max-h-full w-full max-w-lg overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] rounded-t-2xl border border-border bg-surface shadow-2xl sm:max-h-[92vh] sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela da súmula"
            className="absolute top-3 right-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          {canDownloadPdf && homeTeam && awayTeam && (
            <div className="border-b border-border bg-card px-5 py-4 pr-14">
              <p className="text-xs font-extrabold uppercase tracking-wider text-gold-800">
                Súmula Oficial em PDF
              </p>
              <p className="mt-0.5 text-sm font-bold text-ink">
                {homeTeam.name}{' '}
                <span className="font-score text-gold-800">
                  {match.homeScore !== null && match.awayScore !== null
                    ? `${match.homeScore} × ${match.awayScore}`
                    : '×'}
                </span>{' '}
                {awayTeam.name}
              </p>
              <button
                type="button"
                disabled={exportingPublicPdf}
                onClick={() => void handleDownloadPublicPdf()}
                className="ui-press mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-pitch-950 px-4 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 disabled:opacity-60 cursor-pointer"
              >
                {exportingPublicPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileDown className="h-4 w-4" />
                )}
                {exportingPublicPdf ? 'Gerando PDF...' : 'Baixar Súmula em PDF (A4)'}
              </button>
            </div>
          )}

          <AdminLoginGate context="scoresheet" compact onBackToPublic={onClose}>
            <div />
          </AdminLoginGate>
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <DigitalScoresheetDialog key={match.id} match={match} onClose={onClose} />,
    document.body,
  )
}

interface DigitalScoresheetDialogProps {
  match: Match
  onClose: () => void
}

function DigitalScoresheetDialog({ match, onClose }: DigitalScoresheetDialogProps) {
  const { activeDataset, addAthlete, saveScoresheet, notify } = useChampionship()
  const [exportingPdf, setExportingPdf] = useState(false)

  const teamMap = useMemo(() => buildTeamMap(activeDataset.teams), [activeDataset.teams])
  const disciplineMap = useMemo(() => {
    const rows = computeDiscipline(activeDataset)
    return new Map(rows.map((r) => [r.athlete.id, r]))
  }, [activeDataset])

  const [homeScore, setHomeScore] = useState(() => match.homeScore ?? 0)
  const [awayScore, setAwayScore] = useState(() => match.awayScore ?? 0)
  const [homePenalties, setHomePenalties] = useState(() =>
    match.homePenalties !== null && match.homePenalties !== undefined
      ? String(match.homePenalties)
      : '',
  )
  const [awayPenalties, setAwayPenalties] = useState(() =>
    match.awayPenalties !== null && match.awayPenalties !== undefined
      ? String(match.awayPenalties)
      : '',
  )
  const [showPenalties, setShowPenalties] = useState(
    () =>
      (match.homePenalties !== null && match.homePenalties !== undefined) ||
      (match.awayPenalties !== null && match.awayPenalties !== undefined),
  )
  const [status, setStatus] = useState<MatchStatus>(() => match.status)
  const [events, setEvents] = useState<MatchEvent[]>(() => match.events.map((e) => ({ ...e })))
  const [notes, setNotes] = useState(() => match.notes ?? '')
  const [minuteInput, setMinuteInput] = useState('')
  const [mobileSide, setMobileSide] = useState<'home' | 'away'>('home')
  const [homeSearch, setHomeSearch] = useState('')
  const [awaySearch, setAwaySearch] = useState('')
  const [recentlyAddedIds, setRecentlyAddedIds] = useState<Set<string>>(() => new Set())

  // Escape key & body scroll lock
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

  const homeTeam = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
  const awayTeam = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null

  const homeAthletes = useMemo(
    () => (homeTeam ? activeDataset.athletes.filter((a) => a.teamId === homeTeam.id) : []),
    [activeDataset.athletes, homeTeam],
  )

  const awayAthletes = useMemo(
    () => (awayTeam ? activeDataset.athletes.filter((a) => a.teamId === awayTeam.id) : []),
    [activeDataset.athletes, awayTeam],
  )

  const matchTallyByAthlete = useMemo(() => {
    const map = new Map<string, AthleteMatchTally>()
    for (const ev of events) {
      if (!ev.athleteId) continue
      const current = map.get(ev.athleteId) ?? { goals: 0, yellows: 0, reds: 0 }
      if (ev.type === 'goal') current.goals += 1
      else if (ev.type === 'yellow_card') current.yellows += 1
      else if (ev.type === 'red_card') current.reds += 1
      map.set(ev.athleteId, current)
    }
    return map
  }, [events])

  const eventSummary = useMemo(() => {
    let goals = 0
    let yellows = 0
    let reds = 0
    for (const ev of events) {
      if (ev.type === 'goal' || ev.type === 'own_goal') goals += 1
      else if (ev.type === 'yellow_card') yellows += 1
      else if (ev.type === 'red_card') reds += 1
    }
    return { goals, yellows, reds }
  }, [events])

  const isKnockout = KNOCKOUT_STAGES.has(match.stage)
  const needsPenalties = isKnockout && homeScore === awayScore
  const parsedHomePen = parseOptionalInt(homePenalties, 0, 50)
  const parsedAwayPen = parseOptionalInt(awayPenalties, 0, 50)
  const penaltyWinnerTeam =
    needsPenalties &&
    parsedHomePen !== null &&
    parsedAwayPen !== null &&
    parsedHomePen !== parsedAwayPen
      ? parsedHomePen > parsedAwayPen
        ? homeTeam
        : awayTeam
      : null

  // Edge case: future bracket slot awaiting winner(s)
  if (!homeTeam || !awayTeam) {
    const deps = match.bracketSlot ? BRACKET_DEPENDENCIES[match.bracketSlot] : undefined
    const depMatches = (deps ?? [])
      .map((slot) => activeDataset.matches.find((m) => m.bracketSlot === slot))
      .filter((m): m is Match => Boolean(m))

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scoresheet-modal-title"
        className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="ui-enter w-full max-w-lg overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="stadium-surface flex items-start justify-between gap-3 border-b border-pitch-800/80 px-5 py-4 text-white">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-pitch-100/80">
                {match.roundLabel}
              </p>
              <h2 id="scoresheet-modal-title" className="mt-1 text-lg font-bold">
                Súmula aguardando definição
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="ui-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 px-5 pt-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-center gap-3 rounded-xl border border-border bg-surface px-4 py-4 text-center">
              <span className="text-sm font-bold text-ink">
                {homeTeam?.name ?? match.homePlaceholder ?? 'Mandante a definir'}
              </span>
              <span className="font-score text-lg font-bold text-ink-soft">×</span>
              <span className="text-sm font-bold text-ink">
                {awayTeam?.name ?? match.awayPlaceholder ?? 'Visitante a definir'}
              </span>
            </div>

            <p className="text-sm leading-relaxed text-ink-muted">
              Esta partida ainda não tem as duas equipes definidas. Assim que os jogos anteriores forem
              encerrados na súmula, os vencedores avançam automaticamente para cá.
            </p>

            {depMatches.length > 0 && (
              <div className="space-y-2 rounded-xl border border-border bg-surface/70 p-3.5">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  Jogos que definem este confronto
                </p>
                {depMatches.map((dep) => {
                  const dHome = dep.homeTeamId ? teamMap.get(dep.homeTeamId) : null
                  const dAway = dep.awayTeamId ? teamMap.get(dep.awayTeamId) : null
                  return (
                    <div
                      key={dep.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs ring-1 ring-border"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{dep.roundLabel}</p>
                        <p className="truncate text-ink-muted">
                          {dHome?.name ?? dep.homePlaceholder ?? 'A definir'} ×{' '}
                          {dAway?.name ?? dep.awayPlaceholder ?? 'A definir'}
                        </p>
                      </div>
                      <MatchStatusBadge status={dep.status} />
                    </div>
                  )
                })}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onClose}
                className="ui-press min-h-[42px] rounded-xl bg-pitch-700 px-5 text-sm font-bold text-white hover:bg-pitch-800 cursor-pointer"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const handleRecordEvent = (
    side: 'home' | 'away',
    type: MatchEventType,
    athlete?: Athlete,
  ) => {
    const team = side === 'home' ? homeTeam : awayTeam
    const minute = parseOptionalInt(minuteInput, 0, 150) ?? undefined

    const newEvent: MatchEvent = {
      id: makeEventId(),
      type,
      teamId: team.id,
      athleteId: athlete?.id,
      athleteName:
        type === 'own_goal'
          ? `Gol contra (a favor de ${team.shortName})`
          : athlete?.name ?? 'Atleta',
      minute,
      createdAt: new Date().toISOString(),
    }

    setEvents((prev) => [...prev, newEvent])

    if (type === 'goal' || type === 'own_goal') {
      if (side === 'home') {
        setHomeScore((s) => s + 1)
      } else {
        setAwayScore((s) => s + 1)
      }
    }

    if (status === 'scheduled') {
      setStatus('live')
    }

    if (minuteInput.trim()) {
      setMinuteInput('')
    }
  }

  const handleRemoveEvent = (eventId: string) => {
    const target = events.find((e) => e.id === eventId)
    if (!target) return

    setEvents((prev) => prev.filter((e) => e.id !== eventId))

    if (target.type === 'goal' || target.type === 'own_goal') {
      if (target.teamId === homeTeam.id) {
        setHomeScore((s) => Math.max(0, s - 1))
      } else if (target.teamId === awayTeam.id) {
        setAwayScore((s) => Math.max(0, s - 1))
      }
    }
  }

  const handleQuickRegisterAthlete = (payload: {
    teamId: string
    name: string
    role?: 'athlete' | 'staff'
    shirtNumber?: number
    position?: string
    staffTitle?: string
  }) => {
    const created = addAthlete({
      championshipId: activeDataset.championship.id,
      teamId: payload.teamId,
      name: payload.name,
      role: payload.role ?? 'athlete',
      shirtNumber: payload.shirtNumber,
      position: payload.position,
      staffTitle: payload.staffTitle,
      registrationSource: 'match_scoresheet',
    })
    setRecentlyAddedIds((prev) => {
      const next = new Set(prev)
      next.add(created.id)
      return next
    })
  }

  const handleExportPdf = async () => {
    if (exportingPdf) return
    setExportingPdf(true)
    try {
      const { exportScoresheetPdf } = await import('../../utils/scoresheetPdf')
      const validPenalties =
        needsPenalties && parsedHomePen !== null && parsedAwayPen !== null
      const fileName = await exportScoresheetPdf({
        championship: activeDataset.championship,
        match,
        homeTeam,
        awayTeam,
        homeAthletes,
        awayAthletes,
        disciplineMap,
        draftOverride: {
          homeScore,
          awayScore,
          homePenalties: validPenalties ? parsedHomePen : null,
          awayPenalties: validPenalties ? parsedAwayPen : null,
          status,
          events,
          notes: notes.trim() || undefined,
        },
      })
      notify(`Súmula exportada: ${fileName}`)
    } catch {
      notify('Não foi possível gerar o PDF da súmula.', 'error')
    } finally {
      setExportingPdf(false)
    }
  }

  const handleSave = (targetStatus: MatchStatus) => {
    const validPenalties =
      needsPenalties && parsedHomePen !== null && parsedAwayPen !== null

    setStatus(targetStatus)
    saveScoresheet(activeDataset.championship.id, match.id, {
      homeScore,
      awayScore,
      homePenalties: validPenalties ? parsedHomePen : null,
      awayPenalties: validPenalties ? parsedAwayPen : null,
      status: targetStatus,
      events,
      notes: notes.trim() || undefined,
    })

    if (targetStatus === 'finished') {
      onClose()
    }
  }

  const homeSuspendedCount = homeAthletes.filter((a) => disciplineMap.get(a.id)?.isSuspended).length
  const awaySuspendedCount = awayAthletes.filter((a) => disciplineMap.get(a.id)?.isSuspended).length

  const statusOptions: Array<{ value: MatchStatus; label: string }> = [
    { value: 'scheduled', label: 'Agendado' },
    { value: 'live', label: 'Ao vivo' },
    { value: 'postponed', label: 'Adiado' },
    { value: 'finished', label: 'Encerrado' },
  ]

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scoresheet-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 p-0 backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="ui-enter flex h-full w-full max-w-6xl flex-col overflow-hidden bg-surface shadow-2xl sm:h-[92vh] sm:rounded-2xl sm:border sm:border-border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* COMPACT PINNED TOP BAR — Safe-area padded for iPhone Notch/Dynamic Island in Standalone PWA */}
        <header className="stadium-surface flex shrink-0 items-center justify-between gap-2 border-b border-gold-500/30 px-3.5 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 text-white sm:px-6 sm:py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {match.bracketSlot && (
              <span className="shrink-0 rounded-md bg-gold-500 px-2 py-0.5 font-score text-xs font-extrabold tracking-wider text-pitch-950">
                {match.bracketSlot}
              </span>
            )}
            <div className="flex min-w-0 items-center gap-1.5 rounded-lg border border-white/15 bg-pitch-900/90 px-2.5 py-1 font-score text-base font-bold leading-none tabular-nums">
              <span className="text-white/90">{homeTeam.shortName}</span>
              <span className="text-gold-400">
                {homeScore} × {awayScore}
              </span>
              <span className="text-white/90">{awayTeam.shortName}</span>
            </div>
            {status === 'live' && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-card px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                Ao vivo
              </span>
            )}
            <span className="hidden truncate text-xs font-semibold text-white/75 md:inline">
              {match.roundLabel} · {match.venue}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleExportPdf()}
              aria-label="Baixar súmula em PDF"
              title="Baixar súmula preenchida em PDF (A4)"
              className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-gold-500/50 bg-gold-500/15 px-2.5 text-xs font-extrabold text-gold-400 hover:bg-gold-500 hover:text-pitch-950 disabled:opacity-60 cursor-pointer sm:px-3"
            >
              {exportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              <span>{exportingPdf ? 'Gerando...' : 'Baixar PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar súmula"
              className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* SCROLLABLE BODY — Scoreboard + Status + Penalties scroll cleanly with the roster */}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-3.5 py-3.5 sm:px-6 sm:py-4">
          {/* SCOREBOARD & MATCH CONTROL CARD */}
          <section
            aria-labelledby="scoresheet-modal-title"
            className="stadium-surface mb-4 overflow-hidden rounded-2xl border border-pitch-800/80 p-3.5 text-white shadow-sm sm:p-5"
          >
            {/* Match Metadata */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <h2
                id="scoresheet-modal-title"
                className="font-display text-sm font-bold text-white sm:text-base"
              >
                {match.roundLabel}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-medium text-white/75 sm:text-xs">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  {formatMatchDayLabel(match.scheduledDate)}
                  {match.scheduledTime ? ` · ${match.scheduledTime}` : ''}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-gold-400" />
                  {match.venue}
                </span>
              </div>
            </div>

            {/* Match Status Toggle */}
            <div className="mt-3 flex justify-center">
              <div
                role="group"
                aria-label="Status da partida"
                className="inline-grid w-full max-w-lg grid-cols-2 gap-1 rounded-xl border border-white/10 bg-pitch-900/90 p-1 sm:grid-cols-4"
              >
                {statusOptions.map((opt) => {
                  const active = status === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStatus(opt.value)}
                      className={`ui-press inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-bold cursor-pointer ${
                        active
                          ? opt.value === 'live'
                            ? 'bg-red-card text-white shadow-xs'
                            : opt.value === 'postponed'
                              ? 'bg-orange-500 text-white shadow-xs'
                              : opt.value === 'finished'
                                ? 'bg-qual-600 text-white shadow-xs'
                                : 'bg-gold-500 text-pitch-950 shadow-xs'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {opt.value === 'live' && active && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white animate-pulse" />
                      )}
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Symmetric Live Scoreboard */}
            <div className="mt-3.5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-2xl border border-white/10 bg-pitch-900/75 px-3 py-3.5 sm:gap-5 sm:px-6 sm:py-4">
              {/* Home Team */}
              <div className="flex min-w-0 flex-col items-center gap-2">
                <TeamBadge team={homeTeam} size="md" />
                <span
                  title={homeTeam.name}
                  className="line-clamp-2 min-h-[2rem] text-center font-display text-xs font-bold leading-snug text-white sm:text-sm"
                >
                  {homeTeam.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setHomeScore((s) => Math.max(0, s - 1))}
                    aria-label={`Diminuir placar de ${homeTeam.name}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15 active:scale-[0.95] cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setHomeScore((s) => s + 1)
                      if (status === 'scheduled') setStatus('live')
                    }}
                    aria-label={`Aumentar placar de ${homeTeam.name}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-500/15 text-gold-400 hover:bg-gold-500/25 active:scale-[0.95] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Score Digits */}
              <div className="flex shrink-0 flex-col items-center px-1 sm:px-3">
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="font-score text-5xl font-extrabold leading-none tabular-nums text-white sm:text-6xl">
                    {homeScore}
                  </span>
                  <span className="font-score text-2xl font-bold text-gold-400/80 sm:text-3xl">
                    ×
                  </span>
                  <span className="font-score text-5xl font-extrabold leading-none tabular-nums text-white sm:text-6xl">
                    {awayScore}
                  </span>
                </div>
                <span className="mt-1.5 text-[10px] font-bold uppercase tracking-widest text-white/50">
                  Placar
                </span>
              </div>

              {/* Away Team */}
              <div className="flex min-w-0 flex-col items-center gap-2">
                <TeamBadge team={awayTeam} size="md" />
                <span
                  title={awayTeam.name}
                  className="line-clamp-2 min-h-[2rem] text-center font-display text-xs font-bold leading-snug text-white sm:text-sm"
                >
                  {awayTeam.name}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAwayScore((s) => Math.max(0, s - 1))}
                    aria-label={`Diminuir placar de ${awayTeam.name}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/15 active:scale-[0.95] cursor-pointer"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAwayScore((s) => s + 1)
                      if (status === 'scheduled') setStatus('live')
                    }}
                    aria-label={`Aumentar placar de ${awayTeam.name}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-500/40 bg-gold-500/15 text-gold-400 hover:bg-gold-500/25 active:scale-[0.95] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Knockout Penalties — Opt-in compact toggle when tied, centered broadcast panel when open */}
            {needsPenalties && (
              <div className="mt-3">
                {!showPenalties ? (
                  <button
                    type="button"
                    onClick={() => setShowPenalties(true)}
                    className="ui-press flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-gold-500/45 bg-gold-500/10 px-3 text-xs font-bold text-gold-400 hover:bg-gold-500/15 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Empate no mata-mata — informar pênaltis
                  </button>
                ) : (
                  <div className="rounded-xl border border-gold-500/40 bg-pitch-950/90 px-3.5 py-3 text-center">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-6" aria-hidden="true" />
                      <span className="font-display text-[11px] font-extrabold uppercase tracking-widest text-gold-400">
                        Disputa de Pênaltis
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHomePenalties('')
                          setAwayPenalties('')
                          setShowPenalties(false)
                        }}
                        aria-label="Ocultar pênaltis"
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-white/55 hover:bg-white/10 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-center gap-2.5 sm:gap-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-score text-sm font-bold tracking-wide text-white/80">
                          {homeTeam.shortName}
                        </span>
                        <label className="sr-only" htmlFor="home-penalties-input">
                          Pênaltis {homeTeam.shortName}
                        </label>
                        <input
                          id="home-penalties-input"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={50}
                          value={homePenalties}
                          onChange={(e) => setHomePenalties(e.target.value)}
                          placeholder="0"
                          className="h-11 w-16 rounded-xl border border-white/25 bg-pitch-900 text-center font-score text-2xl font-extrabold tabular-nums text-white placeholder:text-white/40 focus:border-gold-500 focus:ring-1 focus:ring-gold-500 focus:outline-none"
                        />
                      </div>

                      <span className="font-score text-xl font-bold text-gold-400">×</span>

                      <div className="flex items-center gap-2">
                        <label className="sr-only" htmlFor="away-penalties-input">
                          Pênaltis {awayTeam.shortName}
                        </label>
                        <input
                          id="away-penalties-input"
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={50}
                          value={awayPenalties}
                          onChange={(e) => setAwayPenalties(e.target.value)}
                          placeholder="0"
                          className="h-11 w-16 rounded-xl border border-white/25 bg-pitch-900 text-center font-score text-2xl font-extrabold tabular-nums text-white placeholder:text-white/40 focus:border-gold-500 focus:ring-1 focus:ring-gold-500 focus:outline-none"
                        />
                        <span className="font-score text-sm font-bold tracking-wide text-white/80">
                          {awayTeam.shortName}
                        </span>
                      </div>
                    </div>

                    <p className="mt-2 text-xs font-medium text-white/75">
                      {penaltyWinnerTeam ? (
                        <>
                          Avança no chaveamento:{' '}
                          <strong className="font-bold text-gold-400">
                            {penaltyWinnerTeam.name}
                          </strong>
                        </>
                      ) : (
                        'Digite o placar dos pênaltis para avançar o vencedor automaticamente.'
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Sticky Mobile Team Switch + Minute Input */}
          <div className="sticky top-0 z-20 -mx-3.5 mb-3.5 border-b border-border/80 bg-surface/95 px-3.5 py-2 backdrop-blur-sm sm:static sm:mx-0 sm:border-b-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {/* Mobile 2-button Segmented Team Switch */}
              <div
                role="tablist"
                aria-label="Selecionar equipe"
                className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-subtle p-1 lg:hidden"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === 'home'}
                  onClick={() => setMobileSide('home')}
                  className={`ui-press flex min-h-[42px] min-w-0 items-center justify-center gap-2 rounded-lg px-2.5 text-xs font-bold cursor-pointer ${
                    mobileSide === 'home'
                      ? 'bg-pitch-950 text-white shadow-xs dark:bg-gold-500 dark:text-pitch-950'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <TeamBadge team={homeTeam} size="xs" />
                  <span className="truncate">{homeTeam.shortName}</span>
                  {homeSuspendedCount > 0 && (
                    <span className="shrink-0 rounded-full bg-red-card px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {homeSuspendedCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={mobileSide === 'away'}
                  onClick={() => setMobileSide('away')}
                  className={`ui-press flex min-h-[42px] min-w-0 items-center justify-center gap-2 rounded-lg px-2.5 text-xs font-bold cursor-pointer ${
                    mobileSide === 'away'
                      ? 'bg-pitch-950 text-white shadow-xs dark:bg-gold-500 dark:text-pitch-950'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <TeamBadge team={awayTeam} size="xs" />
                  <span className="truncate">{awayTeam.shortName}</span>
                  {awaySuspendedCount > 0 && (
                    <span className="shrink-0 rounded-full bg-red-card px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                      {awaySuspendedCount}
                    </span>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 shadow-2xs">
                <Clock className="h-4 w-4 shrink-0 text-gold-800" />
                <label htmlFor="scoresheet-minute-input" className="shrink-0 text-xs font-bold text-ink">
                  Minuto (opc.)
                </label>
                <input
                  id="scoresheet-minute-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={150}
                  value={minuteInput}
                  onChange={(e) => setMinuteInput(e.target.value)}
                  placeholder="Ex: 34"
                  className="h-8 w-20 rounded-lg border border-border bg-surface px-2 text-center text-sm font-semibold tabular-nums text-ink placeholder:text-ink-soft focus:border-pitch-950 focus:bg-card focus:outline-none"
                />
                {minuteInput && (
                  <button
                    type="button"
                    onClick={() => setMinuteInput('')}
                    aria-label="Limpar minuto"
                    className="rounded p-1 text-ink-soft hover:text-ink cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                <span className="hidden text-[11px] text-ink-soft md:inline">
                  Aplica ao próximo toque e limpa sozinho
                </span>
              </div>
            </div>
          </div>

          {/* Team Rosters (2 columns on desktop, switched on mobile) */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className={mobileSide === 'home' ? 'block' : 'hidden lg:block'}>
              <TeamRosterPanel
                side="home"
                team={homeTeam}
                athletes={homeAthletes}
                recentlyAddedIds={recentlyAddedIds}
                disciplineMap={disciplineMap}
                matchTallyByAthlete={matchTallyByAthlete}
                searchQuery={homeSearch}
                onSearchChange={setHomeSearch}
                onRecordEvent={handleRecordEvent}
                onQuickRegisterAthlete={handleQuickRegisterAthlete}
              />
            </div>

            <div className={mobileSide === 'away' ? 'block' : 'hidden lg:block'}>
              <TeamRosterPanel
                side="away"
                team={awayTeam}
                athletes={awayAthletes}
                recentlyAddedIds={recentlyAddedIds}
                disciplineMap={disciplineMap}
                matchTallyByAthlete={matchTallyByAthlete}
                searchQuery={awaySearch}
                onSearchChange={setAwaySearch}
                onRecordEvent={handleRecordEvent}
                onQuickRegisterAthlete={handleQuickRegisterAthlete}
              />
            </div>
          </div>

          {/* MATCH TIMELINE / EVENTS LOG */}
          <section className="mt-4 rounded-2xl border border-border bg-card shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-subtle/50 px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-ink">Lances da súmula</h3>
                <span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold tabular-nums text-ink-muted ring-1 ring-border">
                  {events.length}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums text-ink-muted">
                <span>{eventSummary.goals} gol(s)</span>
                <span>{eventSummary.yellows} CA</span>
                <span>{eventSummary.reds} CV</span>
              </div>
            </div>

            {events.length === 0 ? (
              <div className="px-4 py-6 text-center text-sm text-ink-soft">
                Nenhum lance registrado ainda. Toque em <strong>+ Gol</strong>, <strong>CA</strong> ou{' '}
                <strong>CV</strong> ao lado de um atleta para lançar na hora.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {events.map((ev) => {
                  const evTeam = teamMap.get(ev.teamId)
                  const typeLabel =
                    ev.type === 'goal'
                      ? 'Gol'
                      : ev.type === 'own_goal'
                        ? 'Gol contra'
                        : ev.type === 'yellow_card'
                          ? 'CA'
                          : 'CV'

                  const badgeClass =
                    ev.type === 'goal'
                      ? 'bg-pitch-100 text-pitch-800'
                      : ev.type === 'own_goal'
                        ? 'bg-subtle text-ink'
                        : ev.type === 'yellow_card'
                          ? 'bg-gold-100 text-gold-800'
                          : 'bg-red-100 text-red-800'

                  return (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-2.5 sm:px-4"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
                        <span className="w-9 shrink-0 text-center font-score text-sm font-bold tabular-nums text-ink-soft">
                          {ev.minute !== undefined ? `${ev.minute}'` : '—'}
                        </span>

                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${badgeClass}`}
                        >
                          {ev.type === 'yellow_card' && <CardGlyph color="yellow" />}
                          {ev.type === 'red_card' && <CardGlyph color="red" />}
                          {typeLabel}
                        </span>

                        {evTeam && <TeamBadge team={evTeam} size="xs" />}

                        <span className="truncate text-sm font-semibold text-ink">
                          {ev.athleteName}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveEvent(ev.id)}
                        aria-label={`Remover ${typeLabel} de ${ev.athleteName}`}
                        className="ui-press inline-flex min-h-[38px] min-w-[38px] shrink-0 items-center justify-center rounded-lg text-ink-soft hover:bg-red-100 hover:text-red-800 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
          {/* MATCH OBSERVATIONS (inside scroll body so mobile footer stays ultra-compact) */}
          <section className="mt-4 rounded-2xl border border-border bg-card p-3.5 shadow-2xs sm:p-4">
            <label
              htmlFor="scoresheet-notes-input"
              className="block text-xs font-bold text-ink"
            >
              Observações da súmula (opcional)
            </label>
            <input
              id="scoresheet-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Ocorrências, arbitragem ou relatório complementar..."
              className="mt-2 h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-950 focus:bg-card focus:outline-none"
            />
          </section>
        </div>

        {/* ULTRA-COMPACT STICKY FOOTER ACTION BAR */}
        <footer className="shrink-0 border-t border-border bg-card px-3.5 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] shadow-[0_-6px_18px_-12px_rgba(10,11,13,0.18)] sm:px-6 sm:py-3">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="ui-press hidden min-h-[44px] whitespace-nowrap rounded-xl border border-border bg-card px-4 text-sm font-bold text-ink-muted hover:bg-subtle sm:inline-flex sm:items-center sm:justify-center cursor-pointer"
            >
              Fechar
            </button>

            <button
              type="button"
              onClick={() =>
                handleSave(status === 'finished' ? 'live' : status)
              }
              className="ui-press inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-gold-500 bg-gold-100 px-3 text-xs font-extrabold text-gold-800 hover:bg-gold-500 hover:text-pitch-950 sm:px-4 sm:text-sm cursor-pointer"
              title="Salva a situação atual da partida sem encerrar"
            >
              <Save className="h-4 w-4 shrink-0" />
              <span>
                {status === 'postponed'
                  ? 'Salvar adiado'
                  : status === 'scheduled'
                    ? 'Salvar agendado'
                    : 'Salvar ao vivo'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleSave('finished')}
              className="ui-press inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-pitch-950 px-3 text-xs font-extrabold text-gold-400 hover:bg-pitch-800 sm:px-4 sm:text-sm cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Encerrar jogo</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
