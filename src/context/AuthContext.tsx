import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { getFirebaseServices, isFirebaseConfigured } from '../services/firebase'

export type AdminAuthoritySource = 'custom_claim' | 'admins_doc' | 'none' | 'local_demo'

/**
 * Why the signed-in user is (or is not) an admin.
 * - granted: custom claim or active admins/{uid} document
 * - not_registered: admins/{uid} does not exist
 * - inactive: admins/{uid} exists but `active === false`
 * - check_failed: network/offline/unknown error — NOT a confirmed denial
 */
export type AdminCheckStatus = 'idle' | 'granted' | 'not_registered' | 'inactive' | 'check_failed'

export interface AuthState {
  user: User | null
  isAdmin: boolean
  authoritySource: AdminAuthoritySource
  adminStatus: AdminCheckStatus
  loading: boolean
  checkingAdmin: boolean
  error: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  refreshAdminStatus: () => Promise<boolean>
  clearError: () => void
}

const AuthContext = createContext<AuthState | null>(null)

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : ''

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos. Confira os dados e tente novamente.'
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.'
    case 'auth/user-disabled':
      return 'Esta conta administrativa está desativada no Firebase Auth.'
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.'
    case 'auth/operation-not-allowed':
      return 'Login por E-mail/Senha ainda não está ativado no Firebase Authentication.'
    case 'auth/network-request-failed':
      return 'Sem conexão com o Firebase. Verifique sua internet e tente novamente.'
    default:
      return err instanceof Error
        ? err.message
        : 'Não foi possível concluir o login administrativo.'
  }
}

interface AdminResolution {
  isAdmin: boolean
  source: AdminAuthoritySource
  status: AdminCheckStatus
}

async function resolveAdminAuthority(
  user: User,
  forceTokenRefresh = false,
): Promise<AdminResolution> {
  try {
    const tokenResult = await user.getIdTokenResult(forceTokenRefresh)
    if (tokenResult.claims?.role === 'admin') {
      return { isAdmin: true, source: 'custom_claim', status: 'granted' }
    }
  } catch {
    // Fallback to Firestore admins/{uid} check
  }

  const { db } = getFirebaseServices()
  if (!db) {
    return { isAdmin: false, source: 'none', status: 'check_failed' }
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid))
    if (!adminSnap.exists()) {
      return { isAdmin: false, source: 'none', status: 'not_registered' }
    }
    if (adminSnap.get('active') === false) {
      return { isAdmin: false, source: 'none', status: 'inactive' }
    }
    return { isAdmin: true, source: 'admins_doc', status: 'granted' }
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : ''
    // Rules only allow the owner to `get` admins/{uid}; a denied read for an
    // authenticated owner means the session token is stale/invalid.
    if (code === 'permission-denied') {
      return { isAdmin: false, source: 'none', status: 'not_registered' }
    }
    return { isAdmin: false, source: 'none', status: 'check_failed' }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => !isFirebaseConfigured)
  const [authoritySource, setAuthoritySource] = useState<AdminAuthoritySource>(() =>
    isFirebaseConfigured ? 'none' : 'local_demo',
  )
  const [loading, setLoading] = useState<boolean>(() => isFirebaseConfigured)
  const [adminStatus, setAdminStatus] = useState<AdminCheckStatus>(() =>
    isFirebaseConfigured ? 'idle' : 'granted',
  )
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  // Monotonic counter: only the most recent admin check may update state.
  // Prevents an older (slower) check from overwriting a newer result.
  const checkSeqRef = useRef(0)

  const runAdminCheck = useCallback(
    async (target: User, forceTokenRefresh: boolean): Promise<boolean> => {
      const seq = ++checkSeqRef.current
      setCheckingAdmin(true)
      const result = await resolveAdminAuthority(target, forceTokenRefresh)
      const { auth } = getFirebaseServices()
      const stillSameUser = auth?.currentUser?.uid === target.uid
      if (seq !== checkSeqRef.current || !stillSameUser) {
        return result.isAdmin
      }
      setIsAdmin(result.isAdmin)
      setAuthoritySource(result.source)
      setAdminStatus(result.status)
      setCheckingAdmin(false)
      return result.isAdmin
    },
    [],
  )

  const resetAdminState = useCallback(() => {
    checkSeqRef.current += 1
    setIsAdmin(false)
    setAuthoritySource('none')
    setAdminStatus('idle')
    setCheckingAdmin(false)
  }, [])

  useEffect(() => {
    if (!isFirebaseConfigured) return

    const { auth } = getFirebaseServices()
    if (!auth) return

    let previousUid: string | null = null

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser)
      if (!nextUser) {
        previousUid = null
        resetAdminState()
        setLoading(false)
        return
      }

      // Never carry admin rights from a previous account into a new one.
      if (previousUid !== nextUser.uid) {
        resetAdminState()
        previousUid = nextUser.uid
      }

      await runAdminCheck(nextUser, false)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [resetAdminState, runAdminCheck])

  const signIn = useCallback(async (email: string, password: string) => {
    const { auth } = getFirebaseServices()
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase não configurado neste ambiente (.env ausente).')
      return
    }

    setError(null)
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
      await runAdminCheck(cred.user, true)
    } catch (err: unknown) {
      setCheckingAdmin(false)
      setError(mapFirebaseAuthError(err))
      throw err
    }
  }, [runAdminCheck])

  const signOut = useCallback(async () => {
    const { auth } = getFirebaseServices()
    if (!auth) return
    setError(null)
    resetAdminState()
    await firebaseSignOut(auth)
    setUser(null)
  }, [resetAdminState])

  const refreshAdminStatus = useCallback(async (): Promise<boolean> => {
    const { auth } = getFirebaseServices()
    const current = auth?.currentUser
    if (!current) {
      resetAdminState()
      return false
    }
    // Force-refresh the ID token so newly granted claims/docs are picked up
    return runAdminCheck(current, true)
  }, [resetAdminState, runAdminCheck])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      isAdmin,
      authoritySource,
      adminStatus,
      loading,
      checkingAdmin,
      error,
      signIn,
      signOut,
      refreshAdminStatus,
      clearError,
    }),
    [
      user,
      isAdmin,
      authoritySource,
      adminStatus,
      loading,
      checkingAdmin,
      error,
      signIn,
      signOut,
      refreshAdminStatus,
      clearError,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth deve ser usado dentro de AuthProvider.')
  }
  return ctx
}
