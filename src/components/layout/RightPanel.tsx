import React from 'react';
import { BookOpen, Heart, ListPlus, Play, Upload } from 'lucide-react';
import { THEME_PRESETS } from '../../db/ebookfyDb';
import type { CustomizationConfig, NavSection, Work } from '../../types/ebookfy';
import { formatBytes, getStatusLabel } from '../../utils/formatters';
import { GothicFrame, WorkCoverImage } from '../common/GothicFrame';

interface RightPanelProps {
  selectedWork: Work | null;
  customization: CustomizationConfig;
  onNavigate: (section: NavSection) => void;
  onOpenReader: (work: Work) => void;
  onToggleFavorite: (work: Work) => void;
  onToggleQueue?: (work: Work) => void;
}

export const RightPanel: React.FC<RightPanelProps> = ({
  selectedWork,
  customization,
  onNavigate,
  onOpenReader,
  onToggleFavorite,
  onToggleQueue,
}) => {
  const themeLabel =
    customization.presetId === 'custom'
      ? 'Personalizado'
      : THEME_PRESETS[customization.presetId].name;

  return (
    <aside className="relative grid w-full shrink-0 grid-cols-1 gap-4 md:grid-cols-2 xl:flex xl:w-[290px] xl:flex-col">
      {/* Work Details Card */}
      <GothicFrame className="p-5">
        <h3 className="font-gothic-display text-base font-semibold tracking-wide text-[#F5EFF1]">
          Detalhes da obra
        </h3>

        {selectedWork ? (
          <div className="mt-4 space-y-4">
            <div className="flex gap-3">
              <WorkCoverImage
                coverFileId={selectedWork.coverFileId}
                title={selectedWork.title}
                format={selectedWork.format}
                className="h-24 w-16 shrink-0 rounded-lg border border-white/15"
              />
              <div className="min-w-0 flex-1">
                <h4 className="line-clamp-2 text-sm font-semibold text-[#F5EFF1]">
                  {selectedWork.title}
                </h4>
                <p className="mt-1 truncate text-xs text-[#A89DA2]">{selectedWork.author}</p>
                <p className="mt-1 text-xs text-[#FF173D]">
                  {selectedWork.category} · {selectedWork.format.toUpperCase()}
                </p>
                {selectedWork.series && (
                  <p className="mt-0.5 truncate text-[11px] font-medium text-[#F5EFF1]/90">
                    {selectedWork.series}
                    {selectedWork.seriesNumber !== undefined ? ` #${selectedWork.seriesNumber}` : ''}
                  </p>
                )}
                {(selectedWork.genre || (selectedWork.tags && selectedWork.tags.length > 0)) && (
                  <p className="mt-1 line-clamp-1 text-[11px] text-[#A89DA2]">
                    {[selectedWork.genre, ...(selectedWork.tags || [])].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-white/10 pt-3 text-xs text-[#A89DA2]">
              <div className="flex justify-between">
                <span>Capítulos</span>
                <span className="tabular-nums text-[#F5EFF1]">{selectedWork.totalChapters}</span>
              </div>
              <div className="flex justify-between">
                <span>Páginas</span>
                <span className="tabular-nums text-[#F5EFF1]">{selectedWork.totalPages}</span>
              </div>
              <div className="flex justify-between">
                <span>Tamanho</span>
                <span className="tabular-nums text-[#F5EFF1]">
                  {formatBytes(selectedWork.totalBytes)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Status</span>
                <span className="text-[#F5EFF1]">{getStatusLabel(selectedWork.status)}</span>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#A89DA2]">Progresso</span>
                <span className="tabular-nums text-[#F5EFF1]">{selectedWork.progress}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#650D20] to-[#FF173D]"
                  style={{ width: `${selectedWork.progress}%` }}
                />
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => onOpenReader(selectedWork)}
                className="gothic-btn-primary flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium"
              >
                <Play className="h-3.5 w-3.5" />
                {selectedWork.progress > 0 ? 'Continuar' : 'Ler agora'}
              </button>
              {onToggleQueue && (
                <button
                  type="button"
                  onClick={() => onToggleQueue(selectedWork)}
                  aria-label="Alternar na fila Próximos"
                  title="Fila Próximos"
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                    selectedWork.inReadingQueue
                      ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]'
                      : 'border-white/15 bg-[#080607] text-[#A89DA2]'
                  }`}
                >
                  <ListPlus className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleFavorite(selectedWork)}
                aria-label={selectedWork.isFavorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
                  selectedWork.isFavorite
                    ? 'border-[#E5092D] bg-[#390D18] text-[#FF173D]'
                    : 'border-white/15 bg-[#080607] text-[#A89DA2]'
                }`}
              >
                <Heart className={`h-4 w-4 ${selectedWork.isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-[#F5EFF1]/90">
              <BookOpen className="h-4 w-4 text-[#E5092D]" />
              <span>Nenhuma obra selecionada.</span>
            </div>
            <p className="text-xs leading-relaxed text-[#A89DA2]">
              Importe arquivos locais para visualizar informações, capítulos e progresso.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('import')}
              className="gothic-btn-primary flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg py-2.5 text-xs font-medium"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar agora
            </button>
          </div>
        )}
      </GothicFrame>

      {/* Customization Card */}
      <GothicFrame className="p-5">
        <h3 className="font-gothic-display text-base font-semibold tracking-wide text-[#F5EFF1]">
          Personalização
        </h3>

        <div className="mt-4 flex items-center gap-3.5">
          <img
            src={`${import.meta.env.BASE_URL}assets/aistudio/08_miniatura_tema_gotico_b88dcca2.png`}
            alt="Miniatura do tema atual"
            referrerPolicy="no-referrer"
            className="h-20 w-14 shrink-0 rounded-lg border border-white/15 object-cover shadow-lg"
          />
          <div className="min-w-0 flex-1">
            <span className="block text-xs text-[#A89DA2]">Tema atual</span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-[#F5EFF1]">
              {themeLabel}
            </span>
            <button
              type="button"
              onClick={() => onNavigate('customization')}
              className="mt-3 inline-flex min-h-[36px] items-center justify-center rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 text-xs font-medium text-[#F5EFF1] transition hover:border-[#E5092D]"
            >
              Alterar tema
            </button>
          </div>
        </div>
      </GothicFrame>

      <div className="pointer-events-none hidden justify-end overflow-hidden opacity-90 xl:flex">
        <img
          src={`${import.meta.env.BASE_URL}assets/aistudio/07_rosas_decorativas_lateral_a8d74e4d.png`}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-48 w-auto select-none object-contain mix-blend-lighten [mask-image:radial-gradient(ellipse_at_85%_80%,black_45%,transparent_88%)]"
        />
      </div>
    </aside>
  );
};
