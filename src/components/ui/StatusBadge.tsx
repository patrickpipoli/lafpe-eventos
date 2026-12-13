import type { MatchStatus } from '../../types/domain'

interface StatusBadgeProps {
  status: MatchStatus
}

export function MatchStatusBadge({ status }: StatusBadgeProps) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-bold text-red-800">
        <span className="h-1.5 w-1.5 rounded-full bg-red-card animate-pulse" />
        Em andamento
      </span>
    )
  }

  if (status === 'finished') {
    return (
      <span className="inline-flex items-center rounded-full bg-qual-100 px-2.5 py-0.5 text-[11px] font-bold text-qual-700">
        Encerrado
      </span>
    )
  }

  if (status === 'postponed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/40 bg-orange-100 px-2.5 py-0.5 text-[11px] font-bold text-orange-800 dark:border-orange-400/40 dark:bg-orange-500/20 dark:text-orange-300">
        Adiado
      </span>
    )
  }

  return (
    <span className="inline-flex items-center rounded-full border border-gold-500/40 bg-gold-100 px-2.5 py-0.5 text-[11px] font-bold text-gold-800">
      Agendado
    </span>
  )
}
