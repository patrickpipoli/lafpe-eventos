import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  setDoc,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore'
import { BOLETIM_16_CHAMPIONSHIP_ID, createBoletim16Dataset } from '../data/boletim16'
import { OFFICIAL_ROSTERS_2026 } from '../data/officialRosters2026'
import type {
  Athlete,
  Championship,
  ChampionshipDataset,
  Match,
  Team,
} from '../types/domain'
import { mergeOfficialIguapeUpdates } from '../utils/rosterMerge'
import { getFirebaseServices, isFirebaseConfigured } from './firebase'

const LOCAL_STORAGE_KEY = 'lafpe_platform_datasets_v1'

let bulkSyncDepth = 0
let deferredEmitCallback: (() => void) | null = null

export interface SyncDatasetSummary {
  championshipId: string
  teamsCount: number
  athletesCount: number
  matchesCount: number
}

/**
 * Recursively strips `undefined` properties so nested arrays (cards, suspensions,
 * match events) never violate strict Firestore Security Rules or SDK serialization.
 */
function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        clean[key] = stripUndefinedDeep(val)
      }
    }
    return clean as T
  }
  return value
}

function normalizeTimeForFirestore(time: string | null | undefined): string | null {
  if (!time) return null
  const clean = time.trim().slice(0, 5)
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(clean) ? clean : null
}

function sanitizeMatchForFirestore(match: Match): DocumentData {
  const cleaned = stripUndefinedDeep({
    ...match,
    groupId: match.groupId?.trim() ? match.groupId : null,
    bracketSlot: match.bracketSlot || null,
    homePlaceholder: match.homePlaceholder?.trim() ? match.homePlaceholder : null,
    awayPlaceholder: match.awayPlaceholder?.trim() ? match.awayPlaceholder : null,
    homePenalties: match.homePenalties ?? null,
    awayPenalties: match.awayPenalties ?? null,
    scheduledDate: match.scheduledDate?.trim() ? match.scheduledDate.trim().slice(0, 10) : null,
    scheduledTime: normalizeTimeForFirestore(match.scheduledTime),
    notes: match.notes?.trim() ? match.notes.trim() : null,
    events: match.events.map((ev) => ({
      ...ev,
      athleteId: ev.athleteId?.trim() ? ev.athleteId : null,
      notes: ev.notes?.trim() ? ev.notes.trim() : null,
    })),
  })
  return cleaned as unknown as DocumentData
}

function sanitizeAthleteForFirestore(athlete: Athlete): DocumentData {
  const cleaned = stripUndefinedDeep({
    ...athlete,
    position: athlete.position?.trim() ? athlete.position.trim() : undefined,
    documentNote: athlete.documentNote?.trim() ? athlete.documentNote.trim() : undefined,
    eligibilityNote: athlete.eligibilityNote?.trim() ? athlete.eligibilityNote.trim() : undefined,
    staffTitle: athlete.staffTitle?.trim() ? athlete.staffTitle.trim() : undefined,
  })
  return cleaned as unknown as DocumentData
}

function sanitizeChampionshipForFirestore(championship: Championship): DocumentData {
  const regulation = championship.regulation
    ? {
        ...championship.regulation,
        title: championship.regulation.title.trim(),
        approvedDate: championship.regulation.approvedDate?.trim() || undefined,
        updatedLabel: championship.regulation.updatedLabel?.trim() || undefined,
        summary: championship.regulation.summary?.trim() || undefined,
        disciplineSummary: championship.regulation.disciplineSummary?.trim() || undefined,
        articles: championship.regulation.articles.map((art) => ({
          number: art.number.trim(),
          title: art.title?.trim() || undefined,
          body: art.body.trim(),
        })),
        notices: championship.regulation.notices
          .map((n) => n.trim())
          .filter((n) => n.length > 0),
      }
    : undefined

  const cleaned = stripUndefinedDeep({
    ...championship,
    bulletinLabel: championship.bulletinLabel?.trim() || undefined,
    regulation,
  })
  return cleaned as unknown as DocumentData
}

