import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FolderOpen,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { FilterChipRail, type FilterChipOption } from '../../components/ui/FilterChipRail'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import { isFirebaseConfigured } from '../../services/firebase'
import {
  addGalleryPhotoFirestore,
  fetchGalleryRoundFromFirestore,
  removeGalleryPhotoFirestore,
} from '../../services/repository'
import type { ChampionshipDataset, GalleryPhoto, Match, MatchStage, Team } from '../../types/domain'
import { friendlyFirestoreError } from '../../utils/firestoreErrors'
import { processMatchPhotoFile } from '../../utils/imageUpload'
import { formatMatchDayLabel } from '../../utils/tournamentEngine'

interface MatchPhotosGalleryViewProps {
  dataset: ChampionshipDataset
  teamMap: Map<string, Team>
  onOpenMatchPhotos: (matchId: string) => void
}

interface RoundOption {
  key: string
  label: string
  stage: MatchStage | 'general'
}

interface DisplayPhoto extends GalleryPhoto {
  source: 'gallery' | 'legacy_match'
}

function slugifyRoundKey(label: string): string {
  return (
    label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'geral'
  )
}

function getMatchRoundInfo(match: Match): RoundOption {
  if (match.stage === 'quarter_final') {
    return { key: 'quartas-de-final', label: 'Quartas de Final', stage: 'quarter_final' }
  }
  if (match.stage === 'semi_final') {
    return { key: 'semifinal', label: 'Semifinal', stage: 'semi_final' }
  }
  if (match.stage === 'third_place') {
    return { key: '3o-lugar', label: '3º Lugar', stage: 'third_place' }
  }
  if (match.stage === 'final') {
    return { key: 'final', label: 'Final', stage: 'final' }
  }
  const raw = match.roundLabel.trim()
  const roundMatch = /(\d+ª\s*Rodada|Rodada\s*\d+|Grupo\s+[A-Z0-9]+)/i.exec(raw)
  const label = roundMatch
    ? roundMatch[1].replace(/\s+/g, ' ').trim()
    : raw.split(/[—–-]/)[0]?.trim() || '1ª Fase'
  return { key: slugifyRoundKey(label), label, stage: 'group_stage' }
}

