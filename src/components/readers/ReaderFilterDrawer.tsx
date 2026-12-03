import React from 'react';
import { RotateCcw, Sliders, Touchpad, X } from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';
import type {
  TouchZoneAction,
  TouchZoneGrid,
  TouchZonePreset,
  VisualFilterConfig,
  VisualFilterPreset,
} from '../../types/ebookfy';
import { getTouchZonePresetCells } from '../../utils/readerMath';

interface ReaderFilterDrawerProps {
  filters: VisualFilterConfig;
  touchZones?: TouchZoneGrid;
  hasPerWorkOverride: boolean;
  onChangeFilters: (next: VisualFilterConfig, applyPerWorkOnly: boolean) => void;
  onChangeTouchZones?: (next: TouchZoneGrid, applyPerWorkOnly: boolean) => void;
  onResetWorkOverride?: () => void;
  onClose: () => void;
}

const PRESET_LIST: VisualFilterPreset[] = [
  'none',
  'sepia',
  'paper',
  'night-green',
  'grayscale',
  'invert',
  'custom',
];

const TOUCH_ACTIONS: Array<{ id: TouchZoneAction; label: string }> = [
  { id: 'prev', label: 'Ant.' },
  { id: 'next', label: 'Próx.' },
  { id: 'menu', label: 'Menu' },
  { id: 'bookmark', label: 'Marc.' },
  { id: 'scroll_up', label: 'Subir' },
  { id: 'scroll_down', label: 'Descer' },
];

export const ReaderFilterDrawer: React.FC<ReaderFilterDrawerProps> = ({
  filters,
  touchZones,
  hasPerWorkOverride,
  onChangeFilters,
  onChangeTouchZones,
  onResetWorkOverride,
  onClose,
}) => {
  const applyPerWork = Boolean(filters.applyPerWorkOnly);

  const setPreset = (preset: VisualFilterPreset) => {
    onChangeFilters({ ...filters, preset }, applyPerWork);
  };

  const setCustom = (patch: Partial<VisualFilterConfig['custom']>) => {
    onChangeFilters(
      {
        ...filters,
        preset: filters.preset === 'none' ? 'custom' : filters.preset,
        custom: { ...filters.custom, ...patch },
      },
      applyPerWork
    );
  };

  return (
    <aside
      aria-label="Filtros visuais, brilho e zonas de toque"
      className="fixed right-3 top-16 z-50 max-h-[82vh] w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border border-[#650D20] bg-[#100B0E]/96 p-4 text-xs text-[#F5EFF1] shadow-2xl backdrop-blur-md"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          <Sliders className="h-4 w-4 text-[#E5092D]" /> Filtros & Brilho
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar filtros"
          className="rounded p-1 hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-4">
        {/* Per-work scope switch */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#080607] p-2.5">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={applyPerWork}
              onChange={(e) =>
                onChangeFilters({ ...filters, applyPerWorkOnly: e.target.checked }, e.target.checked)
              }
              className="accent-[#E5092D]"
            />
            <span>Aplicar só a esta obra</span>
          </label>
          {hasPerWorkOverride && onResetWorkOverride && (
            <button
              type="button"
              onClick={onResetWorkOverride}
              title="Restaurar configuração global"
              className="inline-flex items-center gap-1 text-[11px] text-[#FF173D] hover:underline"
            >
              <RotateCcw className="h-3 w-3" /> Global
            </button>
          )}
        </div>

        {/* Presets */}
        <div>
          <span className="mb-1.5 block text-[#A89DA2]">Predefinição de cor</span>
          <div className="grid grid-cols-2 gap-1.5">
            {PRESET_LIST.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreset(p)}
                className={`rounded-lg border px-2 py-1.5 text-left font-medium transition ${
                  filters.preset === p
                    ? 'border-[#E5092D] bg-[#390D18] text-white'
                    : 'border-white/10 bg-[#080607] text-[#A89DA2] hover:text-white'
                }`}
              >
                {ptBR.reader.filterPresets[p]}
              </button>
            ))}
          </div>
        </div>

        {/* Brightness dimmer independent from OS */}
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="text-[#A89DA2]">Escurecer tela (overlay)</span>
            <span className="tabular-nums">{filters.custom.dimOverlay}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={80}
            value={filters.custom.dimOverlay}
            onChange={(e) => setCustom({ dimOverlay: Number(e.target.value) })}
            className="w-full accent-[#E5092D]"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="text-[#A89DA2]">Filtro quente (luz azul)</span>
            <span className="tabular-nums">{filters.custom.warmthOverlay}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={60}
            value={filters.custom.warmthOverlay}
            onChange={(e) => setCustom({ warmthOverlay: Number(e.target.value) })}
            className="w-full accent-[#E5092D]"
          />
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Brilho</span>
              <span className="tabular-nums">{filters.custom.brightness}%</span>
            </div>
            <input
              type="range"
              min={40}
              max={150}
              value={filters.custom.brightness}
              onChange={(e) => setCustom({ brightness: Number(e.target.value) })}
              className="w-full accent-[#E5092D]"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Contraste</span>
              <span className="tabular-nums">{filters.custom.contrast}%</span>
            </div>
            <input
              type="range"
              min={60}
              max={160}
              value={filters.custom.contrast}
              onChange={(e) => setCustom({ contrast: Number(e.target.value) })}
              className="w-full accent-[#E5092D]"
            />
          </label>
        </div>

        {/* Touch zones configuration */}
        {touchZones && onChangeTouchZones && (
          <div className="space-y-2 border-t border-white/10 pt-3">
            <span className="flex items-center gap-1.5 font-medium text-[#F5EFF1]">
              <Touchpad className="h-3.5 w-3.5 text-[#E5092D]" /> Zonas de Toque (3x3)
            </span>
            <select
              aria-label="Predefinição de zonas de toque"
              value={touchZones.preset}
              onChange={(e) => {
                const preset = e.target.value as TouchZonePreset;
                onChangeTouchZones(
                  { preset, cells: getTouchZonePresetCells(preset) },
                  applyPerWork
                );
              }}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 text-xs text-[#F5EFF1]"
            >
              {(Object.keys(ptBR.reader.touchPresets) as TouchZonePreset[]).map((k) => (
                <option key={k} value={k}>
                  {ptBR.reader.touchPresets[k]}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-3 gap-1">
              {touchZones.cells.map((cell, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    const order = TOUCH_ACTIONS.map((a) => a.id);
                    const nextAction = order[(order.indexOf(cell) + 1) % order.length];
                    const nextCells = [...touchZones.cells] as TouchZoneGrid['cells'];
                    nextCells[idx] = nextAction;
                    onChangeTouchZones(
                      { preset: 'custom', cells: nextCells },
                      applyPerWork
                    );
                  }}
                  className="rounded border border-white/15 bg-[#080607] py-1.5 text-[10px] font-medium hover:border-[#E5092D]"
                >
                  {TOUCH_ACTIONS.find((a) => a.id === cell)?.label || cell}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
