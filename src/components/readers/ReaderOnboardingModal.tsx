import React, { useState } from 'react';
import { Keyboard, Sparkles, X } from 'lucide-react';
import { ptBR } from '../../i18n/ptBR';

export const ReaderOnboardingModal: React.FC<{
  open: boolean;
  onComplete: () => void;
}> = ({ open, onComplete }) => {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const steps = ptBR.reader.onboarding;
  const current = steps[step] || steps[0];

  return (
    <div
      role="dialog"
      aria-label="Guia rápido do leitor Ebookfy"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onComplete}
    >
      <div
        className="gothic-panel-crimson w-full max-w-md space-y-4 rounded-2xl p-6 text-[#F5EFF1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#FF173D]">
            <Sparkles className="h-4 w-4" /> Passo {step + 1} de {steps.length}
          </span>
          <button
            type="button"
            onClick={onComplete}
            aria-label="Pular guia"
            className="text-xs text-[#A89DA2] hover:text-white"
          >
            Pular
          </button>
        </div>

        <h3 className="font-gothic-display text-lg font-semibold">{current.title}</h3>
        <p className="text-xs leading-relaxed text-[#A89DA2]">{current.body}</p>

        <div className="flex items-center justify-between pt-2">
          <div className="flex gap-1.5">
            {steps.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 w-6 rounded-full ${
                  idx === step ? 'bg-[#FF173D]' : 'bg-white/15'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              if (step < steps.length - 1) setStep((s) => s + 1);
              else onComplete();
            }}
            className="gothic-btn-primary rounded-lg px-4 py-2 text-xs font-medium"
          >
            {step < steps.length - 1 ? 'Próximo' : 'Começar a ler'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ReaderShortcutsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  if (!open) return null;

  const shortcuts = [
    ['← / → ou Espaço', 'Página anterior / próxima página'],
    ['↑ / ↓', 'Rolar suavemente (modo vertical / livro)'],
    ['M', 'Abrir ou fechar Menu Radial central'],
    ['F', 'Alternar tela cheia'],
    ['Home / End', 'Primeira / última página do capítulo'],
    ['B', 'Marcar ou desmarcar página atual'],
    ['?', 'Exibir esta lista de atalhos'],
    ['Esc', 'Fechar painel ou sair do leitor'],
  ];

  return (
    <div
      role="dialog"
      aria-label="Atalhos de teclado do leitor"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="gothic-panel-crimson w-full max-w-md space-y-4 rounded-2xl p-5 text-[#F5EFF1] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <h3 className="flex items-center gap-2 font-gothic-display text-base font-semibold">
            <Keyboard className="h-4 w-4 text-[#E5092D]" /> Atalhos de Teclado
          </h3>
          <button type="button" onClick={onClose} aria-label="Fechar atalhos">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          {shortcuts.map(([keys, desc]) => (
            <div key={keys} className="flex items-center justify-between gap-3 rounded-lg bg-[#080607] px-3 py-2">
              <kbd className="rounded border border-white/20 bg-[#100B0E] px-2 py-0.5 font-mono text-[11px] text-[#FF173D]">
                {keys}
              </kbd>
              <span className="text-right text-[#A89DA2]">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
