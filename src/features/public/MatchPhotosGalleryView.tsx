import { useMemo, useRef, useState } from 'react'
import {
  Calendar,
  Camera,
  ChevronDown,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import type { ChampionshipDataset, Match, Team } from '../../types/domain'
import { processMatchPhotoFile } from '../../utils/imageUpload'
import { formatMatchDayLabel } from '../../utils/tournamentEngine'

interface MatchPhotosGalleryViewProps {
  dataset: ChampionshipDataset
  teamMap: Map<string, Team>
  onOpenMatchPhotos: (matchId: string) => void
}

function getRoundGroupLabel(match: Match): string {
  if (match.stage === 'quarter_final') return 'Quartas de Final'
  if (match.stage === 'semi_final') return 'Semifinal'
  if (match.stage === 'third_place') return '3º Lugar'
  if (match.stage === 'final') return 'Final'
  const raw = match.roundLabel.trim()
  const roundMatch = /(\d+ª\s*Rodada|Rodada\s*\d+|Grupo\s+[A-Z0-9]+)/i.exec(raw)
  if (roundMatch) return roundMatch[1]
  const beforeDash = raw.split(/[—–-]/)[0]?.trim()
  return beforeDash || '1ª Fase'
}

export function MatchPhotosGalleryView({
  dataset,
  teamMap,
  onOpenMatchPhotos,
}: MatchPhotosGalleryViewProps) {
  const { isAdmin } = useAuth()
  const { addMatchPhoto, removeMatchPhoto, notify } = useChampionship()
  const [selectedRound, setSelectedRound] = useState<string>('all')
  const [showUploadBox, setShowUploadBox] = useState(false)
  const [targetMatchId, setTargetMatchId] = useState<string>(dataset.matches[0]?.id ?? '')
  const [urlDraft, setUrlDraft] = useState('')
  const [captionDraft, setCaptionDraft] = useState('')
  const [creditDraft, setCreditDraft] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const matchesWithPhotos = useMemo(
    () => dataset.matches.filter((m) => (m.photos?.length ?? 0) > 0),
    [dataset.matches],
  )

  const totalPhotosCount = useMemo(
    () => matchesWithPhotos.reduce((acc, m) => acc + (m.photos?.length ?? 0), 0),
    [matchesWithPhotos],
  )

  const roundOptions = useMemo<Array<FilterChipOption<string>>>(() => {
    const countsByRound = new Map<string, number>()
    for (const m of dataset.matches) {
      const label = getRoundGroupLabel(m)
      countsByRound.set(label, (countsByRound.get(label) ?? 0) + (m.photos?.length ?? 0))
    }

    const opts: Array<FilterChipOption<string>> = [
      { value: 'all', label: 'Todas as rodadas', count: totalPhotosCount },
    ]
    for (const [label, count] of countsByRound.entries()) {
      opts.push({ value: label, label, count })
    }
    return opts
  }, [dataset.matches, totalPhotosCount])

  const effectiveSelectedRound = useMemo(() => {
    if (selectedRound === 'all') return 'all'
    if (roundOptions.some((o) => o.value === selectedRound)) return selectedRound
    return 'all'
  }, [roundOptions, selectedRound])

  const effectiveTargetMatchId = useMemo(() => {
    if (dataset.matches.some((m) => m.id === targetMatchId)) return targetMatchId
    return dataset.matches[0]?.id ?? ''
  }, [dataset.matches, targetMatchId])

  const visibleMatchesWithPhotos = useMemo(() => {
    return matchesWithPhotos.filter(
      (m) => effectiveSelectedRound === 'all' || getRoundGroupLabel(m) === effectiveSelectedRound,
    )
  }, [matchesWithPhotos, effectiveSelectedRound])

  const formatMatchOptionLabel = (m: Match) => {
    const home = m.homeTeamId ? teamMap.get(m.homeTeamId)?.shortName : m.homePlaceholder ?? 'A definir'
    const away = m.awayTeamId ? teamMap.get(m.awayTeamId)?.shortName : m.awayPlaceholder ?? 'A definir'
    const datePart = m.scheduledDate ? ` • ${formatMatchDayLabel(m.scheduledDate)}` : ''
    return `${getRoundGroupLabel(m)} — ${home} × ${away}${datePart}`
  }

  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0 || !effectiveTargetMatchId) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const compressed = await processMatchPhotoFile(file)
        const created = addMatchPhoto(dataset.championship.id, effectiveTargetMatchId, {
          url: compressed,
          caption: captionDraft.trim() || undefined,
          credit: creditDraft.trim() || undefined,
        })
        if (!created) break
      }
      setCaptionDraft('')
      setShowUploadBox(false)
    } catch (err: unknown) {
      notify(
        err instanceof Error ? err.message : 'Não foi possível processar a imagem.',
        'error',
      )
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!effectiveTargetMatchId) return
    const clean = urlDraft.trim()
    if (!/^https?:\/\/.+/i.test(clean)) {
      notify('Informe um link válido começando com https://', 'error')
      return
    }
    const created = addMatchPhoto(dataset.championship.id, effectiveTargetMatchId, {
      url: clean,
      caption: captionDraft.trim() || undefined,
      credit: creditDraft.trim() || undefined,
    })
    if (created) {
      setUrlDraft('')
      setCaptionDraft('')
      setShowUploadBox(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & Round Filter */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 shrink-0 text-gold-800" />
              <h2 className="text-lg font-extrabold text-ink">Galeria de Fotos por Partida</h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Registros oficiais organizados por jogo e filtráveis por rodada ou fase.
            </p>
          </div>

          {isAdmin && dataset.matches.length > 0 && (
            <button
              type="button"
              onClick={() => setShowUploadBox((prev) => !prev)}
              className="ui-press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-pitch-950 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {showUploadBox ? 'Fechar envio' : 'Publicar fotos'}
            </button>
          )}
        </div>

        {/* Admin Quick Upload Form */}
        {isAdmin && showUploadBox && (
          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-ink-muted">
                Partida vinculada
              </span>
              <div className="relative">
                <select
                  value={effectiveTargetMatchId}
                  onChange={(e) => setTargetMatchId(e.target.value)}
                  className="select-clean h-10 w-full truncate rounded-xl border border-border bg-card pr-9 pl-3 text-xs font-bold text-ink focus:border-pitch-700 focus:outline-none"
                >
                  {dataset.matches.map((m) => (
                    <option key={m.id} value={m.id}>
                      {formatMatchOptionLabel(m)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-soft" />
              </div>
            </label>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={captionDraft}
                onChange={(e) => setCaptionDraft(e.target.value)}
                placeholder="Legenda opcional (ex.: Cobrança de falta)"
                className="h-10 rounded-xl border border-border bg-card px-3 text-xs text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
              />
              <input
                type="text"
                value={creditDraft}
                onChange={(e) => setCreditDraft(e.target.value)}
                placeholder="Crédito / fotógrafo (opc.)"
                className="h-10 rounded-xl border border-border bg-card px-3 text-xs text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => void handleFileUpload(e.target.files)}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="ui-press inline-flex h-10 items-center gap-1.5 rounded-xl border border-gold-500/60 bg-gold-100 px-3.5 text-xs font-extrabold text-gold-800 hover:bg-gold-500 hover:text-pitch-950 disabled:opacity-60 cursor-pointer"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploading ? 'Processando...' : 'Enviar do aparelho'}
              </button>
              <span className="text-[11px] text-ink-soft">
                ou informe um link direto da foto:
              </span>
            </div>

            <form onSubmit={handleUrlSubmit} className="flex gap-2">
              <div className="relative flex-1">
                <Link2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-ink-soft" />
                <input
                  type="url"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  placeholder="https://..."
                  className="h-10 w-full rounded-xl border border-border bg-card pl-8.5 pr-3 text-xs text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="ui-press inline-flex h-10 shrink-0 items-center rounded-xl bg-pitch-900 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 cursor-pointer"
              >
                Salvar link
              </button>
            </form>
          </div>
        )}

        {/* Round Filter Chips */}
        <div className="mt-4">
          <FilterChipRail<string>
            options={roundOptions}
            value={effectiveSelectedRound}
            onChange={setSelectedRound}
            ariaLabel="Filtrar fotos por rodada ou fase"
            tone="dark"
            bleedMobile
          />
        </div>
      </section>

      {/* Match-grouped Photo Albums */}
      {visibleMatchesWithPhotos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-12 text-center shadow-xs">
          <Camera className="mx-auto h-9 w-9 text-ink-soft" />
          <h3 className="mt-3 text-base font-bold text-ink">
            {effectiveSelectedRound === 'all'
              ? 'Nenhuma foto publicada neste campeonato ainda'
              : `Nenhuma foto publicada em "${effectiveSelectedRound}"`}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
            {isAdmin
              ? 'Use o botão "Publicar fotos" acima ou abra qualquer card de jogo para vincular fotos oficiais à partida.'
              : 'As fotos oficiais de cada rodada aparecem organizadas por partida assim que publicadas pela LAFPE.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleMatchesWithPhotos.map((match) => {
            const home = match.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
            const away = match.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
            const photos = match.photos ?? []
            const hasScore = match.homeScore !== null && match.awayScore !== null

            return (
              <section
                key={match.id}
                className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface/60 px-4 py-3 sm:px-5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
                      <span className="rounded-md bg-gold-100 px-2 py-0.5 font-extrabold text-gold-800">
                        {getRoundGroupLabel(match)}
                      </span>
                      <span className="truncate">{match.roundLabel}</span>
                      {match.scheduledDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3 text-gold-800" />
                          {formatMatchDayLabel(match.scheduledDate)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-ink">
                      {home && <TeamBadge team={home} size="xs" />}
                      <span className="truncate">{home?.name ?? match.homePlaceholder ?? 'A definir'}</span>
                      <span className="font-score text-base text-gold-800 tabular-nums">
                        {hasScore ? `${match.homeScore} × ${match.awayScore}` : '×'}
                      </span>
                      <span className="truncate">{away?.name ?? match.awayPlaceholder ?? 'A definir'}</span>
                      {away && <TeamBadge team={away} size="xs" />}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenMatchPhotos(match.id)}
                    className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-bold text-ink hover:border-gold-500/60 hover:text-gold-800 cursor-pointer"
                  >
                    <Camera className="h-3.5 w-3.5 text-gold-800" />
                    <span>
                      {photos.length} {photos.length === 1 ? 'foto' : 'fotos'}
                    </span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 p-3.5 sm:grid-cols-3 sm:p-4 md:grid-cols-4">
                  {photos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="group relative overflow-hidden rounded-xl border border-border bg-surface"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenMatchPhotos(match.id)}
                        className="block aspect-[4/3] w-full overflow-hidden cursor-pointer"
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption || `Foto ${idx + 1}`}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </button>
                      {photo.caption && (
                        <p className="truncate border-t border-border/60 bg-card px-2 py-1 text-[11px] font-semibold text-ink">
                          {photo.caption}
                        </p>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            removeMatchPhoto(dataset.championship.id, match.id, photo.id)
                          }
                          aria-label="Remover foto"
                          title="Remover foto"
                          className="ui-press absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-black/70 text-white hover:bg-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
