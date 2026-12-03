import React from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Columns2,
  HelpCircle,
  Images,
  List,
  Play,
  Sliders,
  Sparkles,
  X,
} from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';

interface ReaderRadialMenuProps {
  open: boolean;
  visualMode: 'vertical' | 'paged';
  direction: 'ltr' | 'rtl';
  autoScrollActive: boolean;
  onToggleVisualMode: () => void;
  onToggleDirection: () => void;
  onOpenFilters: () => void;
  onOpenChapters: () => void;
  onOpenThumbnails: () => void;
  onToggleAutoScroll: () => void;
  onOpenAi: () => void;
  onOpenShortcuts: () => void;
  onClose: () => void;
}

export const ReaderRadialMenu: React.FC<ReaderRadialMenuProps> = ({
  open,
  visualMode,
  direction,
  autoScrollActive,
  onToggleVisualMode,
  onToggleDirection,
  onOpenFilters,
  onOpenChapters,
  onOpenThumbnails,
  onToggleAutoScroll,
  onOpenAi,
  onOpenShortcuts,
  onClose,
}) => {
  if (!open) return null;

  const actions = [
    {
      label: visualMode === 'vertical' ? 'Modo Páginas' : 'Modo Webtoon',
      icon: Columns2,
      onClick: () => {
        onToggleVisualMode();
        onClose();
      },
    },
    {
      label: direction === 'rtl' ? 'Direção: RTL' : 'Direção: LTR',
      icon: ArrowLeftRight,
      onClick: () => {
        onToggleDirection();
        onClose();
      },
    },
    {
      label: 'Filtros & Brilho',
      icon: Sliders,
      onClick: () => {
        onClose();
        onOpenFilters();
      },
    },
    {
      label: 'Capítulos',
      icon: List,
      onClick: () => {
        onClose();
        onOpenChapters();
      },
    },
    {
      label: 'Miniaturas & Ir p/',
      icon: Images,
      onClick: () => {
        onClose();
        onOpenThumbnails();
      },
    },
    {
      label: autoScrollActive ? 'Pausar Auto' : 'Auto Leitura',
      icon: Play,
      onClick: () => {
        onToggleAutoScroll();
        onClose();
      },
    },
    {
      label: 'Pergunte (IA)',
      icon: Sparkles,
      onClick: () => {
        onClose();
        onOpenAi();
      },
    },
    {
      label: 'Atalhos (?)',
      icon: HelpCircle,
      onClick: () => {
        onClose();
        onOpenShortcuts();
      },
    },
  ];

  return (
    <div
      role="dialog"
      aria-label={ptBR.reader.radialMenuTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="gothic-panel-crimson relative w-full max-w-sm rounded-3xl p-5 text-[#F5EFF1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <span className="flex items-center gap-2 font-gothic-display text-sm font-semibold">
            <Bookmark className="h-4 w-4 text-[#E5092D]" />
            {ptBR.reader.radialMenuTitle}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu radial"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#080607] hover:border-[#E5092D]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.label}
                type="button"
                onClick={act.onClick}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#080607]/90 px-3 py-3 text-left text-xs font-medium text-[#F5EFF1] transition hover:border-[#E5092D] hover:bg-[#390D18]/70"
              >
                <Icon className="h-4 w-4 shrink-0 text-[#FF173D]" />
                <span className="truncate">{act.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
