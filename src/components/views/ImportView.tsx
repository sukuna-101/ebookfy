import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  FileUp,
  FolderUp,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';
import {
  WORK_CATEGORIES,
  type DuplicateCandidateInfo,
  type ImportJob,
  type PendingChapterReview,
  type WorkCategory,
} from '../../types/ebookfy';
import { formatBytes } from '../../utils/formatters';
import { GothicFrame } from '../common/GothicFrame';

interface ImportViewProps {
  jobs: ImportJob[];
  pendingReview: PendingChapterReview | null;
  duplicateCandidate: DuplicateCandidateInfo | null;
  onImportFiles: (files: FileList | File[], categoryHint?: WorkCategory) => void;
  onImportFolder: (
    files: Array<{ file: File; relativePath: string }>,
    folderName: string,
    categoryHint?: WorkCategory
  ) => void;
  onCancelJob: (jobId: string) => void;
  onConfirmReview: (review: PendingChapterReview, title: string, category: WorkCategory) => void;
  onDiscardReview: (jobId: string) => void;
}

async function readAllDirectoryEntries(
  entry: FileSystemEntry,
  prefix = ''
): Promise<Array<{ file: File; relativePath: string }>> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) =>
      (entry as FileSystemFileEntry).file(resolve, reject)
    );
    return [{ file, relativePath: prefix ? `${prefix}/${entry.name}` : entry.name }];
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const allEntries: FileSystemEntry[] = [];
    while (true) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject)
      );
      if (batch.length === 0) break;
      allEntries.push(...batch);
    }
    const results: Array<{ file: File; relativePath: string }> = [];
    const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
    for (const child of allEntries) {
      results.push(...(await readAllDirectoryEntries(child, nextPrefix)));
    }
    return results;
  }
  return [];
}

export const ImportView: React.FC<ImportViewProps> = ({
  jobs,
  pendingReview,
  duplicateCandidate,
  onImportFiles,
  onImportFolder,
  onCancelJob,
  onConfirmReview,
  onDiscardReview,
}) => {
  const [categoryHint, setCategoryHint] = useState<WorkCategory | 'auto'>('auto');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const hint = categoryHint === 'auto' ? undefined : categoryHint;

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const items = Array.from(e.dataTransfer.items || []);
    const entries = items
      .map((item) => item.webkitGetAsEntry?.())
      .filter((ent): ent is FileSystemEntry => Boolean(ent));
    if (entries.some((ent) => ent.isDirectory)) {
      const collected: Array<{ file: File; relativePath: string }> = [];
      for (const ent of entries) collected.push(...(await readAllDirectoryEntries(ent)));
      const rootName = entries.find((ent) => ent.isDirectory)?.name || 'Pasta importada';
      onImportFolder(collected, rootName, hint);
      return;
    }
    if (e.dataTransfer.files?.length) onImportFiles(e.dataTransfer.files, hint);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-gothic-display text-2xl font-semibold text-[#F5EFF1]">
          Importação Universal
        </h1>
        <p className="text-xs text-[#A89DA2]">
          Importe arquivos individuais, lotes ou pastas: ZIP, CBZ, CBR, RAR, EPUB, FB2, MOBI,
          PDF, DOCX, ODT, RTF, TXT, TAR e GZIP.
        </p>
      </div>

      <div className="gothic-panel flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="import-category-hint" className="text-xs font-medium text-[#A89DA2]">
            Categoria de destino:
          </label>
          <select
            id="import-category-hint"
            value={categoryHint}
            onChange={(e) => setCategoryHint(e.target.value as WorkCategory | 'auto')}
            className="rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]"
          >
            <option value="auto">Detecção inteligente automática</option>
            {WORK_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#A89DA2]">
          <ShieldCheck className="h-4 w-4 text-[#E5092D]" />
          <span>Proteção anti-ZIP bomb, path traversal e detecção de duplicatas</span>
        </div>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
          dragActive ? 'border-[#FF173D] bg-[#390D18]/40' : 'border-[#650D20]/70 bg-[#100B0E]/80 hover:border-[#E5092D]/80'
        }`}
      >
        <FileUp className="mx-auto mb-3 h-10 w-10 text-[#E5092D]" />
        <h2 className="font-gothic-display text-lg font-semibold text-[#F5EFF1]">
          Arraste arquivos ou pastas aqui
        </h2>
        <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#A89DA2]">
          Leitura automática de ComicInfo.xml, metadados DOCX, OPF, FB2 e ordenação numérica natural de capítulos.
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".zip,.cbz,.cbr,.rar,.pdf,.epub,.fb2,.mobi,.azw3,.docx,.odt,.rtf,.txt,.md,.tar,.gz,.tgz,.jpg,.jpeg,.png,.webp,.gif,.avif"
            onChange={(e) => {
              if (e.target.files?.length) {
                onImportFiles(e.target.files, hint);
                e.target.value = '';
              }
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="gothic-btn-primary inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium"
          >
            <FileUp className="h-4 w-4" /> Selecionar arquivos
          </button>

          <input
            ref={folderInputRef}
            type="file"
            multiple
            {...({ webkitdirectory: '', directory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
            onChange={(e) => {
              const list = Array.from(e.target.files || []);
              if (list.length > 0) {
                const firstRel = (list[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
                onImportFolder(
                  list.map((f) => ({
                    file: f,
                    relativePath: (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name,
                  })),
                  firstRel.split('/')[0] || 'Pasta importada',
                  hint
                );
                e.target.value = '';
              }
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#080607] px-5 py-2.5 text-sm font-medium text-[#F5EFF1] hover:border-[#E5092D]"
          >
            <FolderUp className="h-4 w-4 text-[#E5092D]" /> Selecionar pasta
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <h2 className="font-gothic-display text-base font-semibold text-[#F5EFF1]">
          Fila de processamento ({jobs.length})
        </h2>
        {jobs.length === 0 ? (
          <GothicFrame className="p-6 text-center text-xs text-[#A89DA2]">
            Nenhuma importação ativa nesta sessão.
          </GothicFrame>
        ) : (
          <div className="space-y-2.5">
            {jobs.map((job) => (
              <div key={job.id} className="gothic-panel space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {job.status === 'completed' && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                      {job.status === 'error' && <XCircle className="h-4 w-4 shrink-0 text-[#FF173D]" />}
                      {job.status === 'needs_review' && <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />}
                      <span className="truncate text-sm font-semibold text-[#F5EFF1]">{job.fileName}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#A89DA2]">
                      {job.format} · {formatBytes(job.totalBytes)} · {job.stage} · {job.processedFiles}/{job.totalFilesEstimate}
                    </p>
                  </div>
                  {job.status === 'running' && (
                    <button type="button" onClick={() => onCancelJob(job.id)} className="rounded-lg border border-white/15 px-3 py-1 text-xs text-[#A89DA2]">
                      Cancelar
                    </button>
                  )}
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-all ${job.status === 'error' ? 'bg-[#E5092D]' : job.status === 'completed' ? 'bg-emerald-500' : 'bg-gradient-to-r from-[#650D20] to-[#FF173D]'}`}
                    style={{ width: `${job.progress}%` }}
                  />
                </div>
                {job.errorMessage && <p className="text-xs text-[#FF173D]">{job.errorMessage}</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      {duplicateCandidate && (
        <div role="dialog" aria-label={ptBR.import.duplicateTitle} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="gothic-panel-crimson w-full max-w-md space-y-4 p-6 text-xs text-[#F5EFF1]">
            <div className="flex items-center gap-2 text-amber-300">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="font-gothic-display text-base font-semibold">{ptBR.import.duplicateTitle}</h3>
            </div>
            <p className="text-[#A89DA2]">
              O arquivo <strong className="text-[#F5EFF1]">{duplicateCandidate.fileName}</strong> possui assinatura SHA-256 idêntica à obra{' '}
              <strong className="text-[#FF173D]">"{duplicateCandidate.existingWork.title}"</strong>.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => duplicateCandidate.resolve('skip')} className="rounded-lg border border-white/15 px-4 py-2 text-[#A89DA2] hover:text-white">
                {ptBR.import.duplicateSkip}
              </button>
              <button type="button" onClick={() => duplicateCandidate.resolve('replace')} className="gothic-btn-primary rounded-lg px-4 py-2 font-medium">
                {ptBR.import.duplicateReplace}
              </button>
            </div>
          </div>
        </div>
      )}

      {pendingReview && (
        <ChapterReviewModal
          review={pendingReview}
          onConfirm={onConfirmReview}
          onCancel={() => onDiscardReview(pendingReview.jobId)}
        />
      )}
    </div>
  );
};

