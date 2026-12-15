import { useEffect, useState } from 'react'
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
import type { RenderedMatchCard, ShareCardFormat } from '../../utils/matchCardCanvas'
import {
  buildScorerShareText,
  buildTopScorersShareText,
  renderScorerCardPng,
  renderTopScorersCardPng,
  type TopScorerCardEntry,
} from '../../utils/scorerCardCanvas'

export type ShareScorerTarget =
  | { mode: 'top3'; entries: TopScorerCardEntry[] }
  | { mode: 'single'; entry: TopScorerCardEntry }

export interface ShareScorerCardModalProps {
  target: ShareScorerTarget | null
  onClose: () => void
}

export function ShareScorerCardModal({ target, onClose }: ShareScorerCardModalProps) {
  const { activeDataset, notify } = useChampionship()
  const [format, setFormat] = useState<ShareCardFormat>('feed')
  const [renderedState, setRenderedState] = useState<{
    key: string
    card: RenderedMatchCard
  } | null>(null)
  const [sharing, setSharing] = useState(false)
  const [copiedText, setCopiedText] = useState(false)

  useModalScrollLock(Boolean(target), onClose)

  const renderKey = target
    ? target.mode === 'top3'
      ? `top3-${activeDataset.championship.id}-${target.entries
          .slice(0, 3)
          .map((e) => `${e.athlete.id}:${e.goals}:${e.rank}`)
          .join('|')}-${format}`
      : `single-${activeDataset.championship.id}-${target.entry.athlete.id}-${target.entry.goals}-${target.entry.rank}-${format}`
    : ''

  const rendered = renderedState?.key === renderKey ? renderedState.card : null
  const generating = Boolean(target) && !rendered

  useEffect(() => {
    if (!target || !renderKey) return
    let cancelled = false

    const task =
      target.mode === 'top3'
        ? renderTopScorersCardPng({
            championship: activeDataset.championship,
            entries: target.entries,
            format,
          })
        : renderScorerCardPng({
            championship: activeDataset.championship,
            athlete: target.entry.athlete,
            team: target.entry.team,
            goals: target.entry.goals,
            rank: target.entry.rank,
            format,
          })

    task
      .then((result) => {
        if (!cancelled) {
          setRenderedState({ key: renderKey, card: result })
        }
      })
      .catch(() => {
        if (!cancelled) {
          notify('Não foi possível gerar a imagem do card da artilharia.', 'error')
        }
      })

    return () => {
      cancelled = true
    }
  }, [activeDataset.championship, format, notify, renderKey, target])

  if (!target || typeof document === 'undefined') return null

  const shareText =
    target.mode === 'top3'
      ? buildTopScorersShareText(activeDataset.championship, target.entries)
      : buildScorerShareText(
          activeDataset.championship,
          target.entry.athlete,
          target.entry.team,
          target.entry.goals,
          target.entry.rank,
        )

  const modalSubtitle =
    target.mode === 'top3' ? 'Card Oficial — Top 3 Artilheiros' : 'Card Oficial de Artilharia'
  const modalTitle =
    target.mode === 'top3'
      ? activeDataset.championship.shortName
      : target.entry.athlete.name

  const handleDownload = () => {
    if (!rendered) return
    const url = URL.createObjectURL(rendered.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = rendered.fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    notify('Card da artilharia baixado em PNG.')
  }

  const handleNativeShare = async () => {
    if (!rendered) return
    setSharing(true)
    try {
      const file = new File([rendered.blob], rendered.fileName, { type: 'image/png' })
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean
      }
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          title: `Artilharia — ${activeDataset.championship.shortName}`,
          text: shareText,
          files: [file],
        })
        notify('Card compartilhado com sucesso.')
        return
      }
      handleDownload()
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        return
      }
      handleDownload()
    } finally {
      setSharing(false)
    }
  }

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(shareText)
      setCopiedText(true)
      notify('Legenda da artilharia copiada para WhatsApp/Instagram.')
      window.setTimeout(() => setCopiedText(false), 2200)
    } catch {
      notify('Não foi possível copiar o texto automaticamente.', 'error')
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-scorer-card-title"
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
              {modalSubtitle}
            </p>
            <h2
              id="share-scorer-card-title"
              className="truncate font-display text-base font-bold text-white"
            >
              {modalTitle}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de compartilhamento da artilharia"
            className="ui-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        {/* Format Selector + Live Card Preview */}
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-4 sm:p-5">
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
              Feed / WhatsApp (4:5)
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
              Stories (9:16)
            </button>
          </div>

          <div className="mt-4 flex items-center justify-center rounded-2xl border border-border bg-pitch-950/95 p-3">
            {generating || !rendered ? (
              <div className="flex h-72 flex-col items-center justify-center gap-2.5 text-pitch-200">
                <RefreshCw className="h-6 w-6 animate-spin text-gold-400" />
                <span className="text-xs font-semibold">Gerando arte oficial...</span>
              </div>
            ) : (
              <img
                src={rendered.dataUrl}
                alt={`Card oficial da artilharia — ${modalTitle}`}
                className={`w-auto rounded-xl object-contain shadow-lg ${
                  format === 'story' ? 'max-h-[420px]' : 'max-h-[380px]'
                }`}
              />
            )}
          </div>
        </div>

        {/* Action Footer */}
        <footer className="border-t border-border bg-card px-4 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-4">
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              disabled={generating || sharing}
              className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold-500 px-4 text-sm font-extrabold text-pitch-950 hover:bg-gold-400 disabled:opacity-60 cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              {sharing ? 'Abrindo compartilhamento...' : 'Compartilhar card agora'}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownload}
                disabled={generating}
                className="ui-press inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-pitch-950 hover:bg-card disabled:opacity-60 cursor-pointer"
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
                    Copiar legenda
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
