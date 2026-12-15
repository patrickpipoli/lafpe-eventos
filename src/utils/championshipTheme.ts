import type { Championship, ChampionshipBrandColors } from '../types/domain'
import { isIguapeChampionship } from './matchCardCanvas'

export const DEFAULT_BRAND_COLORS: ChampionshipBrandColors = {
  primary: '#0A0B0D',
  secondary: '#1D2027',
  accent: '#F5C400',
}

export interface BrandColorPreset {
  id: string
  label: string
  colors: ChampionshipBrandColors
}

export const BRAND_COLOR_PRESETS: BrandColorPreset[] = [
  {
    id: 'lafpe-gold',
    label: 'LAFPE Preto & Ouro',
    colors: { primary: '#0A0B0D', secondary: '#1D2027', accent: '#F5C400' },
  },
  {
    id: 'cajati-oficial',
    label: 'Cajati Azul, Verde & Ouro',
    colors: { primary: '#0F3D8A', secondary: '#0B5D36', accent: '#F5B700' },
  },
  {
    id: 'cajati-verde',
    label: 'Verde & Dourado',
    colors: { primary: '#0B3B2B', secondary: '#14532D', accent: '#F5C400' },
  },
  {
    id: 'azul-royal',
    label: 'Azul Royal & Ouro',
    colors: { primary: '#0F2557', secondary: '#1E3A8A', accent: '#FACC15' },
  },
  {
    id: 'rubro-negro',
    label: 'Rubro-Negro',
    colors: { primary: '#18181B', secondary: '#7F1D1D', accent: '#F59E0B' },
  },
  {
    id: 'azul-celeste',
    label: 'Marinho & Celeste',
    colors: { primary: '#0C1E35', secondary: '#164E63', accent: '#38BDF8' },
  },
  {
    id: 'esmeralda-branco',
    label: 'Esmeralda & Laranja',
    colors: { primary: '#064E3B', secondary: '#065F46', accent: '#FB923C' },
  },
]

const HEX_RE = /^#[0-9A-Fa-f]{6}$/

export function normalizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback
  const trimmed = value.trim()
  if (HEX_RE.test(trimmed)) return trimmed.toUpperCase()
  if (/^[0-9A-Fa-f]{6}$/.test(trimmed)) return `#${trimmed.toUpperCase()}`
  return fallback
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex, '#0A0B0D').slice(1)
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  }
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  const toLinear = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
}

/** Returns high-contrast foreground text color (#FFFFFF or #0A0B0D) for any background hex. */
export function getContrastTextColor(bgHex: string): '#FFFFFF' | '#0A0B0D' {
  return relativeLuminance(bgHex) > 0.42 ? '#0A0B0D' : '#FFFFFF'
}

/** Mixes a hex color toward dark (#0A0B0D) or light (#FFFFFF) for safe banner gradients. */
export function mixHex(hexA: string, hexB: string, ratio: number): string {
  const a = hexToRgb(hexA)
  const b = hexToRgb(hexB)
  const t = Math.max(0, Math.min(1, ratio))
  const r = Math.round(a.r + (b.r - a.r) * t)
  const g = Math.round(a.g + (b.g - a.g) * t)
  const bl = Math.round(a.b + (b.b - a.b) * t)
  return `#${[r, g, bl].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

export function resolveChampionshipColors(championship?: Championship | null): ChampionshipBrandColors {
  if (!championship?.brandColors) return DEFAULT_BRAND_COLORS
  return {
    primary: normalizeHexColor(championship.brandColors.primary, DEFAULT_BRAND_COLORS.primary),
    secondary: normalizeHexColor(championship.brandColors.secondary, DEFAULT_BRAND_COLORS.secondary),
    accent: normalizeHexColor(championship.brandColors.accent, DEFAULT_BRAND_COLORS.accent),
  }
}

export function resolveChampionshipLogo(championship?: Championship | null): string | null {
  if (!championship) return null
  if (championship.logoUrl && championship.logoUrl.trim()) {
    return championship.logoUrl.trim()
  }
  if (isIguapeChampionship(championship)) {
    return '/iguape-brasao.png'
  }
  return null
}

/**
 * Applies CSS custom properties for the active championship on :root so banners,
 * active tabs, accent bars and badges automatically reflect the selected tournament
 * while preserving readable contrast in both Light and Dark modes.
 */
export function applyChampionshipThemeVars(championship?: Championship | null): void {
  if (typeof document === 'undefined') return
  const colors = resolveChampionshipColors(championship)
  const root = document.documentElement

  // Ensure banner surface stays rich & readable with white text even if user picks a light primary
  const bannerPrimary =
    relativeLuminance(colors.primary) > 0.35
      ? mixHex(colors.primary, '#0A0B0D', 0.58)
      : colors.primary
  const bannerSecondary =
    relativeLuminance(colors.secondary) > 0.38
      ? mixHex(colors.secondary, '#0A0B0D', 0.55)
      : colors.secondary

  const accentRgb = hexToRgb(colors.accent)
  const primaryRgb = hexToRgb(colors.primary)

  root.style.setProperty('--champ-primary', colors.primary)
  root.style.setProperty('--champ-secondary', colors.secondary)
  root.style.setProperty('--champ-accent', colors.accent)
  root.style.setProperty('--champ-on-primary', getContrastTextColor(colors.primary))
  root.style.setProperty('--champ-on-accent', getContrastTextColor(colors.accent))
  root.style.setProperty('--champ-banner-start', bannerPrimary)
  root.style.setProperty('--champ-banner-end', bannerSecondary)
  root.style.setProperty(
    '--champ-accent-soft',
    `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.16)`,
  )
  root.style.setProperty(
    '--champ-accent-border',
    `rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}, 0.42)`,
  )
  root.style.setProperty(
    '--champ-primary-soft',
    `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, 0.12)`,
  )
}
