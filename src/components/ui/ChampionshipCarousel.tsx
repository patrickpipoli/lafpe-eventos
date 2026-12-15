import { useRef } from 'react'
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Trophy,
  Users,
} from 'lucide-react'
import type { ChampionshipDataset, ChampionshipStatus } from '../../types/domain'
import { resolveChampionshipLogo } from '../../utils/championshipTheme'

interface ChampionshipCarouselProps {
  datasets: ChampionshipDataset[]
  activeChampionshipId: string
  onSelectChampionship: (championshipId: string) => void
}

const STATUS_META: Record<ChampionshipStatus, { label: string; dotClass: string }> = {
  draft: { label: 'Em preparação', dotClass: 'bg-zinc-300' },
  group_stage: { label: 'Fase de Grupos', dotClass: 'bg-emerald-400' },
  knockout: { label: 'Mata-Mata', dotClass: 'bg-amber-400' },
  finished: { label: 'Encerrado', dotClass: 'bg-sky-400' },
}

export function ChampionshipCarousel({
  datasets,
  activeChampionshipId,
  onSelectChampionship,
}: ChampionshipCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null)

  if (datasets.length === 0) return null

  const scrollTrack = (direction: 'prev' | 'next') => {
    const el = trackRef.current
    if (!el) return
    const delta = Math.max(320, Math.round(el.clientWidth * 0.78))
    el.scrollBy({
      left: direction === 'next' ? delta : -delta,
      behavior: 'smooth',
    })
  }

  return (
    <section aria-label="Campeonatos disponíveis" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Trophy className="h-4 w-4 shrink-0 text-gold-800" />
          <h2 className="truncate text-sm font-extrabold uppercase tracking-wider text-ink">
            Campeonatos LAFPE
          </h2>
          <span className="shrink-0 rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-bold text-ink-muted tabular-nums">
            {datasets.length}
          </span>
        </div>

        {datasets.length > 1 && (
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollTrack('prev')}
              aria-label="Campeonato anterior"
              className="ui-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-gold-500/60 hover:text-ink cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack('next')}
              aria-label="Próximo campeonato"
              className="ui-press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-gold-500/60 hover:text-ink cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Horizontal snap-scroll track on mobile; balanced large cards on desktop */}
      <div
        ref={trackRef}
        className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-1.5 sm:mx-0 sm:px-0 md:gap-4"
      >
        {datasets.map((ds) => {
          const { championship, teams, matches } = ds
          const isActive = championship.id === activeChampionshipId
          const logo = resolveChampionshipLogo(championship)
          const statusInfo = STATUS_META[championship.status] ?? STATUS_META.group_stage
          const primary = championship.brandColors?.primary || '#111111'
          const secondary = championship.brandColors?.secondary || '#1f1f1f'
          const accent = championship.brandColors?.accent || '#f5c400'
          const totalPhotos = matches.reduce((acc, m) => acc + (m.photos?.length ?? 0), 0)
          const liveCount = matches.filter((m) => m.status === 'live').length

          return (
            <button
              key={championship.id}
              type="button"
              onClick={() => onSelectChampionship(championship.id)}
              aria-pressed={isActive}
              style={{
                background: `linear-gradient(135deg, ${primary} 0%, ${secondary} 62%, #0c0c0f 100%)`,
                borderColor: isActive ? accent : 'rgba(255,255,255,0.14)',
              }}
              className={`ui-card-interactive group relative flex w-[84vw] max-w-[360px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-2xl border-2 p-4 text-left text-white shadow-sm transition-all cursor-pointer sm:w-[360px] sm:max-w-none md:min-w-[380px] ${
                datasets.length <= 2 ? 'md:flex-1' : 'md:w-[400px]'
              } ${isActive ? 'ring-2 ring-gold-500/40 shadow-md' : 'opacity-90 hover:opacity-100'}`}
            >
              {/* Top dynamic brand accent bar */}
              <span
                aria-hidden="true"
                style={{ backgroundColor: accent }}
                className="absolute inset-x-0 top-0 h-1.5"
              />

              {/* Subtle radial glow */}
              <span
                aria-hidden="true"
                style={{
                  background: `radial-gradient(circle at 88% 18%, ${accent}33 0%, transparent 55%)`,
                }}
                className="pointer-events-none absolute inset-0"
              />

              <div className="relative space-y-3">
                {/* Top row: Logo + Status pills */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {logo ? (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/95 p-1.5 shadow-xs">
                        <img
                          src={logo}
                          alt={`Escudo ${championship.shortName}`}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                        <Trophy className="h-6 w-6" style={{ color: accent }} />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/30 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-xs">
                        <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`} />
                        {statusInfo.label}
                      </span>
                      {liveCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                          Ao vivo
                        </span>
                      )}
                    </div>
                  </div>

                  {isActive && (
                    <span
                      style={{ backgroundColor: accent }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-pitch-950 shadow-xs"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Ativo
                    </span>
                  )}
                </div>

                {/* Title & Location */}
                <div className="space-y-1">
                  <h3 className="line-clamp-2 font-display text-base font-extrabold leading-snug tracking-tight text-white sm:text-lg">
                    {championship.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-white/80">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                      {championship.city}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 shrink-0" style={{ color: accent }} />
                      Temporada {championship.season}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom metrics & CTA */}
              <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold text-white/85 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 opacity-80" />
                    {teams.length} equipes
                  </span>
                  <span>{matches.length} jogos</span>
                  {totalPhotos > 0 && (
                    <span className="inline-flex items-center gap-1">
                      <Camera className="h-3.5 w-3.5 opacity-80" />
                      {totalPhotos}
                    </span>
                  )}
                </div>

                <span
                  style={!isActive ? { color: accent } : undefined}
                  className={`inline-flex items-center gap-1 font-extrabold transition-transform group-hover:translate-x-0.5 ${
                    isActive ? 'text-white/90' : ''
                  }`}
                >
                  {isActive ? 'Em exibição' : 'Abrir'}
                  {!isActive && <ArrowRight className="h-3.5 w-3.5" />}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {/* Compact mobile dots when 2+ championships */}
      {datasets.length > 1 && (
        <div className="flex items-center justify-center gap-1.5 sm:hidden">
          {datasets.map((ds) => {
            const active = ds.championship.id === activeChampionshipId
            return (
              <button
                key={ds.championship.id}
                type="button"
                onClick={() => onSelectChampionship(ds.championship.id)}
                aria-label={`Selecionar ${ds.championship.shortName}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  active ? 'w-6 bg-gold-500' : 'w-2 bg-border'
                }`}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
