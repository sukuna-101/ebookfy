import React, { useState } from 'react';
import { X } from 'lucide-react';
import { dbRepo } from '../../db/ebookfyDb';
import { WORK_CATEGORIES, type Work, type WorkCategory } from '../../types/ebookfy';
import { parseTagsInput } from '../../utils/libraryStats';

export const EditWorkModal: React.FC<{
  work: Work;
  onClose: () => void;
  onSaved: (w: Work) => void;
}> = ({ work, onClose, onSaved }) => {
  const [title, setTitle] = useState(work.title);
  const [author, setAuthor] = useState(work.author);
  const [category, setCategory] = useState<WorkCategory>(work.category);
  const [series, setSeries] = useState(work.series || '');
  const [seriesNumber, setSeriesNumber] = useState(
    work.seriesNumber !== undefined ? String(work.seriesNumber) : ''
  );
  const [genre, setGenre] = useState(work.genre || '');
  const [tagsText, setTagsText] = useState((work.tags || []).join(', '));
  const [description, setDescription] = useState(work.description);
  const [inQueue, setInQueue] = useState(Boolean(work.inReadingQueue));
  const [newCoverBlob, setNewCoverBlob] = useState<Blob | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let coverFileId = work.coverFileId;
    if (newCoverBlob) {
      coverFileId = crypto.randomUUID();
      await dbRepo.saveFile({
        id: coverFileId,
        workId: work.id,
        kind: 'cover',
        name: 'custom-cover.jpg',
        mimeType: newCoverBlob.type || 'image/jpeg',
        size: newCoverBlob.size,
        blob: newCoverBlob,
        createdAt: Date.now(),
      });
    }
    const parsedNum = seriesNumber.trim() ? Number(seriesNumber) : undefined;
    const updated: Work = {
      ...work,
      title: title.trim() || work.title,
      author: author.trim() || work.author,
      category,
      series: series.trim() || undefined,
      seriesNumber: parsedNum !== undefined && !Number.isNaN(parsedNum) ? parsedNum : undefined,
      genre: genre.trim() || undefined,
      tags: parseTagsInput(tagsText),
      description,
      inReadingQueue: inQueue,
      coverFileId,
    };
    await dbRepo.saveWork(updated);
    onSaved(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <form
        onSubmit={handleSave}
        className="gothic-panel-crimson max-h-[92vh] w-full max-w-md space-y-3.5 overflow-y-auto p-6 text-[#F5EFF1]"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h3 className="font-gothic-display text-lg font-semibold">Editar metadados da obra</h3>
          <button type="button" onClick={onClose} aria-label="Fechar">
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1 text-xs">
          <span className="text-[#A89DA2]">Título</span>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Autor</span>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Categoria</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as WorkCategory)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            >
              {WORK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-2 block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Série / Franquia</span>
            <input
              type="text"
              placeholder="Ex.: Solo Leveling"
              value={series}
              onChange={(e) => setSeries(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Vol./Cap.</span>
            <input
              type="number"
              step="0.5"
              placeholder="1"
              value={seriesNumber}
              onChange={(e) => setSeriesNumber(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Gênero</span>
            <input
              type="text"
              placeholder="Ex.: Dark Romance"
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-[#A89DA2]">Etiquetas (vírgula)</span>
            <input
              type="text"
              placeholder="fantasia, favorito"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs text-[#F5EFF1]">
          <input
            type="checkbox"
            checked={inQueue}
            onChange={(e) => setInQueue(e.target.checked)}
            className="accent-[#E5092D]"
          />
          <span>Incluir na fila de leitura "Próximos"</span>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="text-[#A89DA2]">Descrição</span>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-sm text-[#F5EFF1]"
          />
        </label>

        <label className="block space-y-1 text-xs">
          <span className="text-[#A89DA2]">Alterar capa (imagem local)</span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setNewCoverBlob(e.target.files?.[0] || null)}
            className="w-full text-xs text-[#A89DA2]"
          />
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#A89DA2]"
          >
            Cancelar
          </button>
          <button type="submit" className="gothic-btn-primary rounded-lg px-5 py-2 text-xs font-medium">
            Salvar alterações
          </button>
        </div>
      </form>
    </div>
  );
};
