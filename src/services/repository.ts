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
 * to Cloud Firestore using chunked WriteBatches (<= 400 writes per batch).
 */
export async function syncDatasetToFirestore(dataset: ChampionshipDataset): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase não configurado neste ambiente (.env sem VITE_FIREBASE_*).')
  }

  const champId = dataset.championship.id
  const ops: Array<{ ref: ReturnType<typeof doc>; data: DocumentData }> = [
    { ref: doc(db, 'championships', champId), data: dataset.championship as unknown as DocumentData },
    ...dataset.teams.map((t) => ({
      ref: doc(db, 'championships', champId, 'teams', t.id),
      data: t as unknown as DocumentData,
    })),
    ...dataset.athletes.map((a) => ({
      ref: doc(db, 'championships', champId, 'athletes', a.id),
      data: a as unknown as DocumentData,
    })),
    ...dataset.matches.map((m) => ({
      ref: doc(db, 'championships', champId, 'matches', m.id),
      data: m as unknown as DocumentData,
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
}

export async function upsertAthleteFirestore(athlete: Athlete): Promise<void> {
  const { db } = getFirebaseServices()
  if (!isFirebaseConfigured || !db) return
  await setDoc(
    doc(db, 'championships', athlete.championshipId, 'athletes', athlete.id),
    athlete,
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
    match,
    { merge: true },
  )
}