export function loadLocalDatasets(): ChampionshipDataset[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY)
    if (!raw) {
      const initial = [createBoletim16Dataset()]
      saveLocalDatasets(initial)
      return initial
    }
    const parsed = JSON.parse(raw) as ChampionshipDataset[]
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = [createBoletim16Dataset()]
      saveLocalDatasets(initial)
      return initial
    }

    // Non-destructive auto-migration + self-healing:
    // 1. If a cached Iguape 2026 dataset was ever truncated to 0 teams or 0 matches
    //    (e.g. from an interrupted initial cloud sync), immediately restore the
    //    official seed so the user never sees a blank screen.
    // 2. Otherwise enrich cached Iguape 2026 with official PDF rosters, regulation,
    //    and bracket crossing without overwriting edited scores/times/cards.
    let didMigrate = false
    const officialSeed = createBoletim16Dataset()
    const migrated = parsed.map((ds) => {
      if (ds.championship.id !== BOLETIM_16_CHAMPIONSHIP_ID) return ds
      if (
        !Array.isArray(ds.teams) ||
        ds.teams.length === 0 ||
        !Array.isArray(ds.matches) ||
        ds.matches.length === 0 ||
        !Array.isArray(ds.athletes) ||
        ds.athletes.length === 0
      ) {
        didMigrate = true
        return {
          ...officialSeed,
          teams: ds.teams?.length ? ds.teams : officialSeed.teams,
          athletes: ds.athletes?.length ? ds.athletes : officialSeed.athletes,
          matches: ds.matches?.length ? ds.matches : officialSeed.matches,
          championship: {
            ...officialSeed.championship,
            ...ds.championship,
            regulation: ds.championship.regulation ?? officialSeed.championship.regulation,
          },
        }
      }
      const res = mergeOfficialIguapeUpdates(ds, officialSeed, OFFICIAL_ROSTERS_2026)
      if (
        res.mergedAthletes > 0 ||
        res.addedAthletes > 0 ||
        res.updatedMatches > 0 ||
        res.addedMatches > 0 ||
        !ds.championship.regulation
      ) {
        didMigrate = true
        return res.dataset
      }
      return ds
    })

    if (didMigrate) {
      saveLocalDatasets(migrated)
    }
    return migrated
  } catch {
    return [createBoletim16Dataset()]
  }
}

export function saveLocalDatasets(datasets: ChampionshipDataset[]): void {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(datasets))
  } catch {
    // Storage quota or private browsing fallback
  }
}

export function resetLocalToBoletim16(): ChampionshipDataset[] {
  const initial = [createBoletim16Dataset()]
  saveLocalDatasets(initial)
  return initial
}

/**
 * Loads all championships and subcollections from Cloud Firestore when configured.
 */
export async function fetchDatasetsFromFirestore(): Promise<ChampionshipDataset[] | null> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return null

  const champSnap = await getDocs(collection(db, 'championships'))
  if (champSnap.empty) return []

  const results: ChampionshipDataset[] = []
  for (const champDoc of champSnap.docs) {
    const championship = champDoc.data() as Championship
    const [teamsSnap, athletesSnap, matchesSnap] = await Promise.all([
      getDocs(collection(db, 'championships', champDoc.id, 'teams')),
      getDocs(collection(db, 'championships', champDoc.id, 'athletes')),
      getDocs(collection(db, 'championships', champDoc.id, 'matches')),
    ])

    results.push({
      championship,
      teams: teamsSnap.docs.map((d) => d.data() as Team),
      athletes: athletesSnap.docs.map((d) => d.data() as Athlete),
      matches: matchesSnap.docs.map((d) => d.data() as Match),
    })
  }

  return results
}

/**
 * Subscribes in real time (Firestore `onSnapshot`) to all championships and their
 * `teams`, `athletes`, and `matches` subcollections. Emits only complete datasets
 * once all three subcollections of a championship have delivered their initial state.
 */