const ChapterReviewModal: React.FC<{
  review: PendingChapterReview;
  onConfirm: (review: PendingChapterReview, title: string, category: WorkCategory) => void;
  onCancel: () => void;
}> = ({ review, onConfirm, onCancel }) => {
  const [title, setTitle] = useState(review.title);
  const [category, setCategory] = useState<WorkCategory>(review.category);
  const [chapters, setChapters] = useState(review.chapters);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= chapters.length) return;
    const copy = [...chapters];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setChapters(copy);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="gothic-panel-crimson flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden p-6 text-[#F5EFF1]">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <h3 className="font-gothic-display text-lg font-semibold">Revisar ordem dos capítulos</h3>
            <p className="mt-1 text-xs text-amber-300">{review.reason}</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Cancelar revisão"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm" />
          <select value={category} onChange={(e) => setCategory(e.target.value as WorkCategory)} className="rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm">
            {WORK_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
          {chapters.map((ch, idx) => (
            <div key={ch.id} className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#080607] p-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <input type="text" value={ch.title} onChange={(e) => setChapters((prev) => prev.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c)))} className="w-full rounded border border-white/10 bg-[#100B0E] px-2 py-1 text-xs" />
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Subir" className="rounded border border-white/15 p-1.5 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" disabled={idx === chapters.length - 1} onClick={() => move(idx, 1)} aria-label="Descer" className="rounded border border-white/15 p-1.5 disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2 border-t border-white/10 pt-3">
          <button type="button" onClick={onCancel} className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#A89DA2]">Cancelar</button>
          <button type="button" onClick={() => onConfirm({ ...review, chapters }, title, category)} className="gothic-btn-primary rounded-lg px-5 py-2 text-xs font-medium">Confirmar e importar</button>
        </div>
      </div>
    </div>
  );
};
