import React, { useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Cloud,
  Download,
  Lock,
  Settings,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';
import {
  applyEncryptedSyncPayload,
  buildEncryptedSyncPayload,
  pullWebDavSync,
  pushWebDavSync,
} from '../../services/syncService';
import type { AiProvider, AppSettings } from '../../types/ebookfy';
import { localMetrics } from '../../utils/localMetrics';
import { GothicFrame } from '../common/GothicFrame';
import { PWAInstallButton } from '../pwa/PWAControls';

export const SettingsView: React.FC<{
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onSynced?: () => void;
}> = ({ settings, onUpdateSettings, onSynced }) => {
  const [syncMsg, setSyncMsg] = useState('');
  const [metricsList, setMetricsList] = useState(() => localMetrics.list());
  const syncFileInputRef = useRef<HTMLInputElement | null>(null);

  const exportSyncSnapshot = async () => {
    try {
      const payload = await buildEncryptedSyncPayload(settings.sync.passphrase);
      const blob = new Blob([new Uint8Array(payload)], { type: 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ebookfy-sync-e2ee-${Date.now()}.bin`;
      a.click();
      URL.revokeObjectURL(url);
      setSyncMsg('Pacote E2EE exportado com sucesso.');
    } catch (err) {
      setSyncMsg(err instanceof Error ? err.message : 'Erro ao exportar pacote.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
            {ptBR.settings.title}
          </h1>
          <p className="text-xs text-[#A89DA2]">{ptBR.settings.subtitle}</p>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* 1. Reader Defaults */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <BookOpen className="h-4 w-4 text-[#E5092D]" />
            <span>Padrões dos Leitores</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Direção Mangá</span>
              <select
                value={settings.mangaPrefs.direction}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    mangaPrefs: { ...settings.mangaPrefs, direction: e.target.value as 'rtl' | 'ltr' },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
              >
                <option value="rtl">RTL (Mangá Japonês)</option>
                <option value="ltr">LTR (HQ Ocidental)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Auto-scroll Webtoon</span>
              <input
                type="number"
                step="0.5"
                min={0.5}
                max={5}
                value={settings.manhwaPrefs.autoScrollSpeed ?? 1.5}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    manhwaPrefs: { ...settings.manhwaPrefs, autoScrollSpeed: Number(e.target.value) },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
              />
            </label>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.mangaPrefs.autoSplitWidePages ?? true}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  mangaPrefs: { ...settings.mangaPrefs, autoSplitWidePages: e.target.checked },
                })
              }
              className="accent-[#E5092D]"
            />
            <span>Dividir páginas duplas largas automaticamente</span>
          </label>
        </GothicFrame>

        {/* 2. Audio & TTS */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <Volume2 className="h-4 w-4 text-[#E5092D]" />
            <span>Áudio & Narração TTS</span>
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Velocidade padrão</span>
              <span className="tabular-nums">{settings.tts.rate.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={2.5}
              step={0.1}
              value={settings.tts.rate}
              onChange={(e) =>
                onUpdateSettings({ ...settings, tts: { ...settings.tts, rate: Number(e.target.value) } })
              }
              className="w-full accent-[#E5092D]"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#A89DA2]">Sleep Timer padrão (minutos)</span>
            <select
              value={settings.tts.defaultSleepMin}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  tts: { ...settings.tts, defaultSleepMin: Number(e.target.value) },
                })
              }
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
            >
              {[0, 5, 15, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'Desativado' : `${m} minutos`}
                </option>
              ))}
            </select>
          </label>
        </GothicFrame>

        {/* 3. Private BYOK AI (Strictly Opt-In OFF by default) */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
              <Sparkles className="h-4 w-4 text-[#FF173D]" /> IA Privada (BYOK · Opcional)
            </span>
            <span className="rounded bg-[#080607] px-2 py-0.5 text-[10px] text-[#A89DA2]">
              {settings.aiConfig.enabled ? 'Ativada pelo usuário' : 'Desativada (100% offline)'}
            </span>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.aiConfig.enabled}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  aiConfig: { ...settings.aiConfig, enabled: e.target.checked },
                })
              }
              className="accent-[#E5092D]"
            />
            <span>Habilitar "Pergunte ao seu livro" sob demanda manual</span>
          </label>
          {settings.aiConfig.enabled && (
            <div className="space-y-2 pt-1">
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Provedor IA"
                  value={settings.aiConfig.provider}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      aiConfig: { ...settings.aiConfig, provider: e.target.value as AiProvider },
                    })
                  }
                  className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
                >
                  <option value="openai">OpenAI / Compatível</option>
                  <option value="anthropic">Anthropic Claude</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="ollama">Ollama Local</option>
                </select>
                <input
                  type="text"
                  placeholder="Modelo (ex: gpt-4o-mini)"
                  value={settings.aiConfig.model}
                  onChange={(e) =>
                    onUpdateSettings({ ...settings, aiConfig: { ...settings.aiConfig, model: e.target.value } })
                  }
                  className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
                />
              </div>
              <input
                type="password"
                placeholder="Sua chave de API local (armazenada só neste dispositivo)"
                value={settings.aiConfig.apiKey}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, aiConfig: { ...settings.aiConfig, apiKey: e.target.value } })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
              />
            </div>
          )}
        </GothicFrame>

        {/* 4. Reading Goals */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <Target className="h-4 w-4 text-[#E5092D]" />
            <span>Metas de Leitura</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Min/dia</span>
              <input
                type="number"
                min={5}
                value={settings.goals.dailyMinutesTarget}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    goals: { ...settings.goals, dailyMinutesTarget: Math.max(5, Number(e.target.value)) },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Pág./sem</span>
              <input
                type="number"
                min={10}
                value={settings.goals.weeklyPagesTarget}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    goals: { ...settings.goals, weeklyPagesTarget: Math.max(10, Number(e.target.value)) },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[#A89DA2]">Cap./mês</span>
              <input
                type="number"
                min={1}
                value={settings.goals.monthlyChaptersTarget}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    goals: { ...settings.goals, monthlyChaptersTarget: Math.max(1, Number(e.target.value)) },
                  })
                }
                className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 tabular-nums"
              />
            </label>
          </div>
        </GothicFrame>

        {/* 5. Opt-in E2EE Sync */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
            <Cloud className="h-4 w-4 text-[#E5092D]" />
            <span>Sincronia Criptografada E2EE (Opt-in)</span>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={settings.sync.enabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, sync: { ...settings.sync, enabled: e.target.checked } })
              }
              className="accent-[#E5092D]"
            />
            <span>Habilitar sincronia E2EE (nenhum envio ocorre sem sua ação)</span>
          </label>
          <input
            type="password"
            placeholder="Frase secreta AES-256-GCM (mín. 6 caracteres)"
            value={settings.sync.passphrase}
            onChange={(e) =>
              onUpdateSettings({ ...settings, sync: { ...settings.sync, passphrase: e.target.value } })
            }
            className="w-full rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void exportSyncSnapshot()} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5">
              <Download className="h-3.5 w-3.5 text-[#E5092D]" /> Exportar Snapshot E2EE
            </button>
            <input
              ref={syncFileInputRef}
              type="file"
              accept=".bin"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                try {
                  const res = await applyEncryptedSyncPayload(new Uint8Array(await file.arrayBuffer()), settings.sync.passphrase);
                  setSyncMsg(`Mesclado: ${res.updatedWorks} obra(s), ${res.mergedBookmarks} marca(s).`);
                  onSynced?.();
                } catch (err) {
                  setSyncMsg(err instanceof Error ? err.message : 'Falha ao descriptografar snapshot.');
                }
                e.target.value = '';
              }}
            />
            <button type="button" onClick={() => syncFileInputRef.current?.click()} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5">
              <Upload className="h-3.5 w-3.5 text-[#E5092D]" /> Importar Snapshot
            </button>
          </div>
          {settings.sync.enabled && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="url"
                placeholder="URL WebDAV opcional"
                value={settings.sync.webdavUrl}
                onChange={(e) => onUpdateSettings({ ...settings, sync: { ...settings.sync, webdavUrl: e.target.value } })}
                className="flex-1 rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5"
              />
              <button type="button" onClick={() => void pushWebDavSync(settings.sync).then(() => setSyncMsg('Enviado via WebDAV.')).catch((e) => setSyncMsg(e.message))} className="gothic-btn-primary rounded-lg px-3 py-1.5">Enviar</button>
              <button type="button" onClick={() => void pullWebDavSync(settings.sync).then((r) => { setSyncMsg(`Sincronizado: ${r.updatedWorks} obra(s).`); onSynced?.(); }).catch((e) => setSyncMsg(e.message))} className="rounded-lg border border-white/15 px-3 py-1.5">Baixar</button>
            </div>
          )}
          {syncMsg && <p className="text-[11px] text-[#FF173D]">{syncMsg}</p>}
        </GothicFrame>

        {/* 6. Security & Local Metrics (Zero Telemetry) */}
        <GothicFrame className="space-y-3 p-5 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#F5EFF1]">
              <Settings className="h-4 w-4 text-[#E5092D]" /> Segurança & Métricas Locais
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
              <Lock className="h-3 w-3" /> Zero Telemetria
            </span>
          </div>
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Limite máximo por entrada extraída</span>
              <span className="tabular-nums">{settings.storage.maxImportEntryMb} MB</span>
            </div>
            <input
              type="range"
              min={64}
              max={4096}
              step={64}
              value={settings.storage.maxImportEntryMb}
              onChange={(e) =>
                onUpdateSettings({ ...settings, storage: { ...settings.storage, maxImportEntryMb: Number(e.target.value) } })
              }
              className="w-full accent-[#E5092D]"
            />
          </label>
          <div className="flex items-center justify-between border-t border-white/10 pt-2">
            <span className="flex items-center gap-1.5 text-[#A89DA2]">
              <Activity className="h-3.5 w-3.5 text-[#E5092D]" /> Eventos locais de desempenho ({metricsList.length})
            </span>
            <button
              type="button"
              onClick={() => { localMetrics.clear(); setMetricsList([]); }}
              className="inline-flex items-center gap-1 text-[#FF173D] hover:underline"
            >
              <Trash2 className="h-3 w-3" /> Limpar
            </button>
          </div>
        </GothicFrame>
      </div>
    </div>
  );
};
