import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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

export interface AuthState {
  user: User | null
  isAdmin: boolean
  authoritySource: AdminAuthoritySource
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

async function resolveAdminAuthority(
  user: User,
  forceTokenRefresh = false,
): Promise<{ isAdmin: boolean; source: AdminAuthoritySource }> {
  try {
    const tokenResult = await user.getIdTokenResult(forceTokenRefresh)
    if (tokenResult.claims?.role === 'admin') {
      return { isAdmin: true, source: 'custom_claim' }
    }
  } catch {
    // Fallback to Firestore admins/{uid} check
  }

  const { db } = getFirebaseServices()
  if (!db) {
    return { isAdmin: false, source: 'none' }
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid))
    if (adminSnap.exists()) {
      return { isAdmin: true, source: 'admins_doc' }
    }
  } catch {
    // Permission denied or offline while checking admins/{uid}
  }

  return { isAdmin: false, source: 'none' }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isAdmin, setIsAdmin] = useState<boolean>(() => !isFirebaseConfigured)
  const [authoritySource, setAuthoritySource] = useState<AdminAuthoritySource>(() =>
    isFirebaseConfigured ? 'none' : 'local_demo',
  )
  const [loading, setLoading] = useState<boolean>(() => isFirebaseConfigured)
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isFirebaseConfigured) return

    const { auth } = getFirebaseServices()
    if (!auth) return

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser)
      if (!nextUser) {
        setIsAdmin(false)
        setAuthoritySource('none')
        setLoading(false)
        return
      }

      setCheckingAdmin(true)
      const result = await resolveAdminAuthority(nextUser, false)
      setIsAdmin(result.isAdmin)
      setAuthoritySource(result.source)
      setCheckingAdmin(false)
      setLoading(false)
    })

    return () => unsubscribe()
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { auth } = getFirebaseServices()
    if (!isFirebaseConfigured || !auth) {
      setError('Firebase não configurado neste ambiente (.env ausente).')
      return
    }

    setError(null)
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password)
      setCheckingAdmin(true)
      const result = await resolveAdminAuthority(cred.user, true)
      setIsAdmin(result.isAdmin)
      setAuthoritySource(result.source)
      setCheckingAdmin(false)
    } catch (err: unknown) {
      setCheckingAdmin(false)
      setError(mapFirebaseAuthError(err))
      throw err
    }
  }, [])

  const signOut = useCallback(async () => {
    const { auth } = getFirebaseServices()
    if (!auth) return
    setError(null)
    await firebaseSignOut(auth)
    setUser(null)
    setIsAdmin(false)
    setAuthoritySource('none')
  }, [])

  const refreshAdminStatus = useCallback(async (): Promise<boolean> => {
    const { auth } = getFirebaseServices()
    const current = auth?.currentUser
    if (!current) {
      setIsAdmin(false)
      setAuthoritySource('none')
      return false
    }

    setCheckingAdmin(true)
    const result = await resolveAdminAuthority(current, true)
    setIsAdmin(result.isAdmin)
    setAuthoritySource(result.source)
    setCheckingAdmin(false)
    return result.isAdmin
  }, [])

  const clearError = useCallback(() => setError(null), [])

  const value = useMemo<AuthState>(
    () => ({
      user,
      isAdmin,
      authoritySource,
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
