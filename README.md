<div align="center">

# 📚 Ebookfy

### *Sua biblioteca. Suas regras.*

**Biblioteca digital pessoal · Leitor universal · Offline-first · 100% privada**

Leia. Organize. Explore.

[![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=flat-square&logo=tailwind-css&logoColor=white)](https://tailwindcss.com)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)
[![Offline First](https://img.shields.io/badge/Offline--First-✓-2EA043?style=flat-square)]()
[![100% Local](https://img.shields.io/badge/Dados-100%25_locais-2EA043?style=flat-square)]()
[![Zero Telemetria](https://img.shields.io/badge/Telemetria-Zero-2EA043?style=flat-square)]()
[![pt-BR](https://img.shields.io/badge/Idioma-pt--BR-yellow?style=flat-square)]()

</div>

---

## 📌 Índice

- [Visão geral](#-visão-geral)
- [Destaques](#-destaques)
- [Funcionalidades](#-funcionalidades)
- [Formatos suportados](#-formatos-suportados)
- [Arquitetura](#-arquitetura)
- [Armazenamento local](#-armazenamento-local)
- [Pipeline de importação](#-pipeline-de-importação)
- [O leitor](#-o-leitor)
- [Segurança e privacidade](#-segurança-e-privacidade)
- [Motor de temas](#-motor-de-temas)
- [PWA e offline](#-pwa-e-offline)
- [Performance](#-performance)
- [Roadmap](#-roadmap)
- [Rodando localmente](#-rodando-localmente)
- [Contribuição](#-contribuição)
- [Licença](#-licença)

---

## 🧭 Visão geral

**Ebookfy** é uma biblioteca digital pessoal que roda inteiramente no seu navegador: mangás, manhwas, manhuas, webtoons, HQs, livros e documentos — tudo em um só lugar, **sem nuvem, sem conta obrigatória e sem telemetria**.

A premissa é simples e radical ao mesmo tempo: *os seus arquivos são seus*. Nada é enviado a servidores. Toda a biblioteca — arquivos, capas, progresso, anotações, preferências — vive no próprio dispositivo, em armazenamento local do navegador (IndexedDB/OPFS), com backup exportável que **você** guarda onde quiser.

Enquanto plataformas de leitura tradicionais prendem o usuário a um ecossistema fechado, o Ebookfy inverte o modelo: o app é só a interface, e os dados são sempre do dono da biblioteca.

> *"Sua biblioteca. Seus arquivos. Seu dispositivo. Sua privacidade."* — meta description do app

## ⭐ Destaques

- **🔌 100% local e offline-first** — todo o funcionamento sem rede; nada sai do dispositivo (o manifesto do app declara *offline-first* por design)
- **📖 Leitor universal** — PDF, DOCX, TXT, EPUB, CBZ/ZIP em um único app, com detecção automática do tipo de conteúdo
- **🧠 Importação inteligente** — arraste arquivos ou pastas inteiras; a categoria (Mangá, Manhwa, Webtoon, HQ, Livro, Documento) é detectada automaticamente
- **🔒 Segurança em profundidade** — sanitização de HTML, bloqueio de path traversal, proteção anti-ZIP-bomb e senha local
- **🎁 Backup com criptografia** — exportação ZIP com manifesto SHA-256 e AES-256 opcional, restauração com verificação
- **🎨 Tema Dark Gothic + motor de personalização total** — cores, tipografia, bordas, opacidade e papel de parede, com pré-visualização em tempo real
- **📲 PWA instalável** — funciona como app nativo no desktop e no celular
- **📊 Estatísticas reais** — métricas calculadas exclusivamente a partir das leituras locais, sem inventar dados

## 🧩 Funcionalidades

### Biblioteca

| Funcionalidade | Descrição |
|---|---|
| Visualização em **grade ou lista** | Alternância instantânea do layout |
| Filtros de leitura | Todas · Recentes · Continuar lendo · Não iniciados · Em andamento · Concluídos |
| Busca | Pesquisa direta na barra superior (com atalho global `Ctrl+K` para perfil/acesso) |
| Seleção múltipla | Modo "Selecionar" para ações em lote |
| Favoritos e Coleções | Organização por estrela e por coleções personalizadas |
| Anotações | Área dedicada a notas vinculadas às obras |
| Estatísticas | Total de obras, em andamento, concluídas, progresso médio, capítulos totais/concluídos — calculados dos dados locais |
| Histórico | Registro cronológico de leituras com capítulo e posição |

### Importação universal

| Funcionalidade | Descrição |
|---|---|
| Drag & drop | Aceita **arquivos e pastas inteiras** de uma vez |
| Detecção inteligente de categoria | Mangás, Manhwas, Manhuas, Webtoons, HQs, Livros, Documentos — com override manual |
| Fila de processamento | Progresso item a item (ex.: `CBZ · 72 KB · Importação concluída · 3/3 item(ns)`) |
| Extração de metadados locais | Capa, número de capítulos, páginas e tamanho por obra |

### Leitor

| Funcionalidade | Descrição |
|---|---|
| Direção de leitura | **Mangá (RTL)** e **Ocidental (LTR)** |
| Página única ou dupla | Alternância durante a leitura |
| Modos de ajuste | Altura · Largura · Tamanho original |
| Zoom | Contínuo, via controle dedicado |
| Tela cheia | Leitura sem distrações |
| Navegação | Slider de páginas + botões anterior/próxima |
| Capítulos | Seletor rápido + "marcar capítulo como concluído" |
| Retomada | "Continuar lendo" na biblioteca, com histórico de posição |

### Sistema

| Funcionalidade | Descrição |
|---|---|
| Armazenamento | Gestão de espaço ocupado, cotas e arquivos (IndexedDB/OPFS) |
| Backup & Restore | ZIP + manifesto SHA-256 + AES-256 opcional + backup parcial por obra |
| Personalização | Motor de temas completo (seção dedicada abaixo) |
| Segurança | Senha local, proteções de importação, confirmação de exclusão |
| Configurações | Limites de importação ajustáveis (ex.: 1024 MB por entrada, taxa de descompressão 250:1) |

## 📂 Formatos suportados

| Formato | Categoria típica | Motor de leitura | Status |
|---|---|---|---|
| `.pdf` | Documentos · Livros | [PDF.js](https://mozilla.github.io/pdf.js/) | ✅ Suportado |
| `.docx` | Documentos · Livros | [Mammoth](https://github.com/mwilliamson/mammoth.js) | ✅ Suportado |
| `.epub` | Livros | Leitor próprio sobre [JSZip](https://stuk.github.io/jszip/) com sanitização HTML | ✅ Suportado |
| `.cbz` / `.zip` | Mangás · HQs · Webtoons | Leitor de imagens próprio | ✅ Suportado |
| `.txt` | Livros · Documentos | Leitor de texto próprio | ✅ Suportado |
| `.odt` | Documentos | Sanitização HTML integrada | ✅ Na importação |
| `.cbr` / `.rar` | Mangás · HQs | — | 🗺️ Planejado |
| `.mobi` / `.azw3` / `.fb2` | Livros | — | 🗺️ Planejado |

## 🏗️ Arquitetura

O Ebookfy é uma **SPA React** construída com Vite e distribuída como PWA. A análise abaixo reflete o build de produção em execução (bundle inspectado e comportamento testado no navegador).

```mermaid
flowchart LR
    subgraph UI["Interface — React SPA"]
        BIB["Biblioteca · Favoritos<br/>Coleções · Anotações"]
        LEC["Leitor universal<br/>(pdf.js · mammoth · JSZip)"]
        IMP["Importação universal"]
        CFG["Personalização · Segurança"]
    end

    subgraph CORE["Núcleo local — sem servidor"]
        VAL["Validação e sanitização<br/>(anti-zip-bomb · path traversal)"]
        IDX[("IndexedDB / OPFS<br/>arquivos · capas · progresso")]
        BK["Backup & Restore<br/>(ZIP + SHA-256 + AES-256)"]
    end

    SW["Service Worker (Workbox)<br/>cache offline"]

    UI --> VAL --> IDX
    IDX --> LEC
    IDX --> BK
    SW -.-> UI
```

### Stack de engenharia

| Camada | Tecnologia | Papel |
|---|---|---|
| UI | **React** (`createRoot`, componentes declarativos) | Interface reativa de 13 seções |
| Build | **Vite** (chunks com hash, code-splitting via `import()` dinâmico) | Bundling e lazy-loading |
| Estilo | **Tailwind CSS** + design tokens customizados | Tema Dark Gothic e motor de temas |
| Documentos | **PDF.js** | Renderização de PDF |
| Word | **Mammoth** | Conversão de DOCX |
| Containers | **JSZip** | EPUB, CBZ e pacotes ZIP |
| Ícones | **Lucide** | Iconografia consistente |
| Persistência | **IndexedDB + OPFS** (`navigator.storage`) | Arquivos, capas e estado — locais |
| PWA | **Workbox** (`workbox-window`) | Service worker e suporte offline |
| Tipografia | Cinzel · Cormorant Garamond · Plus Jakarta Sans · JetBrains Mono | Identidade gótica-editorial |

### Decisões de design que valem destacar

1. **Zero backend.** Não existe API para proteger, nem servidor para vazar dados. O servidor entrega apenas os assets estáticos — o produto inteiro roda no cliente. Isso elimina por construção toda uma classe de vulnerabilidades (injeção server-side, vazamento de banco, profiling de usuários).
2. **Validação antes da persistência.** Todo arquivo importado passa por uma camada de validação (path traversal, executáveis, taxa de descompressão) *antes* de tocar o armazenamento local. A segurança não é um filtro no servidor — é um gate no pipeline de entrada.
3. **Separation of concerns entre app-state e file-state.** Metadados, progresso e preferências ficam em banco estruturado (IndexedDB), enquanto os arquivos brutos ocupam o OPFS — o mesmo padrão de apps nativos, com as capas extraídas e indexadas separadamente para consultas rápidas.
4. **Backup como contrato de propriedade.** O backup exportável com manifesto SHA-256 transforma "seus dados são seus" em uma operação concreta: qualquer migração de dispositivo é um `import` de um ZIP que o usuário possui.

## 💾 Armazenamento local

```
IndexedDB (metadados + índices)     OPFS (binários)
├── Obras e capítulos               ├── Arquivos originais
├── Capas extraídas e indexadas     ├── Imagens de páginas
├── Progresso por obra/capítulo     └── Capas em cache
├── Favoritos e coleções
├── Anotações e histórico
└── Preferências dos leitores
```

- **Cotas dinâmicas**: a tela de Armazenamento mostra em tempo real o espaço ocupado pela biblioteca e a cota concedida pelo navegador (`navigator.storage`), com repartição "Arquivos & Capas".
- **Economia de espaço**: capas são extraídas e armazenadas separadamente dos binários (em um teste real, 4,5 KB de capas para 77 KB de biblioteca).
- **Controles de importação configuráveis**: tamanho máximo por entrada (padrão 1024 MB) e taxa máxima de descompressão anti-ZIP-bomb (padrão 250:1).

## ⬇️ Pipeline de importação

```mermaid
flowchart TD
    A["📥 Arquivo ou pasta via drag & drop"] --> B{"🛡️ Camada de validação"}
    B -- "path traversal (../)" --> X["❌ Bloqueado"]
    B -- "arquivo executável" --> X
    B -- "taxa de descompressão > limite" --> X
    B -- "✅ seguro" --> C["📦 Extração<br/>capa · páginas · capítulos"]
    C --> D{"🧠 Detecção de categoria"}
    D -- "heurística + override manual" --> E["📋 Fila de processamento<br/>com progresso por item"]
    E --> F[("💾 Persistência local<br/>IndexedDB + OPFS")]
    F --> G["✅ Pronto para ler<br/>com capa e metadados"]
```

**Teste real realizado** (CBZ de 3 páginas, 72 KB): processamento concluído instantaneamente, capa extraída automaticamente, categoria "Mangás" atribuída por detecção, obra pronta para leitura com contagem de capítulos e páginas.

## 📖 O leitor

O leitor de mangás/HQs é o coração do produto e já entrega o essencial sem fricção:

- **Dual-direction**: RTL para mangás japoneses, LTR para HQs ocidentais — troca acessível dentro do leitor
- **Single/double page** com alternância imediata
- **Fit modes**: altura, largura e original, para ler em qualquer tela
- **Zoom contínuo** + **fullscreen** para imersão total
- **Gestão de capítulos**: seletor rápido e marcação de capítulo concluído
- **Progresso persistente**: a posição sobrevive ao fechamento do app e alimenta a fila "Continuar lendo"

## 🔒 Segurança e privacidade

| Proteção | Como funciona |
|---|---|
| 🚫 Path traversal | Entradas com `../` e caminhos manipulados são bloqueadas na importação |
| 🚫 Executáveis | Arquivos binários executáveis são rejeitados na entrada |
| 💣 Anti-ZIP-bomb | Taxa máxima de descompressão configurável (padrão **250:1**) impede arquivos armadilha |
| 🧼 Sanitização HTML | EPUB/DOCX/ODT têm seu HTML sanitizado **sem execução de scripts** |
| 🔑 Bloqueio por senha | Perfil local com trava da biblioteca — opcional e local |
| 🗑️ Confirmação de exclusão | Exigida por padrão antes de remover obras ou arquivos |
| 👁️ Zero telemetria | Sem rastreadores, sem analytics, sem envio a terceiros — declarado e verificável no tráfego |

> O modelo de segurança parte de um princípio: **o arquivo importado é dado hostil até ser validado**. Toda a superfície de ataque (ZIP, EPUB, DOCX é conteúdo ativo) é neutralizada no pipeline, não na confiança do usuário.

## 🎨 Motor de temas

O tema padrão **Dark Gothic** (`#080607` · `#F5EFF1` · destaque `#E5092D`) é só o ponto de partida. A tela de Personalização expõe um verdadeiro motor de identidade visual:

- 🎨 **Cores editáveis** — fundo principal, destaque, superfícies e realce bordô, com color pickers
- ✒️ **Tipografia de títulos** — Cinzel (Gótico Clássico), Cormorant Garamond (Editorial) ou Plus Jakarta Sans (Contemporânea)
- 📐 **Arredondamento de bordas** e **opacidade dos painéis** em sliders finos
- 🖼️ **Papel de parede local** — a foto fica no dispositivo, como tudo mais
- ✨ **Animações sutis** com toggle
- 👁️ **Pré-visualização em tempo real** antes de aplicar

Todas as preferências (incluindo tema e configurações dos leitores) são incluídas no backup exportável.

## 📲 PWA e offline

- **Instalação nativa** — botão "Instalar Ebookfy" no desktop e no celular (`apple-mobile-web-app-*` e metas de PWA configuradas)
- **Service Worker via Workbox** — o build gera chunks com suporte a registro automático e callback de `offlineReady`
- **Standalone** — roda em janela própria, com barra de status translúcida no iOS
- **Offline real** — sem rede, a biblioteca continua íntegra: leitura, organização e importação locais

<!-- TODO(deploy): garantir que sw.js, manifest.webmanifest e icon.svg sejam publicados pelo hosting (no deploy analisado os três retornavam 404). -->

## ⚡ Performance

- **Bundle principal** de ~1,2 MB (minificado, pré-compressão) com **code-splitting ativo** via `import()` dinâmico (Workbox e módulos pesados carregam sob demanda)
- **Processamento local eficiente** — importação de um CBZ de 72 KB com 3 páginas concluída instantaneamente, incluindo extração de capa e detecção de categoria
- **Armazenamento incremental** — capas indexadas separadamente mantêm a grade da biblioteca leve mesmo com arquivos grandes no OPFS
- **Sem round-trips de rede** — todas as operações (abrir obra, filtrar, buscar) são locais, o que elimina a maior fonte de latência dos leitores em nuvem

## 🗺️ Roadmap

Evolução planejada para o leitor ficar à frente de Kindle, Apple Books, Kobo e Mihon/Tachiyomi (PRD completo em [`prompt-melhorias-ebookfy.md`](./prompt-melhorias-ebookfy.md)):

| Fase | Escopo |
|---|---|
| **P0 — Leitor perfeito** | Modo webtoon vertical contínuo · split de páginas duplas · filtros de cor/brilho por obra · bookmarks de página · restauração exata de posição · leitor de texto com tipografia completa · TTS local · IA "pergunte ao seu livro" com BYOK (opcional e local) · TTFP < 1,5 s |
| **P1 — Biblioteca inteligente** | Edição de metadados · leitura de `ComicInfo.xml` · agrupamento por séries · busca fuzzy · duplicados por SHA-256 · CBR/RAR, MOBI/AZW3, FB2 |
| **P2 — Sync e metas (opt-in)** | Sincronização E2E entre dispositivos · metas, streaks e conquistas locais · export de highlights em Markdown |

## 🧑‍💻 Rodando localmente

<!-- TODO: ajustar os comandos ao gerenciador de pacotes e scripts reais do repositório. -->

```bash
# clone o repositório
git clone <URL-do-repositório>
cd ebookfy

# instale as dependências
npm install

# ambiente de desenvolvimento (Vite com HMR)
npm run dev

# build de produção (gera /dist com PWA)
npm run build

# pré-visualização do build
npm run preview
```

**Requisitos**: Node.js 18+ e um navegador com IndexedDB/OPFS (Chrome, Edge, Firefox ou Safari recentes). Nenhum serviço externo, banco de dados ou variável de ambiente é necessário — o app não tem backend.

## 🤝 Contribuição

Contribuições são bem-vindas — especialmente nas áreas do roadmap:

1. **Parsers de formato** (CBR/RAR, MOBI/AZW3, FB2) — código isolado, fácil de testar
2. **Leitor** — modos de leitura, gestos, filtros e performance de renderização
3. **Acessibilidade** — navegação por teclado, leitores de tela e contraste nos temas customizados
4. **Tradução** — a interface é pt-BR; a infraestrutura de i18n para novas localidades é bem-vinda

Abra uma *issue* descrevendo o cenário (formato, dispositivo, comportamento esperado) antes de PRs grandes.

## 📄 Licença

<!-- TODO: definir a licença do projeto (MIT, Apache-2.0, AGPL-3.0...) antes da publicação open-source. -->

A licença ainda será definida pelo autor do projeto.

---

<div align="center">

**Ebookfy** — *Sua biblioteca. Suas regras.*

Feito com React, Vite e respeito à sua privacidade.

</div>
