import { useEffect, useState } from 'react'
import { Download, Share, Smartphone, X } from 'lucide-react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'lafpe_pwa_prompt_dismissed_v1'

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
  return isIos && isSafari
}

// oxlint-disable-next-line react/only-export-components
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState<boolean>(isRunningStandalone)
  const [iosGuideOpen, setIosGuideOpen] = useState(false)
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  const iosDevice = isIosSafari()

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const handleInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
      setIosGuideOpen(false)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const triggerInstall = async (): Promise<'installed' | 'ios_guide' | 'dismissed'> => {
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
    if (iosDevice) {
      setIosGuideOpen(true)
      return 'ios_guide'
    }
    return 'dismissed'
  }

  const dismissBanner = () => {
    setDismissed(true)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // Ignore sessionStorage errors
    }
  }

  const canInstall = !installed && (Boolean(deferredPrompt) || iosDevice)

  return {
    canInstall,
    installed,
    dismissed,
    iosDevice,
    iosGuideOpen,
    setIosGuideOpen,
    triggerInstall,
    dismissBanner,
  }
}

interface InstallPwaBannerProps {
  canInstall: boolean
  dismissed: boolean
  iosDevice: boolean
  iosGuideOpen: boolean
  onCloseIosGuide: () => void
  onInstall: () => void
  onDismiss: () => void
}

export function InstallPwaBanner({
  canInstall,
  dismissed,
  iosDevice,
  iosGuideOpen,
  onCloseIosGuide,
  onInstall,
  onDismiss,
}: InstallPwaBannerProps) {
  if (!canInstall && !iosGuideOpen) return null

  return (
    <>
      {canInstall && !dismissed && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-gold-500/40 bg-card px-3.5 py-2.5 shadow-2xs">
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
                {iosDevice
                  ? 'Adicione na tela inicial para abrir em tela cheia'
                  : 'Acesso rápido à tabela, jogos ao vivo e súmula'}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-ink-soft hover:bg-subtle hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {iosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/75 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={onCloseIosGuide}
        >
          <div
            className="ui-enter w-full max-w-sm overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="stadium-surface flex items-center justify-between gap-2 border-b border-gold-500/30 px-4 py-3.5 text-white">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-gold-400" />
                <h3 id="ios-install-title" className="font-display text-sm font-bold text-white">
                  Instalar no iPhone / iPad
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseIosGuide}
                aria-label="Fechar guia"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ol className="space-y-3 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-sm text-ink">
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                  1
                </span>
                <span className="text-xs leading-relaxed text-ink-muted">
                  Toque no botão <strong className="inline-flex items-center gap-1 text-ink"><Share className="h-3.5 w-3.5" /> Compartilhar</strong> na barra do Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                  2
                </span>
                <span className="text-xs leading-relaxed text-ink-muted">
                  Role para baixo e toque em <strong className="text-ink">Adicionar à Tela de Início</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-500 font-score text-xs font-extrabold text-pitch-950">
                  3
                </span>
                <span className="text-xs leading-relaxed text-ink-muted">
                  Toque em <strong className="text-ink">Adicionar</strong>. O app da LAFPE ficará com ícone próprio na sua tela inicial.
                </span>
              </li>
            </ol>
          </div>
        </div>
      )}
    </>
  )
}