function makePhotoId(): string {
  return `gal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

export function MatchPhotosGalleryView({
  dataset,
  teamMap,
  onOpenMatchPhotos,
}: MatchPhotosGalleryViewProps) {
  const { user, isAdmin, loading: authLoading, checkingAdmin, adminStatus } = useAuth()
  const { removeMatchPhoto, notify } = useChampionship()
  const canManagePhotos = Boolean(
    isAdmin && (!isFirebaseConfigured || (user && !authLoading && !checkingAdmin && adminStatus === 'granted')),
  )

  // Build ordered round list from the championship's actual matches + standard stages + Geral
  const rounds = useMemo<RoundOption[]>(() => {
    const map = new Map<string, RoundOption>()
    const addIfMissing = (opt: RoundOption) => {
      if (!map.has(opt.key)) map.set(opt.key, opt)
    }

    // Standard opening rounds so organizers can publish even before round labels are filled
    addIfMissing({ key: '1a-rodada', label: '1ª Rodada', stage: 'group_stage' })
    addIfMissing({ key: '2a-rodada', label: '2ª Rodada', stage: 'group_stage' })
    addIfMissing({ key: '3a-rodada', label: '3ª Rodada', stage: 'group_stage' })

    for (const m of dataset.matches) {
      addIfMissing(getMatchRoundInfo(m))
    }

    addIfMissing({ key: 'quartas-de-final', label: 'Quartas de Final', stage: 'quarter_final' })
    addIfMissing({ key: 'semifinal', label: 'Semifinal', stage: 'semi_final' })
    addIfMissing({ key: 'final', label: 'Final', stage: 'final' })
    addIfMissing({ key: 'geral', label: 'Geral / Avulsas', stage: 'general' })

    return Array.from(map.values())
  }, [dataset.matches])

  // Default to the first round that has legacy photos, or the most relevant current stage
  const defaultRoundKey = useMemo(() => {
    const firstWithLegacy = dataset.matches.find((m) => (m.photos?.length ?? 0) > 0)
    if (firstWithLegacy) return getMatchRoundInfo(firstWithLegacy).key
    if (dataset.championship.status === 'knockout') {
      if (dataset.matches.some((m) => m.stage === 'final')) return 'final'
      if (dataset.matches.some((m) => m.stage === 'semi_final')) return 'semifinal'
      return 'quartas-de-final'
    }
    return rounds[0]?.key ?? '1a-rodada'
  }, [dataset.championship.status, dataset.matches, rounds])

  const [selectedRoundKey, setSelectedRoundKey] = useState<string>(defaultRoundKey)
  const effectiveRoundKey = useMemo(() => {
    if (rounds.some((r) => r.key === selectedRoundKey)) return selectedRoundKey
    return defaultRoundKey
  }, [rounds, selectedRoundKey, defaultRoundKey])

  const activeRound = useMemo(
    () => rounds.find((r) => r.key === effectiveRoundKey) ?? rounds[0],
    [rounds, effectiveRoundKey],
  )

  const [cloudPhotos, setCloudPhotos] = useState<GalleryPhoto[]>([])
  const [loadedRoundToken, setLoadedRoundToken] = useState<string>('')
  const [manualRefreshing, setManualRefreshing] = useState(false)
  const [showUploadBox, setShowUploadBox] = useState(false)
  const [linkedMatchId, setLinkedMatchId] = useState<string>('')
  const [urlDraft, setUrlDraft] = useState('')
  const [captionDraft, setCaptionDraft] = useState('')
  const [creditDraft, setCreditDraft] = useState('')
  const [uploading, setUploading] = useState(false)
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const touchStartXRef = useRef<number | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useModalScrollLock(lightboxIdx !== null)

  const currentRoundToken = `${dataset.championship.id}::${effectiveRoundKey}`
  const loadingRound = manualRefreshing || loadedRoundToken !== currentRoundToken

  // On-demand fetch ONLY for the currently selected round (zero onSnapshot, 5-min cache)
  useEffect(() => {
    if (!effectiveRoundKey) return
    let cancelled = false

    void fetchGalleryRoundFromFirestore(dataset.championship.id, effectiveRoundKey, {
      force: false,
    })
      .then(({ photos }) => {
        if (cancelled) return
        setCloudPhotos(photos)
        setLoadedRoundToken(currentRoundToken)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setLoadedRoundToken(currentRoundToken)
        notify(
          friendlyFirestoreError(err, 'Não foi possível carregar as fotos desta rodada.'),
          'error',
        )
      })

    return () => {
      cancelled = true
    }
  }, [currentRoundToken, dataset.championship.id, effectiveRoundKey, notify])

  const handleRefreshRound = useCallback(async () => {
    if (!effectiveRoundKey) return
    setManualRefreshing(true)
    try {
      const { photos } = await fetchGalleryRoundFromFirestore(
        dataset.championship.id,
        effectiveRoundKey,
        { force: true },
      )
      setCloudPhotos(photos)
      setLoadedRoundToken(currentRoundToken)
    } catch (err: unknown) {
      notify(
        friendlyFirestoreError(err, 'Não foi possível carregar as fotos desta rodada.'),
        'error',
      )
    } finally {
      setManualRefreshing(false)
    }
  }, [currentRoundToken, dataset.championship.id, effectiveRoundKey, notify])

  const formatMatchShort = useCallback(
    (m: Match) => {
      const home = m.homeTeamId ? teamMap.get(m.homeTeamId)?.shortName : m.homePlaceholder ?? 'A definir'
      const away = m.awayTeamId ? teamMap.get(m.awayTeamId)?.shortName : m.awayPlaceholder ?? 'A definir'
      return `${home} × ${away}`
    },
    [teamMap],
  )

  // Backward-compatible legacy photos stored on `matches/{matchId}.photos` for this round
  const legacyRoundPhotos = useMemo<DisplayPhoto[]>(() => {
    const list: DisplayPhoto[] = []
    for (const m of dataset.matches) {
      if (!m.photos || m.photos.length === 0) continue
      const rInfo = getMatchRoundInfo(m)
      if (rInfo.key !== effectiveRoundKey) continue
      const mLabel = formatMatchShort(m)
      for (const p of m.photos) {
        list.push({
          id: p.id,
          championshipId: dataset.championship.id,
          roundKey: rInfo.key,
          roundLabel: rInfo.label,
          stage: m.stage,
          matchId: m.id,
          matchLabel: mLabel,
          url: p.url,
          caption: p.caption,
          credit: p.credit,
          createdAt: p.createdAt,
          source: 'legacy_match',
        })
      }
    }
    return list
  }, [dataset.championship.id, dataset.matches, effectiveRoundKey, formatMatchShort])

  // Merge new subcollection gallery photos + legacy match photos (deduped by id)
  const visiblePhotos = useMemo<DisplayPhoto[]>(() => {
    const seen = new Set<string>()
    const merged: DisplayPhoto[] = []
    for (const p of cloudPhotos) {
      if (seen.has(p.id)) continue
      seen.add(p.id)
      merged.push({ ...p, source: 'gallery' })
    }
    for (const p of legacyRoundPhotos) {
      if (seen.has(p.id)) continue
      seen.add(p.id)
      merged.push(p)
    }
    return merged.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }, [cloudPhotos, legacyRoundPhotos])

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIdx === null) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null)
      } else if (visiblePhotos.length > 1) {
        if (e.key === 'ArrowRight') {
          setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % visiblePhotos.length))
        } else if (e.key === 'ArrowLeft') {
          setLightboxIdx((prev) =>
            prev === null ? null : (prev - 1 + visiblePhotos.length) % visiblePhotos.length,
          )
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxIdx, visiblePhotos.length])

  // Matches available to optionally link in the selected round (round matches first, then others)
  const selectableMatches = useMemo(() => {
    const inRound: Match[] = []
    const others: Match[] = []
    for (const m of dataset.matches) {
      if (getMatchRoundInfo(m).key === effectiveRoundKey) inRound.push(m)
      else others.push(m)
    }
    return [...inRound, ...others]
  }, [dataset.matches, effectiveRoundKey])

  const roundChipOptions = useMemo<Array<FilterChipOption<string>>>(
    () =>
      rounds.map((r) => ({
        value: r.key,
        label: r.label,
      })),
    [rounds],
  )

  const buildNewPhotoRecord = (url: string): GalleryPhoto => {
    const matched = linkedMatchId
      ? dataset.matches.find((m) => m.id === linkedMatchId)
      : undefined
    return {
      id: makePhotoId(),
      championshipId: dataset.championship.id,
      roundKey: activeRound.key,
      roundLabel: activeRound.label,
      stage: activeRound.stage,
      matchId: matched?.id,
      matchLabel: matched ? formatMatchShort(matched) : undefined,
      url,
      caption: captionDraft.trim() || undefined,
      credit: creditDraft.trim() || undefined,
      createdAt: new Date().toISOString(),
    }
  }

  const handleFileUpload = async (files: FileList | null) => {
    if (!canManagePhotos) {
      notify('Acesso negado: apenas administradores autenticados podem enviar fotos.', 'error')
      return
    }
    if (!files || files.length === 0) return
    setUploading(true)
    let uploadedCount = 0
    try {
      for (const file of Array.from(files)) {
        const compressed = await processMatchPhotoFile(file)
        const photo = buildNewPhotoRecord(compressed)
        await addGalleryPhotoFirestore(photo)
        setCloudPhotos((prev) => [photo, ...prev])
        uploadedCount += 1
      }
      if (uploadedCount > 0) {
        notify(
          uploadedCount === 1
            ? `Foto publicada em ${activeRound.label}.`
            : `${uploadedCount} fotos publicadas em ${activeRound.label}.`,
        )
        setCaptionDraft('')
        setShowUploadBox(false)
      }
    } catch (err: unknown) {
      notify(
        friendlyFirestoreError(err, 'Não foi possível enviar a foto para a galeria.'),
        'error',
      )
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canManagePhotos) {
      notify('Acesso negado: apenas administradores autenticados podem publicar links.', 'error')
      return
    }
    const clean = urlDraft.trim()
    if (!/^https?:\/\/.+/i.test(clean)) {
      notify('Informe um link válido começando com https://', 'error')
      return
    }
    setUploading(true)
    try {
      const photo = buildNewPhotoRecord(clean)
      await addGalleryPhotoFirestore(photo)
      setCloudPhotos((prev) => [photo, ...prev])
      notify(`Foto publicada em ${activeRound.label}.`)
      setUrlDraft('')
      setCaptionDraft('')
      setShowUploadBox(false)
    } catch (err: unknown) {
      notify(
        friendlyFirestoreError(err, 'Não foi possível salvar o link da foto.'),
        'error',
      )
    } finally {
      setUploading(false)
    }
  }

  const handleDeletePhoto = async (photo: DisplayPhoto) => {
    if (!canManagePhotos) {
      notify('Acesso negado: apenas administradores autenticados podem excluir fotos.', 'error')
      return
    }
    if (photo.source === 'legacy_match' && photo.matchId) {
      removeMatchPhoto(dataset.championship.id, photo.matchId, photo.id)
      return
    }
    try {
      await removeGalleryPhotoFirestore(dataset.championship.id, photo.roundKey, photo.id)
      setCloudPhotos((prev) => prev.filter((p) => p.id !== photo.id))
      setLightboxIdx(null)
      notify('Foto removida da galeria.', 'info')
    } catch (err: unknown) {
      notify(
        friendlyFirestoreError(err, 'Não foi possível remover a foto.'),
        'error',
      )
    }
  }

  const activeLightboxPhoto = lightboxIdx !== null ? visiblePhotos[lightboxIdx] ?? null : null

  return (
    <div className="space-y-5">
      {/* Round Selector & Header */}
      <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Camera className="h-5 w-5 shrink-0 text-gold-800" />
              <h2 className="text-lg font-extrabold text-ink">Galeria por Rodada</h2>
            </div>
            <p className="mt-0.5 text-xs text-ink-muted">
              Selecione uma rodada ou fase para carregar somente as fotos daquela etapa.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleRefreshRound()}
              disabled={loadingRound}
              aria-label="Recarregar fotos desta rodada"
              title="Recarregar fotos desta rodada"
              className="ui-press inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:border-gold-500/60 hover:text-ink disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${loadingRound ? 'animate-spin text-gold-500' : ''}`} />
            </button>

            {canManagePhotos && (
              <button
                type="button"
                onClick={() => setShowUploadBox((prev) => !prev)}
                className="ui-press inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-pitch-950 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {showUploadBox ? 'Fechar envio' : `Enviar em ${activeRound.label}`}
              </button>
            )}
          </div>
        </div>

        {/* Round Chips (strictly one round loaded at a time) */}
        <div className="mt-4">
          <FilterChipRail<string>
            options={roundChipOptions}
            value={effectiveRoundKey}
            onChange={(nextKey) => {
              setSelectedRoundKey(nextKey)
              setLightboxIdx(null)
              setLinkedMatchId('')
            }}
            ariaLabel="Selecionar rodada da galeria"
            tone="dark"
            bleedMobile
          />
        </div>

        {/* Admin Multi-Photo Upload Box for Selected Round */}
        {canManagePhotos && showUploadBox && (
          <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-ink">
                Publicando em: <span className="text-gold-800">{activeRound.label}</span>
              </p>
              <span className="text-[11px] text-ink-soft">
                Compressão automática (WebP/JPEG leve) ou link externo
              </span>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                  Vincular a uma partida (opcional)
                </span>
                <div className="relative">
                  <select
                    value={linkedMatchId}
                    onChange={(e) => setLinkedMatchId(e.target.value)}
                    className="select-clean h-10 w-full truncate rounded-xl border border-border bg-card pr-8 pl-3 text-xs font-semibold text-ink focus:border-pitch-700 focus:outline-none"
                  >
                    <option value="">Sem vínculo específico (Geral da rodada)</option>
                    {selectableMatches.map((m) => (
                      <option key={m.id} value={m.id}>
                        {formatMatchShort(m)}
                        {m.scheduledDate ? ` · ${formatMatchDayLabel(m.scheduledDate)}` : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-ink-soft" />
                </div>
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                  Legenda (opcional)
                </span>
                <input
                  type="text"
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  placeholder="Ex.: Comemoração do gol"
                  className="h-10 w-full rounded-xl border border-border bg-card px-3 text-xs text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-[11px] font-semibold text-ink-muted">
                  Crédito / fotógrafo (opcional)
                </span>
                <input
                  type="text"
                  value={creditDraft}
                  onChange={(e) => setCreditDraft(e.target.value)}
                  placeholder="Ex.: @lafpeeventos"
                  className="h-10 w-full rounded-xl border border-border bg-card px-3 text-xs text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:outline-none"
                />
              </label>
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
                {uploading ? 'Enviando...' : 'Selecionar foto(s) do aparelho'}
              </button>
              <span className="text-[11px] text-ink-soft">
                ou informe um link externo (https://):
              </span>
            </div>

            <form onSubmit={(e) => void handleUrlSubmit(e)} className="flex gap-2">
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
                disabled={uploading}
                className="ui-press inline-flex h-10 shrink-0 items-center rounded-xl bg-pitch-900 px-3.5 text-xs font-bold text-white hover:bg-pitch-800 disabled:opacity-60 cursor-pointer"
              >
                Salvar link
              </button>
            </form>
          </div>
        )}
      </section>

      {/* Active Round Photo Grid */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-gold-800" />
            <h3 className="text-sm font-extrabold text-ink">{activeRound.label}</h3>
            <span className="rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-extrabold text-gold-800 tabular-nums">
              {visiblePhotos.length} {visiblePhotos.length === 1 ? 'foto' : 'fotos'}
            </span>
          </div>
          {loadingRound && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-gold-800" />
              Carregando rodada...
            </span>
          )}
        </div>

        {!loadingRound && visiblePhotos.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Camera className="mx-auto h-9 w-9 text-ink-soft" />
            <h4 className="mt-3 text-sm font-bold text-ink">
              Nenhuma foto publicada em {activeRound.label} ainda
            </h4>
            <p className="mx-auto mt-1 max-w-md text-xs text-ink-muted">
              {canManagePhotos
                ? `Clique em "Enviar em ${activeRound.label}" acima para subir uma ou várias fotos desta rodada.`
                : 'Escolha outra rodada acima ou volte em breve para conferir os registros oficiais da LAFPE.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 p-3.5 sm:grid-cols-3 sm:p-4 md:grid-cols-4">
            {visiblePhotos.map((photo, idx) => (
              <div
                key={photo.id}
                className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-surface"
              >
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="block aspect-[4/3] w-full overflow-hidden cursor-pointer"
                >
                  <img
                    src={photo.url}
                    alt={photo.caption || `Foto ${idx + 1} — ${activeRound.label}`}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </button>

                {(photo.caption || photo.matchLabel || photo.credit) && (
                  <div className="space-y-0.5 border-t border-border/60 bg-card px-2.5 py-1.5">
                    {photo.caption && (
                      <p className="truncate text-[11px] font-semibold text-ink">
                        {photo.caption}
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-1 text-[10px] text-ink-soft">
                      {photo.matchLabel && photo.matchId ? (
                        <button
                          type="button"
                          onClick={() => onOpenMatchPhotos(photo.matchId!)}
                          className="truncate font-bold text-gold-800 hover:underline cursor-pointer"
                        >
                          {photo.matchLabel}
                        </button>
                      ) : (
                        <span className="truncate">{photo.credit ? `Foto: ${photo.credit}` : activeRound.label}</span>
                      )}
                    </div>
                  </div>
                )}

                {canManagePhotos && (
                  <button
                    type="button"
                    onClick={() => void handleDeletePhoto(photo)}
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
        )}
      </section>

      {/* Fullscreen Lightbox with keyboard arrows & mobile touch swipe */}
      {activeLightboxPhoto &&
        lightboxIdx !== null &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Visualização ampliada da foto"
            onClick={() => setLightboxIdx(null)}
            onTouchStart={(e) => {
              touchStartXRef.current = e.touches[0]?.clientX ?? null
            }}
            onTouchEnd={(e) => {
              if (touchStartXRef.current === null || visiblePhotos.length <= 1) return
              const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current
              const delta = endX - touchStartXRef.current
              touchStartXRef.current = null
              if (Math.abs(delta) < 40) return
              if (delta < 0) {
                setLightboxIdx((lightboxIdx + 1) % visiblePhotos.length)
              } else {
                setLightboxIdx((lightboxIdx - 1 + visiblePhotos.length) % visiblePhotos.length)
              }
            }}
            className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-black/94 p-4"
          >
            <div className="absolute top-4 right-4 flex items-center gap-2">
              {canManagePhotos && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    void handleDeletePhoto(activeLightboxPhoto)
                  }}
                  aria-label="Excluir foto"
                  title="Excluir foto"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-red-600/85 text-white hover:bg-red-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Fechar visualização"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {visiblePhotos.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxIdx((lightboxIdx - 1 + visiblePhotos.length) % visiblePhotos.length)
                  }}
                  aria-label="Foto anterior"
                  className="absolute top-1/2 left-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxIdx((lightboxIdx + 1) % visiblePhotos.length)
                  }}
                  aria-label="Próxima foto"
                  className="absolute top-1/2 right-3 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <img
              src={activeLightboxPhoto.url}
              alt={activeLightboxPhoto.caption || activeRound.label}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[76dvh] max-w-full rounded-xl object-contain shadow-2xl select-none"
            />

            <div
              onClick={(e) => e.stopPropagation()}
              className="mt-3 max-w-xl text-center text-white"
            >
              {activeLightboxPhoto.caption && (
                <p className="text-sm font-bold">{activeLightboxPhoto.caption}</p>
              )}
              <p className="mt-0.5 text-xs text-white/75">
                {activeRound.label}
                {activeLightboxPhoto.matchLabel ? ` • ${activeLightboxPhoto.matchLabel}` : ''}
                {activeLightboxPhoto.credit ? ` • Foto: ${activeLightboxPhoto.credit}` : ''}
                {' '}({lightboxIdx + 1}/{visiblePhotos.length})
              </p>
            </div>
          </div>,
          document.body,
        )}
    </div>
  )
}