export function subscribeToFirestoreDatasets(
  onUpdate: (datasets: ChampionshipDataset[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) {
    return () => {}
  }

  interface LiveChampEntry {
    championship: Championship
    teams: Team[]
    athletes: Athlete[]
    matches: Match[]
    teamsReady: boolean
    athletesReady: boolean
    matchesReady: boolean
    unsubTeams: Unsubscribe
    unsubAthletes: Unsubscribe
    unsubMatches: Unsubscribe
  }

  const entries = new Map<string, LiveChampEntry>()
  let active = true

  const emitIfReady = () => {
    if (!active) return
    // Pause live snapshot emissions while a bulk sync is uploading subcollections,
    // so an optimistic parent championship write never emits an empty skeleton.
    if (bulkSyncDepth > 0) {
      deferredEmitCallback = emitIfReady
      return
    }
    if (entries.size === 0) {
      onUpdate([])
      return
    }

    const readyList: ChampionshipDataset[] = []
    for (const entry of entries.values()) {
      if (entry.teamsReady && entry.athletesReady && entry.matchesReady) {
        // Guard against half-seeded/optimistic skeletons wiping a populated championship:
        // if groups declare teams, wait until teams subcollection is actually populated.
        const expectedTeamsCount = entry.championship.groups.reduce(
          (acc, g) => acc + (g.teamIds?.length ?? 0),
          0,
        )
        if (expectedTeamsCount > 0 && entry.teams.length === 0) {
          continue
        }
        readyList.push({
          championship: entry.championship,
          teams: entry.teams,
          athletes: entry.athletes,
          matches: entry.matches,
        })
      }
    }

    // Only emit when all currently listed championships have loaded valid subcollections
    if (readyList.length === entries.size) {
      readyList.sort((a, b) =>
        b.championship.createdAt.localeCompare(a.championship.createdAt),
      )
      onUpdate(readyList)
    }
  }

  const handleErr = (err: Error) => {
    if (!active) return
    onError?.(err)
  }

  const unsubRoot = onSnapshot(
    collection(db, 'championships'),
    (champSnap) => {
      if (!active) return

      const currentIds = new Set<string>()
      for (const champDoc of champSnap.docs) {
        const champId = champDoc.id
        const champData = champDoc.data() as Championship
        currentIds.add(champId)

        const existing = entries.get(champId)
        if (existing) {
          existing.championship = champData
        } else {
          const entry: LiveChampEntry = {
            championship: champData,
            teams: [],
            athletes: [],
            matches: [],
            teamsReady: false,
            athletesReady: false,
            matchesReady: false,
            unsubTeams: () => {},
            unsubAthletes: () => {},
            unsubMatches: () => {},
          }

          entry.unsubTeams = onSnapshot(
            collection(db, 'championships', champId, 'teams'),
            (snap) => {
              entry.teams = snap.docs.map((d) => d.data() as Team)
              entry.teamsReady = true
              emitIfReady()
            },
            handleErr,
          )

          entry.unsubAthletes = onSnapshot(
            collection(db, 'championships', champId, 'athletes'),
            (snap) => {
              entry.athletes = snap.docs.map((d) => d.data() as Athlete)
              entry.athletesReady = true
              emitIfReady()
            },
            handleErr,
          )

          entry.unsubMatches = onSnapshot(
            collection(db, 'championships', champId, 'matches'),
            (snap) => {
              entry.matches = snap.docs.map((d) => d.data() as Match)
              entry.matchesReady = true
              emitIfReady()
            },
            handleErr,
          )

          entries.set(champId, entry)
        }
      }

      // Clean up listeners for removed championships
      for (const [id, entry] of entries.entries()) {
        if (!currentIds.has(id)) {
          entry.unsubTeams()
          entry.unsubAthletes()
          entry.unsubMatches()
          entries.delete(id)
        }
      }

      emitIfReady()
    },
    handleErr,
  )

  return () => {
    active = false
    unsubRoot()
    for (const entry of entries.values()) {
      entry.unsubTeams()
      entry.unsubAthletes()
      entry.unsubMatches()
    }
    entries.clear()
  }
}

/**
 * Idempotently writes a full ChampionshipDataset to Cloud Firestore using
 * deterministic document IDs.
 *
 * IMPORTANT: Cloud Firestore Security Rules enforce a hard limit of 20
 * `get()` / `exists()` / `existsAfter()` calls per multi-document WriteBatch.
 * Since each subcollection create evaluates `isLafpeAdmin()` (`exists`) and
 * `championshipExistsAfter()` (`existsAfter`) — 2 calls per doc — we:
 * 1. Write the parent championship document first (ensuring it exists before subcollections).
 * 2. Commit subcollection writes in batches of at most 8 docs (<= 16 rule calls/batch),
 *    running up to 4 batches concurrently so ~335 docs complete in ~1–2s without hitting limits.
 */
export async function syncDatasetToFirestore(
  dataset: ChampionshipDataset,
): Promise<SyncDatasetSummary> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase não configurado neste ambiente (.env sem VITE_FIREBASE_*).')
  }

  const champId = dataset.championship.id
  bulkSyncDepth += 1

  try {
    // 1. Ensure parent championship doc exists first
    await setDoc(
      doc(db, 'championships', champId),
      sanitizeChampionshipForFirestore(dataset.championship),
      { merge: true },
    )

    // 2. Write subcollections in rule-safe batches (max 8 docs per batch)
    const subOps: Array<{ ref: ReturnType<typeof doc>; data: DocumentData }> = [
      ...dataset.teams.map((t) => ({
        ref: doc(db, 'championships', champId, 'teams', t.id),
        data: stripUndefinedDeep(t) as unknown as DocumentData,
      })),
      ...dataset.athletes.map((a) => ({
        ref: doc(db, 'championships', champId, 'athletes', a.id),
        data: sanitizeAthleteForFirestore(a),
      })),
      ...dataset.matches.map((m) => ({
        ref: doc(db, 'championships', champId, 'matches', m.id),
        data: sanitizeMatchForFirestore(m),
      })),
    ]

    const CHUNK_SIZE = 8
    const CONCURRENCY = 4
    const chunks: Array<typeof subOps> = []
    for (let i = 0; i < subOps.length; i += CHUNK_SIZE) {
      chunks.push(subOps.slice(i, i + CHUNK_SIZE))
    }

    for (let i = 0; i < chunks.length; i += CONCURRENCY) {
      await Promise.all(
        chunks.slice(i, i + CONCURRENCY).map(async (chunk) => {
          const batch = writeBatch(db)
          for (const op of chunk) {
            batch.set(op.ref, op.data, { merge: true })
          }
          await batch.commit()
        }),
      )
    }
  } finally {
    bulkSyncDepth = Math.max(0, bulkSyncDepth - 1)
    if (bulkSyncDepth === 0 && deferredEmitCallback) {
      const cb = deferredEmitCallback
      deferredEmitCallback = null
      cb()
    }
  }

  return {
    championshipId: champId,
    teamsCount: dataset.teams.length,
    athletesCount: dataset.athletes.length,
    matchesCount: dataset.matches.length,
  }
}

