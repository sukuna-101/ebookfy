import React from 'react';
import {
  Download,
  Menu,
  Moon,
  Search,
  Settings2,
  SlidersHorizontal,
} from 'lucide-react';
import type { NavSection } from '../../types/ebookfy';
import { PWAInstallButton } from '../pwa/PWAControls';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  onOpenMobileMenu: () => void;
  onNavigate: (section: NavSection) => void;
  onToggleFilterBar: () => void;
  onCycleThemePreset: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  searchInputRef,
  onOpenMobileMenu,
  onNavigate,
  onToggleFilterBar,
  onCycleThemePreset,
}) => {
  return (
    <header className="pt-safe sticky top-0 z-30 flex items-center justify-between gap-2.5 border-b border-white/10 bg-[#080607]/92 px-3 py-2.5 backdrop-blur-md sm:gap-3 sm:px-4 sm:py-3 lg:px-6">
      <div className="flex flex-1 items-center gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Abrir menu lateral"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-[#100B0E] text-[#F5EFF1] hover:border-[#E5092D] md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A89DA2]" />
          <input
            ref={searchInputRef}
            type="search"
            aria-label="Pesquisar na sua biblioteca"
            placeholder="Pesquisar título, autor, etiqueta..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="h-10 w-full rounded-full border border-white/15 bg-[#100B0E] pl-10 pr-4 text-sm text-[#F5EFF1] placeholder:text-[#A89DA2]/70 focus:border-[#E5092D] focus:outline-none md:pr-14"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/15 bg-[#080607] px-1.5 py-0.5 font-mono text-[10px] text-[#A89DA2] md:inline-block">
            Ctrl K
          </kbd>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <PWAInstallButton compact />

        <button
          type="button"
          onClick={onToggleFilterBar}
          aria-label="Filtrar biblioteca"
          title="Filtrar biblioteca"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#100B0E] text-[#A89DA2] transition hover:border-[#E5092D] hover:text-[#F5EFF1]"
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('import')}
          aria-label="Importar arquivos"
          title="Importar arquivos"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#100B0E] text-[#A89DA2] transition hover:border-[#E5092D] hover:text-[#F5EFF1]"
        >
          <Download className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Configurações rápidas"
          title="Configurações rápidas"
          className="hidden h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#100B0E] text-[#A89DA2] transition hover:border-[#E5092D] hover:text-[#F5EFF1] sm:flex"
        >
          <Settings2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onCycleThemePreset}
          aria-label="Alternar variação do tema escuro"
          title="Alternar variação do tema"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#650D20] bg-[#160D12] text-[#FF173D] transition hover:border-[#FF173D]"
        >
          <Moon className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
