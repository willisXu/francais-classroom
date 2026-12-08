// content/ 的課文與單字：網站讀得到、對得起來。格式、新詞等內容檢查在 tools/check-fr.mjs（tests/check-fr.test.ts）
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { DECKS, LESSON_META, isCardId, loadLesson, vocabById } from '../src/data/content';
import { readLessonMetas } from '../scripts/fra-content.mjs';
import { BLOCK_TYPES, validateLesson, validateVocab } from '../tools/content-schema.mjs';

const lessonFiles = readdirSync('content/lessons').filter((f) => f.endsWith('.json'));
const vocabFiles = readdirSync('content/vocab').filter((f) => f.endsWith('.json'));

describe('課文', () => {
  it('檔名是三位數課次，和 meta.id 一致；課次不重複', () => {
    for (const f of lessonFiles) {
      expect(f).toMatch(/^\d{3}\.json$/);
      expect(JSON.parse(readFileSync(`content/lessons/${f}`, 'utf8')).meta.id).toBe(Number(f.slice(0, 3)));
    }
    const ids = LESSON_META.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(readLessonMetas().map((m) => m.meta.id)).toEqual(ids);
  });

  it('每一課都載得到，區塊種類都認得；課文的單字區塊對到的卡片都在', async () => {
    const known = new Set(BLOCK_TYPES);
    for (const meta of LESSON_META) {
      const lesson = await loadLesson(meta.id);
      expect(lesson, `第 ${meta.id} 課載不到`).toBeTruthy();
      for (const sec of lesson!.sections) {
        for (const b of sec.blocks) {
          expect(known.has(b.type), `第 ${meta.id} 課有不認得的區塊 ${b.type}`).toBe(true);
          if (b.type === 'vocab') for (const w of b.items) if (w.id) expect(vocabById(w.id), `第 ${meta.id} 課的 ${w.id} 沒有單字卡`).toBeTruthy();
        }
      }
      for (const id of meta.words) expect(isCardId(id), `第 ${meta.id} 課的 words 有不存在的卡 ${id}`).toBe(true);
    }
  });

  it('載入器照原樣帶出 F-02 的欄位：課文句子的 marks；單字卡不規則的 plural（規則的由 pluralOf 推導）', async () => {
    const lesson = await loadLesson(1);
    const items = lesson!.sections.flatMap((s) => s.blocks).flatMap((b) => (b.type === 'examples' ? b.items : []));
    expect(items.some((e) => e.marks === "Bonjour, monsieu{r}. Je m'appelle Willis.")).toBe(true);
    expect(vocabById('a1-0007')).toMatchObject({ lemma: 'madame', gender: 'f', plural: 'mesdames' });
    for (const d of DECKS) for (const it of d.items) if (it.pos === 'noun') expect(['m', 'f'], it.id).toContain(it.gender);
  });

  it('沒有這一課時回傳 undefined', async () => {
    expect(await loadLesson(999)).toBeUndefined();
  });

  it('每一課的格式都對（和 tools/check-fr.mjs 同一份檢查）', () => {
    for (const f of lessonFiles) expect(validateLesson(JSON.parse(readFileSync(`content/lessons/${f}`, 'utf8'))), f).toEqual([]);
  });

  it('範例課（content/samples/）不進課程列表，範例單字不進單字卡', () => {
    expect(LESSON_META.some((l) => l.id === 0)).toBe(false);
    for (const d of DECKS) for (const it of d.items) expect(it.id).not.toMatch(/^sample-/);
    expect(validateLesson(JSON.parse(readFileSync('content/samples/000-sample.json', 'utf8')))).toEqual([]);
    expect(validateVocab(JSON.parse(readFileSync('content/samples/000-vocab.json', 'utf8')))).toEqual([]);
  });
});

describe('單字', () => {
  it('卡片 id 全部唯一、格式是 a1-0001 這種；每個檔都有 items', () => {
    const ids: string[] = [];
    for (const f of vocabFiles) {
      const items = JSON.parse(readFileSync(`content/vocab/${f}`, 'utf8')).items as { id: string }[];
      expect(Array.isArray(items)).toBe(true);
      ids.push(...items.map((it) => it.id));
    }
    for (const id of ids) expect(id).toMatch(/^(a1|a2|b1)-\d{4}$/);
    for (const f of vocabFiles) expect(validateVocab(JSON.parse(readFileSync(`content/vocab/${f}`, 'utf8'))), f).toEqual([]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(DECKS.reduce((n, d) => n + d.count, 0)).toBe(ids.length);
  });

  it('法文的重音符號用組合好的字（NFC），不是分開的附加符號', () => {
    for (const f of [...lessonFiles.map((x) => `content/lessons/${x}`), ...vocabFiles.map((x) => `content/vocab/${x}`), 'content/samples/000-sample.json', 'content/samples/000-vocab.json']) {
      const text = readFileSync(f, 'utf8');
      expect(text, `${f} 有分開的重音符號`).toBe(text.normalize('NFC'));
    }
  });
});

describe('F-02 第一輪審查：範例與第 1 課照格式說明寫', () => {
  /** 一課裡所有的字串（marks 以外：念法標記本來就有 ‿、{ }），附上 JSON 路徑 */
  function strings(v: unknown, path = ''): [string, string][] {
    if (typeof v === 'string') return [[path, v]];
    if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
    if (v && typeof v === 'object') return Object.entries(v).flatMap(([k, x]) => (k === 'marks' ? [] : strings(x, path ? `${path}.${k}` : k)));
    return [];
  }

  it('說明不提畫面看不到的念法標記（‿、{ }）：改說「monsieur 的 r 不念」「vous appelez 要連音」', () => {
    const files = [...lessonFiles.map((f) => `content/lessons/${f}`), 'content/samples/000-sample.json'];
    const found = files.flatMap((f) =>
      strings(JSON.parse(readFileSync(f, 'utf8')))
        .filter(([, t]) => /‿|(?<!\{)\{[^{}]*\}(?!\})/.test(t))
        .map(([p, t]) => `${f} ${p}：${t}`),
    );
    expect(found).toEqual([]);
  });

  it('fem 寫在陽性卡上（一張卡）：範例的 serveur／serveuse、ami／amie 各只有一張卡', () => {
    const items = JSON.parse(readFileSync('content/samples/000-vocab.json', 'utf8')).items as { lemma: string; fem?: string }[];
    expect(items.find((c) => c.lemma === 'serveur')?.fem).toBe('serveuse');
    expect(items.find((c) => c.lemma === 'ami')?.fem).toBe('amie');
    expect(items.filter((c) => c.lemma === 'serveuse' || c.lemma === 'amie').map((c) => c.lemma)).toEqual([]);
  });
});
