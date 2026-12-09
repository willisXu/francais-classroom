// 課多了測試照樣全過（F-05，tools/scale-check.mjs）：補出來的假課本身要過內容檢查（id 不撞、lemmas 與 new-word 照過、
// 課次對得上），之後才能拿它檢查「測試沒有寫死課數、卡數」。整個檢查（匯出 HEAD、跑全部測試）在 node tools/scale-check.mjs。
import { afterEach, describe, expect, it } from 'vitest';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addFakeLessons } from '../tools/scale-check.mjs';
import { checkContent, loadContent, readLock } from '../tools/check-fr.mjs';

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

/** content/ 的複本（只複製 content，tools 照樣用這裡的） */
function copyContent(): string {
  const dir = mkdtempSync(join(tmpdir(), 'fra-scale-test-'));
  dirs.push(dir);
  cpSync('content', join(dir, 'content'), { recursive: true });
  return dir;
}
const read = (dir: string, sub: string) =>
  readdirSync(join(dir, sub))
    .filter((f) => /^\d{3}\.json$/.test(f))
    .sort()
    .map((f) => ({ file: f, doc: JSON.parse(readFileSync(join(dir, sub, f), 'utf8')) }));

describe('scale-check 補出來的假課', () => {
  it('補到第 6 課：課次、卡片 id 接著編不重複、課文裡的卡片 id 換成新的；內容檢查（含 new-word、locked-id、lesson-mismatch）照過', () => {
    const dir = copyContent();
    const before = read(dir, 'content/lessons').length;
    const r = addFakeLessons(dir, 6);
    const lessons = read(dir, 'content/lessons');
    expect(lessons.map((l) => l.doc.meta.id)).toEqual(Array.from({ length: Math.max(6, before) }, (_, i) => i + 1));
    expect(r.added).toBe(Math.max(0, 6 - before));
    const vocab = read(dir, 'content/vocab').flatMap((v) => v.doc.items.map((it: { id: string; lesson: number }) => ({ ...it, file: v.file })));
    expect(vocab).toHaveLength(r.total);
    expect(new Set(vocab.map((it) => it.id)).size).toBe(vocab.length);
    for (const it of vocab) expect(it.lesson, it.id).toBe(Number(it.file.slice(0, 3)));
    for (const l of lessons.slice(1)) {
      const own = new Set(vocab.filter((it) => it.lesson === l.doc.meta.id).map((it) => it.id));
      expect(l.doc.meta.words.every((id: string) => own.has(id)), `第 ${l.doc.meta.id} 課的 meta.words`).toBe(true);
    }
    expect(checkContent(loadContent(dir), { lock: readLock() })).toEqual([]);
  });

  it('已經有的課不蓋掉（之後內容卡加的真課照樣留著）', () => {
    const dir = copyContent();
    const first = readFileSync(join(dir, 'content/lessons/001.json'), 'utf8');
    addFakeLessons(dir, 3);
    const second = readFileSync(join(dir, 'content/lessons/002.json'), 'utf8');
    expect(addFakeLessons(dir, 3)).toMatchObject({ added: 0, cards: 0 });
    expect(readFileSync(join(dir, 'content/lessons/001.json'), 'utf8')).toBe(first);
    expect(readFileSync(join(dir, 'content/lessons/002.json'), 'utf8')).toBe(second);
  });
});