export async function upsertChampionshipFirestore(championship: Championship): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await setDoc(
    doc(db, 'championships', championship.id),
    sanitizeChampionshipForFirestore(championship),
    { merge: true },
  )
}

export async function upsertTeamFirestore(team: Team): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await setDoc(
    doc(db, 'championships', team.championshipId, 'teams', team.id),
    stripUndefinedDeep(team) as unknown as DocumentData,
    { merge: true },
  )
}

export async function upsertAthleteFirestore(athlete: Athlete): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await setDoc(
    doc(db, 'championships', athlete.championshipId, 'athletes', athlete.id),
    sanitizeAthleteForFirestore(athlete),
    { merge: true },
  )
}

export async function upsertAthletesBatchFirestore(athletes: Athlete[]): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db || athletes.length === 0) return

  const CHUNK_SIZE = 8
  const CONCURRENCY = 4
  const chunks: Athlete[][] = []
  for (let i = 0; i < athletes.length; i += CHUNK_SIZE) {
    chunks.push(athletes.slice(i, i + CHUNK_SIZE))
  }

  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    await Promise.all(
      chunks.slice(i, i + CONCURRENCY).map(async (chunk) => {
        const batch = writeBatch(db)
        for (const a of chunk) {
          batch.set(
            doc(db, 'championships', a.championshipId, 'athletes', a.id),
            sanitizeAthleteForFirestore(a),
            { merge: true },
          )
        }
        await batch.commit()
      }),
    )
  }
}

export async function removeAthleteFirestore(championshipId: string, athleteId: string): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await deleteDoc(doc(db, 'championships', championshipId, 'athletes', athleteId))
}

export async function upsertMatchFirestore(match: Match): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await setDoc(
    doc(db, 'championships', match.championshipId, 'matches', match.id),
    sanitizeMatchForFirestore(match),
    { merge: true },
  )
}

export async function upsertMatchesBatchFirestore(matches: Match[]): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db || matches.length === 0) return

  const CHUNK_SIZE = 8
  for (let i = 0; i < matches.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db)
    for (const m of matches.slice(i, i + CHUNK_SIZE)) {
      batch.set(
        doc(db, 'championships', m.championshipId, 'matches', m.id),
        sanitizeMatchForFirestore(m),
        { merge: true },
      )
    }
    await batch.commit()
  }
}

export async function deleteMatchesBatchFirestore(
  championshipId: string,
  matchIds: string[],
): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db || matchIds.length === 0) return

  const CHUNK_SIZE = 8
  for (let i = 0; i < matchIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db)
    for (const id of matchIds.slice(i, i + CHUNK_SIZE)) {
      batch.delete(doc(db, 'championships', championshipId, 'matches', id))
    }
    await batch.commit()
  }
}
