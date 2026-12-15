import { useMemo, useState, type FormEvent } from 'react'
import {
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import type { Athlete, MemberRole, RegistrationSource, Team } from '../../types/domain'
import {
  buildTeamMap,
  computeDiscipline,
  computeTopScorers,
} from '../../utils/tournamentEngine'
import { TeamEditModal } from './TeamEditModal'

type RosterFilter = 'all' | 'athlete' | 'staff' | 'suspended'

const SOURCE_LABELS: Record<RegistrationSource, string> = {
  boletim_16: 'Boletim 16',
  official_roster: 'Ficha oficial',
  pre_tournament: 'Pré-campeonato',
  mid_tournament: 'Inscrito em andamento',
  match_scoresheet: 'Inscrito na súmula',
}

const SOURCE_BADGE_CLASSES: Record<RegistrationSource, string> = {
  boletim_16: 'bg-subtle text-ink-muted',
  official_roster: 'bg-subtle text-ink-muted',
  pre_tournament: 'bg-pitch-50 text-pitch-800 border border-pitch-100',
  mid_tournament: 'bg-gold-100 text-gold-800',
  match_scoresheet: 'bg-pitch-100 text-pitch-900',
}

const STAFF_TITLE_OPTIONS = [
  'Técnico',
  'Auxiliar Técnico',
  'Preparador Físico',
  'Preparador de Goleiros',
  'Massagista',
  'Dirigente',
  'Comissão Técnica',
] as const

export function RosterManager() {
  const {
    activeDataset,
    addAthlete,
    updateAthlete,
    removeAthlete,
    addTeamToGroup,
    updateGroupConfig,
    notify,
  } = useChampionship()

  const { championship, teams, athletes } = activeDataset

  const [selectedTeamId, setSelectedTeamId] = useState<string>(teams[0]?.id ?? 'all')
  const [searchQuery, setSearchQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState<RosterFilter>('all')

  // Quick-add form state
  const [addTargetTeamId, setAddTargetTeamId] = useState<string>(teams[0]?.id ?? '')
  const [newName, setNewName] = useState('')
  const [newShirt, setNewShirt] = useState('')
  const [newPosition, setNewPosition] = useState('')
  const [newRole, setNewRole] = useState<MemberRole>('athlete')
  const [newStaffTitle, setNewStaffTitle] = useState<string>('Técnico')

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editShirt, setEditShirt] = useState('')
  const [editPosition, setEditPosition] = useState('')
  const [editRole, setEditRole] = useState<MemberRole>('athlete')
  const [editStaffTitle, setEditStaffTitle] = useState<string>('Técnico')

  // Inline delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [editingTeamModal, setEditingTeamModal] = useState<Team | null>(null)

  // Group rules & new team panel
  const [showGroupTools, setShowGroupTools] = useState(false)
  const [newTeamGroupId, setNewTeamGroupId] = useState<string>(championship.groups[0]?.id ?? '')
  const [newTeamName, setNewTeamName] = useState('')
  const [newTeamShort, setNewTeamShort] = useState('')
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null)
  const [groupDraftName, setGroupDraftName] = useState('')
  const [groupDraftQualifiers, setGroupDraftQualifiers] = useState(1)

  const teamMap = useMemo(() => buildTeamMap(teams), [teams])

  const effectiveSelectedTeamId = useMemo(() => {
    if (selectedTeamId === 'all') return 'all'
    if (teams.some((t) => t.id === selectedTeamId)) return selectedTeamId
    return teams[0]?.id ?? 'all'
  }, [selectedTeamId, teams])

  const effectiveAddTeamId = useMemo(() => {
    if (effectiveSelectedTeamId !== 'all') return effectiveSelectedTeamId
    if (teams.some((t) => t.id === addTargetTeamId)) return addTargetTeamId
    return teams[0]?.id ?? ''
  }, [effectiveSelectedTeamId, addTargetTeamId, teams])

  const effectiveNewTeamGroupId = useMemo(() => {
    if (championship.groups.some((g) => g.id === newTeamGroupId)) return newTeamGroupId
    return championship.groups[0]?.id ?? ''
  }, [championship.groups, newTeamGroupId])

  const goalsByAthlete = useMemo(() => {
    const { scorers } = computeTopScorers(activeDataset)
    return new Map(scorers.map((row) => [row.athlete.id, row.goals]))
  }, [activeDataset])

  const disciplineByAthlete = useMemo(() => {
    const rows = computeDiscipline(activeDataset)
    return new Map(rows.map((row) => [row.athlete.id, row]))
  }, [activeDataset])

  const athleteCountByTeam = useMemo(() => {
    const counts = new Map<string, number>()
    for (const a of athletes) {
      counts.set(a.teamId, (counts.get(a.teamId) ?? 0) + 1)
    }
    return counts
  }, [athletes])

  const teamScopedAthletes = useMemo(() => {
    if (effectiveSelectedTeamId === 'all') return athletes
    return athletes.filter((a) => a.teamId === effectiveSelectedTeamId)
  }, [athletes, effectiveSelectedTeamId])

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return teamScopedAthletes
      .filter((ath) => {
        if (roleFilter === 'athlete' && ath.role !== 'athlete') return false
        if (roleFilter === 'staff' && ath.role !== 'staff') return false
        if (roleFilter === 'suspended') {
          const disc = disciplineByAthlete.get(ath.id)
          if (!disc?.isSuspended) return false
        }
        if (q) {
          const teamName = teamMap.get(ath.teamId)?.name.toLowerCase() ?? ''
          const matchesName = ath.name.toLowerCase().includes(q)
          const matchesNumber = ath.shirtNumber !== undefined && String(ath.shirtNumber).includes(q)
          const matchesPosition = (ath.position ?? '').toLowerCase().includes(q)
          const matchesStaffTitle = (ath.staffTitle ?? '').toLowerCase().includes(q)
          const matchesTeam = teamName.includes(q)
          if (!matchesName && !matchesNumber && !matchesPosition && !matchesStaffTitle && !matchesTeam)
            return false
        }
        return true
      })
      .sort((a, b) => {
        if (a.role !== b.role) return a.role === 'athlete' ? -1 : 1
        return a.name.localeCompare(b.name, 'pt-BR')
      })
  }, [teamScopedAthletes, roleFilter, searchQuery, disciplineByAthlete, teamMap])

  const teamFilterOptions = useMemo<Array<FilterChipOption<string>>>(() => {
    return [
      {
        value: 'all',
        label: 'Todas as equipes',
        count: athletes.length,
        icon: <Users className="h-3.5 w-3.5 shrink-0" />,
      },
      ...teams.map((team) => ({
        value: team.id,
        label: team.name,
        count: athleteCountByTeam.get(team.id) ?? 0,
        icon: <TeamBadge team={team} size="xs" />,
      })),
    ]
  }, [athletes.length, teams, athleteCountByTeam])

  const roleFilterOptions = useMemo<Array<FilterChipOption<RosterFilter>>>(() => {
    let athleteCount = 0
    let staffCount = 0
    let suspendedCount = 0
    for (const a of teamScopedAthletes) {
      if (a.role === 'staff') staffCount += 1
      else athleteCount += 1
      if (disciplineByAthlete.get(a.id)?.isSuspended) suspendedCount += 1
    }
    return [
      { value: 'all', label: 'Todos', count: teamScopedAthletes.length },
      { value: 'athlete', label: 'Atletas', count: athleteCount },
      { value: 'staff', label: 'Comissão Técnica', count: staffCount },
      { value: 'suspended', label: 'Suspensos', count: suspendedCount },
    ]
  }, [teamScopedAthletes, disciplineByAthlete])

  const handleQuickAdd = (event: FormEvent) => {
    event.preventDefault()
    if (!newName.trim()) {
      notify('Informe o nome completo do atleta ou integrante.', 'error')
      return
    }
    if (!effectiveAddTeamId) {
      notify('Selecione uma equipe para realizar a inscrição.', 'error')
      return
    }

    const isStaff = newRole === 'staff'
    const parsedShirt = !isStaff && newShirt.trim() ? Number.parseInt(newShirt.trim(), 10) : undefined
    addAthlete({
      championshipId: championship.id,
      teamId: effectiveAddTeamId,
      name: newName.trim(),
      role: newRole,
      shirtNumber: parsedShirt !== undefined && !Number.isNaN(parsedShirt) ? parsedShirt : undefined,
      position: isStaff ? undefined : newPosition.trim() || undefined,
      staffTitle: isStaff ? newStaffTitle.trim() || 'Comissão Técnica' : undefined,
      registrationSource: 'mid_tournament',
    })

    setNewName('')
    setNewShirt('')
    setNewPosition('')
    setNewStaffTitle('Técnico')
    setNewRole('athlete')
  }

  const startEdit = (ath: Athlete) => {
    setEditingId(ath.id)
    setEditName(ath.name)
    setEditShirt(ath.shirtNumber !== undefined ? String(ath.shirtNumber) : '')
    setEditPosition(ath.position ?? '')
    setEditRole(ath.role)
    setEditStaffTitle(ath.staffTitle || 'Técnico')
    setConfirmDeleteId(null)
  }

  const saveEdit = (athleteId: string) => {
    if (!editName.trim()) {
      notify('O nome não pode ficar em branco.', 'error')
      return
    }
    const isStaff = editRole === 'staff'
    const parsedShirt = !isStaff && editShirt.trim() ? Number.parseInt(editShirt.trim(), 10) : undefined
    updateAthlete(championship.id, athleteId, {
      name: editName.trim(),
      shirtNumber: parsedShirt !== undefined && !Number.isNaN(parsedShirt) ? parsedShirt : undefined,
      position: isStaff ? undefined : editPosition.trim() || undefined,
      staffTitle: isStaff ? editStaffTitle.trim() || 'Comissão Técnica' : undefined,
      role: editRole,
    })
    setEditingId(null)
  }

  const handleAddTeam = (event: FormEvent) => {
    event.preventDefault()
    if (!newTeamName.trim() || !effectiveNewTeamGroupId) {
      notify('Informe o nome da equipe e o grupo de destino.', 'error')
      return
    }
    const created = addTeamToGroup(
      championship.id,
      effectiveNewTeamGroupId,
      newTeamName.trim(),
      newTeamShort.trim() || undefined,
    )
    setSelectedTeamId(created.id)
    setAddTargetTeamId(created.id)
    setNewTeamName('')
    setNewTeamShort('')
  }

  const startEditGroup = (groupId: string, name: string, qualifiersCount: number) => {
    setEditingGroupId(groupId)
    setGroupDraftName(name)
    setGroupDraftQualifiers(qualifiersCount)
  }

  const saveEditGroup = (groupId: string, teamCount: number) => {
    if (!groupDraftName.trim()) return
    const safeQualifiers = Math.max(1, Math.min(Math.max(1, teamCount), groupDraftQualifiers || 1))
    updateGroupConfig(championship.id, groupId, {
      name: groupDraftName.trim(),
      qualifiersCount: safeQualifiers,
      eliminatedCount: Math.max(0, teamCount - safeQualifiers),
    })
    setEditingGroupId(null)
  }

  const selectedTeamObj =
    effectiveSelectedTeamId !== 'all' ? teamMap.get(effectiveSelectedTeamId) : undefined

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Team Selector */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">Inscrição contínua de atletas e elencos</h2>
            <p className="text-xs text-ink-muted">
              Inscreva atletas ou membros da comissão técnica a qualquer momento do campeonato.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGroupTools((prev) => !prev)}
            className="ui-press inline-flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink hover:border-pitch-700 hover:text-pitch-800 sm:w-auto cursor-pointer"
          >
            <Settings2 className="h-4 w-4 shrink-0 text-pitch-700" />
            <span>Equipes e regras dos grupos</span>
            {showGroupTools ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>
        </div>

        {/* Collapsible: Add team to group + edit group rules */}
        {showGroupTools && (
          <div className="mt-4 space-y-4 rounded-xl border border-border bg-surface p-3.5 sm:p-4">
            <form onSubmit={handleAddTeam} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-12">
                <h3 className="text-xs font-bold uppercase tracking-wide text-pitch-800">
                  Adicionar nova equipe a um grupo existente
                </h3>
              </div>
              <label className="block min-w-0 sm:col-span-3">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Grupo</span>
                <div className="relative">
                  <select
                    value={effectiveNewTeamGroupId}
                    onChange={(e) => setNewTeamGroupId(e.target.value)}
                    className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-card pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:outline-none"
                  >
                    {championship.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name} ({g.teamIds.length} equipes)
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>
              <label className="block min-w-0 sm:col-span-5">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  Nome da equipe
                </span>
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Ex.: Atlântico F.C."
                  className="h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </label>
              <label className="block min-w-0 sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">Sigla</span>
                <input
                  type="text"
                  maxLength={4}
                  value={newTeamShort}
                  onChange={(e) => setNewTeamShort(e.target.value)}
                  placeholder="ATL"
                  className="h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm uppercase text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </label>
              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  className="ui-press inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-pitch-900 px-3 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  <span>Incluir equipe</span>
                </button>
              </div>
            </form>

            <div className="border-t border-border pt-4">
              <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wide text-pitch-800">
                Regras de classificação por grupo
              </h3>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {championship.groups.map((g) => {
                  const isEditing = editingGroupId === g.id
                  const eliminated = Math.max(0, g.teamIds.length - g.qualifiersCount)
                  return (
                    <div
                      key={g.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"
                    >
                      {isEditing ? (
                        <div className="flex w-full flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={groupDraftName}
                            onChange={(e) => setGroupDraftName(e.target.value)}
                            className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:outline-none"
                            aria-label="Nome do grupo"
                          />
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                            Classificam:
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, g.teamIds.length)}
                              value={groupDraftQualifiers}
                              onChange={(e) =>
                                setGroupDraftQualifiers(Number.parseInt(e.target.value, 10) || 1)
                              }
                              className="h-11 w-16 rounded-lg border border-border bg-surface px-2 text-center text-sm font-bold text-pitch-800 tabular-nums focus:border-pitch-700 focus:outline-none"
                            />
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => saveEditGroup(g.id, g.teamIds.length)}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-pitch-900 text-white hover:bg-pitch-800 cursor-pointer"
                              aria-label="Salvar regra do grupo"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingGroupId(null)}
                              className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:bg-subtle cursor-pointer"
                              aria-label="Cancelar edição do grupo"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-ink">{g.name}</p>
                            <p className="text-xs text-ink-muted tabular-nums">
                              {g.teamIds.length} equipes •{' '}
                              <span className="font-semibold text-pitch-800">
                                {g.qualifiersCount} classificam
                              </span>{' '}
                              • {eliminated} não classificam
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEditGroup(g.id, g.name, g.qualifiersCount)}
                            className="ui-press inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-pitch-700 hover:text-pitch-800 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Editar</span>
                          </button>
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* Single-row scrollable Team Filter Rail (360px+ & desktop) */}
        <div className="mt-4 border-t border-border pt-3.5">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ink-muted">
            Filtrar elenco por equipe
          </p>
          <FilterChipRail<string>
            options={teamFilterOptions}
            value={effectiveSelectedTeamId}
            onChange={(val) => {
              setSelectedTeamId(val)
              if (val !== 'all') setAddTargetTeamId(val)
            }}
            ariaLabel="Filtrar elenco por equipe"
            tone="pitch"
            bleedMobile={true}
          />
        </div>
      </section>

      {/* Inline Quick-Add Form */}
      <section className="overflow-hidden rounded-2xl border border-pitch-700/25 bg-pitch-50/70 p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {selectedTeamObj ? (
              <TeamBadge team={selectedTeamObj} size="md" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-pitch-900 text-white">
                <UserPlus className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-ink">
                Inscrição rápida{selectedTeamObj ? ` — ${selectedTeamObj.name}` : ''}
              </h3>
              <p className="text-[11px] text-ink-muted">
                O inscrito fica disponível na hora para a súmula digital e artilharia.
              </p>
            </div>
          </div>
          {selectedTeamObj && (
            <button
              type="button"
              onClick={() => setEditingTeamModal(selectedTeamObj)}
              className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-ink hover:border-pitch-700 cursor-pointer"
            >
              <Shield className="h-3.5 w-3.5 text-pitch-800 dark:text-gold-400" />
              <span>Editar escudo</span>
            </button>
          )}
        </div>

        <form onSubmit={handleQuickAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
          {effectiveSelectedTeamId === 'all' && (
            <label className="block min-w-0 sm:col-span-4 lg:col-span-3">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Equipe *</span>
              <div className="relative">
                <select
                  value={effectiveAddTeamId}
                  onChange={(e) => setAddTargetTeamId(e.target.value)}
                  className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-card pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>
          )}

          <label
            className={`block min-w-0 ${
              effectiveSelectedTeamId === 'all'
                ? 'sm:col-span-8 lg:col-span-3'
                : 'sm:col-span-6 lg:col-span-4'
            }`}
          >
            <span className="mb-1 block text-xs font-semibold text-ink-muted">Nome completo *</span>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex.: Lucas Henrique Silva"
              className="h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:contents">
            <label className="block min-w-0 sm:col-span-5 lg:col-span-2">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">Tipo</span>
              <div className="relative">
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as MemberRole)}
                  className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-card pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:outline-none"
                >
                  <option value="athlete">Atleta</option>
                  <option value="staff">Comissão Técnica</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>

            {newRole === 'staff' ? (
              <label className="block min-w-0 sm:col-span-7 lg:col-span-3">
                <span className="mb-1 block text-xs font-semibold text-ink-muted">
                  Cargo na comissão
                </span>
                <div className="relative">
                  <select
                    value={newStaffTitle}
                    onChange={(e) => setNewStaffTitle(e.target.value)}
                    className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-card pl-3 pr-9 text-sm text-ink focus:border-pitch-700 focus:outline-none"
                  >
                    {STAFF_TITLE_OPTIONS.map((title) => (
                      <option key={title} value={title}>
                        {title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>
            ) : (
              <>
                <label className="block min-w-0 sm:col-span-3 lg:col-span-1">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">Camisa</span>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={newShirt}
                    onChange={(e) => setNewShirt(e.target.value)}
                    placeholder="Nº"
                    className="h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2.5 text-sm tabular-nums text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                  />
                </label>

                <label className="block min-w-0 sm:col-span-4 lg:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">Posição</span>
                  <input
                    type="text"
                    value={newPosition}
                    onChange={(e) => setNewPosition(e.target.value)}
                    placeholder="Atacante, Goleiro..."
                    className="h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                  />
                </label>
              </>
            )}
          </div>

          <div
            className={`flex items-end ${
              effectiveSelectedTeamId === 'all'
                ? 'sm:col-span-12 lg:col-span-1'
                : 'sm:col-span-12 lg:col-span-3'
            }`}
          >
            <button
              type="submit"
              disabled={teams.length === 0}
              className="ui-press inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-pitch-900 px-4 text-sm font-bold text-white hover:bg-pitch-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{effectiveSelectedTeamId === 'all' ? 'Salvar' : 'Inscrever'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Search & Filter Bar */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, camisa, posição ou equipe..."
              className="h-11 w-full rounded-xl border border-border bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </div>

          <FilterChipRail<RosterFilter>
            options={roleFilterOptions}
            value={roleFilter}
            onChange={setRoleFilter}
            ariaLabel="Filtrar inscritos por função ou suspensão"
            tone="dark"
            bleedMobile={true}
          />
        </div>

        {/* Roster List */}
        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
            <span className="tabular-nums">
              Exibindo <strong className="text-ink">{filteredAthletes.length}</strong> registro
              {filteredAthletes.length !== 1 ? 's' : ''}
            </span>
          </div>

          {filteredAthletes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-surface px-4 py-10 text-center">
              <p className="text-sm font-semibold text-ink">
                Nenhum atleta ou membro encontrado para esse filtro.
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                Use o formulário acima para inscrever novos integrantes na equipe selecionada.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-border overflow-hidden rounded-xl border border-border">
              {filteredAthletes.map((ath) => {
                const team = teamMap.get(ath.teamId)
                const goals = goalsByAthlete.get(ath.id) ?? 0
                const disc = disciplineByAthlete.get(ath.id)
                const yellows = disc?.totalYellowCount ?? ath.baselineYellowCards.length
                const reds = disc?.totalRedCount ?? ath.baselineRedCards.length
                const isSuspended = disc?.isSuspended ?? false
                const isPending = disc?.isPendingSuspension ?? false
                const isEditing = editingId === ath.id
                const isConfirmingDelete = confirmDeleteId === ath.id

                return (
                  <div
                    key={ath.id}
                    className="flex flex-col gap-3 bg-card p-3.5 transition-colors hover:bg-surface/40 sm:p-4"
                  >
                    {isEditing ? (
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          aria-label="Nome completo"
                          className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none sm:col-span-4"
                        />
                        <div className="grid grid-cols-1 gap-2.5 sm:contents">
                          <div className="relative min-w-0 sm:col-span-2">
                            <select
                              value={editRole}
                              onChange={(e) => setEditRole(e.target.value as MemberRole)}
                              aria-label="Tipo"
                              className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-2.5 pr-8 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                            >
                              <option value="athlete">Atleta</option>
                              <option value="staff">Comissão Técnica</option>
                            </select>
                            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                          </div>
                          {editRole === 'staff' ? (
                            <div className="relative min-w-0 sm:col-span-4">
                              <select
                                value={
                                  STAFF_TITLE_OPTIONS.includes(
                                    editStaffTitle as (typeof STAFF_TITLE_OPTIONS)[number],
                                  )
                                    ? editStaffTitle
                                    : 'Comissão Técnica'
                                }
                                onChange={(e) => setEditStaffTitle(e.target.value)}
                                aria-label="Cargo na comissão técnica"
                                className="select-clean h-11 w-full min-w-0 truncate rounded-lg border border-border bg-surface pl-2.5 pr-8 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                              >
                                {STAFF_TITLE_OPTIONS.map((title) => (
                                  <option key={title} value={title}>
                                    {title}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                            </div>
                          ) : (
                            <>
                              <input
                                type="number"
                                min={1}
                                max={99}
                                value={editShirt}
                                onChange={(e) => setEditShirt(e.target.value)}
                                placeholder="Camisa"
                                aria-label="Número da camisa"
                                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-2.5 text-sm tabular-nums text-ink focus:border-pitch-700 focus:bg-card focus:outline-none sm:col-span-2"
                              />
                              <input
                                type="text"
                                value={editPosition}
                                onChange={(e) => setEditPosition(e.target.value)}
                                placeholder="Posição"
                                aria-label="Posição"
                                className="h-11 w-full min-w-0 rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none sm:col-span-2"
                              />
                            </>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-2 sm:col-span-2">
                          <button
                            type="button"
                            onClick={() => saveEdit(ath.id)}
                            className="ui-press flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-pitch-900 px-3 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
                            aria-label="Salvar alterações"
                          >
                            <Check className="h-4 w-4" />
                            <span className="sm:hidden">Salvar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="ui-press flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink-muted hover:bg-subtle cursor-pointer"
                            aria-label="Cancelar edição"
                          >
                            <X className="h-4 w-4" />
                            <span className="sm:hidden">Cancelar</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        {/* Left: Identity */}
                        <div className="flex min-w-0 flex-1 items-start gap-3">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-score text-base font-bold tabular-nums ${
                              ath.role === 'staff'
                                ? 'border-gold-500/40 bg-gold-100/70 text-gold-800 text-xs tracking-wide'
                                : 'border-border bg-surface text-pitch-900'
                            }`}
                          >
                            {ath.role === 'staff'
                              ? 'CT'
                              : ath.shirtNumber !== undefined
                                ? ath.shirtNumber
                                : '—'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="max-w-full truncate text-sm font-bold text-ink">
                                {ath.name}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                  ath.role === 'staff'
                                    ? 'bg-gold-100 text-gold-800'
                                    : 'bg-subtle text-ink-muted'
                                }`}
                              >
                                {ath.role === 'staff'
                                  ? `Comissão técnica${ath.staffTitle && ath.staffTitle !== 'Comissão Técnica' ? ` · ${ath.staffTitle}` : ''}`
                                  : 'Atleta'}
                              </span>
                              {ath.birthYear && (
                                <span className="text-xs text-ink-soft tabular-nums">
                                  ({ath.birthYear})
                                </span>
                              )}
                              {ath.position && (
                                <span className="text-xs text-ink-soft">• {ath.position}</span>
                              )}
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {effectiveSelectedTeamId === 'all' && team && (
                                <span className="inline-flex max-w-full items-center gap-1.5 text-xs font-semibold text-ink-muted">
                                  <TeamBadge team={team} size="xs" />
                                  <span className="truncate">{team.name}</span>
                                </span>
                              )}
                              <span
                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${SOURCE_BADGE_CLASSES[ath.registrationSource]}`}
                              >
                                {SOURCE_LABELS[ath.registrationSource]}
                              </span>
                              {ath.eligibilityNote && (
                                <span className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-ink-muted">
                                  {ath.eligibilityNote}
                                </span>
                              )}
                              {isSuspended && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                                  <ShieldAlert className="h-3 w-3" />
                                  Suspenso
                                </span>
                              )}
                              {!isSuspended && isPending && (
                                <span className="inline-flex items-center rounded-full bg-gold-100 px-2 py-0.5 text-[10px] font-bold text-gold-800">
                                  Pendurado ({disc?.activeYellowCount ?? 2} CA)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Right: Stats + Actions */}
                        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border/60 pt-2.5 lg:shrink-0 lg:justify-end lg:border-t-0 lg:pt-0">
                          <div className="flex items-center gap-1.5 text-xs tabular-nums">
                            {ath.role !== 'staff' && (
                              <span
                                className="inline-flex items-center gap-1 rounded-lg bg-pitch-50 px-2.5 py-1 font-bold text-pitch-800"
                                title="Gols no campeonato"
                              >
                                {goals} gol{goals !== 1 ? 's' : ''}
                              </span>
                            )}
                            <span
                              className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 font-bold text-ink"
                              title="Cartões amarelos"
                            >
                              <span className="h-3 w-2 rounded-[2px] bg-amber-card" />
                              {yellows}
                            </span>
                            <span
                              className="inline-flex items-center gap-1 rounded-lg bg-surface px-2 py-1 font-bold text-ink"
                              title="Cartões vermelhos"
                            >
                              <span className="h-3 w-2 rounded-[2px] bg-red-card" />
                              {reds}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {isConfirmingDelete ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    removeAthlete(championship.id, ath.id)
                                    setConfirmDeleteId(null)
                                  }}
                                  className="ui-press min-h-[42px] rounded-lg bg-red-card px-3 text-xs font-bold text-white hover:bg-red-800 cursor-pointer"
                                >
                                  Confirmar remoção
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="ui-press min-h-[42px] rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:bg-subtle cursor-pointer"
                                >
                                  Cancelar
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEdit(ath)}
                                  className="ui-press flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-pitch-700 hover:text-pitch-800 cursor-pointer"
                                  aria-label={`Editar ${ath.name}`}
                                  title="Editar cadastro"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(ath.id)}
                                  className="ui-press flex h-[42px] w-[42px] items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800 cursor-pointer"
                                  aria-label={`Remover ${ath.name}`}
                                  title="Remover da lista"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <TeamEditModal team={editingTeamModal} onClose={() => setEditingTeamModal(null)} />
    </div>
  )
}
