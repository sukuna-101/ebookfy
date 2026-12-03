import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpreadRanges,
  buildVirtualPageSlots,
  buildVisualFilterEffects,
  computeRemainingMinutes,
  getTouchZonePresetCells,
  resolveTouchZoneAction,
  splitTextIntoSentences,
} from './readerMath';
import { fuzzySearchWorks, groupWorksBySeries, recommendNextWorks } from './fuzzySearch';
import { lookupOfflineWord } from './dictionaryOffline';
import {
  computeStreaksAndAchievements,
  exportBookmarksToCsv,
  exportBookmarksToMarkdown,
  getLocalDateKey,
} from './exportNotes';
import { parseComicInfoXml, parseDocxCoreMetadataXml, parseFb2Xml } from './parsers';
import type { Bookmark, ReadingSession, Work } from '../types/ebookfy';

test('readerMath splits wide landscape spreads and respects standalone cover + RTL/LTR order', () => {
  const pageIds = ['cover', 'p1', 'wide_spread', 'p3'];
  const dims = {
    cover: { width: 800, height: 1200 },
    p1: { width: 800, height: 1200 },
    wide_spread: { width: 2000, height: 1200 }, // aspect 1.66 > 1.2
    p3: { width: 800, height: 1200 },
  };

  const rtlSlots = buildVirtualPageSlots(pageIds, dims, {
    layout: 'double',
    direction: 'rtl',
    autoSplitWidePages: true,
    standaloneCoverPage: true,
  });

  assert.equal(rtlSlots.length, 5);
  assert.equal(rtlSlots[2].half, 'right');
  assert.equal(rtlSlots[3].half, 'left');

  const spreads = buildSpreadRanges(rtlSlots, 'double', true);
  assert.deepEqual(spreads[0], [0]); // cover isolated
  assert.deepEqual(spreads[1], [1]); // p1 alone because next is a split half
  assert.deepEqual(spreads[2], [2]);
  assert.deepEqual(spreads[3], [3]);
});

test('readerMath resolves touch zones, filters, reading ETA, and TTS sentences', () => {
  const cells = getTouchZonePresetCells('manga-rtl');
  assert.equal(resolveTouchZoneAction(0.1, 0.5, { preset: 'manga-rtl', cells }), 'next');
  assert.equal(resolveTouchZoneAction(0.9, 0.5, { preset: 'manga-rtl', cells }), 'prev');
  assert.equal(resolveTouchZoneAction(0.5, 0.5, { preset: 'manga-rtl', cells }), 'menu');

  const fx = buildVisualFilterEffects({
    preset: 'night-green',
    custom: {
      brightness: 100,
      contrast: 100,
      saturate: 100,
      hueRotate: 0,
      warmthOverlay: 0,
      dimOverlay: 40,
    },
  });
  assert.ok(fx.cssFilter.includes('hue-rotate(70deg)'));
  assert.equal(fx.dimOpacity, 0.4);

  const eta = computeRemainingMinutes(
    [{ textContent: 'palavra '.repeat(220) }, { textContent: 'palavra '.repeat(440) }],
    0,
    0.5,
    220
  );
  assert.equal(eta, 3);

  const sentences = splitTextIntoSentences('Olá mundo! Como você está? Tudo bem.');
  assert.deepEqual(sentences, ['Olá mundo!', 'Como você está?', 'Tudo bem.']);
});

test('fuzzySearchWorks handles typos/accents quickly, groups series, and recommends unfinished queue', () => {
  const works: Work[] = [
    {
      id: 'w1',
      title: 'A Rainha das Sombras Vol. 1',
      author: 'Sarah J.',
      category: 'Livros',
      format: 'epub',
      description: '',
      series: 'Trono de Vidro',
      seriesNumber: 1,
      tags: ['fantasia'],
      coverFileId: null,
      totalChapters: 10,
      totalPages: 200,
      currentChapterId: null,
      currentPage: 0,
      scrollOffset: 0,
      progress: 100,
      status: 'completed',
      isFavorite: false,
      collectionIds: [],
      fileHash: 'h1',
      totalBytes: 1000,
      originalFileName: '1.epub',
      locationLabel: 'Local',
      lastReadAt: 100,
      importedAt: 100,
    },
    {
      id: 'w2',
      title: 'A Rainha das Sombras Vol. 2',
      author: 'Sarah J.',
      category: 'Livros',
      format: 'epub',
      description: '',
      series: 'Trono de Vidro',
      seriesNumber: 2,
      tags: ['fantasia'],
      inReadingQueue: true,
      coverFileId: null,
      totalChapters: 12,
      totalPages: 240,
      currentChapterId: null,
      currentPage: 0,
      scrollOffset: 0,
      progress: 25,
      status: 'in_progress',
      isFavorite: true,
      collectionIds: [],
      fileHash: 'h2',
      totalBytes: 1200,
      originalFileName: '2.epub',
      locationLabel: 'Local',
      lastReadAt: 200,
      importedAt: 150,
    },
  ];

  const found = fuzzySearchWorks(works, 'rnh smbras');
  assert.equal(found.length, 2);

  const groups = groupWorksBySeries(works);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].seriesName, 'Trono de Vidro');
  assert.equal(groups[0].nextChapterLabel, 'Próx. vol/cap. 2');

  const recs = recommendNextWorks(works, 2);
  assert.equal(recs.length, 1);
  assert.equal(recs[0].id, 'w2');
});

