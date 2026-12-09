// 日文教室搬過來時拿掉的功能，名稱和文案不能留著（I-01 驗收：設定頁的清除確認還寫著「測驗、手寫、用量、API 金鑰」）。
// 卡片的 D2 檢查舊的儲存前綴和範本 repo 的名字；這裡檢查功能名稱和日文的音節字母（hiragana、katakana）。提到「日文教室」說明來歷的註解照常可以寫。
// （名稱寫成 \u 跳脫：這個檔本身也在 D2 的檢查範圍裡）
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const WORDS = /手寫|API ?金鑰|JLPT|模擬考|\bN[1-5]\b|漢字|五十音|\u5047\u540d|家教|用量紀錄|\b(?:kana|kanji|furigana|romaji|tutor|hiragana|katakana)\b/i;
// 日文的音節字母（U+3040–U+30FF）；日文的中點「・」（U+30FB）中文也會用，不算
const KANA = /[぀-ヺー-ヿ]/;
const ROOTS = ['src', 'scripts', 'tools', 'content', 'docs', '.claude', 'public/manifest.webmanifest', 'index.html', 'README.md', 'CLAUDE.md'];

const walk = (p: string): string[] =>
  statSync(p).isDirectory() ? readdirSync(p).flatMap((n) => walk(join(p, n))) : /\.(tsx?|m?js|json|md|css|html|webmanifest)$/.test(p) ? [p] : [];

describe('沒有日文教室專屬功能的殘留', () => {
  it('程式、內容、文件裡沒有拿掉的功能名稱，也沒有日文的音節字母', () => {
    const hits: string[] = [];
    for (const f of ROOTS.flatMap(walk)) {
      readFileSync(f, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          const m = WORDS.exec(line) ?? KANA.exec(line);
          if (m) hits.push(`${f}:${i + 1}「${m[0]}」 ${line.trim().slice(0, 60)}`);
        });
    }
    expect(hits, '這些地方還留著日文教室的功能名稱或日文字：改成法文教室的說法，或整段拿掉').toEqual([]);
  });
});
