import { useEffect, useRef, useState } from 'react'
import {
  ChevronDown,
  ClipboardCheck,
  Database,
  Download,
  Lock,
  LogOut,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Trophy,
} from 'lucide-react'
import { AdminLoginGate } from './components/auth/AdminLoginGate'
import { InstallPwaBanner, usePwaInstall } from './components/ui/InstallPwaPrompt'
import { ShareMatchCardModal } from './components/ui/ShareMatchCardModal'
import { ToastContainer } from './components/ui/ToastContainer'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ChampionshipProvider, useChampionship } from './context/ChampionshipContext'
import { ThemeProvider, useTheme } from './context/ThemeContext'
import { AdminPanelView } from './features/admin/AdminPanelView'
import { PublicPortalView } from './features/public/PublicPortalView'
import { DigitalScoresheetModal } from './features/scoresheet/DigitalScoresheetModal'
import { ScoresheetHubView } from './features/scoresheet/ScoresheetHubView'
import { isFirebaseConfigured } from './services/firebase'
import { applyChampionshipThemeVars } from './utils/championshipTheme'

type AppSection = 'public' | 'scoresheet' | 'admin'

function getInitialSection(): AppSection {
  if (typeof window === 'undefined') return 'public'
  const tab = new URLSearchParams(window.location.search).get('tab')
  if (tab === 'scoresheet' || tab === 'admin' || tab === 'public') return tab
  return 'public'
}

