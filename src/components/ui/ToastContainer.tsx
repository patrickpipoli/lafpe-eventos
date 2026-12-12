import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'
import { useChampionship } from '../../context/ChampionshipContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useChampionship()
  if (toasts.length === 0) return null

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 md:bottom-5"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'error'
            ? AlertTriangle
            : toast.tone === 'info'
              ? Info
              : CheckCircle2
        const toneClasses =
          toast.tone === 'error'
            ? 'border-red-card/40 bg-red-100 text-red-800'
            : toast.tone === 'info'
              ? 'border-border bg-card text-ink'
              : 'border-gold-500/40 bg-pitch-950 text-white'

        return (
          <div
            key={toast.id}
            className={`ui-enter pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 shadow-lg ${toneClasses}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-90" />
            <p className="min-w-0 flex-1 text-sm leading-snug font-medium">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-md p-0.5 opacity-70 hover:opacity-100"
              aria-label="Fechar aviso"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
