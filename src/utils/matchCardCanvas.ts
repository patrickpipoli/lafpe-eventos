import type { Championship, Match, Team } from '../types/domain'
import {
  getContrastTextColor,
  resolveChampionshipColors,
  resolveChampionshipLogo,
} from './championshipTheme'
import { formatMatchDayLabel, formatShortBrDate } from './tournamentEngine'

export type ShareCardFormat = 'feed' | 'story'

export interface RenderMatchCardInput {
  championship: Championship
  match: Match
  homeTeam?: Team | null
  awayTeam?: Team | null
  format: ShareCardFormat
}

export interface RenderedMatchCard {
  blob: Blob
  dataUrl: string
  fileName: string
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const words = text.trim().split(/\s+/)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
      if (lines.length === maxLines - 1) break
    }
  }
  if (current) lines.push(current)

  if (lines.length > maxLines) {
    return lines.slice(0, maxLines)
  }
  return lines
}

function slugifyFile(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function isIguapeChampionship(championship: Championship): boolean {
  const text = `${championship.city} ${championship.name} ${championship.realization}`.toLowerCase()
  return text.includes('iguape') || text.includes('iguapense')
}

export function buildMatchShareText(
  championship: Championship,
  match: Match,
  homeTeam?: Team | null,
  awayTeam?: Team | null,
): string {
  const homeName = homeTeam?.name ?? match.homePlaceholder ?? 'A definir'
  const awayName = awayTeam?.name ?? match.awayPlaceholder ?? 'A definir'
  const hasScore = match.homeScore !== null && match.awayScore !== null
  const matchupLine = hasScore
    ? `${homeName} ${match.homeScore} x ${match.awayScore} ${awayName}`
    : `${homeName} x ${awayName}`

  const parts = [
    `⚽ ${championship.name}`,
    `🏆 ${match.roundLabel}`,
    `🔥 ${matchupLine}`,
  ]

  if (match.status === 'postponed') {
    parts.push('⚠️ PARTIDA ADIADA — nova data a definir')
  } else if (match.scheduledDate || match.scheduledTime) {
    const dayStr = match.scheduledDate ? formatShortBrDate(match.scheduledDate) : 'Data a definir'
    const timeStr = match.scheduledTime ? ` às ${match.scheduledTime}` : ''
    parts.push(`📅 ${dayStr}${timeStr}`)
  }

  if (match.venue) {
    parts.push(`📍 ${match.venue}`)
  }

  parts.push(`Organização: ${championship.organizer} (${championship.instagramHandle})`)
  parts.push('Acompanhe ao vivo: https://lafpe.online')

  return parts.join('\n')
}

export async function renderMatchCardPng({
  championship,
  match,
  homeTeam,
  awayTeam,
  format,
}: RenderMatchCardInput): Promise<RenderedMatchCard> {
  const W = 1080
  const H = format === 'story' ? 1920 : 1350
  const isStory = format === 'story'

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready
    } catch {
      // Proceed with fallback system fonts if font readiness fails
    }
  }

  const brandColors = resolveChampionshipColors(championship)
  const champLogoSrc = resolveChampionshipLogo(championship)
  const [lafpeImg, champLogoImg, homeLogoImg, awayLogoImg] = await Promise.all([
    loadImage('/lafpe-logo.png'),
    champLogoSrc ? loadImage(champLogoSrc) : Promise.resolve(null),
    homeTeam?.logoUrl ? loadImage(homeTeam.logoUrl) : Promise.resolve(null),
    awayTeam?.logoUrl ? loadImage(awayTeam.logoUrl) : Promise.resolve(null),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Não foi possível inicializar o gerador de imagem.')
  }

  // 1. Background — Championship primary/secondary gradient + stadium stripes
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
  bgGrad.addColorStop(0, brandColors.primary)
  bgGrad.addColorStop(1, brandColors.secondary)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  // Subtle dark scrim so white typography always stays crisp
  ctx.fillStyle = 'rgba(10, 11, 13, 0.42)'
  ctx.fillRect(0, 0, W, H)

  const glow = ctx.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.42, W * 0.72)
  glow.addColorStop(0, `${brandColors.accent}2B`)
  glow.addColorStop(0.55, `${brandColors.accent}0A`)
  glow.addColorStop(1, 'rgba(10, 11, 13, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  // Subtle vertical field stripes
  ctx.fillStyle = 'rgba(255, 255, 255, 0.022)'
  for (let sx = 0; sx < W; sx += 120) {
    ctx.fillRect(sx, 0, 60, H)
  }

  // Subtle geometric center pitch ring behind scoreboard
  const ringY = isStory ? 960 : 695
  ctx.save()
  ctx.strokeStyle = `${brandColors.accent}22`
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(W / 2, ringY, 215, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(72, ringY)
  ctx.lineTo(W - 72, ringY)
  ctx.stroke()
  ctx.restore()

  // Outer accent frame
  ctx.fillStyle = brandColors.accent
  ctx.fillRect(0, 0, W, 16)
  ctx.fillRect(0, H - 16, W, 16)

  ctx.strokeStyle = `${brandColors.accent}44`
  ctx.lineWidth = 2
  drawRoundedRect(ctx, 36, 44, W - 72, H - 88, 36)
  ctx.stroke()

  // 2. Top Institutional Header (Championship Logo + Title + LAFPE Logo)
  const headerY = isStory ? 130 : 88
  const logoSize = isStory ? 140 : 124

  if (champLogoImg) {
    const ratio = champLogoImg.width / champLogoImg.height
    const drawH = logoSize
    const drawW = Math.min(logoSize * 1.25, drawH * ratio)
    const finalH = drawW / ratio
    ctx.drawImage(champLogoImg, 84, headerY + (logoSize - finalH) / 2, drawW, finalH)
  }

  if (lafpeImg) {
    const ratio = lafpeImg.width / lafpeImg.height
    const drawH = logoSize
    const drawW = drawH * ratio
    ctx.drawImage(lafpeImg, W - 84 - drawW, headerY, drawW, drawH)
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = brandColors.accent
  ctx.font = '800 22px "Sora", "Manrope", sans-serif'
  ctx.fillText('LAFPE • EVENTOS ESPORTIVOS', W / 2, headerY + 12)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 32px "Sora", "Manrope", sans-serif'
  const champLines = wrapLines(ctx, championship.shortName.toUpperCase(), 540, 2)
  champLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, headerY + 48 + idx * 38)
  })

  ctx.fillStyle = '#B8BDC7'
  ctx.font = '600 20px "Manrope", sans-serif'
  ctx.fillText(
    `${championship.realization} • ${championship.city}`,
    W / 2,
    headerY + 52 + champLines.length * 38 + 6,
  )

  // 3. Stage Accent Pill Badge
  const pillY = isStory ? 390 : 285
  const badgeText = (
    match.bracketSlot
      ? `${match.bracketSlot}  •  ${match.roundLabel}`
      : match.roundLabel
  ).toUpperCase()
  ctx.font = '800 28px "Barlow Condensed", "Sora", sans-serif'
  const pillW = Math.min(W - 140, Math.max(360, ctx.measureText(badgeText).width + 88))
  const pillH = 64
  const pillX = (W - pillW) / 2

  ctx.fillStyle = brandColors.accent
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999)
  ctx.fill()

  ctx.fillStyle = getContrastTextColor(brandColors.accent)
  ctx.textBaseline = 'middle'
  ctx.fillText(badgeText, W / 2, pillY + pillH / 2 + 1)

  // "PRÓXIMO JOGO" / "RESULTADO OFICIAL" subtitle
  const subTitleY = pillY + pillH + 34
  ctx.fillStyle = '#E5E7EB'
  ctx.font = '700 22px "Sora", sans-serif'
  const statusHeadline =
    match.status === 'finished'
      ? 'RESULTADO OFICIAL'
      : match.status === 'live'
        ? 'EM ANDAMENTO AGORA'
        : match.status === 'postponed'
          ? 'PARTIDA ADIADA'
          : 'CONFRONTO CONFIRMADO'
  ctx.fillText(statusHeadline, W / 2, subTitleY)

  // 4. Main Matchup Card Area
  const boardY = isStory ? 590 : 440
  const boardH = isStory ? 680 : 480
  const boardX = 68
  const boardW = W - 136

  ctx.fillStyle = 'rgba(20, 22, 27, 0.94)'
  drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 32)
  ctx.fill()
  ctx.strokeStyle = 'rgba(245, 196, 0, 0.35)'
  ctx.lineWidth = 2.5
  ctx.stroke()

  const centerY = boardY + boardH / 2
  const leftCenterX = boardX + boardW * 0.25
  const rightCenterX = boardX + boardW * 0.75

  const drawClubCrest = (
    team: Team | null | undefined,
    placeholder: string | undefined,
    cx: number,
    logoImg: HTMLImageElement | null,
  ) => {
    const shieldSize = isStory ? 190 : 168
    const sx = cx - shieldSize / 2
    const sy = centerY - shieldSize / 2 - 48

    if (logoImg) {
      ctx.save()
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 12
      ctx.fillStyle = '#FFFFFF'
      drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 32)
      ctx.fill()
      ctx.restore()

      const pad = 16
      const avail = shieldSize - pad * 2
      const ratio = logoImg.width / logoImg.height
      const drawW = ratio >= 1 ? avail : avail * ratio
      const drawH = ratio >= 1 ? avail / ratio : avail
      ctx.drawImage(
        logoImg,
        sx + (shieldSize - drawW) / 2,
        sy + (shieldSize - drawH) / 2,
        drawW,
        drawH,
      )

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'
      ctx.lineWidth = 3
      drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 32)
      ctx.stroke()
    } else {
      // Shadow glow
      ctx.save()
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
      ctx.shadowBlur = 24
      ctx.shadowOffsetY = 12
      ctx.fillStyle = team?.primaryColor ?? '#262932'
      drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 32)
      ctx.fill()
      ctx.restore()

      // Bottom accent stripe inside badge
      ctx.save()
      drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 32)
      ctx.clip()
      ctx.fillStyle = team?.accentColor ?? '#F5C400'
      ctx.fillRect(sx, sy + shieldSize - 16, shieldSize, 16)
      ctx.restore()

      // Crisp gold-tinted outline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)'
      ctx.lineWidth = 3
      drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 32)
      ctx.stroke()

      // Short name
      ctx.fillStyle = '#FFFFFF'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = `800 ${isStory ? 66 : 58}px "Barlow Condensed", "Sora", sans-serif`
      ctx.fillText(team?.shortName ?? '?', cx, sy + shieldSize / 2 - 4)
    }

    // Full team name underneath (auto-wrapped cleanly up to 2 lines)
    const label = (team?.name ?? placeholder ?? 'A DEFINIR').toUpperCase()
    ctx.fillStyle = '#FFFFFF'
    ctx.font = `800 ${label.length > 14 ? 30 : 34}px "Sora", "Manrope", sans-serif`
    ctx.textBaseline = 'top'
    const nameLines = wrapLines(ctx, label, boardW * 0.4, 2)
    nameLines.forEach((line, idx) => {
      ctx.fillText(line, cx, sy + shieldSize + 28 + idx * 40)
    })
  }

  drawClubCrest(homeTeam, match.homePlaceholder, leftCenterX, homeLogoImg)
  drawClubCrest(awayTeam, match.awayPlaceholder, rightCenterX, awayLogoImg)

  // Center VS or Score Pill
  const hasScore = match.homeScore !== null && match.awayScore !== null
  const vsY = centerY - 46

  if (hasScore) {
    const scorePillW = 196
    const scorePillH = 104
    ctx.fillStyle = '#0A0B0D'
    drawRoundedRect(ctx, W / 2 - scorePillW / 2, vsY - scorePillH / 2, scorePillW, scorePillH, 24)
    ctx.fill()
    ctx.strokeStyle = '#F5C400'
    ctx.lineWidth = 3
    ctx.stroke()

    ctx.fillStyle = '#FFFFFF'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 68px "Barlow Condensed", sans-serif'
    ctx.fillText(`${match.homeScore} × ${match.awayScore}`, W / 2, vsY + 3)

    if (
      match.homePenalties !== null &&
      match.homePenalties !== undefined &&
      match.awayPenalties !== null &&
      match.awayPenalties !== undefined
    ) {
      ctx.fillStyle = '#F5C400'
      ctx.font = '700 22px "Manrope", sans-serif'
      ctx.fillText(
        `Pênaltis: ${match.homePenalties} × ${match.awayPenalties}`,
        W / 2,
        vsY + scorePillH / 2 + 28,
      )
    }
  } else {
    ctx.fillStyle = '#F5C400'
    ctx.beginPath()
    ctx.arc(W / 2, vsY, 46, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#0A0B0D'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 44px "Barlow Condensed", "Sora", sans-serif'
    ctx.fillText('VS', W / 2, vsY + 2)
  }

  // 5. Kickoff Date, Time & Venue Strip
  const infoY = boardY + boardH + (isStory ? 64 : 36)
  const infoH = isStory ? 210 : 176
  ctx.fillStyle = '#14161B'
  drawRoundedRect(ctx, boardX, infoY, boardW, infoH, 26)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 2
  ctx.stroke()

  const formatFullWeekday = (isoDate: string): string => {
    const [y, m, d] = isoDate.split('-').map(Number)
    if (!y || !m || !d) return formatMatchDayLabel(isoDate).toUpperCase()
    const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' }).format(
      new Date(y, m - 1, d),
    )
    return weekday.toUpperCase()
  }

  const dateDisplay =
    match.status === 'postponed'
      ? 'JOGO ADIADO'
      : match.scheduledDate
        ? `${formatFullWeekday(match.scheduledDate)}  •  ${formatShortBrDate(match.scheduledDate)}`
        : 'DATA A DEFINIR'
  const timeDisplay =
    match.status === 'postponed'
      ? 'NOVA DATA A DEFINIR'
      : match.scheduledTime
        ? `${match.scheduledTime}`
        : 'HORÁRIO A DEFINIR'

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#F5C400'
  ctx.font = '800 34px "Barlow Condensed", "Sora", sans-serif'
  ctx.fillText(`${dateDisplay}   |   ${timeDisplay}`, W / 2, infoY + (isStory ? 44 : 34))

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '700 28px "Sora", "Manrope", sans-serif'
  ctx.fillText(match.venue.toUpperCase(), W / 2, infoY + (isStory ? 104 : 88))

  ctx.fillStyle = '#A1A6B0'
  ctx.font = '600 20px "Manrope", sans-serif'
  ctx.fillText(championship.city, W / 2, infoY + (isStory ? 148 : 130))

  // 6. Institutional Footer
  const footerY = H - (isStory ? 150 : 112)
  ctx.fillStyle = '#F5C400'
  ctx.font = '800 22px "Sora", sans-serif'
  ctx.fillText(
    `${championship.organizer}  •  ${championship.instagramHandle}`,
    W / 2,
    footerY,
  )

  ctx.fillStyle = '#9CA3AF'
  ctx.font = '600 19px "Manrope", sans-serif'
  ctx.fillText('Acompanhe classificação, jogos e artilharia em lafpe.online', W / 2, footerY + 36)

  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b)
      else reject(new Error('Falha ao gerar imagem PNG do jogo.'))
    }, 'image/png')
  })

  const homeSlug = slugifyFile(homeTeam?.shortName ?? 'time-a')
  const awaySlug = slugifyFile(awayTeam?.shortName ?? 'time-b')
  const fileName = `lafpe-${homeSlug}-x-${awaySlug}-${format}.png`

  return { blob, dataUrl, fileName }
}
