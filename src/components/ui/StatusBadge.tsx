import type { MatchStatus } from '../../types/domain'

interface StatusBadgeProps {
  status: MatchStatus
}

export function MatchStatusBadge({ status }: StatusBadgeProps) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
        <span className="h-1.5 w-1.5 rounded-full bg-red-card animate-pulse" />
        Em andamento
      </span>
    )
  }

  if (status === 'finished') {
    return (
      <span className="inline-flex items-center rounded-full bg-pitch-100 px-2.5 py-0.5 text-[11px] font-semibold text-pitch-800">
        Encerrado
      </span>
    )
  }

  return (
    <span className="inline-flex items-center rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink-muted">
      Agendado
    </span>
  )
}
