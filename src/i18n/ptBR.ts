export const ptBR = {
  appName: 'Ebookfy',
  slogan: 'Sua biblioteca. Seus arquivos. Seu dispositivo. Sua privacidade.',
  reader: {
    backToLibrary: 'Voltar para biblioteca',
    radialMenuTitle: 'Menu Rápido de Leitura',
    modeVertical: 'Webtoon Contínuo',
    modePaged: 'Páginas (LTR/RTL)',
    autoSplitLabel: 'Dividir páginas duplas largas',
    coverStandaloneLabel: 'Capa isolada na página 1',
    filterPresets: {
      none: 'Original',
      sepia: 'Sépia',
      paper: 'Papel',
      'night-green': 'Verde-noite',
      grayscale: 'Cinza',
      invert: 'Inverter',
      custom: 'Personalizado',
    } as const,
    themes: {
      'dark-gothic': 'Dark Gothic',
      oled: 'Preto OLED',
      sepia: 'Sépia',
      paper: 'Papel',
      light: 'Claro',
    } as const,
    touchPresets: {
      kindle: 'Kindle (esq/dir)',
      'manhwa-vertical': 'Manhwa Vertical',
      'manga-rtl': 'Mangá RTL',
      custom: 'Grade 3x3 Custom',
    } as const,
    onboarding: [
      {
        title: 'Zonas de Toque & Menu Radial',
        body: 'Toque no centro da tela (ou pressione M) para abrir o Menu Radial. As bordas laterais ou superior/inferior avançam e retrocedem conforme sua predefinição.',
      },
      {
        title: 'Filtros de Cor, Brilho & Split Duplo',
        body: 'Ajuste o brilho independente do sistema, aplique filtros Sépia, Verde-noite ou Inverter, divida spreads largos automaticamente e salve ajustes exclusivos por obra.',
      },
      {
        title: 'Narração TTS, Dicionário & IA Opcional',
        body: 'Ouça seus livros com Web Speech API offline, destaque trechos em 5 cores com dicionário integrado e ative a IA BYOK apenas se desejar.',
      },
    ],
  },
  ai: {
    disabledBadge: '100% Offline · IA Desativada',
    disabledDescription:
      'Nenhuma rede externa é acessada por padrão. Para usar "Pergunte ao seu livro", ative manualmente em Configurações → IA Privada (BYOK) com sua própria chave.',
    enabledBadge: 'BYOK Ativo · Somente sob ação manual',
  },
  import: {
    duplicateTitle: 'Obra já encontrada na biblioteca',
    duplicateReplace: 'Substituir existente',
    duplicateSkip: 'Ignorar importação',
  },
  settings: {
    title: 'Configurações',
    subtitle:
      'Leitura padrão por formato, áudio TTS, IA privada opcional (BYOK), metas, sincronia E2EE e limites de segurança.',
  },
} as const;