test('dictionaryOffline looks up pt/en/es words accurately', () => {
  const pt = lookupOfflineWord('Crepúsculo,');
  assert.equal(pt?.lang, 'pt');
  const en = lookupOfflineWord('ephemeral');
  assert.equal(en?.lang, 'en');
  assert.equal(lookupOfflineWord('palavrainexistente123'), null);
});

test('parsers extract ComicInfo.xml, DOCX core metadata, and FB2 XML cleanly', () => {
  const comic = parseComicInfoXml(
    '<ComicInfo><Title>Cap 5</Title><Series>Solo Leveling</Series><Number>5</Number><Writer>Chugong</Writer><Format>Webtoon</Format><Genre>Action, Fantasy</Genre></ComicInfo>'
  );
  assert.equal(comic.series, 'Solo Leveling');
  assert.equal(comic.seriesNumber, 5);
  assert.equal(comic.author, 'Chugong');
  assert.equal(comic.mangaReadingHint, 'webtoon');

  const docxMeta = parseDocxCoreMetadataXml(
    '<cp:coreProperties><dc:title>Ensaio Gótico</dc:title><dc:creator>Clara M.</dc:creator><dc:subject>Literatura</dc:subject></cp:coreProperties>'
  );
  assert.equal(docxMeta.title, 'Ensaio Gótico');
  assert.equal(docxMeta.author, 'Clara M.');

  const fb2 = parseFb2Xml(
    '<FictionBook><description><title-info><book-title>Contos</book-title><author><first-name>Edgar</first-name><last-name>Poe</last-name></author></title-info></description><body><section><title><p>Corvo</p></title><p>Meia-noite sombria.</p></section></body></FictionBook>',
    'Fallback'
  );
  assert.equal(fb2.meta.title, 'Contos');
  assert.equal(fb2.meta.author, 'Edgar Poe');
  assert.equal(fb2.chapters.length, 1);
  assert.equal(fb2.chapters[0].title, 'Corvo');
});

test('exportNotes exports Markdown/CSV and computes streaks & achievements', () => {
  const now = new Date('2026-12-03T12:00:00Z').getTime();
  const works: Work[] = [
    {
      id: 'w1',
      title: 'Livro Teste',
      author: 'Autor',
      category: 'Livros',
      format: 'epub',
      description: '',
      coverFileId: null,
      totalChapters: 3,
      totalPages: 30,
      currentChapterId: null,
      currentPage: 0,
      scrollOffset: 0,
      progress: 100,
      status: 'completed',
      isFavorite: false,
      collectionIds: [],
      fileHash: 'x',
      totalBytes: 100,
      originalFileName: 'x.epub',
      locationLabel: 'Local',
      lastReadAt: now,
      importedAt: now,
    },
  ];
  const bms: Bookmark[] = [
    {
      id: 'b1',
      workId: 'w1',
      chapterId: 'c1',
      page: 0,
      scrollOffset: 0,
      label: 'Destaque',
      excerpt: 'Trecho',
      color: 'amber',
      createdAt: now,
    },
  ];
  const md = exportBookmarksToMarkdown(bms, works);
  assert.ok(md.includes('## Livro Teste'));
  assert.ok(md.includes('> "Trecho"'));

  const csv = exportBookmarksToCsv(bms, works);
  assert.ok(csv.includes('"Livro Teste","Destaque"'));

  const sessions: ReadingSession[] = [
    { id: 's1', workId: 'w1', dateKey: getLocalDateKey(now), durationSec: 1500, pagesRead: 12, chaptersCompleted: 1, timestamp: now },
    { id: 's2', workId: 'w1', dateKey: getLocalDateKey(now - 86400000), durationSec: 900, pagesRead: 8, chaptersCompleted: 1, timestamp: now - 86400000 },
    { id: 's3', workId: 'w1', dateKey: getLocalDateKey(now - 2 * 86400000), durationSec: 900, pagesRead: 8, chaptersCompleted: 1, timestamp: now - 2 * 86400000 },
  ];
  const summary = computeStreaksAndAchievements(
    sessions,
    works,
    bms,
    { dailyMinutesTarget: 20, weeklyPagesTarget: 50, monthlyChaptersTarget: 10 },
    now
  );
  assert.equal(summary.currentStreakDays, 3);
  assert.equal(summary.todayMinutes, 25);
  assert.ok(summary.unlockedAchievements.some((a) => a.id === 'streak-3'));
});
