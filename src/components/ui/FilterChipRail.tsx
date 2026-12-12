import type { ReactNode } from 'react'

export interface FilterChipOption<T extends string> {
  value: T
  label: string
  count?: number
  icon?: ReactNode
}

export interface FilterChipRailProps<T extends string> {
  options: Array<FilterChipOption<T>>
  value: T
  onChange: (value: T) => void
  ariaLabel: string
  tone?: 'dark' | 'pitch'
  bleedMobile?: boolean
}

export function FilterChipRail<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  tone = 'dark',
  bleedMobile = true,
}: FilterChipRailProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`no-scrollbar flex items-center gap-1.5 overflow-x-auto py-0.5 ${
        bleedMobile ? '-mx-4 px-4 sm:mx-0 sm:px-0' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value
        const activeStyle =
          tone === 'pitch'
            ? 'border-pitch-900 bg-pitch-900 text-white shadow-xs dark:border-gold-500 dark:bg-gold-500 dark:text-pitch-950'
            : 'border-pitch-950 bg-pitch-950 text-white shadow-xs dark:border-gold-500 dark:bg-gold-500 dark:text-pitch-950'
        const idleStyle =
          'border-border bg-card text-ink-muted hover:border-pitch-600/40 hover:text-ink'

        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`ui-press inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-xs font-bold cursor-pointer ${
              active ? activeStyle : idleStyle
            }`}
          >
            {opt.icon}
            <span>{opt.label}</span>
            {opt.count !== undefined && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                  active
                    ? 'bg-white/15 text-white dark:bg-pitch-950/15 dark:text-pitch-950'
                    : 'bg-subtle text-ink-muted'
                }`}
              >
                {opt.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