function LafpeShell() {
  const {
    datasets,
    activeDataset,
    activeChampionshipId,
    selectChampionship,
    connection,
    refreshing,
    refreshFromFirestore,
  } = useChampionship()
  const { user, isAdmin, signOut } = useAuth()
  const { isDark, toggleTheme } = useTheme()
  const pwa = usePwaInstall()
  const [section, setSection] = useState<AppSection>(getInitialSection)
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null)
  const [shareMatchId, setShareMatchId] = useState<string | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    applyChampionshipThemeVars(activeDataset.championship)
  }, [activeDataset.championship])

  const handleSelectSection = (next: AppSection) => {
    setSection(next)
    scrollContainerRef.current?.scrollTo({ top: 0 })
  }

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
      ? 'border-qual-600/35 bg-qual-100 text-qual-700'
      : 'border-gold-500/50 bg-gold-100 text-gold-800'
    : 'border-border bg-surface text-ink-muted hover:text-ink'

  const authLabel = !connection.configured ? 'Local' : isAdmin ? 'Admin' : 'Entrar'

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-surface text-ink">
      {/* Top Bar — Safe-area padded for iOS Standalone PWA Notch/Dynamic Island, permanently anchored flex child */}
      <header className="z-30 shrink-0 border-b border-border bg-card pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          {/* Primary row */}
          <div className="flex min-h-[56px] items-center justify-between gap-2 py-2 lg:gap-3">
            {/* Official LAFPE Transparent Logo Lockup */}
            <button
              type="button"
              onClick={() => handleSelectSection('public')}
              className="ui-press flex min-w-0 items-center gap-2.5 text-left cursor-pointer sm:shrink-0"
            >
              <img
                src="/lafpe-logo.png"
                alt="LAFPE Eventos Esportivos"
                className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.14)] sm:h-10 sm:w-10"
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
                <span className="block truncate text-[11px] font-semibold text-ink-muted sm:overflow-visible sm:whitespace-nowrap">
                  Eventos Esportivos
                </span>
              </span>
            </button>

            {/* Desktop navigation */}
            <nav
              aria-label="Navegação principal"
              className="hidden shrink-0 items-center gap-1 rounded-xl border border-border bg-surface p-1 md:flex"
            >
              {navItems.map((item) => {
                const Icon = item.icon
                const active = section === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSection(item.id)}
                    className={`ui-press inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold cursor-pointer xl:gap-2 xl:px-3.5 xl:text-sm ${
                      active
                        ? 'bg-pitch-950 text-white shadow-xs dark:bg-gold-500 dark:text-pitch-950'
                        : 'text-ink-muted hover:bg-card hover:text-ink'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-gold-400 dark:text-pitch-950' : ''}`} />
                    <span className="xl:hidden">{item.mobileLabel}</span>
                    <span className="hidden xl:inline">{item.label}</span>
                  </button>
                )
              })}
            </nav>

            {/* Right controls: Desktop championship selector + Auth status */}
            <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
              {/* Desktop selector (lg+) */}
              <div className="relative hidden w-[190px] lg:block xl:w-[230px]">
                <label htmlFor="championship-switcher-desktop" className="sr-only">
                  Selecionar campeonato
                </label>
                <select
                  id="championship-switcher-desktop"
                  value={activeChampionshipId}
                  onChange={(e) => selectChampionship(e.target.value)}
                  className="select-clean h-9 w-full truncate rounded-xl border border-border bg-surface pr-8 pl-3 text-xs font-bold text-ink transition-colors hover:border-pitch-600/40 focus:border-pitch-700 focus:bg-card focus:outline-none xl:text-sm cursor-pointer"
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
                  className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-ink-muted"
                />
              </div>

              {/* PWA Quick Install Icon Button (visible whenever not yet installed) */}
              {!pwa.installed && (
                <button
                  type="button"
                  onClick={() => void pwa.triggerInstall()}
                  className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-gold-500/50 bg-gold-100 text-gold-800 hover:bg-gold-500 hover:text-pitch-950 cursor-pointer"
                  title="Instalar app da LAFPE"
                  aria-label="Instalar app da LAFPE"
                >
                  <Download className="h-4 w-4" />
                </button>
              )}

              {/* On-demand Cloud Refresh Button (replaces permanent 24/7 listeners) */}
              {connection.configured && (
                <button
                  type="button"
                  onClick={() => void refreshFromFirestore()}
                  disabled={refreshing}
                  className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:border-gold-500/60 hover:bg-subtle hover:text-ink disabled:opacity-60 cursor-pointer"
                  title="Atualizar placares e classificação da nuvem"
                  aria-label="Atualizar dados da nuvem"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin text-gold-500' : ''}`} />
                </button>
              )}

              {/* Light / Dark Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink hover:border-gold-500/60 hover:bg-subtle cursor-pointer"
                title={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
                aria-label={isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro'}
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-gold-400" />
                ) : (
                  <Moon className="h-4 w-4 text-ink-muted" />
                )}
              </button>

              {/* Auth / Mode Pill (visible on both mobile & desktop) */}
              <button
                type="button"
                onClick={() => handleSelectSection('admin')}
                className={`ui-press inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-xs font-bold cursor-pointer ${authButtonClass}`}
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
                  className="ui-press inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-ink-muted hover:bg-subtle hover:text-ink cursor-pointer"
                  title={`Sair de ${user.email ?? 'conta admin'}`}
                  aria-label="Sair da conta administrativa"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile & tablet dedicated championship switcher strip (full width, clean breathing room, zero abrupt clipping) */}
          <div className="border-t border-border/70 py-2 lg:hidden">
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

      {/* Dedicated Inner Scroll Viewport — prevents iOS WebKit fixed/sticky detachment bugs */}
      <div
        ref={scrollContainerRef}
        data-app-scroll-container="true"
        className="scroll-thin flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]"
      >
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-4 pb-8 sm:px-6 sm:pt-5 md:pb-14">
          <InstallPwaBanner
            canInstall={pwa.canInstall}
            dismissed={pwa.dismissed}
            platform={pwa.platform}
            hasNativePrompt={pwa.hasNativePrompt}
            guideOpen={pwa.guideOpen}
            onCloseGuide={() => pwa.setGuideOpen(false)}
            onInstall={() => void pwa.triggerInstall()}
            onDismiss={pwa.dismissBanner}
          />

          {section === 'public' && (
            <PublicPortalView
              onOpenScoresheet={(matchId) => setActiveMatchId(matchId)}
              onShareMatch={(matchId) => setShareMatchId(matchId)}
              onNavigateAdmin={() => handleSelectSection('admin')}
            />
          )}
          {section === 'scoresheet' && (
            <AdminLoginGate context="scoresheet" onBackToPublic={() => handleSelectSection('public')}>
              <ScoresheetHubView
                onOpenScoresheet={(matchId) => setActiveMatchId(matchId)}
                onShareMatch={(matchId) => setShareMatchId(matchId)}
              />
            </AdminLoginGate>
          )}
          {section === 'admin' && (
            <AdminLoginGate context="admin" onBackToPublic={() => handleSelectSection('public')}>
              <AdminPanelView onOpenScoresheet={(matchId) => setActiveMatchId(matchId)} />
            </AdminLoginGate>
          )}
        </main>

        <footer className="hidden shrink-0 border-t border-border bg-card py-5 md:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 text-xs text-ink-muted">
            <p>
              <strong className="font-semibold text-ink">LAFPE – Eventos Esportivos</strong> •{' '}
              <a
                href="https://lafpe.online"
                className="font-semibold text-ink underline-offset-2 hover:text-gold-800 hover:underline"
              >
                lafpe.online
              </a>{' '}
              • <span>{activeDataset.championship.instagramHandle}</span> •{' '}
              <span className="tabular-nums">{activeDataset.championship.contactPhone}</span>
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {pwa.canInstall && (
                <button
                  type="button"
                  onClick={() => void pwa.triggerInstall()}
                  className="ui-press inline-flex items-center gap-1.5 rounded-lg border border-gold-500/50 bg-gold-100 px-2.5 py-1 text-xs font-bold text-gold-800 hover:bg-gold-500 hover:text-pitch-950 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Instalar app
                </button>
              )}
              <p>
                Desenvolvido por{' '}
                <a
                  href="https://somosdigitallab.site"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-gold-800 underline-offset-2 hover:underline"
                >
                  Digital Lab
                </a>{' '}
                • Banco principal: Firebase Firestore
              </p>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile bottom navigation bar — true flex bottom child (impossible to float in mid-screen on iOS PWA) */}
      <nav
        aria-label="Navegação móvel"
        className="z-30 shrink-0 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-14px_rgba(4,35,25,0.25)] md:hidden"
      >
        <div className="grid grid-cols-3">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`ui-press relative flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-bold cursor-pointer ${
                  active ? 'text-ink dark:text-gold-400' : 'text-ink-muted'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="champ-accent-bar absolute top-0 left-1/2 h-0.5 w-10 -translate-x-1/2 rounded-b-full"
                  />
                )}
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-pitch-950 text-gold-400 dark:bg-gold-500 dark:text-pitch-950' : ''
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
    <ThemeProvider>
      <AuthProvider>
        <ChampionshipProvider>
          <LafpeShell />
        </ChampionshipProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
