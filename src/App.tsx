import { useState } from 'react'
import {
  ChevronDown,
  ClipboardCheck,
  Database,
  Lock,
  LogOut,
  SlidersHorizontal,
  Trophy,
} from 'lucide-react'
import { AdminLoginGate } from './components/auth/AdminLoginGate'
import { ShareMatchCardModal } from './components/ui/ShareMatchCardModal'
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
  const [shareMatchId, setShareMatchId] = useState<string | null>(null)

  const navItems: Array<{
    id: AppSection
    label: string
    mobileLabel: string
    icon: typeof Trophy
  }> = [
    { id: 'public', label: 'Portal Público', mobileLabel: 'Portal', icon: Trophy },
    { id: 'scoresheet', label: 'Súmula Rápida', mobileLabel: 'Súmula', icon: ClipboardCheck },
    { id: 'admin', label: 'Painel Admin', mobileLabel: 'Admin', icon: SlidersHorizontal },
  ]

  const authButtonClass = connection.configured
    ? isAdmin
      ? 'border-pitch-200 bg-pitch-50 text-pitch-800'
      : 'border-gold-500/40 bg-gold-100/80 text-gold-800'
    : 'border-border bg-surface text-ink-muted hover:text-ink'

  const authLabel = !connection.configured ? 'Local' : isAdmin ? 'Admin' : 'Entrar'

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      {/* Top Bar — 2 balanced rows on narrow mobile (360–430px), 1 crisp row on md+ */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          {/* Primary row */}
          <div className="flex items-center justify-between gap-3 py-2.5">
            {/* Official LAFPE Transparent Logo Lockup */}
            <button
              type="button"
              onClick={() => setSection('public')}
              className="ui-press flex min-w-0 items-center gap-2.5 text-left cursor-pointer"
            >
              <img
                src="/lafpe-logo.png"
                alt="LAFPE Eventos Esportivos"
                className="h-10 w-10 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.14)] sm:h-11 sm:w-11"
              />
              <span className="min-w-0 leading-tight">
                <span className="flex items-center gap-1.5">
                  <span className="font-display text-sm font-extrabold tracking-tight text-ink sm:text-base">
                    LAFPE
                  </span>
                  <span className="hidden rounded bg-gold-500 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-pitch-950 sm:inline-block">
                    Oficial
                  </span>
                </span>
                <span className="block truncate text-[11px] font-semibold text-ink-muted">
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
                    className={`ui-press inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold cursor-pointer ${
                      active
                        ? 'bg-pitch-950 text-white shadow-xs'
                        : 'text-ink-muted hover:bg-card hover:text-ink'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-gold-400' : ''}`} />
                    <span>{item.label}</span>
                  </button>
                )
              })}
            </nav>

            {/* Right controls: Desktop championship selector + Auth status */}
            <div className="flex shrink-0 items-center gap-2">
              {/* Desktop selector (md+) */}
              <div className="relative hidden w-[230px] md:block lg:w-[250px]">
                <label htmlFor="championship-switcher-desktop" className="sr-only">
                  Selecionar campeonato
                </label>
                <select
                  id="championship-switcher-desktop"
                  value={activeChampionshipId}
                  onChange={(e) => selectChampionship(e.target.value)}
                  className="select-clean h-10 w-full truncate rounded-xl border border-border bg-surface pr-9 pl-3 text-xs font-bold text-ink transition-colors hover:border-pitch-600/40 focus:border-pitch-700 focus:bg-card focus:outline-none sm:text-sm cursor-pointer"
                  title={activeDataset.championship.name}
                >
                  {datasets.map((ds) => (
                    <option key={ds.championship.id} value={ds.championship.id}>
                      {ds.championship.shortName}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
              </div>

              {/* Auth / Mode Pill (visible on both mobile & desktop) */}
              <button
                type="button"
                onClick={() => setSection('admin')}
                className={`ui-press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold cursor-pointer md:h-10 ${authButtonClass}`}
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
                <span>{authLabel}</span>
              </button>

              {isFirebaseConfigured && user && (
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:bg-subtle hover:text-ink cursor-pointer md:h-10 md:w-10"
                  title={`Sair de ${user.email ?? 'conta admin'}`}
                  aria-label="Sair da conta administrativa"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile dedicated championship switcher strip (full width, clean breathing room, zero abrupt clipping) */}
          <div className="border-t border-border/70 py-2 md:hidden">
            <div className="relative">
              <label htmlFor="championship-switcher-mobile" className="sr-only">
                Selecionar campeonato
              </label>
              <Trophy
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-pitch-700"
              />
              <select
                id="championship-switcher-mobile"
                value={activeChampionshipId}
                onChange={(e) => selectChampionship(e.target.value)}
                className="select-clean h-10 w-full truncate rounded-xl border border-border bg-surface pr-9 pl-8.5 text-xs font-bold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
                title={activeDataset.championship.name}
              >
                {datasets.map((ds) => (
                  <option key={ds.championship.id} value={ds.championship.id}>
                    {ds.championship.shortName}
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 md:pb-12">
        {section === 'public' && (
          <PublicPortalView
            onOpenScoresheet={(matchId) => setActiveMatchId(matchId)}
            onShareMatch={(matchId) => setShareMatchId(matchId)}
            onNavigateAdmin={() => setSection('admin')}
          />
        )}
        {section === 'scoresheet' && (
          <AdminLoginGate context="scoresheet" onBackToPublic={() => setSection('public')}>
            <ScoresheetHubView
              onOpenScoresheet={(matchId) => setActiveMatchId(matchId)}
              onShareMatch={(matchId) => setShareMatchId(matchId)}
            />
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

      {/* Mobile bottom navigation bar with safe-area padding */}
      <nav
        aria-label="Navegação móvel"
        className="safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 shadow-[0_-6px_20px_-14px_rgba(4,35,25,0.25)] backdrop-blur-md md:hidden"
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
                className={`ui-press relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${
                  active ? 'text-pitch-900' : 'text-ink-muted'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-1/2 h-0.5 w-10 -translate-x-1/2 rounded-b-full bg-gold-500"
                  />
                )}
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-pitch-950 text-gold-400' : ''
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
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

      {/* Global Shareable Match Card PNG Modal */}
      <ShareMatchCardModal
        matchId={shareMatchId}
        onClose={() => setShareMatchId(null)}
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
