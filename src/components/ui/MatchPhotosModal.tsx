import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Link2,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import { isFirebaseConfigured } from '../../services/firebase'
import type { Match, Team } from '../../types/domain'
import { processMatchPhotoFile } from '../../utils/imageUpload'
import { formatMatchDayLabel } from '../../utils/tournamentEngine'
import { TeamBadge } from './TeamBadge'

interface MatchPhotosModalProps {
  match: Match | null
  homeTeam: Team | null
  awayTeam: Team | null
  onClose: () => void
}

export function MatchPhotosModal({
  match,
  homeTeam,
  awayTeam,
  onClose,
}: MatchPhotosModalProps) {
  const { user, isAdmin, loading: authLoading, checkingAdmin, adminStatus } = useAuth()
  const { addMatchPhoto, removeMatchPhoto, notify } = useChampionship()
  const canManagePhotos = Boolean(
    isAdmin && (!isFirebaseConfigured || (user && !authLoading && !checkingAdmin && adminStatus === 'granted')),
  )
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const [captionDraft, setCaptionDraft] = useState('')
  const [creditDraft, setCreditDraft] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useModalScrollLock(Boolean(match))

  useEffect(() => {
    if (!match) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) {
          setLightboxIdx(null)
        } else {
          onClose()
        }
      } else if (lightboxIdx !== null && match.photos && match.photos.length > 1) {
        if (e.key === 'ArrowRight') {
          setLightboxIdx((prev) =>
            prev === null ? null : (prev + 1) % match.photos!.length,
          )
        } else if (e.key === 'ArrowLeft') {
          setLightboxIdx((prev) =>
            prev === null
              ? null
              : (prev - 1 + match.photos!.length) % match.photos!.length,
          )
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [match, lightboxIdx, onClose])

  if (!match) return null

  const photos = match.photos ?? []
  const activeLightboxPhoto = lightboxIdx !== null ? photos[lightboxIdx] ?? null : null
  const homeLabel = homeTeam?.shortName ?? match.homePlaceholder ?? 'Mandante'
  const awayLabel = awayTeam?.shortName ?? match.awayPlaceholder ?? 'Visitante'
  const hasScore = match.homeScore !== null && match.awayScore !== null

  const handleFileUpload = async (files: FileList | null) => {
    if (!canManagePhotos) {
      notify('Acesso negado: apenas administradores autenticados podem enviar fotos.', 'error')
      return
    }
    if (!files || files.length === 0) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) {
        const compressed = await processMatchPhotoFile(file)
        const created = addMatchPhoto(match.championshipId, match.id, {
          url: compressed,
          caption: captionDraft.trim() || undefined,
          credit: creditDraft.trim() || undefined,
        })
        if (!created) break
      }
      setCaptionDraft('')
      setShowAddForm(false)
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

  const handleAddExternalUrl = (e: React.FormEvent) => {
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
    const created = addMatchPhoto(match.championshipId, match.id, {
      url: clean,
      caption: captionDraft.trim() || undefined,
      credit: creditDraft.trim() || undefined,
    })
    if (created) {
      setUrlDraft('')
      setCaptionDraft('')
      setShowAddForm(false)
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Fotos de ${homeLabel} x ${awayLabel}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-2xl"
      >
        {/* Header */}
        <div className="stadium-surface flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-4 py-3.5 text-white sm:px-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-500 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-pitch-950">
                <Camera className="h-3 w-3" />
                Fotos da Partida
              </span>
              <span className="truncate text-xs font-semibold text-white/80">
                {match.roundLabel}
              </span>
              {match.scheduledDate && (
                <span className="inline-flex items-center gap-1 text-xs text-white/70">
                  <Calendar className="h-3 w-3 text-gold-400" />
                  {formatMatchDayLabel(match.scheduledDate)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold sm:text-base">
              {homeTeam && <TeamBadge team={homeTeam} size="xs" />}
              <span className="truncate">{homeTeam?.name ?? homeLabel}</span>
              <span className="font-score text-gold-400 tabular-nums">
                {hasScore ? `${match.homeScore} × ${match.awayScore}` : '×'}
              </span>
              <span className="truncate">{awayTeam?.name ?? awayLabel}</span>
              {awayTeam && <TeamBadge team={awayTeam} size="xs" />}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar fotos da partida"
            className="ui-press flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-5">
          {canManagePhotos && (
            <div className="rounded-2xl border border-border bg-surface p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink">
                    Publicar fotos nesta partida
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Envie do celular/computador (compressão automática) ou cole um link externo.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddForm((prev) => !prev)}
                  className="ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-pitch-950 px-3 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showAddForm ? 'Fechar formulário' : 'Adicionar foto'}
                </button>
              </div>

              {showAddForm && (
                <div className="mt-3 space-y-3 border-t border-border pt-3">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      placeholder="Legenda opcional (ex.: Gol da vitória)"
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
                      {uploading ? 'Processando...' : 'Enviar arquivo(s)'}
                    </button>
                    <span className="text-[11px] text-ink-soft">
                      ou cole um link de imagem abaixo:
                    </span>
                  </div>

                  <form onSubmit={handleAddExternalUrl} className="flex gap-2">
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
            </div>
          )}

          {photos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface/60 px-5 py-10 text-center">
              <Camera className="mx-auto h-8 w-8 text-ink-soft" />
              <p className="mt-2 text-sm font-bold text-ink">
                Nenhuma foto publicada para esta partida ainda.
              </p>
              <p className="mt-1 text-xs text-ink-muted">
                {canManagePhotos
                  ? 'Clique em "Adicionar foto" acima para publicar registros deste jogo.'
                  : 'Assim que a organização publicar os registros desta partida, eles aparecerão aqui.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {photos.map((photo, idx) => (
                <div
                  key={photo.id}
                  className="group relative overflow-hidden rounded-xl border border-border bg-surface"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="block aspect-[4/3] w-full overflow-hidden cursor-pointer"
                  >
                    <img
                      src={photo.url}
                      alt={photo.caption || `Foto ${idx + 1} — ${homeLabel} x ${awayLabel}`}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </button>
                  {(photo.caption || photo.credit) && (
                    <div className="border-t border-border/70 bg-card px-2.5 py-1.5">
                      {photo.caption && (
                        <p className="truncate text-[11px] font-semibold text-ink">
                          {photo.caption}
                        </p>
                      )}
                      {photo.credit && (
                        <p className="truncate text-[10px] text-ink-soft">
                          Foto: {photo.credit}
                        </p>
                      )}
                    </div>
                  )}
                  {canManagePhotos && (
                    <button
                      type="button"
                      onClick={() => removeMatchPhoto(match.championshipId, match.id, photo.id)}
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
        </div>
      </div>

      {/* Fullscreen Lightbox */}
      {activeLightboxPhoto && lightboxIdx !== null && (
        <div
          onClick={(e) => {
            e.stopPropagation()
            setLightboxIdx(null)
          }}
          className="fixed inset-0 z-60 flex flex-col items-center justify-center bg-black/92 p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxIdx(null)}
            aria-label="Fechar visualização ampliada"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxIdx((lightboxIdx - 1 + photos.length) % photos.length)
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
                  setLightboxIdx((lightboxIdx + 1) % photos.length)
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
            alt={activeLightboxPhoto.caption || `${homeLabel} x ${awayLabel}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[78dvh] max-w-full rounded-xl object-contain shadow-2xl"
          />

          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-3 max-w-xl text-center text-white"
          >
            {activeLightboxPhoto.caption && (
              <p className="text-sm font-bold">{activeLightboxPhoto.caption}</p>
            )}
            <p className="mt-0.5 text-xs text-white/75">
              {homeLabel} × {awayLabel} • {match.roundLabel}
              {activeLightboxPhoto.credit ? ` • Foto: ${activeLightboxPhoto.credit}` : ''}
              {' '}({lightboxIdx + 1}/{photos.length})
            </p>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
