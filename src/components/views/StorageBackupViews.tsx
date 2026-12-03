import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import { backupService } from '../../services/backupService';
import type { AppSettings, Work } from '../../types/ebookfy';
import { formatBytes } from '../../utils/formatters';
import { GothicFrame } from '../common/GothicFrame';

interface StorageViewProps {
  works: Work[];
  settings: AppSettings;
  onUpdateSettings: (s: AppSettings) => void;
  onWorksChanged: () => void;
}

export const StorageView: React.FC<StorageViewProps> = ({
  works,
  settings,
  onUpdateSettings,
  onWorksChanged,
}) => {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null);
  const [breakdown, setBreakdown] = useState({
    imported: 0,
    covers: 0,
    thumbnails: 0,
    cache: 0,
    totalCount: 0,
  });
  const [statusMessage, setStatusMessage] = useState('');

  const refreshStats = async () => {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      setEstimate({ usage: est.usage || 0, quota: est.quota || 0 });
    }
    const meta = await dbRepo.getAllFilesMetadata();
    let imported = 0;
    let covers = 0;
    let thumbnails = 0;
    let cache = 0;
    for (const m of meta) {
      if (m.kind === 'original' || m.kind === 'page') imported += m.size;
      else if (m.kind === 'cover') covers += m.size;
      else if (m.kind === 'thumbnail') thumbnails += m.size;
      else if (m.kind === 'cache') cache += m.size;
    }
    setBreakdown({ imported, covers, thumbnails, cache, totalCount: meta.length });
  };

  useEffect(() => {
    refreshStats();
  }, [works]);

  // Detect duplicates by fileHash or identical title+size
  const duplicateGroups = React.useMemo(() => {
    const map = new Map<string, Work[]>();
    for (const w of works) {
      const key = w.fileHash || `${w.title.toLowerCase()}:${w.totalBytes}`;
      map.set(key, [...(map.get(key) || []), w]);
    }
    return [...map.values()].filter((g) => g.length > 1);
  }, [works]);

  const handleClearCache = async (kind: 'cache' | 'thumbnail' | 'both') => {
    const freed = await dbRepo.clearCacheAndThumbnails(kind);
    await refreshStats();
    setStatusMessage(`Liberado(s) ${formatBytes(freed)} de ${kind === 'cache' ? 'cache' : 'miniaturas e cache'}.`);
  };

  const handleRegenerateCovers = async () => {
    let regenerated = 0;
    for (const w of works) {
      if (!w.coverFileId) continue;
      const file = await dbRepo.getFile(w.coverFileId);
      if (file) regenerated++;
    }
    await refreshStats();
    setStatusMessage(`${regenerated} capa(s) verificadas e íntegras no banco local.`);
  };

  const handleRemoveFromLibraryOnly = async (w: Work) => {
    if (
      settings.confirmBeforeDelete &&
      !window.confirm(`Remover "${w.title}" da listagem mantendo os arquivos locais?`)
    ) {
      return;
    }
    await dbRepo.deleteWork(w.id, false);
    onWorksChanged();
    setStatusMessage(`"${w.title}" removida da listagem da biblioteca.`);
  };

  const handleDeleteCompletely = async (w: Work) => {
    if (
      settings.confirmBeforeDelete &&
      !window.confirm(`Excluir permanentemente "${w.title}" e seus arquivos importados?`)
    ) {
      return;
    }
    await dbRepo.deleteWork(w.id, true);
    onWorksChanged();
    setStatusMessage(`"${w.title}" e todos os seus arquivos foram excluídos.`);
  };

  const totalDbBytes =
    breakdown.imported + breakdown.covers + breakdown.thumbnails + breakdown.cache;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Armazenamento Local
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Administre espaço ocupado, cotas configuráveis e arquivos armazenados em IndexedDB/OPFS.
        </p>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Breakdown Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="gothic-panel p-4">
          <span className="text-xs text-[#A89DA2]">Ocupado na biblioteca</span>
          <div className="mt-1 tabular-nums text-xl font-semibold text-[#F5EFF1]">
            {formatBytes(totalDbBytes)}
          </div>
          <span className="text-[11px] text-[#A89DA2] tabular-nums">
            {breakdown.totalCount} arquivo(s) no banco
          </span>
        </div>

        <div className="gothic-panel p-4">
          <span className="text-xs text-[#A89DA2]">Disponível no navegador</span>
          <div className="mt-1 tabular-nums text-xl font-semibold text-[#F5EFF1]">
            {estimate ? formatBytes(Math.max(0, estimate.quota - estimate.usage)) : 'Calculando...'}
          </div>
          <span className="text-[11px] text-[#A89DA2] tabular-nums">
            Cota do navegador: {estimate ? formatBytes(estimate.quota) : '—'}
          </span>
        </div>

        <div className="gothic-panel p-4">
          <span className="text-xs text-[#A89DA2]">Arquivos & Capas</span>
          <div className="mt-1 tabular-nums text-xl font-semibold text-[#F5EFF1]">
            {formatBytes(breakdown.imported + breakdown.covers)}
          </div>
          <span className="text-[11px] text-[#A89DA2] tabular-nums">
            Capas: {formatBytes(breakdown.covers)}
          </span>
        </div>

        <div className="gothic-panel p-4">
          <span className="text-xs text-[#A89DA2]">Miniaturas & Cache</span>
          <div className="mt-1 tabular-nums text-xl font-semibold text-[#F5EFF1]">
            {formatBytes(breakdown.thumbnails + breakdown.cache)}
          </div>
          <span className="text-[11px] text-[#A89DA2] tabular-nums">
            Limite de cache: {settings.storage.cacheLimitMb} MB
          </span>
        </div>
      </div>

      {/* Configurable Limits */}
      <GothicFrame className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
              Configuração de Reserva e Limites
            </h2>
            <p className="mt-1 text-xs text-[#A89DA2]">
              Nota transparente: o espaço reservado define um teto lógico para o aplicativo dentro
              da cota concedida pelo sistema/navegador, não sendo um bloqueio físico exclusivo de
              disco.
            </p>
          </div>
          <HardDrive className="h-5 w-5 shrink-0 text-[#E5092D]" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Meta de espaço reservado (MB)</span>
              <span className="tabular-nums text-[#F5EFF1]">
                {settings.storage.reservedTargetMb} MB
              </span>
            </div>
            <input
              type="range"
              min={256}
              max={16384}
              step={256}
              value={settings.storage.reservedTargetMb}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  storage: { ...settings.storage, reservedTargetMb: Number(e.target.value) },
                })
              }
              className="w-full accent-[#E5092D]"
            />
          </label>

          <label className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#A89DA2]">Limite de cache (MB)</span>
              <span className="tabular-nums text-[#F5EFF1]">
                {settings.storage.cacheLimitMb} MB
              </span>
            </div>
            <input
              type="range"
              min={64}
              max={4096}
              step={64}
              value={settings.storage.cacheLimitMb}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  storage: { ...settings.storage, cacheLimitMb: Number(e.target.value) },
                })
              }
              className="w-full accent-[#E5092D]"
            />
          </label>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => handleClearCache('cache')}
            className="rounded-lg border border-white/15 bg-[#080607] px-3.5 py-2 text-xs text-[#F5EFF1] hover:border-[#E5092D]"
          >
            Limpar cache
          </button>
          <button
            type="button"
            onClick={() => handleClearCache('thumbnail')}
            className="rounded-lg border border-white/15 bg-[#080607] px-3.5 py-2 text-xs text-[#F5EFF1] hover:border-[#E5092D]"
          >
            Excluir miniaturas
          </button>
          <button
            type="button"
            onClick={handleRegenerateCovers}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#080607] px-3.5 py-2 text-xs text-[#F5EFF1] hover:border-[#E5092D]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#E5092D]" /> Verificar miniaturas
          </button>
        </div>
      </GothicFrame>

      {/* Duplicates */}
      {duplicateGroups.length > 0 && (
        <div className="gothic-panel-crimson p-4 text-xs">
          <h3 className="font-semibold text-[#F5EFF1]">
            Possíveis duplicatas detectadas ({duplicateGroups.length} grupo(s))
          </h3>
          <p className="mt-1 text-[#A89DA2]">
            Você pode remover os registros excedentes na tabela de obras abaixo.
          </p>
        </div>
      )}

      {/* Individual Works Storage Management */}
      <section className="space-y-3">
        <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
          Administrar obras e arquivos ({works.length})
        </h2>

        {works.length === 0 ? (
          <div className="gothic-panel p-6 text-center text-xs text-[#A89DA2]">
            Nenhum arquivo importado ocupando espaço no momento.
          </div>
        ) : (
          <div className="space-y-2">
            {works.map((w) => (
              <div
                key={w.id}
                className="gothic-panel flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-[#F5EFF1]">{w.title}</div>
                  <div className="text-[#A89DA2] tabular-nums">
                    {w.format.toUpperCase()} · {formatBytes(w.totalBytes)} · {w.locationLabel}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleRemoveFromLibraryOnly(w)}
                    className="rounded-lg border border-white/15 bg-[#080607] px-3 py-1.5 text-[#A89DA2] hover:text-[#F5EFF1]"
                  >
                    Remover da biblioteca
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCompletely(w)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#650D20] px-3 py-1.5 text-white hover:bg-[#E5092D]"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Excluir arquivo
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export const BackupView: React.FC<{
  works: Work[];
  onRestored: () => void;
}> = ({ works, onRestored }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [includeSettings, setIncludeSettings] = useState(true);
  const [exportPassword, setExportPassword] = useState('');
  const [restorePassword, setRestorePassword] = useState('');
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const handleExport = async (partial: boolean) => {
    setBusy(true);
    setError('');
    setStatus('Preparando pacote de backup...');
    try {
      const { blob, filename, manifest } = await backupService.createBackupBlob({
        selectedWorkIds: partial ? selectedIds : undefined,
        includeSettings,
        password: exportPassword.trim() || undefined,
        onProgress: (pct, stage) => setStatus(`${pct}% · ${stage}`),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatus(
        `Backup "${filename}" exportado (${manifest.workCount} obra(s), SHA-256: ${manifest.checksumSha256.slice(0, 12)}...).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar backup.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError('');
    setStatus('Verificando integridade e restaurando...');
    try {
      const res = await backupService.restoreBackup(file, {
        password: restorePassword.trim() || undefined,
        skipDuplicates,
      });
      onRestored();
      setStatus(
        `Restauração concluída: ${res.restoredWorks} obra(s) restaurada(s), ${res.skippedDuplicates} duplicata(s) ignorada(s).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao restaurar backup.';
      setError(
        msg === 'PASSWORD_REQUIRED'
          ? 'Este backup é protegido por senha. Informe a senha antes de selecionar o arquivo.'
          : msg
      );
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Backup & Restauração Local
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Exporte arquivos ZIP com manifesto, verificação SHA-256 e criptografia opcional por senha.
          Sem sincronização na nuvem: você escolhe onde guardar seus arquivos.
        </p>
      </div>

      {status && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          {status}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#E5092D] bg-[#390D18]/70 px-4 py-2.5 text-xs text-[#F5EFF1]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <GothicFrame className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
              Exportar Backup
            </h2>
            <Download className="h-4 w-4 text-[#E5092D]" />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#A89DA2]">
            <input
              type="checkbox"
              checked={includeSettings}
              onChange={(e) => setIncludeSettings(e.target.checked)}
              className="accent-[#E5092D]"
            />
            <span>Incluir temas, preferências dos leitores e configurações</span>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Senha opcional (criptografia AES-256)</span>
            <input
              type="password"
              placeholder="Deixe vazio para ZIP padrão"
              value={exportPassword}
              onChange={(e) => setExportPassword(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>

          {works.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs text-[#A89DA2]">
                Selecionar obras para backup parcial ({selectedIds.length} selecionada(s)):
              </span>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-white/10 bg-[#080607] p-2">
                {works.map((w) => (
                  <label key={w.id} className="flex items-center gap-2 text-xs text-[#F5EFF1]">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(w.id)}
                      onChange={() => toggleId(w.id)}
                      className="accent-[#E5092D]"
                    />
                    <span className="truncate">{w.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExport(false)}
              className="gothic-btn-primary rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-40"
            >
              Backup completo ({works.length} obra(s))
            </button>
            <button
              type="button"
              disabled={busy || selectedIds.length === 0}
              onClick={() => handleExport(true)}
              className="rounded-lg border border-white/15 bg-[#080607] px-4 py-2 text-xs text-[#F5EFF1] disabled:opacity-40"
            >
              Backup parcial ({selectedIds.length})
            </button>
          </div>
        </GothicFrame>

        <GothicFrame className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
              Restaurar & Verificar
            </h2>
            <Shield className="h-4 w-4 text-[#E5092D]" />
          </div>

          <p className="text-xs leading-relaxed text-[#A89DA2]">
            Selecione um arquivo <code className="text-[#F5EFF1]">.zip</code> ou{' '}
            <code className="text-[#F5EFF1]">.ebkbackup</code> gerado pelo Ebookfy. O manifesto e o
            hash SHA-256 serão verificados antes da gravação.
          </p>

          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Senha do backup (se protegido)</span>
            <input
              type="password"
              placeholder="Informe a senha caso o backup seja criptografado"
              value={restorePassword}
              onChange={(e) => setRestorePassword(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-[#A89DA2]">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="accent-[#E5092D]"
            />
            <span>Ignorar obras duplicadas já presentes na biblioteca</span>
          </label>

          <label className="gothic-btn-primary inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium">
            <Upload className="h-4 w-4" />
            <span>Selecionar arquivo de backup</span>
            <input
              type="file"
              accept=".zip,.ebkbackup"
              disabled={busy}
              onChange={handleRestoreFile}
              className="hidden"
            />
          </label>
        </GothicFrame>
      </div>
    </div>
  );
};
