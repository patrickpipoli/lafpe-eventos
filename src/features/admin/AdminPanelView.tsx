import { useMemo, useState, type FormEvent } from 'react'
import {
  CalendarDays,
  Check,
  Cloud,
  CloudOff,
  Download,
  Layers,
  LogOut,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { buildTeamMap } from '../../utils/tournamentEngine'
import { ChampionshipBuilderModal } from './ChampionshipBuilderModal'
import { MatchScheduleManager } from './MatchScheduleManager'
import { RosterManager } from './RosterManager'

interface AdminPanelViewProps {
  onOpenScoresheet: (matchId: string) => void
}

type AdminTab = 'overview' | 'rosters' | 'matches'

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
    updateGroupConfig,
    addGroupToChampionship,
    addTeamToGroup,
    syncActiveToFirestore,
    resetDemoData,
    notify,
  } = useChampionship()
  const { user, authoritySource, signOut } = useAuth()

  const { championship, teams, athletes, matches } = activeDataset

  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [builderOpen, setBuilderOpen] = useState(false)

  // Firestore & Reset UI states
  const [isSyncing, setIsSyncing] = useState(false)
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

  return (
    <div className="space-y-5">
      {/* Admin Header */}
      <header className="rounded-2xl border border-border bg-pitch-900 p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gold-500">
              Painel da Organização • LAFPE
            </p>
            <h1 className="mt-1 text-xl font-bold leading-tight sm:text-2xl">
              {championship.name}
            </h1>
            <p className="mt-1 text-xs text-pitch-100/80">
              {championship.city} • Temporada {championship.season} • {championship.organizer}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {user && (
              <div className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-pitch-800/80 px-3 text-xs text-pitch-100">
                <ShieldCheck className="h-4 w-4 shrink-0 text-gold-500" />
                <div className="min-w-0 leading-tight">
                  <span className="block max-w-[180px] truncate font-semibold text-white">
                    {user.email}
                  </span>
                  <span className="block text-[10px] text-pitch-100/75">
                    {authoritySource === 'custom_claim'
                      ? 'Autorizado via claim admin'
                      : 'Autorizado via admins/{uid}'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="ui-press ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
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
              className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gold-500 px-4 text-sm font-bold text-pitch-950 hover:brightness-105"
            >
              <Plus className="h-4 w-4" />
              Novo campeonato
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-pitch-800/70 px-3.5 py-2.5">
            <span className="block text-[11px] text-pitch-100/75">Grupos</span>
            <span className="font-score text-2xl font-bold leading-tight tabular-nums">
              {championship.groups.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-800/70 px-3.5 py-2.5">
            <span className="block text-[11px] text-pitch-100/75">Equipes</span>
            <span className="font-score text-2xl font-bold leading-tight tabular-nums">
              {teams.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-800/70 px-3.5 py-2.5">
            <span className="block text-[11px] text-pitch-100/75">Inscritos</span>
            <span className="font-score text-2xl font-bold leading-tight tabular-nums">
              {athletes.length}
            </span>
          </div>
          <div className="rounded-xl border border-white/10 bg-pitch-800/70 px-3.5 py-2.5">
            <span className="block text-[11px] text-pitch-100/75">Jogos (encerrados)</span>
            <span className="font-score text-2xl font-bold leading-tight tabular-nums">
              {matches.length}{' '}
              <span className="text-sm font-semibold text-pitch-100/75">
                ({finishedMatchesCount})
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Sub-navigation Tabs */}
      <nav
        aria-label="Seções do painel administrativo"
        className="flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2"
      >
        {(
          [
            { id: 'overview', label: 'Visão Geral & Grupos', icon: Layers },
            { id: 'rosters', label: 'Atletas & Elencos', icon: Users },
            { id: 'matches', label: 'Jogos & Mata-Mata', icon: CalendarDays },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`ui-press inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-bold sm:flex-none sm:text-sm ${
                active
                  ? 'bg-pitch-900 text-white shadow-xs'
                  : 'bg-transparent text-ink-muted hover:bg-surface hover:text-ink'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-gold-500' : 'text-ink-soft'}`} />
              <span>{label}</span>
            </button>
          )
        })}
      </nav>

      {/* Tab 1: Visão Geral & Grupos */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {/* Firebase / Firestore Connection Card */}
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex items-start gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                    isFirestoreActive
                      ? 'bg-pitch-100 text-pitch-800'
                      : 'bg-gold-100 text-gold-800'
                  }`}
                >
                  {isFirestoreActive ? (
                    <Cloud className="h-5 w-5" />
                  ) : (
                    <CloudOff className="h-5 w-5" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-ink">
                      Armazenamento e conexão Firebase / Firestore
                    </h2>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isFirestoreActive
                          ? 'bg-pitch-100 text-pitch-800'
                          : 'bg-gold-100 text-gold-800'
                      }`}
                    >
                      {isFirestoreActive
                        ? `Conectado • ${connection.projectId}`
                        : 'Modo local offline (Boletim 16)'}
                    </span>
                  </div>

                  {isFirestoreActive ? (
                    <p className="mt-1 text-xs text-ink-muted">
                      Projeto Firestore ativo:{' '}
                      <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                        {connection.projectId}
                      </code>{' '}
                      • Última sincronização: {formatSyncTimestamp(connection.lastSyncAt)}.
                    </p>
                  ) : (
                    <div className="mt-1.5 space-y-1.5 text-xs text-ink-muted">
                      <p>
                        Os dados estão sendo salvos no navegador ({' '}
                        <code className="rounded bg-surface px-1 py-0.5 font-mono text-[11px] text-ink">
                          localStorage
                        </code>{' '}
                        ) com a base oficial do Boletim 16.
                      </p>
                      <p>
                        Para gravar em nuvem no Firebase Firestore, configure no arquivo{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          .env
                        </code>{' '}
                        as variáveis:{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_API_KEY
                        </code>
                        ,{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_AUTH_DOMAIN
                        </code>
                        ,{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_PROJECT_ID
                        </code>
                        ,{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_STORAGE_BUCKET
                        </code>
                        ,{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_MESSAGING_SENDER_ID
                        </code>{' '}
                        e{' '}
                        <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-[11px] text-ink">
                          VITE_FIREBASE_APP_ID
                        </code>
                        .
                      </p>
                    </div>
                  )}

                  {connection.lastError && (
                    <p className="mt-2 rounded-lg border border-red-card/30 bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
                      Último aviso de sincronização: {connection.lastError}
                    </p>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                <button
                  type="button"
                  onClick={handleSyncFirestore}
                  disabled={isSyncing}
                  className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                  {isSyncing ? 'Sincronizando...' : 'Sincronizar com Firestore'}
                </button>

                <button
                  type="button"
                  onClick={handleExportJson}
                  className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-surface px-4 text-xs font-bold text-ink hover:border-pitch-700 hover:text-pitch-800"
                >
                  <Download className="h-4 w-4" />
                  Exportar JSON
                </button>

                {confirmReset ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData()
                        setConfirmReset(false)
                      }}
                      className="ui-press min-h-[44px] rounded-xl bg-red-card px-3.5 text-xs font-bold text-white hover:bg-red-800"
                    >
                      Confirmar restauração
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="ui-press min-h-[44px] rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-border bg-surface px-4 text-xs font-bold text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Restaurar carga oficial do Boletim 16
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Grupos e Classificação */}
          <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-ink">Grupos e Classificação</h2>
                <p className="text-xs text-ink-muted">
                  Ajuste quantas equipes avançam em cada grupo, adicione novas equipes ou crie novos
                  grupos livremente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBuilderOpen(true)}
                className="ui-press inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-pitch-700 bg-pitch-50 px-4 text-xs font-bold text-pitch-800 hover:bg-pitch-100"
              >
                <Trophy className="h-4 w-4" />
                + Novo campeonato
              </button>
            </div>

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
                    className="flex flex-col justify-between rounded-xl border border-border bg-surface/60 p-4"
                  >
                    <div>
                      {/* Group title & rename */}
                      <div className="flex items-center justify-between gap-2">
                        {isRenaming ? (
                          <div className="flex flex-1 items-center gap-2">
                            <input
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              aria-label="Novo nome do grupo"
                              className="h-11 flex-1 rounded-lg border border-border bg-card px-3 text-sm font-bold text-ink focus:border-pitch-700 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveRenameGroup(group.id)}
                              className="ui-press flex h-11 w-11 items-center justify-center rounded-lg bg-pitch-900 text-white hover:bg-pitch-800"
                              aria-label="Salvar nome do grupo"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingGroupId(null)}
                              className="ui-press flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:bg-subtle"
                              aria-label="Cancelar"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div>
                              <h3 className="text-base font-bold text-ink">{group.name}</h3>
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
                              className="ui-press flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-pitch-700 hover:text-pitch-800"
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
                              className="ui-press flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-pitch-700 disabled:opacity-40"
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
                              className="ui-press flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:border-pitch-700 disabled:opacity-40"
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
                              <span
                                key={team.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-ink"
                              >
                                <TeamBadge team={team} size="xs" />
                                <span className="max-w-[160px] truncate">{team.name}</span>
                              </span>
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
                        className="ui-press inline-flex h-11 shrink-0 items-center gap-1.5 rounded-lg bg-pitch-900 px-3.5 text-xs font-bold text-white hover:bg-pitch-800"
                      >
                        <Plus className="h-4 w-4" />
                        Equipe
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
                  className="ui-press inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800"
                >
                  <Plus className="h-4 w-4" />
                  Criar grupo
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {/* Tab 2: Atletas & Elencos */}
      {activeTab === 'rosters' && <RosterManager />}

      {/* Tab 3: Jogos & Mata-Mata */}
      {activeTab === 'matches' && <MatchScheduleManager onOpenScoresheet={onOpenScoresheet} />}

      {/* New Championship Builder Modal */}
      <ChampionshipBuilderModal open={builderOpen} onClose={() => setBuilderOpen(false)} />
    </div>
  )
}
