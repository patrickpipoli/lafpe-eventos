import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { createBoletim16Dataset } from '../data/boletim16'
import type {
  Athlete,
  Championship,
  ChampionshipDataset,
  Match,
  Team,
} from '../types/domain'
import { getFirebaseServices, isFirebaseConfigured } from './firebase'

const LOCAL_STORAGE_KEY = 'lafpe_platform_datasets_v1'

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

function sanitizeMatchForFirestore(match: Match): DocumentData {
  const cleaned = stripUndefinedDeep({
    ...match,
    groupId: match.groupId?.trim() ? match.groupId : undefined,
    bracketSlot: match.bracketSlot || undefined,
    homePlaceholder: match.homePlaceholder?.trim() ? match.homePlaceholder : undefined,
    awayPlaceholder: match.awayPlaceholder?.trim() ? match.awayPlaceholder : undefined,
    notes: match.notes?.trim() ? match.notes : undefined,
    events: match.events.map((ev) => ({
      ...ev,
      athleteId: ev.athleteId?.trim() ? ev.athleteId : undefined,
      notes: ev.notes?.trim() ? ev.notes : undefined,
    })),
  })
  return cleaned as unknown as DocumentData
}

function sanitizeAthleteForFirestore(athlete: Athlete): DocumentData {
  const cleaned = stripUndefinedDeep({
    ...athlete,
    position: athlete.position?.trim() ? athlete.position : undefined,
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
    return parsed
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
 * Idempotently writes a full ChampionshipDataset (e.g., Boletim 16 or new tournament)
 * to Cloud Firestore using deterministic document IDs and chunked WriteBatches.
 * The parent championship document is always placed first so `existsAfter` rules pass.
 */
export async function syncDatasetToFirestore(
  dataset: ChampionshipDataset,
): Promise<SyncDatasetSummary> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase não configurado neste ambiente (.env sem VITE_FIREBASE_*).')
  }

  const champId = dataset.championship.id
  const ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData }> = [
    {
      ref: doc(db, 'championships', champId),
      data: stripUndefinedDeep(dataset.championship) as unknown as DocumentData,
    },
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

  const CHUNK_SIZE = 350
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db)
    for (const op of ops.slice(i, i + CHUNK_SIZE)) {
      batch.set(op.ref, op.data, { merge: true })
    }
    await batch.commit()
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
    stripUndefinedDeep(championship) as unknown as DocumentData,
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

  const CHUNK_SIZE = 350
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
