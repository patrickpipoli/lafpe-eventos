import { useState } from 'react'
import type { Team } from '../../types/domain'

interface TeamBadgeProps {
  team: Pick<Team, 'name' | 'shortName' | 'primaryColor' | 'accentColor' | 'logoUrl'>
  size?: 'xs' | 'sm' | 'md' | 'lg'
}

const SIZE_CLASSES: Record<NonNullable<TeamBadgeProps['size']>, string> = {
  xs: 'h-6 w-6 text-[10px] rounded-md',
  sm: 'h-7 w-7 text-[11px] rounded-lg',
  md: 'h-9 w-9 text-xs rounded-lg',
  lg: 'h-12 w-12 text-sm rounded-xl',
}

export function TeamBadge({ team, size = 'sm' }: TeamBadgeProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const logoSrc = team.logoUrl?.trim() || null
  const showImage = Boolean(logoSrc && failedSrc !== logoSrc)

  if (showImage && logoSrc) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden bg-white p-0.5 shadow-xs ring-1 ring-black/10 ${SIZE_CLASSES[size]}`}
        title={team.name}
      >
        <img
          src={logoSrc}
          alt={team.name}
          onError={() => setFailedSrc(logoSrc)}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      </span>
    )
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center font-score font-bold tracking-wide text-white shadow-xs ring-1 ring-black/10 ${SIZE_CLASSES[size]}`}
      style={{
        backgroundColor: team.primaryColor,
        borderBottom: `3px solid ${team.accentColor}`,
      }}
      title={team.name}
      aria-hidden="true"
    >
      {team.shortName}
    </span>
  )
}
