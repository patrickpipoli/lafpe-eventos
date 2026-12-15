import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Check,
  Copy,
  Download,
  RefreshCw,
  Share2,
  Smartphone,
  Square,
  X,
} from 'lucide-react'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import {
  buildMatchShareText,
  renderMatchCardPng,
  type RenderedMatchCard,
  type ShareCardFormat,
} from '../../utils/matchCardCanvas'
import { buildTeamMap } from '../../utils/tournamentEngine'

export interface ShareMatchCardModalProps {
  matchId: string | null
  onClose: () => void
}

export function ShareMatchCardModal({ matchId, onClose }: ShareMatchCardModalProps) {
  const { activeDataset, notify } = useChampionship()
  const [format, setFormat] = useState<ShareCardFormat>('feed')
  const [renderedState, setRenderedState] = useState<{
    key: string
    card: RenderedMatchCard
  } | null>(null)
  const [sharing, setSharing] = useState(false)
  const [copiedText, setCopiedText] = useState(false)

  const match = useMemo(
    () => (matchId ? activeDataset.matches.find((m) => m.id === matchId) ?? null : null),
    [activeDataset.matches, matchId],
  )

  useModalScrollLock(Boolean(match), onClose)

  const teamMap = useMemo(() => buildTeamMap(activeDataset.teams), [activeDataset.teams])
  const homeTeam = match?.homeTeamId ? teamMap.get(match.homeTeamId) ?? null : null
  const awayTeam = match?.awayTeamId ? teamMap.get(match.awayTeamId) ?? null : null
  const renderKey = match ? `${match.id}-${match.updatedAt}-${format}` : ''
  const rendered = renderedState?.key === renderKey ? renderedState.card : null
  const generating = Boolean(match) && !rendered

  useEffect(() => {
    if (!match || !renderKey) return
    let cancelled = false
    renderMatchCardPng({
      championship: activeDataset.championship,
      match,
      homeTeam,
      awayTeam,
      format,
    })
      .then((result) => {
        if (!cancelled) {
          setRenderedState({ key: renderKey, card: result })
        }
      })
      .catch(() => {
        if (!cancelled) {
          notify('Não foi possível gerar o card para compartilhamento.', 'error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [activeDataset.championship, awayTeam, format, homeTeam, match, notify, renderKey])

  useEffect(() => {
    if (!match) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [match, onClose])

  if (!matchId || !match) return null

  const shareText = buildMatchShareText(activeDataset.championship, match, homeTeam, awayTeam)

  const handleDownload = () => {
    if (!rendered) return
    const link = document.createElement('a')
    link.href = rendered.dataUrl
    link.download = rendered.fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    notify('Card baixado em alta resolução (PNG).')
  }

  const handleNativeShare = async () => {
    if (!rendered) return
    setSharing(true)
    try {
      const file = new File([rendered.blob], rendered.fileName, { type: 'image/png' })
      if (
        typeof navigator !== 'undefined' &&
        'share' in navigator &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `${homeTeam?.name ?? 'Jogo'} x ${awayTeam?.name ?? ''} — LAFPE`,
          text: shareText,
        })
        notify('Card compartilhado.')
      } else if (typeof navigator !== 'undefined' && 'share' in navigator) {
        await navigator.share({
          title: `${homeTeam?.name ?? 'Jogo'} x ${awayTeam?.name ?? ''} — LAFPE`,
          text: shareText,
          url: window.location.origin,
        })
        handleDownload()
      } else {
        handleDownload()
      }
    } catch (err: unknown) {
      const isAbort = err instanceof Error && err.name === 'AbortError'
      if (!isAbort) {
        handleDownload()
      }
    } finally {
      setSharing(false)
    }
  }

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopiedText(true)
      notify('Texto do confronto copiado para colar no WhatsApp.')
      window.setTimeout(() => setCopiedText(false), 2200)
    } catch {
      notify('Não foi possível copiar o texto automaticamente.', 'error')
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-card-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/80 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="ui-enter flex max-h-full w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:max-h-[94vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="stadium-surface flex items-center justify-between gap-3 border-b border-gold-500/30 px-4 py-3.5 text-white sm:px-5">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
              Card Oficial de Divulgação
            </p>
            <h2 id="share-card-title" className="truncate font-display text-base font-bold text-white">
              Compartilhar confronto
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de compartilhamento"
            className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Format Selector + Live Card Preview */}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-4 sm:p-5">
          {/* Format switch */}
          <div
            role="tablist"
            aria-label="Formato do card"
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={format === 'feed'}
              onClick={() => setFormat('feed')}
              className={`ui-press inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                format === 'feed'
                  ? 'bg-pitch-950 text-gold-400 shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Square className="h-3.5 w-3.5" />
              Post / WhatsApp (4:5)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={format === 'story'}
              onClick={() => setFormat('story')}
              className={`ui-press inline-flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                format === 'story'
                  ? 'bg-pitch-950 text-gold-400 shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              Story (9:16)
            </button>
          </div>

          {/* Card preview canvas image */}
          <div className="mt-4 flex items-center justify-center rounded-2xl border border-border bg-surface p-3">
            {generating || !rendered ? (
              <div className="flex h-72 flex-col items-center justify-center gap-2 text-ink-muted">
                <RefreshCw className="h-5 w-5 animate-spin text-ink" />
                <span className="text-xs font-semibold">Gerando arte em alta definição...</span>
              </div>
            ) : (
              <img
                src={rendered.dataUrl}
                alt={`Card do jogo ${homeTeam?.name ?? ''} x ${awayTeam?.name ?? ''}`}
                className={`w-auto rounded-xl shadow-lg ring-1 ring-black/15 ${
                  format === 'story' ? 'max-h-[380px]' : 'max-h-[360px]'
                }`}
              />
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <footer className="border-t border-border bg-card px-4 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:px-5 sm:pb-4">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={generating || sharing || !rendered}
              onClick={() => void handleNativeShare()}
              className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 text-sm font-extrabold text-pitch-950 hover:bg-gold-400 disabled:opacity-50 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              {sharing ? 'Preparando compartilhamento...' : 'Compartilhar imagem'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={generating || !rendered}
                onClick={handleDownload}
                className="ui-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-pitch-950 hover:bg-card disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Baixar PNG
              </button>

              <button
                type="button"
                onClick={() => void handleCopyText()}
                className="ui-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-pitch-950 hover:bg-card cursor-pointer"
              >
                {copiedText ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-qual-700" />
                    Texto copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar texto
                  </>
                )}
              </button>
            </div>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  )
}
