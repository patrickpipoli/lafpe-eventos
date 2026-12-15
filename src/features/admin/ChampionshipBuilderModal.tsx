import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import type {
  ChampionshipBrandColors,
  CreateChampionshipInput,
  KnockoutStartStage,
} from '../../types/domain'
import { DEFAULT_BRAND_COLORS } from '../../utils/championshipTheme'
import { makeShortName } from '../../utils/tournamentEngine'
import { ChampionshipIdentityFields } from './ChampionshipIdentityFields'

interface ChampionshipBuilderModalProps {
  open: boolean
  onClose: () => void
}

interface DraftAthlete {
  key: string
  name: string
  shirtNumber: string
  position: string
}

interface DraftTeam {
  key: string
  name: string
  shortName: string
  athletesExpanded: boolean
  athletes: DraftAthlete[]
}

interface DraftGroup {
  key: string
  name: string
  qualifiersCount: number
  teams: DraftTeam[]
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

function createInitialGroups(): DraftGroup[] {
  return [
    {
      key: uid('grp'),
      name: 'Grupo A',
      qualifiersCount: 2,
      teams: [
        { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
        { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
      ],
    },
    {
      key: uid('grp'),
      name: 'Grupo B',
      qualifiersCount: 2,
      teams: [
        { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
        { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
      ],
    },
  ]
}

const GROUP_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function ChampionshipBuilderModal({ open, onClose }: ChampionshipBuilderModalProps) {
  const { createChampionship } = useChampionship()

  const [name, setName] = useState('')
  const [shortName, setShortName] = useState('')
  const [city, setCity] = useState('Peruíbe - SP')
  const [season, setSeason] = useState('2026')
  const [realization, setRealization] = useState('Prefeitura Municipal')
  const [organizer, setOrganizer] = useState('LAFPE – Eventos Esportivos')
  const [contactPhone, setContactPhone] = useState('(13) 99772-7919')
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [brandColors, setBrandColors] = useState<ChampionshipBrandColors>(DEFAULT_BRAND_COLORS)
  const [bestThirdPlaceQualifiers, setBestThirdPlaceQualifiers] = useState(0)
  const [knockoutStartStage, setKnockoutStartStage] = useState<KnockoutStartStage>('auto')
  const [groups, setGroups] = useState<DraftGroup[]>(() => createInitialGroups())
  const [error, setError] = useState<string | null>(null)

  useModalScrollLock(open, onClose)

  if (!open || typeof document === 'undefined') return null

  const resetForm = () => {
    setName('')
    setShortName('')
    setCity('Peruíbe - SP')
    setSeason('2026')
    setRealization('Prefeitura Municipal')
    setOrganizer('LAFPE – Eventos Esportivos')
    setContactPhone('(13) 99772-7919')
    setLogoUrl(null)
    setBrandColors(DEFAULT_BRAND_COLORS)
    setBestThirdPlaceQualifiers(0)
    setKnockoutStartStage('auto')
    setGroups(createInitialGroups())
    setError(null)
  }

  const handleClose = () => {
    setError(null)
    onClose()
  }

  const handleAddGroup = () => {
    const nextLetter = GROUP_LETTERS[groups.length] ?? String(groups.length + 1)
    setGroups((prev) => [
      ...prev,
      {
        key: uid('grp'),
        name: `Grupo ${nextLetter}`,
        qualifiersCount: 2,
        teams: [
          { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
          { key: uid('tm'), name: '', shortName: '', athletesExpanded: false, athletes: [] },
        ],
      },
    ])
  }

  const handleRemoveGroup = (groupKey: string) => {
    setGroups((prev) => prev.filter((g) => g.key !== groupKey))
  }

  const handleUpdateGroupName = (groupKey: string, value: string) => {
    setGroups((prev) => prev.map((g) => (g.key === groupKey ? { ...g, name: value } : g)))
  }

  const handleUpdateQualifiers = (groupKey: string, value: number) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.key !== groupKey) return g
        const max = Math.max(1, g.teams.length)
        const clamped = Math.max(1, Math.min(max, Number.isNaN(value) ? 1 : value))
        return { ...g, qualifiersCount: clamped }
      }),
    )
  }

  const handleAddTeam = (groupKey: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: [
                ...g.teams,
                {
                  key: uid('tm'),
                  name: '',
                  shortName: '',
                  athletesExpanded: false,
                  athletes: [],
                },
              ],
            }
          : g,
      ),
    )
  }

  const handleRemoveTeam = (groupKey: string, teamKey: string) => {
    setGroups((prev) =>
      prev.map((g) => {
        if (g.key !== groupKey) return g
        const nextTeams = g.teams.filter((t) => t.key !== teamKey)
        const maxQual = Math.max(1, nextTeams.length)
        return {
          ...g,
          teams: nextTeams,
          qualifiersCount: Math.min(g.qualifiersCount, maxQual),
        }
      }),
    )
  }

  const handleUpdateTeam = (
    groupKey: string,
    teamKey: string,
    field: 'name' | 'shortName',
    value: string,
  ) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: g.teams.map((t) => (t.key === teamKey ? { ...t, [field]: value } : t)),
            }
          : g,
      ),
    )
  }

  const handleToggleTeamAthletes = (groupKey: string, teamKey: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: g.teams.map((t) => {
                if (t.key !== teamKey) return t
                const nextExpanded = !t.athletesExpanded
                const nextAthletes =
                  nextExpanded && t.athletes.length === 0
                    ? [{ key: uid('ath'), name: '', shirtNumber: '', position: '' }]
                    : t.athletes
                return { ...t, athletesExpanded: nextExpanded, athletes: nextAthletes }
              }),
            }
          : g,
      ),
    )
  }

  const handleAddInitialAthlete = (groupKey: string, teamKey: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: g.teams.map((t) =>
                t.key === teamKey
                  ? {
                      ...t,
                      athletesExpanded: true,
                      athletes: [
                        ...t.athletes,
                        { key: uid('ath'), name: '', shirtNumber: '', position: '' },
                      ],
                    }
                  : t,
              ),
            }
          : g,
      ),
    )
  }

  const handleUpdateInitialAthlete = (
    groupKey: string,
    teamKey: string,
    athleteKey: string,
    field: 'name' | 'shirtNumber' | 'position',
    value: string,
  ) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: g.teams.map((t) =>
                t.key === teamKey
                  ? {
                      ...t,
                      athletes: t.athletes.map((a) =>
                        a.key === athleteKey ? { ...a, [field]: value } : a,
                      ),
                    }
                  : t,
              ),
            }
          : g,
      ),
    )
  }

  const handleRemoveInitialAthlete = (groupKey: string, teamKey: string, athleteKey: string) => {
    setGroups((prev) =>
      prev.map((g) =>
        g.key === groupKey
          ? {
              ...g,
              teams: g.teams.map((t) =>
                t.key === teamKey
                  ? { ...t, athletes: t.athletes.filter((a) => a.key !== athleteKey) }
                  : t,
              ),
            }
          : g,
      ),
    )
  }

  const totalTeams = groups.reduce((acc, g) => acc + g.teams.length, 0)
  const totalQualifiers = groups.reduce(
    (acc, g) => acc + Math.min(g.qualifiersCount, g.teams.length),
    0,
  )

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!name.trim()) {
      setError('Informe o nome completo do campeonato.')
      return
    }
    if (!city.trim()) {
      setError('Informe a cidade-sede do campeonato.')
      return
    }
    if (groups.length < 1) {
      setError('Adicione pelo menos 1 grupo para montar a competição.')
      return
    }

    for (let i = 0; i < groups.length; i++) {
      const grp = groups[i]
      if (!grp.name.trim()) {
        setError(`Informe o nome do grupo #${i + 1}.`)
        return
      }
      const validTeams = grp.teams.filter((t) => t.name.trim().length > 0)
      if (validTeams.length < 2) {
        setError(`O "${grp.name.trim()}" precisa ter pelo menos 2 equipes com nome preenchido.`)
        return
      }
      if (grp.qualifiersCount < 1 || grp.qualifiersCount > validTeams.length) {
        setError(
          `Em "${grp.name.trim()}", o número de classificados deve ficar entre 1 e ${validTeams.length}.`,
        )
        return
      }
    }

    const payload: CreateChampionshipInput = {
      name: name.trim(),
      shortName: shortName.trim() || name.trim(),
      city: city.trim(),
      season: season.trim() || '2026',
      realization: realization.trim() || 'Prefeitura Municipal',
      organizer: organizer.trim() || 'LAFPE – Eventos Esportivos',
      contactPhone: contactPhone.trim() || '(13) 99772-7919',
      ...(logoUrl ? { logoUrl } : {}),
      brandColors,
      bestThirdPlaceQualifiers: Math.max(0, Math.min(groups.length, bestThirdPlaceQualifiers)),
      knockoutStartStage,
      groups: groups.map((grp) => {
        const filledTeams = grp.teams.filter((t) => t.name.trim().length > 0)
        return {
          name: grp.name.trim(),
          qualifiersCount: Math.max(1, Math.min(grp.qualifiersCount, filledTeams.length)),
          teams: filledTeams.map((t) => {
            const parsedAthletes = t.athletes
              .filter((a) => a.name.trim().length > 0)
              .map((a) => {
                const parsedNumber = a.shirtNumber.trim()
                  ? Number.parseInt(a.shirtNumber.trim(), 10)
                  : undefined
                return {
                  name: a.name.trim(),
                  shirtNumber:
                    parsedNumber !== undefined && !Number.isNaN(parsedNumber)
                      ? parsedNumber
                      : undefined,
                  position: a.position.trim() || undefined,
                }
              })
            return {
              name: t.name.trim(),
              shortName: t.shortName.trim() || makeShortName(t.name),
              initialAthletes: parsedAthletes.length > 0 ? parsedAthletes : undefined,
            }
          }),
        }
      }),
    }

    createChampionship(payload)
    resetForm()
    onClose()
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/60 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="builder-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose()
      }}
    >
      <div className="ui-enter flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-2xl sm:max-h-[94vh] sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border bg-pitch-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-800 text-gold-500">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 id="builder-modal-title" className="text-base font-bold leading-tight sm:text-lg">
                Criar novo campeonato
              </h2>
              <p className="text-xs text-pitch-100/80">
                Defina os dados gerais, grupos, corte de classificação e equipes iniciais.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white hover:bg-white/10"
            aria-label="Fechar janela"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="scroll-thin min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] px-4 py-5 sm:px-6">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-card/30 bg-red-100 px-4 py-3 text-sm font-medium text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Section 1: Basic Info */}
            <section className="rounded-xl border border-border bg-card p-4 sm:p-5">
              <h3 className="mb-3.5 text-sm font-bold uppercase tracking-wide text-pitch-800">
                1. Dados do campeonato
              </h3>
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">
                    Nome oficial *
                  </span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex.: 2ª Copa Verão de Futebol Amador 2026"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">
                    Nome curto
                  </span>
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Ex.: Copa Verão 2026"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">Cidade *</span>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Peruíbe - SP"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">Temporada</span>
                  <input
                    type="text"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                    placeholder="2026"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">
                    Telefone de contato
                  </span>
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="(13) 99772-7919"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink tabular-nums placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block sm:col-span-1 lg:col-span-2">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">
                    Realização
                  </span>
                  <input
                    type="text"
                    value={realization}
                    onChange={(e) => setRealization(e.target.value)}
                    placeholder="Prefeitura Municipal"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-ink-muted">
                    Organização
                  </span>
                  <input
                    type="text"
                    value={organizer}
                    onChange={(e) => setOrganizer(e.target.value)}
                    placeholder="LAFPE – Eventos Esportivos"
                    className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
                  />
                </label>
              </div>
            </section>

            {/* Section 1B: Identidade Visual */}
            <section className="rounded-xl border border-border bg-card p-4">
              <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-pitch-800">
                Identidade visual (logo e 3 cores)
              </h3>
              <ChampionshipIdentityFields
                championshipName={name}
                logoUrl={logoUrl}
                colors={brandColors}
                onChangeLogo={setLogoUrl}
                onChangeColors={setBrandColors}
                compact
              />
            </section>

            {/* Section 2: Free Groups Builder */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-wide text-pitch-800">
                    2. Montagem livre de grupos e equipes
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Você também poderá inscrever novos atletas a qualquer momento durante o
                    campeonato ou na própria súmula.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddGroup}
                  className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-pitch-700 bg-pitch-50 px-4 text-xs font-bold text-pitch-800 hover:bg-pitch-100"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar grupo
                </button>
              </div>

              {/* Flexible Best Third-Placed Qualifiers Bar */}
              {(() => {
                const directTotal = groups.reduce((acc, g) => acc + Math.max(1, g.qualifiersCount), 0)
                const safeBestThird = Math.max(0, Math.min(groups.length, bestThirdPlaceQualifiers))
                const totalQual = directTotal + safeBestThird
                return (
                  <div className="space-y-3 rounded-xl border border-gold-500/40 bg-gold-100/50 p-3.5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold uppercase tracking-wide text-ink">
                          Vagas extras — Melhores 3º colocados (opcional)
                        </p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Classificados para o mata-mata:{' '}
                          <strong className="font-bold text-ink">
                            {directTotal} direto{directTotal !== 1 ? 's' : ''} + {safeBestThird} melhor
                            {safeBestThird !== 1 ? 'es' : ''} 3º = {totalQual} vaga
                            {totalQual !== 1 ? 's' : ''}
                          </strong>{' '}
                          {knockoutStartStage === 'quarter_final' ||
                          (knockoutStartStage === 'auto' && totalQual >= 8)
                            ? '(fecha Quartas de Final)'
                            : knockoutStartStage === 'semi_final' ||
                                (knockoutStartStage === 'auto' && totalQual >= 4)
                              ? '(fecha Semifinais)'
                              : ''}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setBestThirdPlaceQualifiers(Math.max(0, safeBestThird - 1))}
                          disabled={safeBestThird <= 0}
                          aria-label="Diminuir melhores terceiros"
                          className="ui-press flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-4 w-4" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={groups.length}
                          value={safeBestThird}
                          aria-label="Quantidade de melhores terceiros colocados"
                          onChange={(e) =>
                            setBestThirdPlaceQualifiers(
                              Math.max(0, Math.min(groups.length, Number.parseInt(e.target.value, 10) || 0)),
                            )
                          }
                          className="font-score h-10 w-14 rounded-lg border border-border bg-card text-center text-lg font-bold text-ink tabular-nums focus:border-pitch-700 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBestThirdPlaceQualifiers(Math.min(groups.length, safeBestThird + 1))
                          }
                          disabled={safeBestThird >= groups.length}
                          aria-label="Aumentar melhores terceiros"
                          className="ui-press flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-ink hover:border-pitch-700 disabled:opacity-40 cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 border-t border-gold-500/25 pt-3 sm:flex-row sm:items-center sm:justify-between">
                      <label htmlFor="builder-ko-start" className="text-xs font-bold text-ink">
                        Fase inicial do mata-mata
                      </label>
                      <select
                        id="builder-ko-start"
                        value={knockoutStartStage}
                        onChange={(e) => setKnockoutStartStage(e.target.value as KnockoutStartStage)}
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

              <div className="space-y-4">
                {groups.map((grp, groupIdx) => {
                  const teamsCount = grp.teams.length
                  const safeQual = Math.max(1, Math.min(grp.qualifiersCount, Math.max(1, teamsCount)))
                  const eliminatedCount = Math.max(0, teamsCount - safeQual)

                  return (
                    <div
                      key={grp.key}
                      className="rounded-xl border border-border bg-card p-4 shadow-2xs sm:p-5"
                    >
                      {/* Group Header */}
                      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
                          <label className="block sm:col-span-5">
                            <span className="mb-1 block text-xs font-semibold text-ink-muted">
                              Nome do grupo #{groupIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={grp.name}
                              onChange={(e) => handleUpdateGroupName(grp.key, e.target.value)}
                              placeholder="Ex.: Grupo A"
                              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                            />
                          </label>

                          <label className="block sm:col-span-3">
                            <span className="mb-1 block text-xs font-semibold text-ink-muted">
                              Classificam
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, teamsCount)}
                              value={grp.qualifiersCount}
                              onChange={(e) =>
                                handleUpdateQualifiers(
                                  grp.key,
                                  Number.parseInt(e.target.value, 10),
                                )
                              }
                              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-bold text-pitch-800 tabular-nums focus:border-pitch-700 focus:bg-card focus:outline-none"
                            />
                          </label>

                          <div className="sm:col-span-4">
                            <span className="mb-1 block text-xs font-semibold text-ink-muted">
                              Corte automático do grupo
                            </span>
                            <div className="flex h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs">
                              <span className="rounded-md bg-pitch-100 px-2 py-0.5 font-bold text-pitch-800 tabular-nums">
                                {safeQual} avança{safeQual > 1 ? 'm' : ''}
                              </span>
                              <span className="rounded-md bg-subtle px-2 py-0.5 font-semibold text-ink-muted tabular-nums">
                                {eliminatedCount} não classifica{eliminatedCount !== 1 ? 'm' : ''}
                              </span>
                            </div>
                          </div>
                        </div>

                        {groups.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveGroup(grp.key)}
                            className="ui-press inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-red-card/25 bg-red-100/60 px-3 text-xs font-semibold text-red-800 hover:bg-red-100"
                            title="Remover grupo"
                          >
                            <Trash2 className="h-4 w-4" />
                            Remover grupo
                          </button>
                        )}
                      </div>

                      {/* Teams inside group */}
                      <div className="mt-4 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
                            <Users className="h-3.5 w-3.5 text-pitch-700" />
                            Equipes do grupo ({teamsCount})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAddTeam(grp.key)}
                            className="ui-press inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-ink hover:border-pitch-700 hover:text-pitch-800"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Adicionar equipe
                          </button>
                        </div>

                        {grp.teams.map((team, teamIdx) => {
                          const filledAthletesCount = team.athletes.filter(
                            (a) => a.name.trim().length > 0,
                          ).length

                          return (
                            <div
                              key={team.key}
                              className="rounded-lg border border-border bg-surface/70 p-3"
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                                <span className="font-score text-sm font-bold text-ink-soft sm:w-6">
                                  {teamIdx + 1}.
                                </span>
                                <input
                                  type="text"
                                  value={team.name}
                                  onChange={(e) =>
                                    handleUpdateTeam(grp.key, team.key, 'name', e.target.value)
                                  }
                                  placeholder={`Nome da equipe ${teamIdx + 1} (ex.: E.C. Estrela)`}
                                  className="h-11 flex-1 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                                />
                                <input
                                  type="text"
                                  maxLength={4}
                                  value={team.shortName}
                                  onChange={(e) =>
                                    handleUpdateTeam(grp.key, team.key, 'shortName', e.target.value)
                                  }
                                  placeholder={
                                    team.name.trim() ? makeShortName(team.name) : 'Sigla'
                                  }
                                  aria-label="Sigla da equipe"
                                  className="h-11 w-full rounded-lg border border-border bg-card px-3 text-sm uppercase text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none sm:w-24"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleTeamAthletes(grp.key, team.key)}
                                    className="ui-press inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-ink-muted hover:border-pitch-700 hover:text-pitch-800 sm:flex-none"
                                  >
                                    <UserPlus className="h-3.5 w-3.5" />
                                    Atletas
                                    {filledAthletesCount > 0 && (
                                      <span className="rounded-full bg-pitch-100 px-1.5 py-0.5 text-[10px] font-bold text-pitch-800 tabular-nums">
                                        {filledAthletesCount}
                                      </span>
                                    )}
                                    {team.athletesExpanded ? (
                                      <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                      <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                  </button>

                                  {grp.teams.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTeam(grp.key, team.key)}
                                      className="ui-press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800"
                                      aria-label="Remover equipe"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Optional Initial Athletes */}
                              {team.athletesExpanded && (
                                <div className="mt-3 space-y-2 border-t border-border pt-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-[11px] text-ink-muted">
                                      Elenco inicial opcional — atletas extras podem entrar depois
                                      pela aba Elencos ou na súmula.
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => handleAddInitialAthlete(grp.key, team.key)}
                                      className="ui-press inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-pitch-700/30 bg-pitch-50 px-3 text-xs font-semibold text-pitch-800 hover:bg-pitch-100"
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                      Mais um atleta
                                    </button>
                                  </div>

                                  {team.athletes.map((ath) => (
                                    <div
                                      key={ath.key}
                                      className="grid grid-cols-1 gap-2 sm:grid-cols-12"
                                    >
                                      <input
                                        type="text"
                                        value={ath.name}
                                        onChange={(e) =>
                                          handleUpdateInitialAthlete(
                                            grp.key,
                                            team.key,
                                            ath.key,
                                            'name',
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Nome completo do atleta"
                                        className="h-11 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none sm:col-span-6"
                                      />
                                      <input
                                        type="number"
                                        min={1}
                                        max={99}
                                        value={ath.shirtNumber}
                                        onChange={(e) =>
                                          handleUpdateInitialAthlete(
                                            grp.key,
                                            team.key,
                                            ath.key,
                                            'shirtNumber',
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Camisa"
                                        className="h-11 rounded-lg border border-border bg-card px-3 text-sm tabular-nums text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none sm:col-span-2"
                                      />
                                      <input
                                        type="text"
                                        value={ath.position}
                                        onChange={(e) =>
                                          handleUpdateInitialAthlete(
                                            grp.key,
                                            team.key,
                                            ath.key,
                                            'position',
                                            e.target.value,
                                          )
                                        }
                                        placeholder="Posição (opcional)"
                                        className="h-11 rounded-lg border border-border bg-card px-3 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none sm:col-span-3"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleRemoveInitialAthlete(grp.key, team.key, ath.key)
                                        }
                                        className="ui-press flex h-11 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800 sm:col-span-1"
                                        aria-label="Remover atleta inicial"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-3 border-t border-border bg-card px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:py-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted tabular-nums">
              <span className="rounded-md bg-subtle px-2.5 py-1 font-semibold text-ink">
                {groups.length} grupo{groups.length !== 1 ? 's' : ''}
              </span>
              <span className="rounded-md bg-subtle px-2.5 py-1 font-semibold text-ink">
                {totalTeams} equipe{totalTeams !== 1 ? 's' : ''}
              </span>
              <span className="rounded-md bg-pitch-100 px-2.5 py-1 font-semibold text-pitch-800">
                {totalQualifiers} classificado{totalQualifiers !== 1 ? 's' : ''} previstos
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleClose}
                className="ui-press min-h-[44px] rounded-xl border border-border bg-surface px-4 text-sm font-semibold text-ink hover:bg-subtle"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="ui-press inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-pitch-900 px-5 text-sm font-bold text-white hover:bg-pitch-800"
              >
                <Trophy className="h-4 w-4 text-gold-500" />
                Criar campeonato
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  )
}
