import { useState } from 'react'
import {
  ChevronDown,
  ClipboardCheck,
  Database,
  Lock,
  LogOut,
  Shield,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react'
import { AdminLoginGate } from './components/auth/AdminLoginGate'
import { ToastContainer } from './components/ui/ToastContainer'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ChampionshipProvider, useChampionship } from './context/ChampionshipContext'
import { AdminPanelView } from './features/admin/AdminPanelView'
import { PublicPortalView } from './features/public/PublicPortalView'
import { DigitalScoresheetModal } from './features/scoresheet/DigitalScoresheetModal'
import { ScoresheetHubView } from './features/scoresheet/ScoresheetHubView'
import { isFirebaseConfigured } from './services/firebase'

type AppSection = 'public' | 'scoresheet' | 'admin'

function LafpeShell() {
  const {
    datasets,
    activeDataset,
    activeChampionshipId,
    selectChampionship,
    connection,
  } = useChampionship()
  const { user, isAdmin, signOut } = useAuth()
  const [section, setSection] = useState<AppSection>('public')
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null)

  const navItems: Array<{ id: AppSection; label: string; mobileLabel: string; icon: typeof Trophy }> = [
    { id: 'public', label: 'Portal Público', mobileLabel: 'Portal', icon: Trophy },
    { id: 'scoresheet', label: 'Súmula Rápida', mobileLabel: 'Súmula', icon: ClipboardCheck },
    { id: 'admin', label: 'Painel Admin', mobileLabel: 'Admin', icon: SlidersHorizontal },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Brand mark */}
          <button
            type="button"
            onClick={() => setSection('public')}
            className="ui-press flex min-w-0 items-center gap-2.5 text-left"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pitch-900 text-white shadow-xs">
              <Shield className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate font-display text-sm font-extrabold tracking-tight text-ink sm:text-base">
                LAFPE
              </span>
              <span className="block truncate text-[11px] font-medium text-ink-muted">
                Eventos Esportivos
              </span>
            </span>
          </button>

          {/* Desktop navigation */}
          <nav
            aria-label="Navegação principal"
            className="hidden items-center gap-1 rounded-xl border border-border bg-surface p-1 md:flex"
          >
            {navItems.map((item) => {
              const Icon = item.icon
              const active = section === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`ui-press inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold ${
                    active
                      ? 'bg-pitch-900 text-white shadow-xs'
                      : 'text-ink-muted hover:bg-card hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              )
            })}
          </nav>

          {/* Championship selector + Firebase indicator */}
          <div className="flex min-w-0 items-center gap-2">
            <div className="relative min-w-0 max-w-[180px] sm:max-w-[240px]">
              <label htmlFor="championship-switcher" className="sr-only">
                Selecionar campeonato
              </label>
              <select
                id="championship-switcher"
                value={activeChampionshipId}
                onChange={(e) => selectChampionship(e.target.value)}
                className="h-10 w-full appearance-none truncate rounded-lg border border-border bg-surface pr-8 pl-3 text-xs font-semibold text-ink focus:border-pitch-700 focus:outline-none sm:text-sm"
                title={activeDataset.championship.name}
              >
                {datasets.map((ds) => (
                  <option key={ds.championship.id} value={ds.championship.id}>
                    {ds.championship.shortName}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            </div>

            <button
              type="button"
              onClick={() => setSection('admin')}
              className={`ui-press hidden h-10 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold lg:inline-flex ${
                connection.configured
                  ? isAdmin
                    ? 'border-pitch-200 bg-pitch-50 text-pitch-800'
                    : 'border-gold-500/40 bg-gold-100/70 text-gold-800'
                  : 'border-border bg-surface text-ink-muted hover:text-ink'
              }`}
              title={
                !connection.configured
                  ? 'Modo demonstração local — clique para ver o status do Firebase'
                  : isAdmin
                    ? `Admin autenticado (${user?.email ?? 'local'}) • Firestore ${connection.projectId}`
                    : `Firebase (${connection.projectId}) — faça login como admin para editar`
              }
            >
              {connection.configured && !isAdmin ? (
                <Lock className="h-3.5 w-3.5" />
              ) : (
                <Database className="h-3.5 w-3.5" />
              )}
              <span>
                {!connection.configured
                  ? 'Local'
                  : isAdmin
                    ? 'Admin'
                    : 'Entrar'}
              </span>
            </button>

            {isFirebaseConfigured && user && (
              <button
                type="button"
                onClick={() => void signOut()}
                className="ui-press hidden h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:bg-subtle hover:text-ink lg:inline-flex"
                title={`Sair de ${user.email ?? 'conta admin'}`}
                aria-label="Sair da conta administrativa"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 sm:py-7 md:pb-12">
        {section === 'public' && (
          <PublicPortalView
            onOpenScoresheet={(matchId) => setActiveMatchId(matchId)}
            onNavigateAdmin={() => setSection('admin')}
          />
        )}
        {section === 'scoresheet' && (
          <AdminLoginGate context="scoresheet" onBackToPublic={() => setSection('public')}>
            <ScoresheetHubView onOpenScoresheet={(matchId) => setActiveMatchId(matchId)} />
          </AdminLoginGate>
        )}
        {section === 'admin' && (
          <AdminLoginGate context="admin" onBackToPublic={() => setSection('public')}>
            <AdminPanelView onOpenScoresheet={(matchId) => setActiveMatchId(matchId)} />
          </AdminLoginGate>
        )}
      </main>

      <footer className="hidden border-t border-border bg-card py-5 md:block">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 text-xs text-ink-muted">
          <p>
            <strong className="font-semibold text-ink">LAFPE – Eventos Esportivos</strong> •{' '}
            <span>{activeDataset.championship.instagramHandle}</span> •{' '}
            <span className="tabular-nums">{activeDataset.championship.contactPhone}</span>
          </p>
          <p>
            Desenvolvido por{' '}
            <a
              href="https://somosdigitallab.site"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-pitch-800 underline-offset-2 hover:underline"
            >
              Digital Lab
            </a>{' '}
            • Banco principal: Firebase Firestore
          </p>
        </div>
      </footer>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="Navegação móvel"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`ui-press flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
                  active ? 'text-pitch-800' : 'text-ink-muted'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full ${
                    active ? 'bg-pitch-100 text-pitch-900' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.mobileLabel}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Global Digital Scoresheet Modal */}
      <DigitalScoresheetModal
        matchId={activeMatchId}
        onClose={() => setActiveMatchId(null)}
      />

      <ToastContainer />
    </div>
  )
}

export default function App() {
  return (
    <AuthProvider>
      <ChampionshipProvider>
        <LafpeShell />
      </ChampionshipProvider>
    </AuthProvider>
  )
}
