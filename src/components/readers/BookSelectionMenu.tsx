import React from 'react';
import { BookMarked, Highlighter, Sparkles, X } from 'lucide-react';
import type { HighlightColor } from '../../types/ebookfy';
import { lookupOfflineWord } from '../../utils/dictionaryOffline';

const COLORS: Array<{ id: HighlightColor; bg: string; label: string }> = [
  { id: 'crimson', bg: 'bg-[#E5092D]', label: 'Carmesim' },
  { id: 'amber', bg: 'bg-amber-400', label: 'Âmbar' },
  { id: 'emerald', bg: 'bg-emerald-400', label: 'Esmeralda' },
  { id: 'sky', bg: 'bg-sky-400', label: 'Celeste' },
  { id: 'violet', bg: 'bg-violet-400', label: 'Violeta' },
];

interface BookSelectionMenuProps {
  selectedText: string;
  onHighlight: (color: HighlightColor) => void;
  onSaveVocab: (word: string, meaning: string, lang: 'pt' | 'en' | 'es') => void;
  onAskAi: () => void;
  onClear: () => void;
}

export const BookSelectionMenu: React.FC<BookSelectionMenuProps> = ({
  selectedText,
  onHighlight,
  onSaveVocab,
  onAskAi,
  onClear,
}) => {
  if (!selectedText) return null;

  const firstWord = selectedText.trim().split(/\s+/)[0] || '';
  const dictHit = selectedText.trim().split(/\s+/).length <= 3 ? lookupOfflineWord(firstWord) : null;

  return (
    <div className="pb-safe fixed bottom-5 left-1/2 z-50 w-[94vw] max-w-md -translate-x-1/2 space-y-2 rounded-2xl border border-[#E5092D]/60 bg-[#100B0E]/96 p-3.5 text-xs text-[#F5EFF1] shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] text-[#A89DA2]">"{selectedText}"</span>
        <button type="button" onClick={onClear} aria-label="Fechar seleção">
          <X className="h-3.5 w-3.5 text-[#A89DA2]" />
        </button>
      </div>

      {dictHit && (
        <div className="rounded-xl border border-white/10 bg-[#080607] p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-[#FF173D]">{dictHit.word}</span>{' '}
              <span className="text-[10px] text-[#A89DA2]">
                ({dictHit.lang.toUpperCase()} · {dictHit.partOfSpeech})
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSaveVocab(dictHit.word, dictHit.meaning, dictHit.lang)}
              className="inline-flex items-center gap-1 rounded border border-[#E5092D]/50 px-2 py-0.5 text-[10px] text-[#F5EFF1] hover:bg-[#390D18]"
            >
              <BookMarked className="h-3 w-3 text-[#FF173D]" /> Salvar no Vocabulário
            </button>
          </div>
          <p className="mt-1 text-[11px] text-[#F5EFF1]/90">{dictHit.meaning}</p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5">
          <Highlighter className="h-3.5 w-3.5 text-[#A89DA2]" />
          {COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onHighlight(c.id)}
              aria-label={`Destacar em ${c.label}`}
              title={`Destacar (${c.label})`}
              className={`h-6 w-6 rounded-full border border-white/25 transition hover:scale-110 ${c.bg}`}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={onAskAi}
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1 text-[11px] hover:border-[#E5092D]"
        >
          <Sparkles className="h-3 w-3 text-[#FF173D]" /> Explicar / Traduzir
        </button>
      </div>
    </div>
  );
};
