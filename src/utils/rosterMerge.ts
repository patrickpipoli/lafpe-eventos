import type {
  Athlete,
  ChampionshipDataset,
  MemberRole,
} from '../types/domain'

export interface OfficialRosterEntry {
  teamId: string
  name: string
  role: MemberRole
  birthYear?: number
  documentNote?: string
  eligibilityNote?: string
  staffTitle?: string
}

export interface RosterMergeSummary {
  athletes: Athlete[]
  mergedCount: number
  addedCount: number
  unchangedCount: number
}

const NAME_CONNECTORS = new Set(['DA', 'DE', 'DO', 'DAS', 'DOS', 'E'])

const PHONETIC_ALIASES: Record<string, string> = {
  VICTOR: 'VITOR',
  DENIGRI: 'DENEGRI',
  MURILLO: 'MURILO',
  WESLLEY: 'WESLEY',
  MATHEUS: 'MATEUS',
  WILLIAN: 'WILLIAM',
}

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function normalizePersonName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function canonicalTokens(name: string): string[] {
  return normalizePersonName(name)
    .split(' ')
    .filter((token) => token.length > 0 && !NAME_CONNECTORS.has(token))
    .map((token) => PHONETIC_ALIASES[token] ?? token)
}

function isTokenSimilar(a: string, b: string): boolean {
  if (a === b) return true
  // Conservative single-edit tolerance for long names (e.g. typos in bulletins like DENIGRI/DENEGRI)
  if (a.length >= 6 && b.length >= 6 && Math.abs(a.length - b.length) <= 1) {
    let i = 0
    let j = 0
    let edits = 0
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        i += 1
        j += 1
      } else {
        edits += 1
        if (edits > 1) return false
        if (a.length > b.length) i += 1
        else if (b.length > a.length) j += 1
        else {
          i += 1
          j += 1
        }
      }
    }
    if (i < a.length || j < b.length) edits += 1
    return edits <= 1
  }
  return false
}

/**
 * Checks whether two names within the same team refer to the same person,
 * handling diacritics, connectors (DA/DE/DO/DOS/DAS), abbreviated surnames
 * from Boletim 16, reordered middle names, and conservative spelling variants.
 */
export function isSamePersonName(nameA: string, nameB: string): boolean {
  const normA = normalizePersonName(nameA)
  const normB = normalizePersonName(nameB)
  if (!normA || !normB) return false
  if (normA === normB) return true

  const tokensA = canonicalTokens(nameA)
  const tokensB = canonicalTokens(nameB)
  if (tokensA.length === 0 || tokensB.length === 0) return false

  const [shorter, longer] =
    tokensA.length <= tokensB.length ? [tokensA, tokensB] : [tokensB, tokensA]

  // Must share the first name (exact or conservative variant) to prevent false merges
  if (!isTokenSimilar(shorter[0], longer[0])) return false

  // Require at least 2 significant tokens in the shorter name for subset matching
  if (shorter.length < 2) {
    return longer.length === 1 && isTokenSimilar(shorter[0], longer[0])
  }

  // Every significant token in the shorter name must match a distinct token in the longer name
  const used = new Set<number>()
  for (const tok of shorter) {
    let matchedIdx = -1
    for (let idx = 0; idx < longer.length; idx += 1) {
      if (used.has(idx)) continue
      if (isTokenSimilar(tok, longer[idx])) {
        matchedIdx = idx
        break
      }
    }
    if (matchedIdx === -1) return false
    used.add(matchedIdx)
  }

  return true
}

function chooseRicherName(existingName: string, incomingName: string): string {
  const existingTokens = normalizePersonName(existingName).split(' ').filter(Boolean)
  const incomingTokens = normalizePersonName(incomingName).split(' ').filter(Boolean)
  if (incomingTokens.length > existingTokens.length) return incomingName.trim().toUpperCase()
  if (incomingTokens.length < existingTokens.length) return existingName.trim().toUpperCase()
  return incomingName.trim().length >= existingName.trim().length
    ? incomingName.trim().toUpperCase()
    : existingName.trim().toUpperCase()
}

/**
 * Deterministically merges official roster entries into an existing athlete list
 * without duplicating athletes or losing goals, yellow/red cards, suspensions,
 * IDs, or immutable `registeredAt` timestamps.
 */
