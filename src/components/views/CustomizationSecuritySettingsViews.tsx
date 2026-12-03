import React, { useState } from 'react';
import { Check, Lock, Palette, ShieldCheck } from 'lucide-react';
import { THEME_PRESETS } from '../../db/ebookfyDb';
import { authService } from '../../services/authService';
import type {
  AppSettings,
  CustomizationConfig,
  LocalUser,
  ThemePresetId,
} from '../../types/ebookfy';
import { GothicFrame } from '../common/GothicFrame';

export const CustomizationView: React.FC<{
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
}> = ({ settings, onUpdateSettings }) => {
  const c = settings.customization;

  const updateCustom = (patch: Partial<CustomizationConfig>) => {
    onUpdateSettings({
      ...settings,
      customization: { ...c, ...patch, presetId: patch.presetId ?? 'custom' },
    });
  };

  const applyPreset = (id: Exclude<ThemePresetId, 'custom'>) => {
    onUpdateSettings({
      ...settings,
      customization: { ...THEME_PRESETS[id].config, wallpaperDataUrl: c.wallpaperDataUrl },
    });
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateCustom({ wallpaperDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Personalização
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Escolha um tema ou ajuste cores, tipografia, bordas, transparência e papel de parede com
          pré-visualização em tempo real.
        </p>
      </div>

      {/* Presets */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(THEME_PRESETS) as Array<Exclude<ThemePresetId, 'custom'>>).map((id) => {
          const preset = THEME_PRESETS[id];
          const active = c.presetId === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                active
                  ? 'border-[#E5092D] bg-[#390D18]/45'
                  : 'border-white/10 bg-[#100B0E] hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-gothic-display text-sm font-semibold text-[#F5EFF1]">
                  {preset.name}
                </span>
                {active && <Check className="h-4 w-4 text-[#FF173D]" />}
              </div>
              <p className="mt-1 text-xs text-[#A89DA2]">{preset.description}</p>
              <div className="mt-3 flex gap-1.5">
                {[
                  preset.config.bgPrimary,
                  preset.config.bgSecondary,
                  preset.config.burgundyColor,
                  preset.config.accentColor,
                  preset.config.textColor,
                ].map((hex, i) => (
                  <span
                    key={i}
                    className="h-4 w-4 rounded-full border border-white/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Customization Controls + Preview */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <GothicFrame className="space-y-4 p-5">
          <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
            Ajustes finos
          </h2>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Fundo principal</span>
              <input
                type="color"
                value={c.bgPrimary}
                onChange={(e) => updateCustom({ bgPrimary: e.target.value })}
                className="h-9 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Cor de destaque</span>
              <input
                type="color"
                value={c.accentColor}
                onChange={(e) => updateCustom({ accentColor: e.target.value })}
                className="h-9 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Superfícies</span>
              <input
                type="color"
                value={c.bgSecondary}
                onChange={(e) => updateCustom({ bgSecondary: e.target.value })}
                className="h-9 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Bordô / Realce</span>
              <input
                type="color"
                value={c.burgundyColor}
                onChange={(e) => updateCustom({ burgundyColor: e.target.value })}
                className="h-9 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </label>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span className="text-[#A89DA2]">Tipografia de títulos</span>
              <select
                value={c.fontDisplay}
                onChange={(e) =>
                  updateCustom({
                    fontDisplay: e.target.value as CustomizationConfig['fontDisplay'],
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-[#F5EFF1]"
              >
                <option value="Cinzel">Cinzel (Gótico Clássico)</option>
                <option value="Cormorant Garamond">Cormorant Garamond (Editorial)</option>
                <option value="Plus Jakarta Sans">Plus Jakarta Sans (Contemporânea)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[#A89DA2]">Arredondamento das bordas</span>
                <span className="tabular-nums">{c.borderRadius}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={24}
                value={c.borderRadius}
                onChange={(e) => updateCustom({ borderRadius: Number(e.target.value) })}
                className="w-full accent-[#E5092D]"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span className="text-[#A89DA2]">Opacidade dos painéis</span>
                <span className="tabular-nums">{c.panelOpacity}%</span>
              </div>
              <input
                type="range"
                min={65}
                max={100}
                value={c.panelOpacity}
                onChange={(e) => updateCustom({ panelOpacity: Number(e.target.value) })}
                className="w-full accent-[#E5092D]"
              />
            </label>

            <label className="flex items-center gap-2 text-[#A89DA2]">
              <input
                type="checkbox"
                checked={c.animationsEnabled}
                onChange={(e) => updateCustom({ animationsEnabled: e.target.checked })}
                className="accent-[#E5092D]"
              />
              <span>Ativar animações sutis de transição</span>
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="cursor-pointer rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1] hover:border-[#E5092D]">
                <span>Papel de parede local</span>
                <input type="file" accept="image/*" onChange={handleWallpaperUpload} className="hidden" />
              </label>
              {c.wallpaperDataUrl && (
                <button
                  type="button"
                  onClick={() => updateCustom({ wallpaperDataUrl: null })}
                  className="text-xs text-[#FF173D] hover:underline"
                >
                  Remover papel de parede
                </button>
              )}
            </div>
          </div>
        </GothicFrame>

        {/* Live Preview */}
        <GothicFrame className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
              Pré-visualização em tempo real
            </h2>
            <Palette className="h-4 w-4 text-[#E5092D]" />
          </div>

          <div
            className="overflow-hidden border p-4 transition-all"
            style={{
              backgroundColor: c.bgPrimary,
              borderColor: c.burgundyColor,
              borderRadius: `${c.borderRadius}px`,
              backgroundImage: c.wallpaperDataUrl ? `url(${c.wallpaperDataUrl})` : undefined,
              backgroundSize: 'cover',
            }}
          >
            <div
              className="border p-4 backdrop-blur-sm"
              style={{
                backgroundColor: c.bgSecondary,
                opacity: c.panelOpacity / 100,
                borderColor: c.burgundyColor,
                borderRadius: `${Math.max(4, c.borderRadius - 2)}px`,
              }}
            >
              <div
                className="text-lg font-semibold"
                style={{ fontFamily: c.fontDisplay, color: c.textColor }}
              >
                Ebookfy Studio
              </div>
              <p className="mt-1 text-xs" style={{ color: c.mutedColor }}>
                Sua biblioteca. Seus arquivos. Seu dispositivo.
              </p>
              <button
                type="button"
                className="mt-4 px-4 py-2 text-xs font-medium text-white"
                style={{
                  backgroundColor: c.accentColor,
                  borderRadius: `${Math.max(4, c.borderRadius - 4)}px`,
                }}
              >
                Explorar coleção
              </button>
            </div>
          </div>
        </GothicFrame>
      </div>
    </div>
  );
};

export const SecurityView: React.FC<{
  activeUser: LocalUser | null;
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onUserUpdated: (u: LocalUser) => void;
  onOpenAuth: () => void;
  onLockNow: () => void;
}> = ({ activeUser, settings, onUpdateSettings, onUserUpdated, onOpenAuth, onLockNow }) => {
  const [msg, setMsg] = useState('');

  const toggleLock = async () => {
    if (!activeUser) {
      onOpenAuth();
      return;
    }
    const updated = await authService.updateProfile(activeUser.id, {
      lockEnabled: !activeUser.lockEnabled,
    });
    onUserUpdated(updated);
    setMsg(
      updated.lockEnabled
        ? 'Bloqueio local por senha ativado.'
        : 'Bloqueio automático desativado.'
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Segurança & Privacidade
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Seus arquivos, credenciais e histórico nunca saem deste dispositivo.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          {msg}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <GothicFrame className="space-y-3 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <Lock className="h-4 w-4 text-[#E5092D]" />
            <span>Bloqueio por senha local</span>
          </div>
          <p className="text-xs leading-relaxed text-[#A89DA2]">
            {activeUser
              ? `Conta ativa: @${activeUser.username}. A senha é derivada com PBKDF2-SHA256 e salt único por perfil.`
              : 'Crie ou acesse um perfil local para habilitar o bloqueio da biblioteca por senha.'}
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={toggleLock}
              className="gothic-btn-primary rounded-lg px-4 py-2 text-xs font-medium"
            >
              {activeUser
                ? activeUser.lockEnabled
                  ? 'Desativar bloqueio'
                  : 'Ativar bloqueio ao iniciar'
                : 'Criar perfil local'}
            </button>
            {activeUser && (
              <button
                type="button"
                onClick={onLockNow}
                className="rounded-lg border border-white/15 bg-[#080607] px-4 py-2 text-xs text-[#F5EFF1] hover:border-[#E5092D]"
              >
                Bloquear agora
              </button>
            )}
          </div>
        </GothicFrame>

        <GothicFrame className="space-y-3 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <ShieldCheck className="h-4 w-4 text-[#E5092D]" />
            <span>Proteções de importação e exclusão</span>
          </div>
          <ul className="space-y-1.5 text-xs text-[#A89DA2]">
            <li>• Bloqueio de path traversal (../) e arquivos executáveis</li>
            <li>• Proteção contra ZIP bombs com taxa máxima configurável</li>
            <li>• Sanitização HTML para EPUB/DOCX/ODT sem execução de scripts</li>
            <li>• Zero telemetria, rastreadores ou envio de dados para terceiros</li>
          </ul>
          <label className="flex items-center gap-2 pt-1 text-xs text-[#F5EFF1]">
            <input
              type="checkbox"
              checked={settings.confirmBeforeDelete}
              onChange={(e) =>
                onUpdateSettings({ ...settings, confirmBeforeDelete: e.target.checked })
              }
              className="accent-[#E5092D]"
            />
            <span>Exigir confirmação antes de excluir obras ou arquivos</span>
          </label>
        </GothicFrame>
      </div>
    </div>
  );
};

export { SettingsView } from './SettingsView';
