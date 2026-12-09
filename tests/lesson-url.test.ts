// 課文的網址：課號只有一種寫法、段落編碼壞掉不出錯（照日文教室的同名測試移植）
import { describe, expect, it } from 'vitest';
import { LESSON_META, lessonIdOf, lessonMetaById, loadLesson } from '../src/data/content';
import { sectionFromHash } from '../src/lib/jump';

describe('課文的網址', () => {
  it('課號只認得一般寫法的正整數（同一課只有一種網址）', async () => {
    expect(lessonIdOf('1')).toBe(1);
    expect(lessonIdOf('56')).toBe(56);
    for (const s of ['01', '1.0', '1e1', '0x10', '0', '-1', '+1', ' 1', '1 ', '', 'abc', undefined]) expect(lessonIdOf(s), String(s)).toBeUndefined();
    // 不認得的課號：當成沒有這一課（頁面顯示「找不到這一課」）
    expect(lessonMetaById(lessonIdOf('01'))).toBeUndefined();
    expect(lessonMetaById(lessonIdOf('1'))?.id).toBe(1);
  });

  it('每一課都載入得到，內容和摘要一致；沒有的課是 undefined', async () => {
    for (const meta of LESSON_META) {
      const l = await loadLesson(meta.id);
      expect(l?.id).toBe(meta.id);
      expect(l?.title).toBe(meta.title);
      expect(l?.sections.length).toBeGreaterThan(0);
    }
    expect(await loadLesson(999)).toBeUndefined();
  });

  it('網址帶的段落：% 編碼壞掉的照原樣用，不會讓整頁出錯', () => {
    expect(sectionFromHash('#practice')).toBe('practice');
    expect(sectionFromHash('#beats%20x')).toBe('beats x');
    expect(sectionFromHash('')).toBe('');
    // 分享時網址被截斷
    expect(sectionFromHash('#%E0%A4%A')).toBe('%E0%A4%A');
    expect(sectionFromHash('#%')).toBe('%');
  });
});