export function mergeOfficialRosters(
  existingAthletes: Athlete[],
  officialEntries: OfficialRosterEntry[],
  championshipId: string,
  registeredAt: string,
): RosterMergeSummary {
  const result = existingAthletes.map((a) => ({ ...a }))
  const matchedExistingIds = new Set<string>()
  const usedIds = new Set(result.map((a) => a.id))

  let mergedCount = 0
  let addedCount = 0

  for (const entry of officialEntries) {
    const cleanIncomingName = entry.name.trim().toUpperCase()
    if (!cleanIncomingName) continue

    // Find best existing match in the same team & role (not already merged in this pass)
    let matchIdx = result.findIndex(
      (ath) =>
        ath.teamId === entry.teamId &&
        ath.role === entry.role &&
        !matchedExistingIds.has(ath.id) &&
        isSamePersonName(ath.name, cleanIncomingName),
    )

    // Fallback: match same team regardless of role if someone was initially miscategorized
    if (matchIdx === -1) {
      matchIdx = result.findIndex(
        (ath) =>
          ath.teamId === entry.teamId &&
          !matchedExistingIds.has(ath.id) &&
          isSamePersonName(ath.name, cleanIncomingName),
      )
    }

    if (matchIdx !== -1) {
      const current = result[matchIdx]
      matchedExistingIds.add(current.id)

      const nextName = chooseRicherName(current.name, cleanIncomingName)
      const nextBirthYear = entry.birthYear ?? current.birthYear
      const nextDocumentNote = entry.documentNote ?? current.documentNote
      const nextEligibilityNote = entry.eligibilityNote ?? current.eligibilityNote
      const nextStaffTitle = entry.staffTitle ?? current.staffTitle

      const changed =
        nextName !== current.name ||
        nextBirthYear !== current.birthYear ||
        nextDocumentNote !== current.documentNote ||
        nextEligibilityNote !== current.eligibilityNote ||
        nextStaffTitle !== current.staffTitle

      if (changed) {
        result[matchIdx] = {
          ...current,
          name: nextName,
          birthYear: nextBirthYear,
          documentNote: nextDocumentNote,
          eligibilityNote: nextEligibilityNote,
          staffTitle: nextStaffTitle,
        }
        mergedCount += 1
      }
    } else {
      const baseId = `ath-off-${entry.teamId}-${slugify(cleanIncomingName)}`
      let candidateId = baseId.slice(0, 130)
      let suffix = 2
      while (usedIds.has(candidateId)) {
        candidateId = `${baseId.slice(0, 124)}-${suffix}`
        suffix += 1
      }
      usedIds.add(candidateId)

      result.push({
        id: candidateId,
        championshipId,
        teamId: entry.teamId,
        name: cleanIncomingName,
        role: entry.role,
        birthYear: entry.birthYear,
        documentNote: entry.documentNote,
        eligibilityNote: entry.eligibilityNote,
        staffTitle: entry.staffTitle,
        registrationSource: 'official_roster',
        registeredAt,
        baselineGoals: 0,
        baselineYellowCards: [],
        baselineRedCards: [],
        suspensions: [],
      })
      addedCount += 1
    }
  }

  return {
    athletes: result,
    mergedCount,
    addedCount,
    unchangedCount: existingAthletes.length - mergedCount,
  }
}

/**
 * Safely merges official 2026 Iguape rosters, official regulation, official
 * semifinal/final bracket crossing, and missing first-phase metadata into an
 * existing ChampionshipDataset without overwriting live scores, events, or cards.
 */
