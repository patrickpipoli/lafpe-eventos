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
    adminStatus,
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

  if (loading || (user && !isAdmin && (adminStatus === 'idle' || (checkingAdmin && !recheckFeedback)))) {
    return (
      <div className="flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 text-center">
        <RefreshCw className="h-5 w-5 animate-spin text-pitch-800 dark:text-gold-400" />
        <p className="text-sm font-medium text-ink-muted">
          {user ? 'Verificando sua permissão de administrador...' : 'Verificando sessão administrativa...'}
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
    setRecheckFeedback('Verificando...')
    const allowed = await refreshAdminStatus()
    setRecheckFeedback(allowed ? null : 'Ainda sem acesso. Se a liberação acabou de ser feita, aguarde alguns segundos e tente de novo.')
  }

  const contextTitle =
    context === 'scoresheet'
      ? 'Login obrigatório para Súmula Digital'
      : 'Acesso Administrativo LAFPE'

  const contextSubtitle =
    context === 'scoresheet'
      ? 'Entre com sua conta de organizador ou mesário para lançar placares, gols, cartões e inscrever atletas.'
      : 'Entre com sua conta autorizada para criar campeonatos, gerenciar atletas e sincronizar dados com o Firestore.'

  // Signed in with Firebase Auth, but not authorized (or the check failed)
  if (user && !isAdmin) {
    const sampleDocJson = JSON.stringify(
      {
        email: user.email ?? 'admin@lafpe.com.br',
        role: 'admin',
        active: true,
        createdAt: 'AAAA-MM-DDT00:00:00.000Z',
      },
      null,
      2,
    )

    const denial =
      adminStatus === 'check_failed'
        ? {
            title: 'Não foi possível confirmar seu acesso',
            body: 'A verificação falhou por conexão ou instabilidade. Isso não significa que você perdeu o acesso. Confira sua internet e toque em "Verificar de novo".',
          }
        : adminStatus === 'inactive'
          ? {
              title: 'Acesso de administrador desativado',
              body: 'Sua conta está cadastrada, mas o acesso foi desativado pela organização. Fale com o responsável da LAFPE para reativar.',
            }
          : {
              title: 'Sua conta ainda não tem acesso de administrador',
              body: 'O login deu certo, mas esta conta ainda não foi liberada para editar jogos, súmulas e atletas. Envie o código abaixo para o responsável da LAFPE liberar o acesso.',
            }

    return (
      <div className={compact ? 'p-4 sm:p-6' : 'mx-auto max-w-xl py-4'}>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gold-100 text-gold-800">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-base font-bold text-ink sm:text-lg">
                {denial.title}
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Conectado como{' '}
                <strong className="break-all font-semibold text-ink">{user.email}</strong>.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{denial.body}</p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-border bg-surface p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Código da sua conta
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
                    Copiar código
                  </>
                )}
              </button>
            </div>
            <p className="mt-1.5 break-all font-mono text-xs font-semibold text-ink">{user.uid}</p>
          </div>

          {adminStatus !== 'check_failed' && (
            <details className="mt-4 rounded-xl border border-border bg-surface p-3.5 text-xs text-ink-muted">
              <summary className="cursor-pointer font-semibold text-ink">
                Para o responsável técnico: como liberar
              </summary>
              <ol className="mt-2 list-decimal space-y-1 pl-4 leading-relaxed">
                <li>
                  No Firestore do projeto{' '}
                  <strong className="text-ink">{configuredFirebaseProjectId ?? 'lafpe-eventos-esportivos'}</strong>, abra a
                  coleção <code className="rounded bg-subtle px-1 py-0.5 text-ink">admins</code>.
                </li>
                <li>
                  Crie (ou edite) o documento com ID igual ao código acima e os campos:
                </li>
              </ol>
              <pre className="mt-2 overflow-x-auto rounded-xl border border-border bg-pitch-950 p-3 font-mono text-[11px] leading-relaxed text-pitch-50">
                {sampleDocJson}
              </pre>
            </details>
          )}

          {recheckFeedback && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-border bg-surface px-3 py-2 text-xs font-medium text-ink"
            >
              {recheckFeedback}
            </p>
          )}

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={handleRecheck}
              disabled={checkingAdmin}
              className="ui-press inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-pitch-900 px-4 text-sm font-semibold text-white hover:bg-pitch-800 disabled:opacity-60 dark:bg-gold-500 dark:text-pitch-950 dark:hover:bg-gold-400"
            >
              <RefreshCw className={`h-4 w-4 ${checkingAdmin ? 'animate-spin' : ''}`} />
              {checkingAdmin ? 'Verificando...' : 'Verificar de novo'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRecheckFeedback(null)
                void signOut()
              }}
              className="ui-press inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-ink hover:bg-subtle"
            >
              <LogOut className="h-4 w-4" />
              Entrar com outra conta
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
