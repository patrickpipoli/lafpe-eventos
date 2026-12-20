import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import type {
  Athlete,
  Championship,
  ComputedDisciplineRow,
  Match,
  MatchEvent,
  Team,
} from '../types/domain'
import { resolveChampionshipLogo } from './championshipTheme'
import { formatMatchDayLabel } from './tournamentEngine'

export interface ExportScoresheetPdfParams {
  championship: Championship
  match: Match
  homeTeam: Team
  awayTeam: Team
  homeAthletes: Athlete[]
  awayAthletes: Athlete[]
  disciplineMap: Map<string, ComputedDisciplineRow>
  /** Optional live/unsaved draft values when exporting directly from the open scoresheet modal */
  draftOverride?: {
    homeScore: number
    awayScore: number
    homePenalties: number | null
    awayPenalties: number | null
    status: Match['status']
    events: MatchEvent[]
    notes?: string
  }
}

function hexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex) return fallback
  const clean = hex.replace('#', '').trim()
  if (clean.length !== 6) return fallback
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return fallback
  return [r, g, b]
}

function slugifyFilePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
}

async function loadImageAsDataUrl(src: string | null | undefined): Promise<string | null> {
  if (!src) return null
  if (src.startsWith('data:image/png') || src.startsWith('data:image/jpeg')) {
    return src
  }
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.crossOrigin = 'anonymous'
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Image load failed'))
      el.src = src
    })
    const maxEdge = 180
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || maxEdge, img.naturalHeight || maxEdge))
    const w = Math.max(1, Math.round((img.naturalWidth || maxEdge) * scale))
    const h = Math.max(1, Math.round((img.naturalHeight || maxEdge) * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

const STATUS_LABELS: Record<Match['status'], string> = {
  scheduled: 'AGENDADO',
  live: 'EM ANDAMENTO',
  finished: 'ENCERRADO',
  postponed: 'ADIADO',
}

const EVENT_TYPE_LABELS: Record<MatchEvent['type'], string> = {
  goal: 'Gol',
  own_goal: 'Gol contra',
  yellow_card: 'Cartão Amarelo (CA)',
  red_card: 'Cartão Vermelho (CV)',
}

export async function exportScoresheetPdf({
  championship,
  match,
  homeTeam,
  awayTeam,
  homeAthletes,
  awayAthletes,
  disciplineMap,
  draftOverride,
}: ExportScoresheetPdfParams): Promise<string> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 12
  const contentWidth = pageWidth - marginX * 2

  const primaryRgb = hexToRgb(championship.brandColors?.primary, [17, 17, 17])
  const accentRgb = hexToRgb(championship.brandColors?.accent, [245, 196, 0])

  const homeScore = draftOverride ? draftOverride.homeScore : (match.homeScore ?? 0)
  const awayScore = draftOverride ? draftOverride.awayScore : (match.awayScore ?? 0)
  const homePen = draftOverride ? draftOverride.homePenalties : (match.homePenalties ?? null)
  const awayPen = draftOverride ? draftOverride.awayPenalties : (match.awayPenalties ?? null)
  const status = draftOverride ? draftOverride.status : match.status
  const events = draftOverride ? draftOverride.events : match.events
  const notes = (draftOverride ? draftOverride.notes : match.notes)?.trim() || ''

  const hasScore =
    draftOverride !== undefined || (match.homeScore !== null && match.awayScore !== null)
  const hasPenalties = homePen !== null && awayPen !== null

  const [lafpeLogo, champLogo, homeLogo, awayLogo] = await Promise.all([
    loadImageAsDataUrl('/lafpe-logo.png'),
    loadImageAsDataUrl(resolveChampionshipLogo(championship)),
    loadImageAsDataUrl(homeTeam.logoUrl),
    loadImageAsDataUrl(awayTeam.logoUrl),
  ])

  // ---------------------------------------------------------------------------
  // 1. OFFICIAL HEADER BANNER
  // ---------------------------------------------------------------------------
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2])
  doc.rect(0, 0, pageWidth, 34, 'F')
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2])
  doc.rect(0, 34, pageWidth, 1.8, 'F')

  if (lafpeLogo) {
    doc.addImage(lafpeLogo, 'PNG', marginX, 5, 22, 22)
  }
  if (champLogo) {
    doc.setFillColor(255, 255, 255)
    doc.roundedRect(pageWidth - marginX - 22, 5, 22, 22, 3, 3, 'F')
    doc.addImage(champLogo, 'PNG', pageWidth - marginX - 20.5, 6.5, 19, 19)
  }

  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2])
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('SÚMULA OFICIAL DE PARTIDA • LAFPE EVENTOS ESPORTIVOS (@lafpeeventos)', pageWidth / 2, 10.5, {
    align: 'center',
  })

  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12.5)
  const titleLines = doc.splitTextToSize(championship.name.toUpperCase(), contentWidth - 52)
  doc.text(titleLines.slice(0, 2), pageWidth / 2, 17, { align: 'center' })

  const dateText = match.scheduledDate ? formatMatchDayLabel(match.scheduledDate) : 'Data a definir'
  const timeText = match.scheduledTime ? ` • ${match.scheduledTime}` : ''
  const venueText = match.venue ? ` • ${match.venue}` : ''
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(228, 228, 231)
  doc.text(
    `${match.roundLabel}${match.bracketSlot ? ` (${match.bracketSlot})` : ''} • ${dateText}${timeText}${venueText}`,
    pageWidth / 2,
    29.5,
    { align: 'center', maxWidth: contentWidth - 50 },
  )

  // ---------------------------------------------------------------------------
  // 2. SCOREBOARD BOX
  // ---------------------------------------------------------------------------
  let cursorY = 41
  doc.setFillColor(248, 248, 250)
  doc.setDrawColor(220, 220, 225)
  doc.roundedRect(marginX, cursorY, contentWidth, hasPenalties ? 27 : 22, 3, 3, 'FD')

  // Status badge
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2])
  doc.roundedRect(pageWidth / 2 - 17, cursorY + 2, 34, 4.8, 1.5, 1.5, 'F')
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2])
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text(STATUS_LABELS[status], pageWidth / 2, cursorY + 5.4, { align: 'center' })

  // Home team (left)
  if (homeLogo) {
    doc.addImage(homeLogo, 'PNG', marginX + 4, cursorY + 4.5, 13, 13)
  } else {
    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2])
    doc.roundedRect(marginX + 4, cursorY + 4.5, 13, 13, 2, 2, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(7.5)
    doc.text(homeTeam.shortName.slice(0, 4), marginX + 10.5, cursorY + 12.2, { align: 'center' })
  }

  doc.setTextColor(20, 20, 24)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(homeTeam.name, marginX + 20, cursorY + 11.5, { maxWidth: 62 })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(100, 100, 110)
  doc.text(`MANDANTE • ${homeTeam.shortName}`, marginX + 20, cursorY + 16)

  // Center Score
  doc.setTextColor(17, 17, 17)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text(
    hasScore ? `${homeScore}  ×  ${awayScore}` : '—  ×  —',
    pageWidth / 2,
    cursorY + 15.5,
    { align: 'center' },
  )

  if (hasPenalties) {
    doc.setFontSize(8.5)
    doc.setTextColor(140, 105, 0)
    doc.text(`Pênaltis: ${homePen} × ${awayPen}`, pageWidth / 2, cursorY + 23, { align: 'center' })
  }

  // Away team (right)
  if (awayLogo) {
    doc.addImage(awayLogo, 'PNG', pageWidth - marginX - 17, cursorY + 4.5, 13, 13)
  } else {
    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2])
    doc.roundedRect(pageWidth - marginX - 17, cursorY + 4.5, 13, 13, 2, 2, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(7.5)
    doc.text(awayTeam.shortName.slice(0, 4), pageWidth - marginX - 10.5, cursorY + 12.2, {
      align: 'center',
    })
  }

  doc.setTextColor(20, 20, 24)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(awayTeam.name, pageWidth - marginX - 20, cursorY + 11.5, {
    align: 'right',
    maxWidth: 62,
  })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(100, 100, 110)
  doc.text(`VISITANTE • ${awayTeam.shortName}`, pageWidth - marginX - 20, cursorY + 16, {
    align: 'right',
  })

  cursorY += hasPenalties ? 32 : 27

  // ---------------------------------------------------------------------------
  // 3. MATCH EVENTS (GOALS & CARDS IN THIS MATCH)
  // ---------------------------------------------------------------------------
  const tallyByAthlete = new Map<string, { goals: number; yellows: number; reds: number }>()
  for (const ev of events) {
    if (!ev.athleteId) continue
    const curr = tallyByAthlete.get(ev.athleteId) ?? { goals: 0, yellows: 0, reds: 0 }
    if (ev.type === 'goal') curr.goals += 1
    else if (ev.type === 'yellow_card') curr.yellows += 1
    else if (ev.type === 'red_card') curr.reds += 1
    tallyByAthlete.set(ev.athleteId, curr)
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.setTextColor(20, 20, 24)
  doc.text(`OCORRÊNCIAS DA PARTIDA (${events.length})`, marginX, cursorY)
  cursorY += 2.5

  if (events.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(8.5)
    doc.setTextColor(110, 110, 120)
    doc.text('Nenhum gol ou cartão registrado nesta súmula.', marginX, cursorY + 4)
    cursorY += 9
  } else {
    const eventRows = events.map((ev, idx) => {
      const teamShort = ev.teamId === homeTeam.id ? homeTeam.shortName : awayTeam.shortName
      return [
        String(idx + 1),
        EVENT_TYPE_LABELS[ev.type],
        teamShort,
        ev.athleteName,
        ev.notes ?? '—',
      ]
    })

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['#', 'Ocorrência', 'Equipe', 'Atleta / Integrante', 'Obs.']],
      body: eventRows,
      styles: { fontSize: 8, cellPadding: 1.8, textColor: [24, 24, 27] },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      alternateRowStyles: { fillColor: [248, 248, 250] },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 38, fontStyle: 'bold' },
        2: { cellWidth: 20, halign: 'center' },
        4: { cellWidth: 32 },
      },
    })
    cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 12
    cursorY += 6
  }

  // ---------------------------------------------------------------------------
  // 4. TEAM ROSTERS & TECHNICAL STAFF
  // ---------------------------------------------------------------------------
  const renderTeamRosterTable = (team: Team, sideLabel: string, list: Athlete[]) => {
    const players = [...list]
      .filter((a) => a.role === 'athlete')
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
    const staff = [...list]
      .filter((a) => a.role === 'staff')
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))

    if (cursorY > pageHeight - 50) {
      doc.addPage()
      cursorY = 16
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(20, 20, 24)
    doc.text(
      `${sideLabel}: ${team.name} (${players.length} atleta${players.length === 1 ? '' : 's'} · ${staff.length} comissão)`,
      marginX,
      cursorY,
    )
    cursorY += 2.5

    const rows: string[][] = []
    for (const ath of players) {
      const tally = tallyByAthlete.get(ath.id)
      const disc = disciplineMap.get(ath.id)
      const statusText = disc?.isSuspended
        ? `SUSPENSO (${disc.activeSuspensions[0]?.reason ?? 'Punição'})`
        : disc?.isPendingSuspension
          ? `Pendurado (${disc.activeYellowCount} CA)`
          : ath.eligibilityNote || 'Regular'
      rows.push([
        ath.shirtNumber !== undefined ? String(ath.shirtNumber) : '—',
        ath.name,
        ath.position ?? 'Atleta',
        tally && tally.goals > 0 ? String(tally.goals) : '—',
        tally && tally.yellows > 0 ? String(tally.yellows) : '—',
        tally && tally.reds > 0 ? String(tally.reds) : '—',
        statusText,
      ])
    }

    for (const member of staff) {
      const tally = tallyByAthlete.get(member.id)
      const disc = disciplineMap.get(member.id)
      const statusText = disc?.isSuspended
        ? `SUSPENSO (${disc.activeSuspensions[0]?.reason ?? 'Punição'})`
        : member.eligibilityNote || 'Comissão'
      rows.push([
        'CT',
        member.name,
        member.staffTitle || 'Comissão Técnica',
        '—',
        tally && tally.yellows > 0 ? String(tally.yellows) : '—',
        tally && tally.reds > 0 ? String(tally.reds) : '—',
        statusText,
      ])
    }

    if (rows.length === 0) {
      rows.push(['—', 'Nenhum atleta ou integrante cadastrado', '—', '—', '—', '—', '—'])
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [['Nº', 'Nome', 'Função / Pos.', 'Gols', 'CA', 'CV', 'Situação']],
      body: rows,
      styles: { fontSize: 7.5, cellPadding: 1.5, textColor: [24, 24, 27] },
      headStyles: {
        fillColor: primaryRgb,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 7.5,
      },
      alternateRowStyles: { fillColor: [249, 249, 251] },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center', fontStyle: 'bold' },
        2: { cellWidth: 28 },
        3: { cellWidth: 11, halign: 'center' },
        4: { cellWidth: 10, halign: 'center' },
        5: { cellWidth: 10, halign: 'center' },
        6: { cellWidth: 42 },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 6) {
          const val = String(data.cell.raw ?? '')
          if (val.startsWith('SUSPENSO')) {
            data.cell.styles.textColor = [185, 28, 28]
            data.cell.styles.fontStyle = 'bold'
          } else if (val.startsWith('Pendurado')) {
            data.cell.styles.textColor = [161, 98, 7]
            data.cell.styles.fontStyle = 'bold'
          }
        }
      },
    })

    cursorY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 14
    cursorY += 6
  }

  renderTeamRosterTable(homeTeam, 'MANDANTE', homeAthletes)
  renderTeamRosterTable(awayTeam, 'VISITANTE', awayAthletes)

  // ---------------------------------------------------------------------------
  // 5. NOTES & SIGNATURES
  // ---------------------------------------------------------------------------
  if (cursorY > pageHeight - 54) {
    doc.addPage()
    cursorY = 16
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(20, 20, 24)
  doc.text('OBSERVAÇÕES DA ARBITRAGEM / MESÁRIO', marginX, cursorY)
  cursorY += 2.5

  doc.setFillColor(250, 250, 252)
  doc.setDrawColor(212, 212, 216)
  const noteLines = doc.splitTextToSize(
    notes || 'Sem observações adicionais registradas.',
    contentWidth - 6,
  )
  const notesBoxHeight = Math.max(12, noteLines.length * 4.2 + 5)
  doc.roundedRect(marginX, cursorY, contentWidth, notesBoxHeight, 2, 2, 'FD')
  doc.setFont('helvetica', notes ? 'normal' : 'italic')
  doc.setFontSize(8.2)
  doc.setTextColor(notes ? 24 : 120, notes ? 24 : 120, notes ? 27 : 130)
  doc.text(noteLines, marginX + 3, cursorY + 5)
  cursorY += notesBoxHeight + 10

  // Signatures (2x2 grid)
  if (cursorY > pageHeight - 36) {
    doc.addPage()
    cursorY = 20
  }

  const sigLabels = [
    'Árbitro Principal',
    'Mesário / Delegado LAFPE',
    `Capitão / Representante (${homeTeam.shortName})`,
    `Capitão / Representante (${awayTeam.shortName})`,
  ]
  const colW = (contentWidth - 10) / 2
  sigLabels.forEach((label, i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = marginX + col * (colW + 10)
    const y = cursorY + row * 15
    doc.setDrawColor(140, 140, 150)
    doc.line(x, y + 6, x + colW, y + 6)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.setTextColor(80, 80, 90)
    doc.text(label, x + colW / 2, y + 10, { align: 'center' })
  })

  // ---------------------------------------------------------------------------
  // 6. OFFICIAL FOOTER ON ALL PAGES
  // ---------------------------------------------------------------------------
  const totalPages = doc.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    doc.setDrawColor(225, 225, 230)
    doc.line(marginX, pageHeight - 11, pageWidth - marginX, pageHeight - 11)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.2)
    doc.setTextColor(110, 110, 120)
    doc.text(
      'LAFPE Eventos Esportivos (@lafpeeventos) • https://lafpe.online • Desenvolvido por Digital Lab (somosdigitallab.site)',
      marginX,
      pageHeight - 6.5,
    )
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 6.5, {
      align: 'right',
    })
  }

  const fileName = [
    'sumula',
    slugifyFilePart(homeTeam.shortName || homeTeam.name),
    'x',
    slugifyFilePart(awayTeam.shortName || awayTeam.name),
    slugifyFilePart(match.bracketSlot || match.roundLabel),
    match.scheduledDate ?? new Date().toISOString().slice(0, 10),
  ]
    .filter(Boolean)
    .join('-') + '.pdf'

  doc.save(fileName)
  return fileName
}
