import { useRef, useState } from 'react'
import { Check, ImagePlus, Palette, RotateCcw, Trash2 } from 'lucide-react'
import type { ChampionshipBrandColors } from '../../types/domain'
import {
  BRAND_COLOR_PRESETS,
  DEFAULT_BRAND_COLORS,
  getContrastTextColor,
  normalizeHexColor,
} from '../../utils/championshipTheme'
import { processLogoFile } from '../../utils/imageUpload'

interface ChampionshipIdentityFieldsProps {
  championshipName: string
  logoUrl: string | null
  colors: ChampionshipBrandColors
  onChangeLogo: (nextLogo: string | null) => void
  onChangeColors: (nextColors: ChampionshipBrandColors) => void
  compact?: boolean
}

export function ChampionshipIdentityFields({
  championshipName,
  logoUrl,
  colors,
  onChangeLogo,
  onChangeColors,
  compact = false,
}: ChampionshipIdentityFieldsProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadError(null)
    setProcessing(true)
    try {
      const dataUrl = await processLogoFile(file, 256)
      onChangeLogo(dataUrl)
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Erro ao processar imagem.')
    } finally {
      setProcessing(false)
    }
  }

  const updateColor = (key: keyof ChampionshipBrandColors, raw: string) => {
    onChangeColors({
      ...colors,
      [key]: raw.startsWith('#') ? raw.toUpperCase() : `#${raw.toUpperCase()}`,
    })
  }

  const accentText = getContrastTextColor(normalizeHexColor(colors.accent, '#F5C400'))

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* Live Mini-Banner Preview */}
      <div
        className="relative overflow-hidden rounded-xl border border-border p-3.5 text-white shadow-xs"
        style={{
          background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%)`,
        }}
      >
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: colors.accent }}
        />
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/25 bg-white/95 p-1 shadow-xs">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt="Logo do campeonato"
                  className="h-full w-full object-contain"
                />
              ) : (
                <Palette className="h-5 w-5 text-pitch-700" />
              )}
            </div>
            <div className="min-w-0">
              <span
                className="inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider"
                style={{ backgroundColor: colors.accent, color: accentText }}
              >
                Prévia da identidade
              </span>
              <p className="mt-1 truncate font-display text-sm font-bold text-white drop-shadow-xs">
                {championshipName.trim() || 'Nome do Campeonato'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Logo Upload */}
      <div className="flex flex-wrap items-center gap-2.5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={processing}
          className="ui-press inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-xs font-bold text-ink hover:border-pitch-700 disabled:opacity-60 cursor-pointer"
        >
          <ImagePlus className="h-4 w-4 text-pitch-800 dark:text-gold-400" />
          <span>{processing ? 'Processando...' : logoUrl ? 'Trocar logo' : 'Enviar logo do campeonato'}</span>
        </button>
        {logoUrl && (
          <button
            type="button"
            onClick={() => onChangeLogo(null)}
            className="ui-press inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-red-700 hover:border-red-card/40 hover:bg-red-100/60 dark:text-red-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Remover logo</span>
          </button>
        )}
        <span className="text-[11px] text-ink-muted">PNG com fundo transparente, JPG ou WebP.</span>
      </div>

      {uploadError && (
        <p className="rounded-lg border border-red-card/30 bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
          {uploadError}
        </p>
      )}

      {/* 3 Dynamic Colors */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-ink">3 cores principais do campeonato</span>
          <button
            type="button"
            onClick={() => onChangeColors(DEFAULT_BRAND_COLORS)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-muted hover:text-ink cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Padrão LAFPE</span>
          </button>
        </div>

        <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(
            [
              { key: 'primary', label: 'Cor primária', hint: 'Topo e fundo principal' },
              { key: 'secondary', label: 'Cor secundária', hint: 'Degradê do banner' },
              { key: 'accent', label: 'Cor de destaque', hint: 'Faixas e selos' },
            ] as const
          ).map((field) => (
            <label
              key={field.key}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-surface p-2.5"
            >
              <input
                type="color"
                value={normalizeHexColor(colors[field.key], DEFAULT_BRAND_COLORS[field.key])}
                onChange={(e) => updateColor(field.key, e.target.value)}
                aria-label={field.label}
                className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
              />
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-ink">{field.label}</span>
                <span className="block truncate text-[10px] text-ink-muted">{field.hint}</span>
                <span className="font-mono text-[11px] font-semibold text-ink-soft">
                  {colors[field.key]}
                </span>
              </div>
            </label>
          ))}
        </div>

        {/* Quick 1-click sports presets */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {BRAND_COLOR_PRESETS.map((preset) => {
            const selected =
              preset.colors.primary.toUpperCase() === colors.primary.toUpperCase() &&
              preset.colors.secondary.toUpperCase() === colors.secondary.toUpperCase() &&
              preset.colors.accent.toUpperCase() === colors.accent.toUpperCase()
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeColors(preset.colors)}
                className={`ui-press inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  selected
                    ? 'border-pitch-900 bg-pitch-900 text-white dark:border-gold-400 dark:bg-gold-500 dark:text-pitch-950'
                    : 'border-border bg-card text-ink hover:border-pitch-600'
                }`}
              >
                <span className="flex items-center -space-x-1">
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-white/80"
                    style={{ backgroundColor: preset.colors.primary }}
                  />
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-white/80"
                    style={{ backgroundColor: preset.colors.secondary }}
                  />
                  <span
                    className="h-3 w-3 rounded-full ring-1 ring-white/80"
                    style={{ backgroundColor: preset.colors.accent }}
                  />
                </span>
                <span>{preset.label}</span>
                {selected && <Check className="h-3 w-3" />}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