export function mergeOfficialIguapeUpdates(
  current: ChampionshipDataset,
  officialSeed: ChampionshipDataset,
  officialEntries: OfficialRosterEntry[],
): {
  dataset: ChampionshipDataset
  mergedAthletes: number
  addedAthletes: number
  updatedMatches: number
  addedMatches: number
} {
  const now = new Date().toISOString()

  const rosterResult = mergeOfficialRosters(
    current.athletes,
    officialEntries,
    current.championship.id,
    officialSeed.championship.createdAt,
  )

  // Also restore missing Boletim 16 baseline stats (goals, yellow/red cards, suspensions)
  // and missing eliminated-team athletes without creating duplicate documents.
  const finalAthletes = rosterResult.athletes.map((a) => ({ ...a }))
  let restoredStatsCount = 0
  let restoredMissingSeedAthletes = 0

  for (const seedAth of officialSeed.athletes) {
    const matchIdx = finalAthletes.findIndex(
      (ath) =>
        ath.teamId === seedAth.teamId &&
        ath.role === seedAth.role &&
        isSamePersonName(ath.name, seedAth.name),
    )

    if (matchIdx !== -1) {
      const target = finalAthletes[matchIdx]
      let dirty = false
      const next = { ...target }

      if (next.baselineGoals === 0 && seedAth.baselineGoals > 0) {
        next.baselineGoals = seedAth.baselineGoals
        dirty = true
      }
      if (next.baselineYellowCards.length === 0 && seedAth.baselineYellowCards.length > 0) {
        next.baselineYellowCards = seedAth.baselineYellowCards.map((c) => ({ ...c }))
        dirty = true
      }
      if (next.baselineRedCards.length === 0 && seedAth.baselineRedCards.length > 0) {
        next.baselineRedCards = seedAth.baselineRedCards.map((c) => ({ ...c }))
        dirty = true
      }
      if (next.suspensions.length === 0 && seedAth.suspensions.length > 0) {
        next.suspensions = seedAth.suspensions.map((s) => ({ ...s }))
        dirty = true
      }
      if (dirty) {
        finalAthletes[matchIdx] = next
        restoredStatsCount += 1
      }
    } else {
      finalAthletes.push({ ...seedAth, championshipId: current.championship.id })
      restoredMissingSeedAthletes += 1
    }
  }

  // Merge matches conservatively: never overwrite user-recorded scores, events, or custom status
  const currentMatchById = new Map(current.matches.map((m) => [m.id, m]))
  const nextMatches = current.matches.map((m) => ({ ...m }))
  let updatedMatches = 0
  let addedMatches = 0

  for (const seedMatch of officialSeed.matches) {
    const existing = currentMatchById.get(seedMatch.id)
    if (!existing) {
      nextMatches.push({ ...seedMatch })
      addedMatches += 1
      continue
    }

    const idx = nextMatches.findIndex((m) => m.id === seedMatch.id)
    if (idx === -1) continue

    const target = nextMatches[idx]
    let dirty = false

    // Fix official knockout placeholders & dates when teams aren't set yet
    if (seedMatch.stage === 'semi_final' || seedMatch.stage === 'final') {
      if (
        !target.homeTeamId &&
        !target.awayTeamId &&
        (target.homePlaceholder !== seedMatch.homePlaceholder ||
          target.awayPlaceholder !== seedMatch.awayPlaceholder ||
          target.roundLabel !== seedMatch.roundLabel)
      ) {
        target.homePlaceholder = seedMatch.homePlaceholder
        target.awayPlaceholder = seedMatch.awayPlaceholder
        target.roundLabel = seedMatch.roundLabel
        dirty = true
      }
      if (!target.scheduledDate && seedMatch.scheduledDate) {
        target.scheduledDate = seedMatch.scheduledDate
        dirty = true
      }
      if (!target.scheduledTime && seedMatch.scheduledTime) {
        target.scheduledTime = seedMatch.scheduledTime
        dirty = true
      }
    }

    // Fill missing official dates/times/venues on 1st-phase matches
    if (seedMatch.stage === 'group_stage') {
      if (!target.scheduledDate && seedMatch.scheduledDate) {
        target.scheduledDate = seedMatch.scheduledDate
        dirty = true
      }
      if (!target.scheduledTime && seedMatch.scheduledTime) {
        target.scheduledTime = seedMatch.scheduledTime
        dirty = true
      }
      if (target.venue === 'Estádio Mangueirão' && seedMatch.venue !== 'Estádio Mangueirão') {
        target.venue = seedMatch.venue
        dirty = true
      }
    }

    // Update QF1 postponed status ONLY if literally untouched from the original Boletim 16 seed
    // (never revert an admin's rescheduling where updatedAt, date, time, or venue was modified)
    if (
      seedMatch.id === 'qf-1-icaparano-resenha' &&
      seedMatch.status === 'postponed' &&
      target.status === 'scheduled' &&
      target.updatedAt === officialSeed.championship.createdAt &&
      target.scheduledDate === '2026-12-12' &&
      target.scheduledTime === '20:00' &&
      target.homeScore === null &&
      target.awayScore === null &&
      target.events.length === 0
    ) {
      target.status = 'postponed'
      target.notes = seedMatch.notes
      target.roundLabel = seedMatch.roundLabel
      dirty = true
    }

    // Ensure official Jogo 38/39/40 labels on QFs when untouched
    if (
      seedMatch.stage === 'quarter_final' &&
      target.roundLabel.startsWith('Quartas de Final — Jogo ') &&
      target.roundLabel !== seedMatch.roundLabel
    ) {
      target.roundLabel = seedMatch.roundLabel
      dirty = true
    }

    if (dirty) {
      target.updatedAt = now
      updatedMatches += 1
    }
  }

  const totalMergedAthletes = rosterResult.mergedCount + restoredStatsCount
  const totalAddedAthletes = rosterResult.addedCount + restoredMissingSeedAthletes

  const nextChamp = {
    ...current.championship,
    regulation: current.championship.regulation ?? officialSeed.championship.regulation,
    updatedAt:
      totalMergedAthletes > 0 ||
      totalAddedAthletes > 0 ||
      updatedMatches > 0 ||
      addedMatches > 0 ||
      !current.championship.regulation
        ? now
        : current.championship.updatedAt,
  }

  return {
    dataset: {
      ...current,
      championship: nextChamp,
      athletes: finalAthletes,
      matches: nextMatches,
    },
    mergedAthletes: totalMergedAthletes,
    addedAthletes: totalAddedAthletes,
    updatedMatches,
    addedMatches,
  }
}
