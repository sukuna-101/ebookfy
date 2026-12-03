export interface TtsCallbacks {
  onSentenceStart: (index: number) => void;
  onFinished: () => void;
  onError?: (msg: string) => void;
}

class TtsService {
  private active = false;
  private sleepTimerId: number | null = null;

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window;
  }

  listVoices(): SpeechSynthesisVoice[] {
    if (!this.isSupported()) return [];
    const voices = window.speechSynthesis.getVoices();
    return [...voices].sort((a, b) => {
      const aPt = a.lang.toLowerCase().startsWith('pt') ? 0 : 1;
      const bPt = b.lang.toLowerCase().startsWith('pt') ? 0 : 1;
      if (aPt !== bPt) return aPt - bPt;
      return a.name.localeCompare(b.name);
    });
  }

  stop(): void {
    this.active = false;
    if (this.sleepTimerId !== null) {
      window.clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }

  setSleepTimer(minutes: number, onTrigger: () => void): void {
    if (this.sleepTimerId !== null) {
      window.clearTimeout(this.sleepTimerId);
      this.sleepTimerId = null;
    }
    if (minutes > 0 && typeof window !== 'undefined') {
      this.sleepTimerId = window.setTimeout(() => {
        this.stop();
        onTrigger();
      }, minutes * 60 * 1000);
    }
  }

  speakSentences(
    sentences: string[],
    startIndex: number,
    options: { rate: number; voiceUri?: string },
    callbacks: TtsCallbacks
  ): void {
    if (!this.isSupported()) {
      callbacks.onError?.('Web Speech API indisponível neste navegador.');
      return;
    }
    this.stop();
    if (sentences.length === 0 || startIndex >= sentences.length) {
      callbacks.onFinished();
      return;
    }

    this.active = true;
    const voices = window.speechSynthesis.getVoices();
    const chosenVoice = options.voiceUri
      ? voices.find((v) => v.voiceURI === options.voiceUri)
      : voices.find((v) => v.lang.toLowerCase().startsWith('pt'));

    const speakNext = (idx: number) => {
      if (!this.active || idx >= sentences.length) {
        if (this.active) {
          this.active = false;
          callbacks.onFinished();
        }
        return;
      }

      callbacks.onSentenceStart(idx);
      const utt = new SpeechSynthesisUtterance(sentences[idx]);
      utt.rate = Math.max(0.6, Math.min(2.5, options.rate));
      if (chosenVoice) {
        utt.voice = chosenVoice;
        utt.lang = chosenVoice.lang;
      } else {
        utt.lang = 'pt-BR';
      }

      utt.onend = () => {
        if (this.active) speakNext(idx + 1);
      };
      utt.onerror = () => {
        if (this.active) {
          this.active = false;
          callbacks.onError?.('Falha na síntese de voz local.');
        }
      };
      window.speechSynthesis.speak(utt);
    };

    speakNext(startIndex);
  }
}

export const ttsService = new TtsService();
