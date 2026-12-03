import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Clock,
  Download,
  FolderKanban,
  HardDrive,
  Heart,
  Home,
  Library,
  MoreHorizontal,
  NotebookPen,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import type { LocalUser, NavSection } from '../../types/ebookfy';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  activeUser: LocalUser | null;
  onOpenAuth: () => void;
  onEditProfile: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  collapsed: boolean;
  onToggleCollapsed: () => void;
}

const PRIMARY_NAV: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'home', label: 'Início', icon: Home },
  { id: 'library', label: 'Biblioteca', icon: Library },
  { id: 'favorites', label: 'Favoritos', icon: Heart },
  { id: 'collections', label: 'Coleções', icon: FolderKanban },
  { id: 'notes', label: 'Anotações', icon: NotebookPen },
  { id: 'stats', label: 'Estatísticas', icon: BarChart3 },
  { id: 'history', label: 'Histórico', icon: Clock },
];

const SYSTEM_NAV: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'import', label: 'Importar', icon: Download },
  { id: 'storage', label: 'Armazenamento', icon: HardDrive },
  { id: 'backup', label: 'Backup & Restore', icon: Shield },
  { id: 'customization', label: 'Personalização', icon: Palette },
  { id: 'security', label: 'Segurança', icon: Shield },
  { id: 'settings', label: 'Configurações', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  activeUser,
  onOpenAuth,
  onEditProfile,
  mobileOpen,
  onCloseMobile,
  collapsed,
  onToggleCollapsed,
}) => {
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const renderNavItem = (item: (typeof PRIMARY_NAV)[number], isCompact: boolean) => {
    const Icon = item.icon;
    const isActive = activeSection === item.id;
    return (
      <button
        key={item.id}
        type="button"
        title={isCompact ? item.label : undefined}
        aria-label={item.label}
        onClick={() => {
          onSelectSection(item.id);
          onCloseMobile();
          setMoreSheetOpen(false);
        }}
        className={`group flex w-full items-center ${
          isCompact ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
        } rounded-lg text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF173D] ${
          isActive
            ? 'gothic-nav-active text-[#F5EFF1]'
            : 'border border-transparent text-[#A89DA2] hover:border-white/10 hover:bg-[#160F13] hover:text-[#F5EFF1]'
        }`}
      >
        <span className={`flex items-center whitespace-nowrap ${isCompact ? '' : 'gap-3'}`}>
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? 'text-[#F5EFF1]' : 'text-[#A89DA2] group-hover:text-[#FF173D]'
            }`}
          />
          {!isCompact && <span>{item.label}</span>}
        </span>
        {!isCompact && isActive && <ChevronRight className="h-4 w-4 text-[#F5EFF1]/80" />}
      </button>
    );
  };

  const renderSidebarBody = (isCompact: boolean, isDrawer = false) => (
    <div
      className={`flex h-full flex-col justify-between border-r border-white/10 bg-[#0B080A] py-4 transition-all duration-200 ${
        isCompact ? 'px-2' : 'px-3.5'
      }`}
    >
      <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        {/* Brand Block */}
        <div className={`mb-4 flex items-center ${isCompact ? 'flex-col gap-2' : 'justify-between px-1'}`}>
          <button
            type="button"
            onClick={() => {
              onSelectSection('home');
              onCloseMobile();
            }}
            className="flex flex-1 flex-col items-center text-center focus-visible:outline-none"
          >
            {isCompact ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#650D20] bg-[#160D12] font-gothic-serif text-lg font-bold text-[#F5EFF1]">
                E<span className="text-[#E5092D]">.</span>
              </div>
            ) : (
              <img
                src={`${import.meta.env.BASE_URL}assets/aistudio/01_logo_ebookfy_b66ad793.png`}
                alt="Ebookfy — Sua biblioteca. Suas regras."
                referrerPolicy="no-referrer"
                className="mx-auto h-16 w-auto object-contain mix-blend-lighten [mask-image:radial-gradient(ellipse_at_center,black_62%,transparent_98%)]"
              />
            )}
          </button>

          {isDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Fechar menu"
              className="rounded-lg p-1.5 text-[#A89DA2] hover:bg-white/10 md:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={isCompact ? 'Expandir barra lateral' : 'Recolher barra lateral'}
              title={isCompact ? 'Expandir barra lateral (Ctrl+B)' : 'Recolher barra lateral (Ctrl+B)'}
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#100B0E] text-[#A89DA2] transition hover:border-[#E5092D] hover:text-[#F5EFF1] md:flex"
            >
              {isCompact ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navegação principal" className="space-y-1">
          {PRIMARY_NAV.map((item) => renderNavItem(item, isCompact))}
        </nav>

        <div className="my-3.5 border-t border-white/10" />

        <nav aria-label="Ferramentas e sistema" className="space-y-1">
          {SYSTEM_NAV.map((item) => renderNavItem(item, isCompact))}
        </nav>
      </div>

      {/* Real Local Profile Footer (never fictional) */}
      <div className="mt-3 border-t border-white/10 pt-3">
        {activeUser ? (
          isCompact ? (
            <button
              type="button"
              onClick={onEditProfile}
              title={`${activeUser.displayName} (@${activeUser.username})`}
              aria-label="Editar perfil local"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E5092D]/60 bg-[#390D18] text-xs font-semibold text-[#F5EFF1]"
            >
              {activeUser.avatarDataUrl ? (
                <img
                  src={activeUser.avatarDataUrl}
                  alt={activeUser.displayName}
                  className="h-full w-full rounded-full object-cover"
                />
              ) : (
                activeUser.displayName.slice(0, 2).toUpperCase()
              )}
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#100B0E] p-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                {activeUser.avatarDataUrl ? (
                  <img
                    src={activeUser.avatarDataUrl}
                    alt={activeUser.displayName}
                    className="h-9 w-9 shrink-0 rounded-full border border-[#E5092D]/50 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5092D]/50 bg-[#390D18] text-xs font-semibold text-[#F5EFF1]">
                    {activeUser.displayName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-[#F5EFF1]">
                    {activeUser.displayName}
                  </div>
                  <div className="truncate text-[11px] text-[#A89DA2]">@{activeUser.username}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                aria-label="Editar perfil local"
                className="shrink-0 rounded-md border border-white/10 px-2 py-1 text-[11px] text-[#A89DA2] hover:border-[#E5092D] hover:text-[#F5EFF1]"
              >
                Editar
              </button>
            </div>
          )
        ) : isCompact ? (
          <button
            type="button"
            onClick={onOpenAuth}
            title="Criar perfil local"
            aria-label="Criar perfil local"
            className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#650D20] bg-[#390D18] text-[#FF173D] hover:border-[#E5092D]"
          >
            <UserPlus className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="flex w-full items-center gap-2.5 rounded-xl border border-[#650D20]/70 bg-[#100B0E] p-2.5 text-left transition hover:border-[#E5092D]"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#390D18] text-[#FF173D]">
              <UserPlus className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-[#F5EFF1]">Criar perfil local</div>
              <div className="truncate text-[11px] text-[#A89DA2]">Entrar ou cadastrar</div>
            </div>
          </button>
        )}
      </div>
    </div>
  );

  const mobileMoreSections: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'favorites', label: 'Favoritos', icon: Heart },
    { id: 'notes', label: 'Anotações', icon: NotebookPen },
    { id: 'stats', label: 'Estatísticas', icon: BarChart3 },
    { id: 'history', label: 'Histórico', icon: Clock },
    { id: 'storage', label: 'Armazenamento', icon: HardDrive },
    { id: 'backup', label: 'Backup', icon: Shield },
    { id: 'customization', label: 'Personalização', icon: Palette },
    { id: 'security', label: 'Segurança', icon: Shield },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  const isMoreSectionActive = mobileMoreSections.some((item) => item.id === activeSection);

  return (
    <>
      {/* Tablet & Desktop Persistent Collapsible Sidebar (768px+) */}
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 md:sticky md:top-0 md:block md:h-screen ${
          collapsed ? 'w-[74px]' : 'w-[236px]'
        }`}
      >
        {renderSidebarBody(collapsed, false)}
      </aside>

      {/* Mobile Full Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw]">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}

      {/* Mobile Bottom Sheet for Extended Sections & Profile */}
      {moreSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMoreSheetOpen(false)}
            aria-hidden="true"
          />
          <div className="gothic-panel-crimson pb-safe relative z-10 max-h-[82vh] w-full overflow-y-auto rounded-b-none rounded-t-2xl p-5">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
                Explorar Ebookfy
              </h2>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Fechar painel inferior"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#A89DA2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {mobileMoreSections.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id);
                      setMoreSheetOpen(false);
                    }}
                    className={`flex min-h-[64px] flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center text-[11px] font-medium ${
                      active
                        ? 'border-[#E5092D] bg-[#390D18] text-[#F5EFF1]'
                        : 'border-white/10 bg-[#100B0E] text-[#A89DA2]'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-[#FF173D]' : ''}`} />
                    <span className="line-clamp-1">{item.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 border-t border-white/10 pt-3">
              {activeUser ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    onEditProfile();
                  }}
                  className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#100B0E] p-3 text-left"
                >
                  <span className="text-xs font-semibold text-[#F5EFF1]">
                    {activeUser.displayName} (@{activeUser.username})
                  </span>
                  <span className="text-xs text-[#FF173D]">Editar perfil</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    onOpenAuth();
                  }}
                  className="gothic-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium"
                >
                  <UserPlus className="h-4 w-4" /> Criar perfil local
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar (<768px, safe-area aware, 44px+ targets) */}
      <nav
        aria-label="Navegação rápida móvel"
        className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-white/10 bg-[#0B080A]/95 pt-1.5 backdrop-blur-md md:hidden"
      >
        {(
          [
            { id: 'home', label: 'Início', Icon: Home },
            { id: 'library', label: 'Biblioteca', Icon: BookOpen },
            { id: 'import', label: 'Importar', Icon: Download },
            { id: 'collections', label: 'Coleções', Icon: FolderKanban },
          ] as const
        ).map(({ id, label, Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMoreSheetOpen(false);
                onSelectSection(id);
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                isActive ? 'text-[#FF173D]' : 'text-[#A89DA2]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreSheetOpen((v) => !v)}
          aria-expanded={moreSheetOpen}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
            moreSheetOpen || isMoreSectionActive ? 'text-[#FF173D]' : 'text-[#A89DA2]'
          }`}
        >
          <MoreHorizontal className="h-4 w-4" />
          <span>Mais</span>
        </button>
      </nav>
    </>
  );
};
