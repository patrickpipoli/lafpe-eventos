import { useState, type FormEvent } from 'react'
import { BookOpen, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { useChampionship } from '../../context/ChampionshipContext'
import { BOLETIM_16_CHAMPIONSHIP_ID } from '../../data/boletim16'
import { IGUAPE_2026_REGULATION } from '../../data/iguapeRegulation2026'
import type { ChampionshipRegulation, RegulationArticle } from '../../types/domain'

function buildInitialDraft(existing?: ChampionshipRegulation): ChampionshipRegulation {
  if (existing) {
    return {
      title: existing.title,
      approvedDate: existing.approvedDate ?? '',
      updatedLabel: existing.updatedLabel ?? '',
      summary: existing.summary ?? '',
      disciplineSummary: existing.disciplineSummary ?? '',
      articles: existing.articles.map((a) => ({
        number: a.number,
        title: a.title ?? '',
        body: a.body,
      })),
      notices: [...existing.notices],
    }
  }

  return {
    title: 'Regulamento Oficial do Campeonato',
    approvedDate: '',
    updatedLabel: '',
    summary: '',
    disciplineSummary:
      'Suspensão automática após acúmulo de 03 cartões amarelos ou 01 cartão vermelho.',
    articles: [
      {
        number: 'Artigo 1º',
        title: 'Formato de Disputa',
        body: 'Descreva o formato de disputa, grupos e regras de classificação.',
      },
    ],
    notices: ['Tolerância de 19 minutos para início da partida.'],
  }
}

export function RegulationEditor() {
  const { activeDataset, updateChampionshipRegulation, notify } = useChampionship()
  const { championship } = activeDataset

  const [draft, setDraft] = useState<ChampionshipRegulation>(() =>
    buildInitialDraft(championship.regulation),
  )

  const handleArticleChange = (
    index: number,
    field: keyof RegulationArticle,
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      articles: prev.articles.map((art, i) =>
        i === index ? { ...art, [field]: value } : art,
      ),
    }))
  }

  const handleAddArticle = () => {
    setDraft((prev) => ({
      ...prev,
      articles: [
        ...prev.articles,
        {
          number: `Artigo ${prev.articles.length + 1}º`,
          title: '',
          body: '',
        },
      ],
    }))
  }

  const handleRemoveArticle = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      articles: prev.articles.filter((_, i) => i !== index),
    }))
  }

  const handleNoticeChange = (index: number, value: string) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.map((n, i) => (i === index ? value : n)),
    }))
  }

  const handleAddNotice = () => {
    setDraft((prev) => ({
      ...prev,
      notices: [...prev.notices, ''],
    }))
  }

  const handleRemoveNotice = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      notices: prev.notices.filter((_, i) => i !== index),
    }))
  }

  const handleRestoreOfficial2026 = () => {
    const fresh = buildInitialDraft(IGUAPE_2026_REGULATION)
    setDraft(fresh)
    notify('Modelo oficial do Regulamento 2026 carregado. Clique em Salvar para publicar.', 'info')
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const cleanTitle = draft.title.trim()
    if (!cleanTitle) {
      notify('Informe o título do regulamento.', 'error')
      return
    }

    const cleanArticles = draft.articles
      .map((a) => ({
        number: a.number.trim(),
        title: a.title?.trim() || undefined,
        body: a.body.trim(),
      }))
      .filter((a) => a.number.length > 0 && a.body.length > 0)

    const cleanNotices = draft.notices.map((n) => n.trim()).filter((n) => n.length > 0)

    updateChampionshipRegulation(championship.id, {
      title: cleanTitle,
      approvedDate: draft.approvedDate?.trim() || undefined,
      updatedLabel: draft.updatedLabel?.trim() || undefined,
      summary: draft.summary?.trim() || undefined,
      disciplineSummary: draft.disciplineSummary?.trim() || undefined,
      articles: cleanArticles,
      notices: cleanNotices,
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Header & Metadata */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-950 text-gold-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-ink">
                Regulamento e Fórmula de Disputa
              </h2>
              <p className="text-xs text-ink-muted">
                As alterações salvas aparecem imediatamente na aba Regulamento do portal
                público.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {championship.id === BOLETIM_16_CHAMPIONSHIP_ID && (
              <button
                type="button"
                onClick={handleRestoreOfficial2026}
                className="ui-press inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:border-gold-500 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Carregar oficial 2026</span>
              </button>
            )}
            <button
              type="submit"
              className="ui-press inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-pitch-950 px-4 text-xs font-extrabold text-gold-400 hover:bg-pitch-800 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Salvar regulamento</span>
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-12">
          <label className="block sm:col-span-6">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Título do documento *
            </span>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm font-semibold text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-3">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Data de aprovação
            </span>
            <input
              type="text"
              value={draft.approvedDate ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, approvedDate: e.target.value }))}
              placeholder="Ex.: 10/08/2026"
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-3">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Versão / atualização
            </span>
            <input
              type="text"
              value={draft.updatedLabel ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, updatedLabel: e.target.value }))}
              placeholder="Ex.: 03/11/2026"
              className="h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-12">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Resumo introdutório
            </span>
            <textarea
              rows={2}
              value={draft.summary ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, summary: e.target.value }))}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-12">
            <span className="mb-1 block text-xs font-semibold text-ink-muted">
              Resumo de disciplina e suspensões
            </span>
            <textarea
              rows={2}
              value={draft.disciplineSummary ?? ''}
              onChange={(e) =>
                setDraft((p) => ({ ...p, disciplineSummary: e.target.value }))
              }
              className="w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-ink focus:border-pitch-700 focus:bg-card focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Articles Editor */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-sm font-bold text-ink">
            Artigos ({draft.articles.length})
          </h3>
          <button
            type="button"
            onClick={handleAddArticle}
            className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-gold-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar artigo
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {draft.articles.map((art, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-border bg-surface/65 p-3.5 space-y-2.5"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <input
                  type="text"
                  value={art.number}
                  onChange={(e) => handleArticleChange(idx, 'number', e.target.value)}
                  placeholder="Artigo 1º"
                  aria-label="Número do artigo"
                  className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-bold text-ink focus:border-pitch-700 focus:outline-none sm:col-span-3"
                />
                <input
                  type="text"
                  value={art.title ?? ''}
                  onChange={(e) => handleArticleChange(idx, 'title', e.target.value)}
                  placeholder="Título do artigo (opcional)"
                  aria-label="Título do artigo"
                  className="h-10 rounded-lg border border-border bg-card px-3 text-xs font-semibold text-ink focus:border-pitch-700 focus:outline-none sm:col-span-8"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveArticle(idx)}
                  aria-label={`Remover ${art.number}`}
                  className="ui-press inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800 sm:col-span-1 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={3}
                value={art.body}
                onChange={(e) => handleArticleChange(idx, 'body', e.target.value)}
                placeholder="Texto do artigo..."
                aria-label="Texto do artigo"
                className="w-full rounded-lg border border-border bg-card px-3 py-2 text-xs leading-relaxed text-ink focus:border-pitch-700 focus:outline-none sm:text-sm"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Notices Editor */}
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
          <h3 className="text-sm font-bold text-ink">
            Observações e avisos ({draft.notices.length})
          </h3>
          <button
            type="button"
            onClick={handleAddNotice}
            className="ui-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-ink hover:border-gold-500 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Adicionar aviso
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {draft.notices.map((notice, idx) => (
            <div key={idx} className="flex items-start gap-2">
              <textarea
                rows={2}
                value={notice}
                onChange={(e) => handleNoticeChange(idx, e.target.value)}
                placeholder="Texto do aviso oficial..."
                aria-label={`Aviso ${idx + 1}`}
                className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-ink focus:border-pitch-700 focus:bg-card focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() => handleRemoveNotice(idx)}
                aria-label={`Remover aviso ${idx + 1}`}
                className="ui-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-ink-muted hover:border-red-card/40 hover:bg-red-100 hover:text-red-800 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            className="ui-press inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-pitch-950 px-5 text-sm font-extrabold text-gold-400 hover:bg-pitch-800 sm:w-auto cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>Salvar regulamento</span>
          </button>
        </div>
      </section>
    </form>
  )
}
