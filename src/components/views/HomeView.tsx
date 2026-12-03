import React from 'react';
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  FileText,
  FolderKanban,
  Layers,
  Library,
  Play,
  ScrollText,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  WORK_CATEGORIES,
  type Collection,
  type NavSection,
  type Work,
  type WorkCategory,
} from '../../types/ebookfy';
import { formatObrasCount, formatRelativeDate } from '../../utils/formatters';
import { recommendNextWorks } from '../../utils/fuzzySearch';
import { GothicFrame, WorkCoverImage } from '../common/GothicFrame';

interface HomeViewProps {
  works: Work[];
  collections?: Collection[];
  onNavigate: (section: NavSection) => void;
  onSelectCategory: (cat: WorkCategory) => void;
  onSelectWork: (work: Work) => void;
  onOpenReader: (work: Work) => void;
}

const CATEGORY_ICON_MAP: Record<WorkCategory, React.ComponentType<{ className?: string }>> = {
  Mangás: BookOpen,
  Manhwas: ScrollText,
  Manhuas: Layers,
  Webtoons: Sparkles,
  HQs: BookMarked,
  Livros: Library,
  Documentos: FileText,
};

export const HomeView: React.FC<HomeViewProps> = ({
  works,
  collections = [],
  onNavigate,
  onSelectCategory,
  onSelectWork,
  onOpenReader,
}) => {
  const startedWorks = works
    .filter((w) => w.progress > 0 || w.status === 'in_progress')
    .sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0));

  const recentlyOpened = works
    .filter((w) => w.lastReadAt !== null)
    .sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0))
    .slice(0, 4);

  const recentlyAdded = [...works]
    .sort((a, b) => b.importedAt - a.importedAt)
    .slice(0, 4);

  const categoryCounts = WORK_CATEGORIES.reduce(
    (acc, cat) => {
      acc[cat] = works.filter((w) => w.category === cat).length;
      return acc;
    },
    {} as Record<WorkCategory, number>
  );

  const completedCount = works.filter((w) => w.status === 'completed').length;
  const favoriteCount = works.filter((w) => w.isFavorite).length;

  return (
    <div className="space-y-6">
      {/* Main Dark Gothic Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-[#650D20]/60 bg-[#080607] shadow-2xl">
        <div className="relative flex min-h-[210px] flex-col justify-between p-5 sm:min-h-[250px] sm:flex-row sm:items-center sm:p-8">
          {/* Background castle + character artwork preserved without distortion */}
          <div className="pointer-events-none absolute inset-y-0 right-0 w-full sm:w-[64%]">
            <img
              src={`${import.meta.env.BASE_URL}assets/aistudio/03_personagem_banner_679f936c.png`}
              alt="Ilustração gótica Ebookfy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-right opacity-75 sm:opacity-100"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080607] via-[#080607]/45 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080607]/80 via-transparent to-[#080607]/30" />
          </div>

          {/* Left Typography & Primary CTA */}
          <div className="relative z-10 max-w-lg space-y-3">
            <h1 className="font-gothic-serif text-4xl font-semibold tracking-tight text-[#F5EFF1] sm:text-5xl">
              Ebook<span className="text-[#E5092D]">fy</span>
            </h1>
            <p className="text-base font-medium text-[#F5EFF1] sm:text-lg">
              Sua biblioteca. <span className="text-[#E5092D]">Suas regras.</span>
            </p>
            <div className="flex items-center gap-3 text-xs text-[#A89DA2]">
              <span className="h-px w-8 bg-[#E5092D]/60" />
              <span>Leia. Organize. Explore.</span>
              <span className="h-px w-8 bg-[#E5092D]/60" />
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => onNavigate(works.length > 0 ? 'library' : 'import')}
                className="gothic-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
              >
                <span>{works.length > 0 ? 'Explorar agora' : 'Explorar biblioteca'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Empty Library State OR Continue Reading + Real Summary */}
      {works.length === 0 ? (
        <GothicFrame crimson className="p-6 sm:p-7">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <h2 className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">
                Sua biblioteca está esperando por você.
              </h2>
              <p className="max-w-xl text-sm text-[#A89DA2]">
                Importe seus primeiros livros, mangás ou manhwas para começar sua coleção. Todos os
                arquivos permanecem 100% privados neste dispositivo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="gothic-btn-primary inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
            >
              <Upload className="h-4 w-4" />
              <span>Importar arquivos</span>
            </button>
          </div>
        </GothicFrame>
      ) : (
        <>
          {/* Real Summary Metrics Strip (only shown when user has imported works) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Obras no acervo', value: String(works.length), target: 'library' as NavSection },
              { label: 'Em leitura', value: String(startedWorks.length), target: 'history' as NavSection },
              { label: 'Concluídas', value: String(completedCount), target: 'stats' as NavSection },
              { label: 'Favoritas', value: String(favoriteCount), target: 'favorites' as NavSection },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => onNavigate(stat.target)}
                className="gothic-panel p-3.5 text-left transition hover:border-[#E5092D]/50"
              >
                <div className="text-[11px] text-[#A89DA2]">{stat.label}</div>
                <div className="mt-1 font-gothic-display text-xl font-semibold tabular-nums text-[#F5EFF1]">
                  {stat.value}
                </div>
              </button>
            ))}
          </div>

          {startedWorks.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">
                  Continuar lendo
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A89DA2] hover:text-[#FF173D]"
                >
                  <span>Ver tudo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-3">
                {startedWorks.slice(0, 3).map((work) => (
                  <div
                    key={work.id}
                    className="gothic-panel-crimson flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <WorkCoverImage
                        coverFileId={work.coverFileId}
                        title={work.title}
                        format={work.format}
                        className="h-20 w-16 shrink-0 rounded-lg border border-white/15"
                      />
                      <div className="min-w-0 flex-1 space-y-2">
                        <button
                          type="button"
                          onClick={() => onSelectWork(work)}
                          className="block truncate text-left text-base font-semibold text-[#F5EFF1] hover:text-[#FF173D]"
                        >
                          {work.title}
                        </button>
                        <p className="text-xs text-[#A89DA2]">
                          {work.category} · {work.totalChapters} cap. · {work.progress}% concluído
                        </p>
                        <div className="flex items-center gap-3">
                          <div className="h-1.5 w-44 max-w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#650D20] to-[#FF173D]"
                              style={{ width: `${work.progress}%` }}
                            />
                          </div>
                          <span className="tabular-nums text-xs text-[#F5EFF1]">{work.progress}%</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenReader(work)}
                      className="gothic-btn-primary inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-medium"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Continuar</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {recommendNextWorks(works, 4).length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
                  Próximos & Recomendados
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="text-xs text-[#A89DA2] hover:text-[#FF173D]"
                >
                  Ver biblioteca
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {recommendNextWorks(works, 4).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => onOpenReader(w)}
                    className="gothic-panel flex items-center gap-3 p-3 text-left transition hover:border-[#E5092D]/50"
                  >
                    <WorkCoverImage
                      coverFileId={w.coverFileId}
                      title={w.title}
                      format={w.format}
                      className="h-12 w-9 shrink-0 rounded border border-white/15"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#F5EFF1]">{w.title}</div>
                      <div className="truncate text-[11px] text-[#A89DA2]">
                        {w.inReadingQueue ? 'Na fila Próximos' : w.series || w.category}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Recently Opened & Recently Added Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {recentlyOpened.length > 0 && (
              <section className="gothic-panel space-y-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-gothic-display text-sm font-semibold text-[#F5EFF1]">
                    Últimos documentos abertos
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('history')}
                    className="text-xs text-[#A89DA2] hover:text-[#FF173D]"
                  >
                    Histórico
                  </button>
                </div>
                <div className="space-y-2">
                  {recentlyOpened.map((w) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#080607] p-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectWork(w)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-semibold text-[#F5EFF1] hover:text-[#FF173D]">
                          {w.title}
                        </div>
                        <div className="text-[11px] text-[#A89DA2]">
                          {formatRelativeDate(w.lastReadAt)} · {w.progress}%
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenReader(w)}
                        className="rounded-lg border border-white/15 px-2.5 py-1 text-[11px] text-[#F5EFF1] hover:border-[#E5092D]"
                      >
                        Abrir
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="gothic-panel space-y-3 p-4">
              <div className="flex items-center justify-between">
                <h2 className="font-gothic-display text-sm font-semibold text-[#F5EFF1]">
                  Adicionados recentemente
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('library')}
                  className="text-xs text-[#A89DA2] hover:text-[#FF173D]"
                >
                  Biblioteca
                </button>
              </div>
              <div className="space-y-2">
                {recentlyAdded.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#080607] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectWork(w)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-semibold text-[#F5EFF1] hover:text-[#FF173D]">
                        {w.title}
                      </div>
                      <div className="text-[11px] text-[#A89DA2]">
                        {w.category} · {w.format.toUpperCase()}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenReader(w)}
                      className="gothic-btn-primary rounded-lg px-2.5 py-1 text-[11px] font-medium"
                    >
                      Ler
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Collection Shortcuts (when user has created collections) */}
          {collections.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
                  Atalhos para coleções
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('collections')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#A89DA2] hover:text-[#FF173D]"
                >
                  <span>Gerenciar</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                {collections.slice(0, 4).map((col) => {
                  const count = works.filter((w) => w.collectionIds.includes(col.id)).length;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => onNavigate('collections')}
                      className="gothic-panel flex items-center gap-2.5 p-3 text-left transition hover:border-[#E5092D]/50"
                    >
                      <FolderKanban className="h-4 w-4 shrink-0 text-[#E5092D]" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[#F5EFF1]">
                          {col.name}
                        </div>
                        <div className="tabular-nums text-[11px] text-[#A89DA2]">
                          {formatObrasCount(count)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}

      {/* Categories Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">Categorias</h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#A89DA2] hover:text-[#FF173D]"
          >
            <span>Ver tudo</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {WORK_CATEGORIES.map((category) => {
            const Icon = CATEGORY_ICON_MAP[category];
            const count = categoryCounts[category] || 0;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className="gothic-panel group flex flex-col items-center justify-center gap-2.5 p-4 text-center transition hover:border-[#E5092D]/60 hover:bg-[#160F13]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#650D20]/60 bg-[#390D18]/40 text-[#E5092D] transition group-hover:scale-105 group-hover:text-[#FF173D]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#F5EFF1]">{category}</div>
                  <div className="tabular-nums text-xs text-[#A89DA2]">
                    {formatObrasCount(count)}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
