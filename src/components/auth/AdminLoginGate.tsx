import { useState, type FormEvent, type ReactNode } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { configuredFirebaseProjectId, isFirebaseConfigured } from '../../services/firebase'

export interface AdminLoginGateProps {
  context: 'admin' | 'scoresheet'
  compact?: boolean
  onBackToPublic?: () => void
  children: ReactNode
}

export function AdminLoginGate({
  context,
  compact = false,
  onBackToPublic,
  children,
}: AdminLoginGateProps) {
  const {
    user,
    isAdmin,
    loading,
    checkingAdmin,
    error,
    signIn,
    signOut,
    refreshAdminStatus,
    clearError,
  } = useAuth()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copiedUid, setCopiedUid] = useState(false)
  const [recheckFeedback, setRecheckFeedback] = useState<string | null>(null)

  // Local offline mode (without .env Firebase credentials) remains accessible for demo
  if (!isFirebaseConfigured || isAdmin) {
    return <>{children}</>
  }

  if (loading) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
        <RefreshCw className="h-5 w-5 animate-spin text-pitch-800" />
        <p className="text-sm font-medium text-ink-muted">
          Verificando sessão administrativa no Firebase...
        </p>
      </div>
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) return
    setSubmitting(true)
    setRecheckFeedback(null)
    try {
      await signIn(email, password)
      setPassword('')
    } catch {
      // Handled via AuthContext error state
    } finally {
      setSubmitting(false)
    }
  }

  const handleCopyUid = async () => {
    if (!user?.uid) return
    try {
      await navigator.clipboard.writeText(user.uid)
      setCopiedUid(true)
      window.setTimeout(() => setCopiedUid(false), 2000)
    } catch {
      // Clipboard API fallback ignored
    }
  }

  const handleRecheck = async () => {
    setRecheckFeedback(null)
    const allowed = await refreshAdminStatus()
    if (!allowed) {
      setRecheckFeedback(
        'Permissão ainda não encontrada. Confirme se o documento admins/' +
          (user?.uid ?? '{uid}') +
          ' foi salvo no Firestore.',
      )
    }
  }

  const contextTitle =
    context === 'scoresheet'
      ? 'Login obrigatório para Súmula Digital'
      : 'Acesso Administrativo LAFPE'

  const contextSubtitle =
    context === 'scoresheet'
      ? 'Entre com sua conta de organizador ou mesário para lançar placares, gols, cartões e inscrever atletas.'
      : 'Entre com sua conta autorizada para criar campeonatos, gerenciar atletas e sincronizar dados com o Firestore.'

  // Signed in with Firebase Auth, but UID is not yet authorized in admins/{uid}
  if (user && !isAdmin) {
    const sampleDocJson = JSON.stringify(
      {
        email: user.email ?? 'admin@lafpe.com.br',
        role: 'admin',
        active: true,
        createdAt: '2026-12-12T00:00:00.000Z',
      },
      null,
      2,
    )

    return (
      <div className={compact ? 'p-4 sm:p-6' : 'mx-auto max-w-xl py-4'}>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-800">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-ink sm:text-lg">
                Conta autenticada sem permissão de administrador
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Você entrou como <strong className="font-semibold text-ink">{user.email}</strong>, mas
                as regras do Firestore exigem que este UID esteja cadastrado em{' '}
                <code className="rounded bg-subtle px-1.5 py-0.5 text-xs font-semibold text-ink">
                  admins/{'{uid}'}
                </code>{' '}
                (ou possua custom claim <code className="rounded bg-subtle px-1 py-0.5 text-xs">role: &quot;admin&quot;</code>).
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-border bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Seu UID no Firebase Auth
              </span>
              <button
                type="button"
                onClick={handleCopyUid}
                className="ui-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-ink hover:border-pitch-600"
              >
                {copiedUid ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-pitch-700" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copiar UID
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 break-all font-mono text-xs font-semibold text-ink">{user.uid}</p>
          </div>

          <div className="mt-4 space-y-2 text-xs text-ink-muted">
            <p className="font-semibold text-ink">Como liberar este administrador no Firebase Console:</p>
            <ol className="list-decimal space-y-1 pl-4 leading-relaxed">
              <li>
                Abra o Firestore do projeto{' '}
                <strong className="text-ink">{configuredFirebaseProjectId ?? 'lafpe-eventos-esportivos'}</strong>.
              </li>
              <li>
                Crie a coleção <code className="rounded bg-subtle px-1 py-0.5 text-ink">admins</code> e um
                documento cujo <strong>ID do documento</strong> seja exatamente o UID acima.
              </li>
              <li>Adicione os campos abaixo para registro e auditoria:</li>
            </ol>
            <pre className="overflow-x-auto rounded-xl border border-border bg-pitch-950 p-3 font-mono text-[11px] leading-relaxed text-pitch-50">
              {sampleDocJson}
            </pre>
          </div>

          {recheckFeedback && (
            <p className="mt-3 rounded-lg border border-red-card/35 bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
              {recheckFeedback}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleRecheck}
              disabled={checkingAdmin}
              className="ui-press inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-sm font-semibold text-white hover:bg-pitch-800 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${checkingAdmin ? 'animate-spin' : ''}`} />
              {checkingAdmin ? 'Verificando...' : 'Reverificar permissão'}
            </button>
            <button
              type="button"
              onClick={() => void signOut()}
              className="ui-press inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-ink hover:bg-subtle"
            >
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={compact ? 'p-4 sm:p-6' : 'mx-auto max-w-md py-6 sm:py-10'}>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div className="stadium-surface px-5 py-5 text-white sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-800 text-white ring-1 ring-white/15">
              <Lock className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-pitch-100/80">
                LAFPE • Firebase Auth
              </p>
              <h2 className="font-display text-lg font-bold leading-tight text-white">
                {contextTitle}
              </h2>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-pitch-100/85 sm:text-sm">
            {contextSubtitle}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 sm:p-6">
          <div>
            <label htmlFor={`admin-email-${context}`} className="block text-xs font-semibold text-ink">
              E-mail administrativo
            </label>
            <input
              id={`admin-email-${context}`}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (error) clearError()
              }}
              placeholder="organizador@lafpe.com.br"
              className="mt-1.5 h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor={`admin-password-${context}`}
              className="block text-xs font-semibold text-ink"
            >
              Senha
            </label>
            <div className="relative mt-1.5">
              <input
                id={`admin-password-${context}`}
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  if (error) clearError()
                }}
                placeholder="Digite sua senha"
                className="h-11 w-full rounded-xl border border-border bg-surface pr-11 pl-3.5 text-sm text-ink placeholder:text-ink-soft focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:bg-subtle hover:text-ink"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-card/35 bg-red-100 px-3 py-2.5 text-xs font-medium text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || checkingAdmin}
            className="ui-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-sm font-semibold text-white hover:bg-pitch-800 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            {submitting || checkingAdmin ? 'Validando acesso...' : 'Entrar como administrador'}
          </button>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3 text-xs text-ink-muted">
            <span>Projeto: {configuredFirebaseProjectId ?? 'local'}</span>
            {onBackToPublic && (
              <button
                type="button"
                onClick={onBackToPublic}
                className="font-semibold text-pitch-800 hover:underline"
              >
                Voltar ao portal público
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
