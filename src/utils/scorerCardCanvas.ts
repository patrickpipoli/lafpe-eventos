import type { Athlete, Championship, Team } from '../types/domain'
import {
  getContrastTextColor,
  resolveChampionshipColors,
  resolveChampionshipLogo,
} from './championshipTheme'
import type { RenderedMatchCard, ShareCardFormat } from './matchCardCanvas'
import { formatShortBrDate } from './tournamentEngine'

export interface RenderScorerCardInput {
  championship: Championship
  athlete: Athlete
  team: Team
  goals: number
  rank: number
  format: ShareCardFormat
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
  return lines.slice(0, maxLines)
}

function slugifyFile(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function buildScorerShareText(
  championship: Championship,
  athlete: Athlete,
  team: Team,
  goals: number,
  rank: number,
): string {
  const goalWord = goals === 1 ? 'gol' : 'gols'
  const rankLabel = rank === 1 ? '🏆 Líder da Artilharia' : `⚽ ${rank}º lugar na Artilharia`
  return [
    `${rankLabel} — ${championship.shortName}`,
    `${athlete.name} (${team.name}) — ${goals} ${goalWord}`,
    `Acompanhe o ranking completo: https://lafpe.online`,
    `LAFPE Eventos Esportivos (@lafpeeventos) • Digital Lab (somosdigitallab.site)`,
  ].join('\n')
}

export async function renderScorerCardPng({
  championship,
  athlete,
  team,
  goals,
  rank,
  format,
}: RenderScorerCardInput): Promise<RenderedMatchCard> {
  const W = 1080
  const H = format === 'story' ? 1920 : 1350
  const isStory = format === 'story'

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready
    } catch {
      // Fallback to system fonts if needed
    }
  }

  const brandColors = resolveChampionshipColors(championship)
  const champLogoSrc = resolveChampionshipLogo(championship)
  const [lafpeImg, champLogoImg, teamLogoImg] = await Promise.all([
    loadImage('/lafpe-logo.png'),
    champLogoSrc ? loadImage(champLogoSrc) : Promise.resolve(null),
    team.logoUrl ? loadImage(team.logoUrl) : Promise.resolve(null),
  ])

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Não foi possível inicializar o gerador de imagem.')
  }

  // 1. Background — Championship gradient + dark broadcast scrim + radial accent glow + stadium stripes
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H)
  bgGrad.addColorStop(0, brandColors.primary)
  bgGrad.addColorStop(1, brandColors.secondary)
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(10, 11, 13, 0.44)'
  ctx.fillRect(0, 0, W, H)

  const glow = ctx.createRadialGradient(W / 2, H * 0.45, 50, W / 2, H * 0.45, W * 0.72)
  glow.addColorStop(0, `${brandColors.accent}2E`)
  glow.addColorStop(0.55, `${brandColors.accent}0A`)
  glow.addColorStop(1, 'rgba(10, 11, 13, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.022)'
  for (let sx = 0; sx < W; sx += 120) {
    ctx.fillRect(sx, 0, 60, H)
  }

  // Subtle geometric center pitch ring
  const ringY = isStory ? 960 : 690
  ctx.save()
  ctx.strokeStyle = `${brandColors.accent}20`
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(W / 2, ringY, 240, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()

  // Top & bottom accent bars + inner rounded frame
  ctx.fillStyle = brandColors.accent
  ctx.fillRect(0, 0, W, 16)
  ctx.fillRect(0, H - 16, W, 16)

  ctx.strokeStyle = `${brandColors.accent}44`
  ctx.lineWidth = 2
  drawRoundedRect(ctx, 36, 44, W - 72, H - 88, 36)
  ctx.stroke()

  // 2. Top Institutional Header (Championship Logo + Title + LAFPE Logo)
  const headerY = isStory ? 124 : 84
  const logoSize = isStory ? 136 : 120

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
  ctx.fillText('LAFPE • EVENTOS ESPORTIVOS', W / 2, headerY + 10)

  ctx.fillStyle = '#FFFFFF'
  ctx.font = '800 30px "Sora", "Manrope", sans-serif'
  const champLines = wrapLines(ctx, championship.shortName.toUpperCase(), 540, 2)
  champLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, headerY + 46 + idx * 36)
  })

  ctx.fillStyle = '#B8BDC7'
  ctx.font = '600 19px "Manrope", sans-serif'
  ctx.fillText(
    `${championship.realization} • ${championship.city}`,
    W / 2,
    headerY + 50 + champLines.length * 36 + 6,
  )

  // 3. Headline Accent Pill
  const pillY = isStory ? 378 : 272
  const headlineText = rank === 1 ? 'LÍDER DA ARTILHARIA' : 'DESTAQUE DA ARTILHARIA'
  ctx.font = '800 28px "Barlow Condensed", "Sora", sans-serif'
  const pillW = Math.min(W - 140, Math.max(380, ctx.measureText(headlineText).width + 96))
  const pillH = 62
  const pillX = (W - pillW) / 2

  ctx.fillStyle = brandColors.accent
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 999)
  ctx.fill()

  ctx.fillStyle = getContrastTextColor(brandColors.accent)
  ctx.textBaseline = 'middle'
  ctx.fillText(headlineText, W / 2, pillY + pillH / 2 + 1)

  // 4. Main Scorer Spotlight Board
  const boardX = 76
  const boardW = W - 152
  const boardY = isStory ? 500 : 374
  const boardH = isStory ? 1040 : 736

  ctx.fillStyle = 'rgba(18, 20, 26, 0.94)'
  drawRoundedRect(ctx, boardX, boardY, boardW, boardH, 36)
  ctx.fill()
  ctx.strokeStyle = `${brandColors.accent}59`
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Rank Badge inside top of board
  const rankBadgeY = boardY + (isStory ? 56 : 38)
  const rankText = `${rank}º LUGAR NA ARTILHARIA`
  ctx.font = '800 22px "Sora", sans-serif'
  const rankW = Math.max(280, ctx.measureText(rankText).width + 56)
  const rankH = 48
  ctx.fillStyle = `${brandColors.accent}24`
  drawRoundedRect(ctx, W / 2 - rankW / 2, rankBadgeY, rankW, rankH, 999)
  ctx.fill()
  ctx.strokeStyle = `${brandColors.accent}70`
  ctx.lineWidth = 2
  ctx.stroke()

  ctx.fillStyle = brandColors.accent
  ctx.textBaseline = 'middle'
  ctx.fillText(rankText, W / 2, rankBadgeY + rankH / 2 + 1)

  // Team Shield
  const shieldSize = isStory ? 240 : 196
  const sx = W / 2 - shieldSize / 2
  const sy = rankBadgeY + rankH + (isStory ? 56 : 36)

  if (teamLogoImg) {
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 12
    ctx.fillStyle = '#FFFFFF'
    drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 36)
    ctx.fill()
    ctx.restore()

    const pad = 18
    const avail = shieldSize - pad * 2
    const ratio = teamLogoImg.width / teamLogoImg.height
    const drawW = ratio >= 1 ? avail : avail * ratio
    const drawH = ratio >= 1 ? avail / ratio : avail
    ctx.drawImage(
      teamLogoImg,
      sx + (shieldSize - drawW) / 2,
      sy + (shieldSize - drawH) / 2,
      drawW,
      drawH,
    )

    ctx.strokeStyle = `${brandColors.accent}88`
    ctx.lineWidth = 3.5
    drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 36)
    ctx.stroke()
  } else {
    ctx.save()
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
    ctx.shadowBlur = 28
    ctx.shadowOffsetY = 12
    ctx.fillStyle = team.primaryColor
    drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 36)
    ctx.fill()
    ctx.restore()

    ctx.save()
    drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 36)
    ctx.clip()
    ctx.fillStyle = team.accentColor
    ctx.fillRect(sx, sy + shieldSize - 18, shieldSize, 18)
    ctx.restore()

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
    ctx.lineWidth = 3
    drawRoundedRect(ctx, sx, sy, shieldSize, shieldSize, 36)
    ctx.stroke()

    ctx.fillStyle = '#FFFFFF'
    ctx.textBaseline = 'middle'
    ctx.font = `800 ${isStory ? 80 : 66}px "Barlow Condensed", "Sora", sans-serif`
    ctx.fillText(team.shortName, W / 2, sy + shieldSize / 2 - 4)
  }

  // Athlete Name (up to 2 lines)
  const nameY = sy + shieldSize + (isStory ? 54 : 36)
  ctx.fillStyle = '#FFFFFF'
  ctx.textBaseline = 'top'
  const upperName = athlete.name.trim().toUpperCase()
  const nameFontSize = upperName.length > 22 ? 42 : 50
  ctx.font = `800 ${nameFontSize}px "Sora", "Manrope", sans-serif`
  const nameLines = wrapLines(ctx, upperName, boardW - 96, 2)
  const nameLineHeight = nameFontSize + 10
  nameLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, nameY + idx * nameLineHeight)
  })

  // Team Name Subtitle
  const teamLabelY = nameY + nameLines.length * nameLineHeight + 12
  ctx.fillStyle = '#CBD5E1'
  ctx.font = '700 26px "Manrope", "Sora", sans-serif'
  ctx.fillText(team.name.toUpperCase(), W / 2, teamLabelY)

  // Big Goals Counter Box
  const goalBoxW = isStory ? 440 : 400
  const goalBoxH = isStory ? 196 : 160
  const goalBoxX = W / 2 - goalBoxW / 2
  const goalBoxY = boardY + boardH - goalBoxH - (isStory ? 76 : 46)

  ctx.fillStyle = '#0A0B0D'
  drawRoundedRect(ctx, goalBoxX, goalBoxY, goalBoxW, goalBoxH, 28)
  ctx.fill()
  ctx.strokeStyle = brandColors.accent
  ctx.lineWidth = 3.5
  ctx.stroke()

  ctx.fillStyle = brandColors.accent
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${isStory ? 106 : 88}px "Barlow Condensed", "Sora", sans-serif`
  ctx.fillText(String(goals), W / 2, goalBoxY + goalBoxH * 0.44)

  ctx.fillStyle = '#E5E7EB'
  ctx.font = '800 22px "Sora", sans-serif'
  ctx.fillText(
    goals === 1 ? 'GOL MARCADO' : 'GOLS MARCADOS',
    W / 2,
    goalBoxY + goalBoxH * 0.8,
  )

  // Bulletin tag if available
  const metaY = boardY + boardH + (isStory ? 56 : 34)
  if (championship.bulletinLabel || championship.bulletinDate) {
    const bullText = [
      championship.bulletinLabel,
      championship.bulletinDate ? formatShortBrDate(championship.bulletinDate) : null,
    ]
      .filter(Boolean)
      .join(' • ')
    ctx.fillStyle = '#E2E8F0'
    ctx.font = '600 21px "Manrope", sans-serif'
    ctx.textBaseline = 'top'
    ctx.fillText(bullText, W / 2, metaY)
  }

  // 5. Institutional Footer
  const footerY = H - (isStory ? 132 : 106)
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(96, footerY - 22)
  ctx.lineTo(W - 96, footerY - 22)
  ctx.stroke()

  ctx.fillStyle = brandColors.accent
  ctx.font = '800 22px "Sora", sans-serif'
  ctx.textBaseline = 'top'
  ctx.fillText('@lafpeeventos  •  https://lafpe.online', W / 2, footerY)

  ctx.fillStyle = '#9CA3AF'
  ctx.font = '600 18px "Manrope", sans-serif'
  ctx.fillText('Plataforma oficial LAFPE • Digital Lab (somosdigitallab.site)', W / 2, footerY + 34)

  const dataUrl = canvas.toDataURL('image/png')
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b)
      else reject(new Error('Falha ao gerar imagem PNG do artilheiro.'))
    }, 'image/png')
  })

  const fileName = `lafpe-artilheiro-${slugifyFile(athlete.name)}-${format}.png`
  return { blob, dataUrl, fileName }
}
