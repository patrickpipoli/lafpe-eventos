import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type PwaPlatformKind =
  | 'ios_chrome'
  | 'ios_safari'
  | 'android'
  | 'desktop'

const DISMISS_KEY = 'lafpe_pwa_prompt_dismissed_v2'

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

function detectPlatform(): PwaPlatformKind {
  if (typeof window === 'undefined') return 'desktop'
  const ua = window.navigator.userAgent
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1)
  if (isIos) {
    if (/CriOS|FxiOS|EdgiOS/.test(ua)) return 'ios_chrome'
    return 'ios_safari'
  }
  if (/Android/i.test(ua)) return 'android'
  return 'desktop'
}

// oxlint-disable-next-line react/only-export-components
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState<boolean>(isRunningStandalone)
  const [guideOpen, setGuideOpen] = useState(false)
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  const platform = detectPlatform()
  const isMobile = platform !== 'desktop'

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const handleInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
      setGuideOpen(false)
    }

    const mql = window.matchMedia('(display-mode: standalone)')
    const handleDisplayMode = () => {
      if (isRunningStandalone()) {
        setInstalled(true)
        setGuideOpen(false)
      }
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    mql.addEventListener('change', handleDisplayMode)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
      mql.removeEventListener('change', handleDisplayMode)
    }
  }, [])

  const triggerInstall = async (): Promise<'installed' | 'guide' | 'dismissed'> => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      setDeferredPrompt(null)
      if (choice.outcome === 'accepted') {
        setInstalled(true)
        return 'installed'
      }
      return 'dismissed'
    }
    setGuideOpen(true)
    return 'guide'
  }

  const dismissBanner = () => {
    setDismissed(true)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore sessionStorage errors
    }
  }

  // Always offer install on mobile browsers (iOS Safari, iOS Chrome, Android) or whenever native prompt exists
  const canInstall = !installed && (Boolean(deferredPrompt) || isMobile)

  return {
    canInstall,
    installed,
    dismissed,
    platform,
    hasNativePrompt: Boolean(deferredPrompt),
    guideOpen,
    setGuideOpen,
    triggerInstall,
    dismissBanner,
  }
}

interface InstallPwaBannerProps {
  canInstall: boolean
  dismissed: boolean
  platform: PwaPlatformKind
  hasNativePrompt: boolean
  guideOpen: boolean
  onCloseGuide: () => void
  onInstall: () => void
  onDismiss: () => void
}

export function InstallPwaBanner({
  canInstall,
  dismissed,
  platform,
  hasNativePrompt,
  guideOpen,
  onCloseGuide,
  onInstall,
  onDismiss,
}: InstallPwaBannerProps) {
  useModalScrollLock(guideOpen, onCloseGuide)

  if (!canInstall && !guideOpen) return null

  const guideTitle =
    platform === 'ios_chrome'
      ? 'Instalar no iPhone (Chrome)'
      : platform === 'ios_safari'
        ? 'Instalar no iPhone (Safari)'
        : 'Instalar app da LAFPE'

  return (
    <>
      {canInstall && !dismissed && (
        <div className="mb-4 flex items-center justify-between gap-2.5 rounded-2xl border border-gold-500/45 bg-card px-3 py-2.5 shadow-2xs sm:px-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/lafpe-logo.png"
              alt="LAFPE"
              className="h-9 w-9 shrink-0 rounded-lg bg-pitch-950 object-contain p-1"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-ink sm:text-sm">
                Instalar app da LAFPE
              </p>
              <p className="truncate text-[11px] text-ink-muted">
                {hasNativePrompt
                  ? 'Instale na tela inicial para abrir em tela cheia'
                  : 'Adicione na tela inicial como aplicativo'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onInstall}
              className="ui-press inline-flex h-9 items-center gap-1.5 rounded-xl bg-gold-500 px-3 text-xs font-extrabold text-pitch-950 hover:bg-gold-400 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Instalar</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dispensar aviso de instalação"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft hover:bg-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {guideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-title"
            className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 p-0 backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
            onClick={onCloseGuide}
          >
          <div
            className="ui-enter w-full max-w-sm overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="stadium-surface flex items-center justify-between gap-2 border-b border-gold-500/30 px-4 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-gold-400" />
                <h3 id="pwa-install-title" className="font-display text-sm font-bold text-white">
                  {guideTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseGuide}
                aria-label="Fechar guia de instalação"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {platform === 'ios_chrome' ? (
              <ol className="space-y-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    1
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Toque no botão{' '}
                    <strong className="inline-flex items-center gap-1 text-ink">
                      <Share className="h-3.5 w-3.5" /> Compartilhar
                    </strong>{' '}
                    no topo, ao lado do endereço do site.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    2
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Role as opções e toque em{' '}
                    <strong className="text-ink">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    3
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Confirme tocando em <strong className="text-ink">Adicionar</strong>. O ícone da
                    LAFPE aparecerá junto aos seus aplicativos.
                  </span>
                </li>
              </ol>
            ) : platform === 'ios_safari' ? (
              <ol className="space-y-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    1
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Toque em{' '}
                    <strong className="inline-flex items-center gap-1 text-ink">
                      <Share className="h-3.5 w-3.5" /> Compartilhar
                    </strong>{' '}
                    na barra inferior do Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    2
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Role para baixo e toque em{' '}
                    <strong className="text-ink">Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    3
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Toque em <strong className="text-ink">Adicionar</strong> para abrir em tela
                    cheia direto pela tela inicial.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm text-ink">
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    1
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Abra o menu{' '}
                    <strong className="inline-flex items-center gap-0.5 text-ink">
                      <MoreVertical className="h-3.5 w-3.5" /> do navegador
                    </strong>{' '}
                    no canto superior direito.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                    2
                  </span>
                  <span className="text-xs leading-relaxed text-ink-muted">
                    Toque em <strong className="text-ink">Instalar aplicativo</strong> ou{' '}
                    <strong className="text-ink">Adicionar à tela inicial</strong>.
                  </span>
                </li>
              </ol>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}
