import { useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Check, ImagePlus, Shield, Trash2, X } from 'lucide-react'
import { TeamBadge } from '../../components/ui/TeamBadge'
import { useChampionship } from '../../context/ChampionshipContext'
import { useModalScrollLock } from '../../hooks/useModalScrollLock'
import type { Team } from '../../types/domain'
import { processLogoFile } from '../../utils/imageUpload'

interface TeamEditModalProps {
  team: Team | null
  onClose: () => void
}

export function TeamEditModal({ team, onClose }: TeamEditModalProps) {
  useModalScrollLock(Boolean(team), onClose)
  if (!team || typeof document === 'undefined') return null
  return createPortal(
    <TeamEditModalForm key={team.id} team={team} onClose={onClose} />,
    document.body,
  )
}

function TeamEditModalForm({ team, onClose }: { team: Team; onClose: () => void }) {
  const { updateTeam } = useChampionship()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [name, setName] = useState(team.name)
  const [shortName, setShortName] = useState(team.shortName)
  const [primaryColor, setPrimaryColor] = useState(team.primaryColor)
  const [accentColor, setAccentColor] = useState(team.accentColor)
  const [logoUrl, setLogoUrl] = useState<string | null>(team.logoUrl ?? null)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError(null)
    setProcessing(true)
    try {
      const dataUrl = await processLogoFile(file, 224)
      setLogoUrl(dataUrl)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Não foi possível ler a imagem.')
    } finally {
      setProcessing(false)
    }
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('Informe o nome da equipe.')
      return
    }
    updateTeam(team.championshipId, team.id, {
      name: name.trim(),
      shortName: shortName.trim() || team.shortName,
      primaryColor,
      accentColor,
      logoUrl,
    })
    onClose()
  }

  const previewTeam: Pick<Team, 'name' | 'shortName' | 'primaryColor' | 'accentColor' | 'logoUrl'> = {
    name: name.trim() || team.name,
    shortName: (shortName.trim() || team.shortName).toUpperCase(),
    primaryColor,
    accentColor,
    logoUrl: logoUrl ?? undefined,
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="team-edit-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-pitch-950/70 pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-[2px] touch-none sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="ui-enter flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-border bg-card shadow-2xl sm:max-h-[92vh] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="stadium-surface flex items-center justify-between gap-3 border-b border-gold-500/30 px-4 py-3.5 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Shield className="h-4.5 w-4.5 shrink-0 text-gold-400" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-gold-400">
                Escudo e dados da equipe
              </p>
              <h2 id="team-edit-modal-title" className="truncate text-base font-extrabold text-white">
                {team.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-y-contain touch-pan-y [-webkit-overflow-scrolling:touch] p-4 sm:p-5">
          {/* Live shield preview + upload */}
          <div className="flex items-center gap-4 rounded-xl border border-border bg-surface p-3.5">
            <TeamBadge team={previewTeam} size="lg" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="text-xs font-bold text-ink">Logo / Escudo da equipe</p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processing}
                  className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-bold text-ink hover:border-pitch-700 disabled:opacity-60 cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{processing ? 'Carregando...' : logoUrl ? 'Trocar escudo' : 'Enviar escudo'}</span>
                </button>
                {logoUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoUrl(null)}
                    className="ui-press inline-flex h-9 items-center gap-1 rounded-lg border border-border bg-card px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100/60 dark:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Remover</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="team-edit-name" className="block text-xs font-bold text-ink">
                Nome da equipe
              </label>
              <input
                id="team-edit-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="team-edit-short" className="block text-xs font-bold text-ink">
                Sigla
              </label>
              <input
                id="team-edit-short"
                type="text"
                maxLength={6}
                value={shortName}
                onChange={(e) => setShortName(e.target.value.toUpperCase())}
                className="mt-1 h-11 w-full rounded-xl border border-border bg-surface px-3 text-center font-score text-base font-bold uppercase text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2.5 rounded-xl border border-border bg-surface p-2.5">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
              />
              <div className="min-w-0">
                <span className="block text-xs font-bold text-ink">Cor principal</span>
                <span className="font-mono text-[11px] text-ink-soft">{primaryColor}</span>
              </div>
            </label>
            <label className="flex items-center gap-2.5 rounded-xl border border-border bg-surface p-2.5">
              <input
                type="color"
                value={accentColor}
                onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                className="h-9 w-9 shrink-0 cursor-pointer rounded-lg border border-border bg-transparent p-0.5"
              />
              <div className="min-w-0">
                <span className="block text-xs font-bold text-ink">Detalhe</span>
                <span className="font-mono text-[11px] text-ink-soft">{accentColor}</span>
              </div>
            </label>
          </div>

          {error && (
            <p className="rounded-xl border border-red-card/30 bg-red-100 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-border pt-3 pb-[env(safe-area-inset-bottom)]">
            <button
              type="button"
              onClick={onClose}
              className="ui-press h-11 rounded-xl border border-border bg-surface px-4 text-xs font-bold text-ink hover:bg-subtle cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="ui-press inline-flex h-11 items-center gap-1.5 rounded-xl bg-pitch-900 px-4 text-xs font-bold text-white hover:bg-pitch-800 dark:bg-gold-500 dark:text-pitch-950 dark:hover:bg-gold-400 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Salvar equipe</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
