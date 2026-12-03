export interface OfflineDictResult {
  word: string;
  lang: 'pt' | 'en' | 'es';
  partOfSpeech: string;
  meaning: string;
  synonym?: string;
}

const COMPACT_DICTIONARY: Array<OfflineDictResult> = [
  // Português (literário / cotidiano / dark romance / fantasia)
  {
    word: 'efêmero',
    lang: 'pt',
    partOfSpeech: 'adj.',
    meaning: 'Passageiro, temporário, que dura por pouco tempo.',
    synonym: 'fugaz, breve',
  },
  {
    word: 'crepúsculo',
    lang: 'pt',
    partOfSpeech: 's.m.',
    meaning: 'Claridade suave entre o pôr do sol e a noite; declínio.',
    synonym: 'entardecer, ocaso',
  },
  {
    word: 'carmesim',
    lang: 'pt',
    partOfSpeech: 'adj./s.m.',
    meaning: 'Tom de vermelho intenso e profundo.',
    synonym: 'escarlate, rubi',
  },
  {
    word: 'obsidiana',
    lang: 'pt',
    partOfSpeech: 's.f.',
    meaning: 'Rocha vulcânica vítrea de cor negra intensa.',
    synonym: 'vidro vulcânico',
  },
  {
    word: 'resiliência',
    lang: 'pt',
    partOfSpeech: 's.f.',
    meaning: 'Capacidade de resistir e se adaptar após situações adversas.',
    synonym: 'superação, firmeza',
  },
  {
    word: 'melancolia',
    lang: 'pt',
    partOfSpeech: 's.f.',
    meaning: 'Estado de tristeza serena e contemplativa.',
    synonym: 'nostalgia, tristeza',
  },
  {
    word: 'inexorável',
    lang: 'pt',
    partOfSpeech: 'adj.',
    meaning: 'Que não se deixa abalar nem demover; inevitável.',
    synonym: 'implacável, irrevogável',
  },
  {
    word: 'sussurro',
    lang: 'pt',
    partOfSpeech: 's.m.',
    meaning: 'Fala em voz muito baixa e suave; murmúrio leve.',
    synonym: 'cicio, murmúrio',
  },
  {
    word: 'arcano',
    lang: 'pt',
    partOfSpeech: 'adj./s.m.',
    meaning: 'Misterioso, secreto, acessível apenas a iniciados.',
    synonym: 'oculto, enigmático',
  },
  {
    word: 'abismo',
    lang: 'pt',
    partOfSpeech: 's.m.',
    meaning: 'Precipício profundo; vazio imenso físico ou simbólico.',
    synonym: 'voragem, despenhadeiro',
  },
  {
    word: 'redenção',
    lang: 'pt',
    partOfSpeech: 's.f.',
    meaning: 'Ato de resgatar, perdoar ou recuperar-se de uma culpa.',
    synonym: 'salvação, absolvição',
  },
  {
    word: 'solitude',
    lang: 'pt',
    partOfSpeech: 's.f.',
    meaning: 'Estado voluntário e sereno de estar só.',
    synonym: 'isolamento pacífico',
  },
  {
    word: 'etéreo',
    lang: 'pt',
    partOfSpeech: 'adj.',
    meaning: 'Delicado, sutil, elevado como o éter ou o céu.',
    synonym: 'celestial, diáfano',
  },
  // English
  {
    word: 'crimson',
    lang: 'en',
    partOfSpeech: 'adj./n.',
    meaning: 'Vermelho profundo e rico (Deep purplish-red color).',
    synonym: 'scarlet, ruby',
  },
  {
    word: 'ephemeral',
    lang: 'en',
    partOfSpeech: 'adj.',
    meaning: 'Que dura muito pouco tempo; efêmero.',
    synonym: 'fleeting, transient',
  },
  {
    word: 'whisper',
    lang: 'en',
    partOfSpeech: 'v./n.',
    meaning: 'Falar muito baixo ou sem vibração vocal; sussurro.',
    synonym: 'murmur',
  },
  {
    word: 'abyss',
    lang: 'en',
    partOfSpeech: 'n.',
    meaning: 'Cavidade ou abismo imensuravelmente profundo.',
    synonym: 'chasm, void',
  },
  {
    word: 'relentless',
    lang: 'en',
    partOfSpeech: 'adj.',
    meaning: 'Implacável, constante, sem ceder intensidade.',
    synonym: 'unyielding, persistent',
  },
  {
    word: 'twilight',
    lang: 'en',
    partOfSpeech: 'n.',
    meaning: 'Crepúsculo; luz suave antes do amanhecer ou após o pôr do sol.',
    synonym: 'dusk',
  },
  {
    word: 'forsaken',
    lang: 'en',
    partOfSpeech: 'adj.',
    meaning: 'Abandonado, desamparado.',
    synonym: 'abandoned',
  },
  {
    word: 'oath',
    lang: 'en',
    partOfSpeech: 'n.',
    meaning: 'Juramento solene, promessa formal.',
    synonym: 'vow, pledge',
  },
  {
    word: 'shadow',
    lang: 'en',
    partOfSpeech: 'n.',
    meaning: 'Sombra; área escura projetada por um corpo.',
    synonym: 'shade, silhouette',
  },
  {
    word: 'blade',
    lang: 'en',
    partOfSpeech: 'n.',
    meaning: 'Lâmina de espada, adaga ou instrumento cortante.',
    synonym: 'edge, sword',
  },
  // Español
  {
    word: 'susurro',
    lang: 'es',
    partOfSpeech: 's.m.',
    meaning: 'Ruído suave ou fala muito baixa; sussurro.',
    synonym: 'murmullo',
  },
  {
    word: 'olvido',
    lang: 'es',
    partOfSpeech: 's.m.',
    meaning: 'Esquecimento, perda ou ausência de memória.',
    synonym: 'amnesia, desmemoria',
  },
  {
    word: 'amanecer',
    lang: 'es',
    partOfSpeech: 's.m./v.',
    meaning: 'Momento do alvorecer; romper do dia.',
    synonym: 'alba, aurora',
  },
  {
    word: 'juramento',
    lang: 'es',
    partOfSpeech: 's.m.',
    meaning: 'Promessa solene com valor moral ou honra.',
    synonym: 'voto',
  },
];

const LOOKUP_MAP = new Map<string, OfflineDictResult>(
  COMPACT_DICTIONARY.map((entry) => [entry.word.toLowerCase(), entry])
);

export function lookupOfflineWord(rawWord: string): OfflineDictResult | null {
  const clean = rawWord
    .replace(/^[«"'([{\s.,;:!?]+|[»"')\]}\s.,;:!?]+$/g, '')
    .toLowerCase();
  if (!clean) return null;

  const exact = LOOKUP_MAP.get(clean);
  if (exact) return exact;

  const candidates = [
    clean.replace(/s$/, ''),
    clean.replace(/es$/, ''),
    clean.replace(/ed$/, ''),
    clean.replace(/ing$/, ''),
  ];
  for (const cand of candidates) {
    const hit = cand.length >= 3 ? LOOKUP_MAP.get(cand) : undefined;
    if (hit) return { ...hit, word: clean };
  }

  return null;
}
