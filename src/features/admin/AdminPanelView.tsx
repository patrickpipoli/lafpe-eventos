import { useMemo, useState, type FormEvent } from 'react'
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Download,
  FileSpreadsheet,
  Layers,
  LogOut,
  Minus,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { BOLETIM_16_CHAMPIONSHIP_ID } from '../../data/boletim16'
import { isCajatiChampionship } from '../../data/cajatiCinquentao2026'
import type { ChampionshipBrandColors, KnockoutStartStage, Team } from '../../types/domain'
import {
  resolveChampionshipColors,
  resolveChampionshipLogo,
} from '../../utils/championshipTheme'
import { buildTeamMap } from '../../utils/tournamentEngine'
import { ChampionshipBuilderModal } from './ChampionshipBuilderModal'
import { ChampionshipIdentityFields } from './ChampionshipIdentityFields'
import { MatchScheduleManager } from './MatchScheduleManager'
import { RegulationEditor } from './RegulationEditor'
import { RosterManager } from './RosterManager'
import { TeamEditModal } from './TeamEditModal'

interface AdminPanelViewProps {
  onOpenScoresheet: (matchId: string) => void
}

type AdminTab = 'overview' | 'rosters' | 'matches' | 'regulation'

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return 'Ainda não sincronizado nesta sessão'
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export function AdminPanelView({ onOpenScoresheet }: AdminPanelViewProps) {
  const {
    activeDataset,
    connection,
    updateChampionshipIdentity,
    updateChampionshipRules,
    updateGroupConfig,
    addGroupToChampionship,
    addTeamToGroup,
    syncActiveToFirestore,
    mergeOfficialDataIntoActive,
    resetDemoData,
    notify,
  } = useChampionship()
  const { user, authoritySource, signOut } = useAuth()

  const { championship, teams, athletes, matches } = activeDataset

  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [builderOpen, setBuilderOpen] = useState(false)
  const [editingTeam, setEditingTeam] = useState<Team | null>(null)

  // Championship Visual Identity Editor state
  const [showIdentityEditor, setShowIdentityEditor] = useState(false)
  const [identityLogoDraft, setIdentityLogoDraft] = useState<string | null>(
    () => championship.logoUrl ?? null,
  )
  const [identityColorsDraft, setIdentityColorsDraft] = useState<ChampionshipBrandColors>(
    () => resolveChampionshipColors(championship),
  )

  const handleToggleIdentityEditor = () => {
    setShowIdentityEditor((prev) => {
      if (!prev) {
        setIdentityLogoDraft(championship.logoUrl ?? null)
        setIdentityColorsDraft(resolveChampionshipColors(championship))
      }
      return !prev
    })
  }

  // Maintenance drawer (collapsed by default so main Admin screen stays clean)
  const [showAdvancedTools, setShowAdvancedTools] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [isMergingOfficial, setIsMergingOfficial] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  // Add new group inline form
  const [newGroupName, setNewGroupName] = useState('')
  const [newGroupQualifiers, setNewGroupQualifiers] = useState(2)

  // Rename group inline
  const [renamingGroupId, setRenamingGroupId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  // Add team per group inline state (keyed by groupId)
  const [teamDraftByGroup, setTeamDraftByGroup] = useState<Record<string, string>>({})

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])

  const finishedMatchesCount = useMemo(
    () => matches.filter((m) => m.status === 'finished').length,
    [matches],
  )

  const handleSyncFirestore = async () => {
    setIsSyncing(true)
    try {
      await syncActiveToFirestore()
    } finally {
      setIsSyncing(false)
    }
  }

  const handleMergeOfficial = async () => {
    setIsMergingOfficial(true)
    try {
      await mergeOfficialDataIntoActive()
    } finally {
      setIsMergingOfficial(false)
    }
  }

  const handleExportJson = () => {
    const slug = championship.shortName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const filename = `lafpe-${slug || championship.id}.json`
    const blob = new Blob([JSON.stringify(activeDataset, null, 2)], {
      type: 'application/json;charset=utf-8',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify(`Arquivo ${filename} exportado com sucesso.`)
  }

  const handleCreateGroup = (event: FormEvent) => {
    event.preventDefault()
    if (!newGroupName.trim()) {
      notify('Informe o nome do novo grupo.', 'error')
      return
    }
    addGroupToChampionship(championship.id, newGroupName.trim(), Math.max(1, newGroupQualifiers))
    setNewGroupName('')
    setNewGroupQualifiers(2)
  }

  const handleAdjustQualifiers = (groupId: string, nextValue: number, teamsCount: number) => {
    const max = Math.max(1, teamsCount)
    const clamped = Math.max(1, Math.min(max, Number.isNaN(nextValue) ? 1 : nextValue))
    updateGroupConfig(championship.id, groupId, {
      qualifiersCount: clamped,
      eliminatedCount: Math.max(0, teamsCount - clamped),
    })
  }

  const handleSaveRenameGroup = (groupId: string) => {
    if (!renameDraft.trim()) return
    updateGroupConfig(championship.id, groupId, { name: renameDraft.trim() })
    setRenamingGroupId(null)
  }

  const handleAddTeamInGroup = (event: FormEvent, groupId: string) => {
    event.preventDefault()
    const rawName = (teamDraftByGroup[groupId] ?? '').trim()
    if (!rawName) {
      notify('Digite o nome da equipe para adicionar ao grupo.', 'error')
      return
    }
    addTeamToGroup(championship.id, groupId, rawName)
    setTeamDraftByGroup((prev) => ({ ...prev, [groupId]: '' }))
  }

  const isFirestoreActive = connection.configured && connection.mode === 'firestore'

  const adminTabOptions = useMemo<Array<FilterChipOption<AdminTab>>>(
    () => [
      {
        value: 'overview',
        label: 'Visão Geral & Grupos',
        count: championship.groups.length,
        icon: <Layers className="h-3.5 w-3.5 shrink-0" />,
      },
      {
        value: 'rosters',
        label: 'Atletas & Elencos',
        count: athletes.length,
        icon: <Users className="h-3.5 w-3.5 shrink-0" />,
      },
      {
        value: 'matches',
        label: 'Jogos & Mata-Mata',
        count: matches.length,
        icon: <CalendarDays className="h-3.5 w-3.5 shrink-0" />,
      },
      {
        value: 'regulation',
        label: 'Regulamento',
        count: championship.regulation?.articles.length ?? 0,
        icon: <BookOpen className="h-3.5 w-3.5 shrink-0" />,
      },
    ],
    [
      championship.groups.length,
      athletes.length,
      matches.length,
      championship.regulation?.articles.length,
    ],
  )

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Admin Header */}
      <header className="stadium-surface overflow-hidden rounded-2xl border border-pitch-800/80 p-4 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-400">
              Painel da Organização • LAFPE
            </p>
            <h1 className="mt-1 text-xl font-bold leading-tight text-white sm:text-2xl">
              {championship.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-pitch-100/80">
              <span>
                {championship.city} • Temporada {championship.season}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isFirestoreActive
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-white/10 text-gold-400'
                }`}
              >
                {isFirestoreActive ? (
                  <Cloud className="h-3 w-3" />
                ) : (
                  <CloudOff className="h-3 w-3" />
                )}
                {isFirestoreActive ? 'Nuvem ativa' : 'Modo local'}
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center">
            {user && (
              <div className="flex min-h-[44px] w-full min-w-0 items-center justify-between gap-2.5 rounded-xl border border-white/15 bg-pitch-900/80 px-3 py-1.5 text-xs text-pitch-100 sm:w-auto">
                <div className="flex min-w-0 items-center gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-gold-400" />
                  <div className="min-w-0 leading-tight">
                    <span className="block truncate font-semibold text-white sm:max-w-[200px]">
                      {user.email}
                    </span>
                    <span className="block truncate text-[10px] text-pitch-100/75">
                      {authoritySource === 'custom_claim'
                        ? 'Autorizado via claim admin'
                        : 'Autorizado via admins/{uid}'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  title="Sair da sessão administrativa"
                  aria-label="Sair"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setBuilderOpen(true)}
              className="ui-press inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 text-sm font-bold text-pitch-950 hover:bg-gold-400 sm:w-auto cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Novo campeonato</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-pitch-900/70 px-3.5 py-2.5">
            <span className="block text-[11px] font-medium text-pitch-100/75">Grupos</span>
            <span className="font-score text-2xl font-bold leading-tight text-white tabular-nums">
              {championship.groups.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-900/70 px-3.5 py-2.5">
            <span className="block text-[11px] font-medium text-pitch-100/75">Equipes</span>
            <span className="font-score text-2xl font-bold leading-tight text-white tabular-nums">
              {teams.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-900/70 px-3.5 py-2.5">
            <span className="block text-[11px] font-medium text-pitch-100/75">Inscritos</span>
            <span className="font-score text-2xl font-bold leading-tight text-white tabular-nums">
              {athletes.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-900/70 px-3.5 py-2.5">
            <span className="block text-[11px] font-medium text-pitch-100/75">
              Jogos (encerrados)
            </span>
            <span className="font-score text-2xl font-bold leading-tight text-white tabular-nums">
              {matches.length}{' '}
              <span className="text-sm font-semibold text-pitch-100/75">
                ({finishedMatchesCount})
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Sub-navigation Rail (zero wrapping on 360px+) */}
      <nav aria-label="Seções do painel administrativo">
        <FilterChipRail<AdminTab>
          options={adminTabOptions}
          value={activeTab}
          onChange={setActiveTab}
          ariaLabel="Seções do painel administrativo"
          tone="pitch"
          bleedMobile={true}
        />
      </nav>

      {/* Tab 1: Visão Geral & Grupos */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {connection.lastError && (
            <div className="rounded-xl border border-red-card/30 bg-red-100 px-4 py-3 text-xs font-medium text-red-800">
              Aviso de sincronização: {connection.lastError}
            </div>
          )}

          {/* Identidade Visual do Campeonato (Logo + 3 Cores) */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface p-1">
                  {resolveChampionshipLogo(championship) ? (
                    <img
                      src={resolveChampionshipLogo(championship) ?? ''}
                      alt={championship.shortName}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <Palette className="h-5 w-5 text-pitch-800 dark:text-gold-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-ink">
                    Identidade Visual do Campeonato
                  </h2>
                  <p className="text-xs text-ink-muted">
                    Defina o logo e as 3 cores principais aplicadas ao alternar para este campeonato.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden items-center -space-x-1 sm:flex">
                  {(() => {
                    const c = resolveChampionshipColors(championship)
                    return [c.primary, c.secondary, c.accent].map((hex, i) => (
                      <span
                        key={i}
                        className="h-5 w-5 rounded-full ring-2 ring-card"
                        style={{ backgroundColor: hex }}
                      />
                    ))
                  })()}
                </span>
                <button
                  type="button"
                  onClick={handleToggleIdentityEditor}
                  className="ui-press inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-pitch-700 cursor-pointer"
                >
                  <Palette className="h-4 w-4" />
                  <span>{showIdentityEditor ? 'Fechar' : 'Personalizar'}</span>
                  {showIdentityEditor ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {showIdentityEditor && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                <ChampionshipIdentityFields
                  championshipName={championship.name}
                  logoUrl={identityLogoDraft ?? resolveChampionshipLogo(championship)}
                  colors={identityColorsDraft}
                  onChangeLogo={setIdentityLogoDraft}
                  onChangeColors={setIdentityColorsDraft}
                />
                <div className="flex justify-end gap-2 border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIdentityLogoDraft(championship.logoUrl ?? null)
                      setIdentityColorsDraft(resolveChampionshipColors(championship))
                      setShowIdentityEditor(false)
                    }}
                    className="ui-press h-10 rounded-xl border border-border bg-surface px-4 text-xs font-bold text-ink hover:bg-subtle cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateChampionshipIdentity(championship.id, {
                        logoUrl: identityLogoDraft,
                        brandColors: identityColorsDraft,
                      })
                      setShowIdentityEditor(false)
                    }}
                    className="ui-press inline-flex h-10 items-center gap-1.5 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 dark:hover:bg-gold-400 cursor-pointer"
                  >
                    <Check className="h-4 w-4" />
                    <span>Salvar identidade</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Grupos e Classificação */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-ink">Grupos e Classificação</h2>
                <p className="text-xs text-ink-muted">
                  Ajuste quantas equipes avançam em cada grupo, adicione equipes ou crie novos
                  grupos.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuilderOpen(true)}
                className="ui-press inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-pitch-700 bg-pitch-50 px-4 text-xs font-bold text-pitch-800 hover:bg-pitch-100 sm:w-auto cursor-pointer"
              >
                <Trophy className="h-4 w-4 shrink-0" />
                <span>Novo campeonato</span>
              </button>
            </div>

            {/* Extra Spots: Best Third-Placed Qualifiers (flexible bracket completion) */}
            {(() => {
              const directTotal = championship.groups.reduce((acc, g) => acc + g.qualifiersCount, 0)
              const bestThirds = Math.max(0, championship.rules.bestThirdPlaceQualifiers ?? 0)
              const maxThirds = Math.max(0, championship.groups.length)
              const totalClassificados = directTotal + bestThirds
              const startStage = championship.rules.knockoutStartStage ?? 'auto'
              const phaseHint =
                startStage === 'quarter_final' || (startStage === 'auto' && totalClassificados >= 8)
                  ? 'Quartas de Final (8 vagas)'
                  : startStage === 'semi_final' || (startStage === 'auto' && totalClassificados >= 4)
                    ? 'Semifinais (4 vagas)'
                    : 'Final direta'

              return (
                <div className="mt-4 space-y-3 rounded-xl border border-gold-500/35 bg-gold-100/45 p-3.5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold uppercase tracking-wide text-ink">
                        Vagas extras — Melhores 3º colocados
                      </p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {directTotal} direto{directTotal !== 1 ? 's' : ''} + {bestThirds} melhor
                        {bestThirds !== 1 ? 'es' : ''} 3º ={' '}
                        <strong className="font-bold text-ink">
                          {totalClassificados} classificado{totalClassificados !== 1 ? 's' : ''}
                        </strong>{' '}
                        ({phaseHint})
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateChampionshipRules(championship.id, {
                            bestThirdPlaceQualifiers: Math.max(0, bestThirds - 1),
                          })
                        }
                        disabled={bestThirds <= 0}
                        className="ui-press flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                        aria-label="Diminuir vagas de melhores terceiros"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="font-score flex h-10 w-12 items-center justify-center rounded-lg border border-border bg-card text-xl font-bold text-ink tabular-nums">
                        {bestThirds}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateChampionshipRules(championship.id, {
                            bestThirdPlaceQualifiers: Math.min(maxThirds, bestThirds + 1),
                          })
                        }
                        disabled={bestThirds >= maxThirds}
                        className="ui-press flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                        aria-label="Aumentar vagas de melhores terceiros"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 border-t border-gold-500/25 pt-3 sm:flex-row sm:items-center sm:justify-between">
                    <label
                      htmlFor="admin-ko-start-stage"
                      className="text-xs font-bold text-ink"
                    >
                      Fase inicial do mata-mata
                    </label>
                    <select
                      id="admin-ko-start-stage"
                      value={startStage}
                      onChange={(e) =>
                        updateChampionshipRules(championship.id, {
                          knockoutStartStage: e.target.value as KnockoutStartStage,
                        })
                      }
                      className="select-clean h-10 rounded-lg border border-border bg-card px-3 text-xs font-bold text-ink focus:border-pitch-700 focus:outline-none sm:w-64"
                    >
                      <option value="auto">Automático (conforme nº de classificados)</option>
                      <option value="quarter_final">Quartas de Final (8 equipes)</option>
                      <option value="semi_final">Semifinais (4 equipes)</option>
                      <option value="final">Final direta (2 equipes)</option>
                    </select>
                  </div>
                </div>
              )
            })()}

            {/* Groups Grid */}
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {championship.groups.map((group) => {
                const groupTeams = group.teamIds
                  .map((id) => teamMap.get(id))
                  .filter((t): t is NonNullable<typeof t> => t !== undefined)
                const teamsCount = groupTeams.length
                const eliminatedCount = Math.max(0, teamsCount - group.qualifiersCount)
                const isRenaming = renamingGroupId === group.id

                return (
                  <div
                    key={group.id}
                    className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-surface/60 p-3.5 sm:p-4"
                  >
                    <div className="min-w-0">
                      {/* Group title & rename */}
                      <div className="flex items-center justify-between gap-2">
                        {isRenaming ? (
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              aria-label="Novo nome do grupo"
                              className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm font-bold text-ink focus:border-pitch-700 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameGroup(group.id)}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-pitch-900 text-white hover:bg-pitch-800 cursor-pointer"
                              aria-label="Salvar nome do grupo"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingGroupId(null)}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:bg-subtle cursor-pointer"
                              aria-label="Cancelar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-bold text-ink">
                                {group.name}
                              </h3>
                              <p className="text-xs text-ink-muted tabular-nums">
                                {teamsCount} equipe{teamsCount !== 1 ? 's' : ''} no grupo
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setRenamingGroupId(group.id)
                                setRenameDraft(group.name)
                              }}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-pitch-700 hover:text-pitch-800 cursor-pointer"
                              aria-label={`Renomear ${group.name}`}
                              title="Renomear grupo"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>

                      {/* Qualifiers / Eliminated rule control */}
                      <div className="mt-3 grid grid-cols-1 gap-2.5 rounded-xl border border-border bg-card p-3 sm:grid-cols-2">
                        <div>
                          <span className="block text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                            Classificam
                          </span>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAdjustQualifiers(
                                  group.id,
                                  group.qualifiersCount - 1,
                                  teamsCount,
                                )
                              }
                              disabled={group.qualifiersCount <= 1}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                              aria-label="Diminuir classificados"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, teamsCount)}
                              value={group.qualifiersCount}
                              onChange={(e) =>
                                handleAdjustQualifiers(
                                  group.id,
                                  Number.parseInt(e.target.value, 10),
                                  teamsCount,
                                )
                              }
                              aria-label={`Classificados de ${group.name}`}
                              className="font-score h-11 w-16 rounded-lg border border-border bg-surface text-center text-xl font-bold text-pitch-800 tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleAdjustQualifiers(
                                  group.id,
                                  group.qualifiersCount + 1,
                                  teamsCount,
                                )
                              }
                              disabled={group.qualifiersCount >= Math.max(1, teamsCount)}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                              aria-label="Aumentar classificados"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-col justify-between rounded-lg bg-surface px-3 py-2">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                            Não classificam
                          </span>
                          <div className="mt-1 flex items-baseline gap-2">
                            <span className="font-score text-2xl font-bold leading-none text-ink tabular-nums">
                              {eliminatedCount}
                            </span>
                            <span className="text-xs text-ink-muted">
                              equipe{eliminatedCount !== 1 ? 's' : ''} eliminada
                              {eliminatedCount !== 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Teams list in group */}
                      <div className="mt-3">
                        {groupTeams.length === 0 ? (
                          <p className="rounded-lg border border-dashed border-border bg-card px-3 py-3 text-center text-xs text-ink-soft">
                            Nenhuma equipe adicionada a este grupo ainda.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {groupTeams.map((team) => (
                              <button
                                key={team.id}
                                type="button"
                                onClick={() => setEditingTeam(team)}
                                title={`Editar escudo e dados de ${team.name}`}
                                className="ui-press group inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-pitch-700 cursor-pointer"
                              >
                                <TeamBadge team={team} size="xs" />
                                <span className="truncate">{team.name}</span>
                                <Pencil className="h-3 w-3 shrink-0 text-ink-soft opacity-70 group-hover:text-ink group-hover:opacity-100" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Inline add team to this group */}
                    <form
                      onSubmit={(e) => handleAddTeamInGroup(e, group.id)}
                      className="mt-4 flex gap-2 border-t border-border pt-3"
                    >
                      <input
                        type="text"
                        value={teamDraftByGroup[group.id] ?? ''}
                        onChange={(e) =>
                          setTeamDraftByGroup((prev) => ({
                            ...prev,
                            [group.id]: e.target.value,
                          }))
                        }
                        placeholder={`Adicionar equipe ao ${group.name}...`}
                        className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="ui-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-pitch-900 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Equipe</span>
                      </button>
                    </form>
                  </div>
                )
              })}
            </div>

            {/* Add new group form */}
            <form
              onSubmit={handleCreateGroup}
              className="mt-5 grid grid-cols-1 gap-3 rounded-xl border border-dashed border-pitch-700/35 bg-pitch-50/60 p-4 sm:grid-cols-12"
            >
              <div className="sm:col-span-12">
                <h3 className="text-xs font-bold uppercase tracking-wide text-pitch-800">
                  Adicionar novo grupo ao campeonato atual
                </h3>
              </div>
              <label className="block sm:col-span-6">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  Nome do grupo
                </span>
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Ex.: Grupo C"
                  className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </label>
              <label className="block sm:col-span-3">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  Quantos classificam
                </span>
                <input
                  type="number"
                  min={1}
                  max={32}
                  value={newGroupQualifiers}
                  onChange={(e) =>
                    setNewGroupQualifiers(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm font-bold text-pitch-800 tabular-nums focus:border-pitch-700 focus:outline-none"
                />
              </label>
              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  className="ui-press inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Criar grupo</span>
                </button>
              </div>
            </form>
          </section>

          {/* Discreet Collapsible Maintenance Drawer (keeps Admin UI clean for organizers) */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <button
              type="button"
              onClick={() => setShowAdvancedTools((prev) => !prev)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-ink-muted hover:bg-surface/60 hover:text-ink sm:px-5 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <SlidersHorizontal className="h-3.5 w-3.5 text-ink-soft" />
                <span>Opções avançadas (backup e manutenção)</span>
              </span>
              {showAdvancedTools ? (
                <ChevronUp className="h-4 w-4 shrink-0" />
              ) : (
                <ChevronDown className="h-4 w-4 shrink-0" />
              )}
            </button>

            {showAdvancedTools && (
              <div className="space-y-3 border-t border-border bg-surface/40 px-4 py-4 sm:px-5">
                <p className="text-xs text-ink-muted">
                  A sincronização com a nuvem acontece automaticamente a cada alteração salva.
                  Use os botões abaixo apenas para backup manual ou manutenção da base. Última
                  atualização:{' '}
                  <span className="font-semibold text-ink tabular-nums">
                    {formatSyncTimestamp(connection.lastSyncAt)}
                  </span>
                  .
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncFirestore}
                    disabled={isSyncing}
                    className="ui-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-pitch-950 px-3.5 text-xs font-bold text-gold-400 hover:bg-pitch-800 disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>{isSyncing ? 'Sincronizando...' : 'Forçar sincronização'}</span>
                  </button>

                  {(championship.id === BOLETIM_16_CHAMPIONSHIP_ID ||
                    isCajatiChampionship(championship)) && (
                    <button
                      type="button"
                      onClick={handleMergeOfficial}
                      disabled={isMergingOfficial}
                      className="ui-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-ink hover:border-gold-500 disabled:opacity-60 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-gold-800" />
                      <span>
                        {isMergingOfficial
                          ? 'Mesclando...'
                          : isCajatiChampionship(championship)
                            ? 'Mesclar elencos e Boletim 02 (Cajati)'
                            : 'Mesclar elencos oficiais (PDFs)'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="ui-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-ink hover:border-gold-500 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Exportar backup JSON</span>
                  </button>

                  {confirmReset ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          resetDemoData()
                          setConfirmReset(false)
                        }}
                        className="ui-press min-h-[40px] rounded-xl bg-red-card px-3 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                      >
                        Confirmar restauração
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="ui-press min-h-[40px] rounded-xl border border-border bg-card px-3 text-xs font-semibold text-ink hover:bg-subtle cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="ui-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Restaurar base local</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 2: Atletas & Elencos */}
      {activeTab === 'rosters' && <RosterManager />}

      {/* Tab 3: Jogos & Mata-Mata */}
      {activeTab === 'matches' && (
        <MatchScheduleManager key={championship.id} onOpenScoresheet={onOpenScoresheet} />
      )}

      {/* Tab 4: Regulamento */}
      {activeTab === 'regulation' && <RegulationEditor key={championship.id} />}

      {/* New Championship Builder Modal */}
      <ChampionshipBuilderModal open={builderOpen} onClose={() => setBuilderOpen(false)} />

      {/* Team Shield & Info Edit Modal */}
      <TeamEditModal team={editingTeam} onClose={() => setEditingTeam(null)} />
    </div>
  )
}
