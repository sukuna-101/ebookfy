import React, { useState } from 'react';
import { Lock, Send, Sparkles, X } from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';
import { type AiBookAction, runOptInByokAi } from '../../services/aiByokService';
import type { ByokAiConfig } from '../../types/ebookfy';

interface ReaderAiModalProps {
  open: boolean;
  aiConfig: ByokAiConfig;
  workTitle: string;
  chapterTitle: string;
  contextExcerpt: string;
  initialSelection?: string;
  onClose: () => void;
}

export const ReaderAiModal: React.FC<ReaderAiModalProps> = ({
  open,
  aiConfig,
  workTitle,
  chapterTitle,
  contextExcerpt,
  initialSelection,
  onClose,
}) => {
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const invokeAction = async (action: AiBookAction) => {
    setError('');
    setLoading(true);
    try {
      const effectiveExcerpt = initialSelection?.trim() || contextExcerpt.slice(0, 3500);
      const reply = await runOptInByokAi(aiConfig, {
        action,
        workTitle,
        chapterTitle,
        contextExcerpt: effectiveExcerpt,
        userPrompt: prompt,
      });
      setAnswer(reply);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na consulta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Pergunte ao seu livro"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="gothic-panel-crimson flex max-h-[85vh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-2xl p-5 text-xs text-[#F5EFF1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#FF173D]" />
            <h3 className="font-gothic-display text-base font-semibold">Pergunte ao seu livro</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar painel IA">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#080607] px-3 py-2 text-[11px] text-[#A89DA2]">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#E5092D]" />
          <span>{aiConfig.enabled ? ptBR.ai.enabledBadge : ptBR.ai.disabledBadge}</span>
        </div>

        {!aiConfig.enabled ? (
          <div className="space-y-2 rounded-xl border border-[#650D20] bg-[#160D12] p-4 text-[#A89DA2]">
            <p className="leading-relaxed text-[#F5EFF1]">{ptBR.ai.disabledDescription}</p>
            <p>
              Provedores suportados quando habilitados por você: OpenAI, Anthropic, Google Gemini ou
              Ollama 100% local.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['summary_progress', 'Resumir até aqui (sem spoilers)'],
                  ['explain_selection', 'Explicar trecho'],
                  ['quiz', 'Quiz de revisão'],
                  ['translate_pt', 'Traduzir p/ PT-BR'],
                ] as const
              ).map(([action, label]) => (
                <button
                  key={action}
                  type="button"
                  disabled={loading}
                  onClick={() => invokeAction(action)}
                  className="rounded-lg border border-white/15 bg-[#080607] px-2.5 py-1.5 text-[11px] hover:border-[#E5092D] disabled:opacity-40"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && prompt.trim() && invokeAction('ask')}
                placeholder="Pergunte sobre personagem, evento ou vocabulário..."
                className="flex-1 rounded-lg border border-white/15 bg-[#080607] px-3 py-2 text-xs text-[#F5EFF1]"
              />
              <button
                type="button"
                disabled={loading || !prompt.trim()}
                onClick={() => invokeAction('ask')}
                className="gothic-btn-primary inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-medium disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" /> Enviar
              </button>
            </div>

            {error && <p className="text-xs text-[#FF173D]">{error}</p>}
            {loading && <p className="text-xs text-[#A89DA2]">Consultando modelo configurado...</p>}
            {answer && (
              <div className="whitespace-pre-wrap rounded-xl border border-white/10 bg-[#080607] p-3.5 text-xs leading-relaxed text-[#F5EFF1]">
                {answer}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
