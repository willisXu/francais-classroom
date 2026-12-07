// 搬過來時拿掉的功能，名稱和文案不能留著。
// 1. 日文教室的功能名稱與音節字母（I-01 驗收：設定頁的清除確認還寫著「測驗、手寫、用量、API 金鑰」）。提到「日文教室」說明來歷的註解照常可以寫。
// 2. 範本（2228dae）的殘留：舊的儲存前綴、範本 repo 的名字、英文和中文的語言名稱（F-01）。
//    程式、內容、設定、對外的頁面一律不能出現；給人看的文件（README、CLAUDE.md、docs/*.md）可以寫「那個教室」的名稱
//    說明同源與埠號，但不能有舊前綴、範本 repo 名字或範本語言的文案；docs/corrections.md 的 1～19 條是繼承的歷史紀錄，不檢查。
// 兩組都只檢查 git 追蹤的檔（git ls-files）：沒進 git 的本機檔（Claude Code 的 .claude/settings.local.json、.claude/worktrees/）
// 不會推送，也不是這個 repo 的內容（F-01 第一次審查：掃磁碟時，Willis 的工作副本會誤報）。
// （名稱寫成 \u 跳脫與字元組：這個檔本身也在 D2 的檢查範圍裡）
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const WORDS = /手寫|API ?金鑰|JLPT|模擬考|\bN[1-5]\b|漢字|五十音|\u5047\u540d|家教|用量紀錄|\b(?:kana|kanji|furigana|romaji|tutor|hiragana|katakana)\b/i;
// 日文的音節字母（U+3040–U+30FF）；日文的中點「・」（U+30FB）中文也會用，不算
const KANA = /[぀-ヺー-ヿ]/;
const ROOTS = ['src', 'scripts', 'tools', 'content', 'docs', '.claude', 'public/manifest.webmanifest', 'index.html', 'README.md', 'CLAUDE.md'];

/** 範本的殘留（和任務卡的 D2 檢查同一組字）：舊前綴 + 「.」或「-」、範本 repo 的名字、英文的語言名稱、中文的國名 */
export const TEMPLATE_RESIDUE = /(^|[^A-Za-z])it[a][.-]|ital[i]ano|[Ii]tal[i]an|\u7fa9\u5927\u5229/;
/** 文件可以寫範本教室的名稱（說明同源、埠號），其他照樣不行 */
const DOC_RESIDUE = /(^|[^A-Za-z])it[a][.-]|ital[i]ano|[Ii]tal[i]an|\u7fa9\u5927\u5229(?!\u6587(?:\u81ea\u5b78)?\u6559\u5ba4)/;
/** 一律不能有範本殘留的地方：程式、測試（fixtures 除外）、工具、內容、設定、對外的頁面 */
const STRICT = ['src', 'scripts', 'tools', 'tests', 'content', 'public', '.claude', '.github', 'index.html', 'package.json', 'REVIEW.md', 'docs/features'];
/** 給人看的文件 */
const DOCS = ['README.md', 'CLAUDE.md', 'THIRD_PARTY_NOTICES.md', 'docs'];
/** 不檢查：繼承的歷史紀錄、故意寫錯的 fixture */
const EXEMPT = new Set(['docs/corrections.md']);

/** 要檢查的文字檔 */
const TEXT_FILE = /\.(tsx?|m?js|mts|json|md|css|html|webmanifest|svg|yml|command|bat|txt)$/;

/** 跑 git 的環境：拿掉外面的 GIT_ 環境變數（在 git hook 裡跑測試時，GIT_DIR、GIT_INDEX_FILE 會指到別的地方） */
const gitEnv = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

/**
 * roots 底下要檢查的檔（相對 cwd 的路徑）：只看 git 追蹤的檔（git ls-files），讀的是工作區裡現在的內容。
 * 沒進 git 的本機檔不檢查；tests/fixtures 是故意寫錯的反例，不檢查；git 裡有、工作區刪掉的檔跳過。
 */
function listFiles(roots: string[], cwd = '.'): string[] {
  let out: string;
  try {
    out = execFileSync('git', ['ls-files', '-z', '--', ...roots], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });
  } catch (e) {
    throw new Error(`殘留檢查只看 git 追蹤的檔，要在 git 的複本裡跑（git ls-files 失敗：${e instanceof Error ? e.message.split('\n')[0] : String(e)}）`);
  }
  return out.split('\0').filter((f) => f && !f.startsWith('tests/fixtures/') && TEXT_FILE.test(f) && existsSync(join(cwd, f)));
}

/** 一份文字裡符合 pattern 的行：[行號, 找到的字] */
function hitsIn(text: string, pattern: RegExp): [number, string][] {
  return text.split('\n').flatMap((line, i) => {
    const m = pattern.exec(line);
    return m ? [[i + 1, m[0]] as [number, string]] : [];
  });
}

/** 日文教室的功能名稱或日文字：每一處「檔:行「字」 那一行的開頭」 */
function japaneseHits(files: string[], cwd = '.'): string[] {
  const hits: string[] = [];
  for (const f of files)
    readFileSync(join(cwd, f), 'utf8')
      .split('\n')
      .forEach((line, i) => {
        const m = WORDS.exec(line) ?? KANA.exec(line);
        if (m) hits.push(`${f}:${i + 1}「${m[0]}」 ${line.trim().slice(0, 60)}`);
      });
  return hits;
}

/** 範本的殘留：每一處「檔:行「字」」 */
function residueHits(files: string[], pattern: RegExp, cwd = '.'): string[] {
  return files.flatMap((f) => hitsIn(readFileSync(join(cwd, f), 'utf8'), pattern).map(([n, m]) => `${f}:${n}「${m.trim()}」`));
}

describe('沒有日文教室專屬功能的殘留', () => {
  it('程式、內容、文件裡沒有拿掉的功能名稱，也沒有日文的音節字母', () => {
    const files = listFiles(ROOTS);
    expect(files, '要檢查的檔是空的：git ls-files 沒列出東西').toContain('src/App.tsx');
    expect(japaneseHits(files), '這些地方還留著日文教室的功能名稱或日文字：改成法文教室的說法，或整段拿掉').toEqual([]);
  });
});

describe('沒有範本（2228dae）的殘留', () => {
  it('這個檢查本身抓得到範本原樣搬過來的寫法（tests/fixtures/residue/template-lines.txt 標「← 要報錯」的每一行），正常的字不報', () => {
    const text = readFileSync('tests/fixtures/residue/template-lines.txt', 'utf8');
    const want = text.split('\n').flatMap((line, i) => (line.includes('← 要報錯') ? [i + 1] : []));
    expect(want.length).toBeGreaterThan(5);
    expect(hitsIn(text, TEMPLATE_RESIDUE).map(([n]) => n)).toEqual(want);
    // 文件裡只寫教室名稱的那兩行不報（說明同源、埠號時會寫到），其他照樣報
    const nameOnly = (n: number) => /\u7fa9\u5927\u5229\u6587(?:\u81ea\u5b78)?\u6559\u5ba4/.test(text.split('\n')[n - 1]);
    expect(want.filter(nameOnly)).toHaveLength(2);
    expect(hitsIn(text, DOC_RESIDUE).map(([n]) => n)).toEqual(want.filter((n) => !nameOnly(n)));
  });

  it('程式、測試、工具、內容、設定、對外的頁面裡一個都沒有', () => {
    const files = listFiles(STRICT);
    expect(files, '要檢查的檔是空的：git ls-files 沒列出東西').toEqual(expect.arrayContaining(['src/App.tsx', 'tests/residue.test.ts', '.claude/settings.json']));
    expect(residueHits(files, TEMPLATE_RESIDUE), '這些地方還留著範本的名字或舊前綴：改成 fra／法文，或整段拿掉').toEqual([]);
  });

  it('給人看的文件只寫教室的名稱（說明同源、埠號），沒有舊前綴、範本 repo 名字或範本語言的文案', () => {
    const files = listFiles(DOCS);
    expect(files, '要檢查的檔是空的：git ls-files 沒列出東西').toEqual(expect.arrayContaining(['README.md', 'docs/feature-map.md']));
    expect(residueHits(files.filter((f) => !EXEMPT.has(f)), DOC_RESIDUE)).toEqual([]);
  });
});

describe('只檢查 git 追蹤的檔（沒進 git 的本機檔不算）', () => {
  // F-01 第一次審查（dc8c86d）：Willis 的工作副本有 Claude Code 的 .claude/settings.local.json（寫著範本 repo 的路徑）、
  // .claude/worktrees/（別的分支的整份檔案）。這些沒進 git、不會推送，殘留檢查卻掃到而誤報，npm test／verify 就失敗。
  // 名字照樣拆開寫：這個檔本身也在殘留檢查與 D2 的範圍裡
  const REPO = ['ital', 'iano'].join('') + '-classroom';
  const OLD = 'it' + 'a.';
  const JP = '\u6f22\u5b57';
  /** 暫存 git repo 裡的 git */
  const gitIn = (dir: string, ...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: gitEnv() });

  it('沒進 git 的 .claude/settings.local.json、.claude/worktrees/ 寫了範本的名字、舊前綴、日文教室的功能名稱不報；同樣的字放進 git 追蹤的檔就報', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fra-residue-'));
    const put = (p: string, text: string) => {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), text);
    };
    try {
      gitIn(dir, 'init', '-q');
      put('src/ok.ts', 'export const ok = 1;\n');
      put('.claude/settings.json', '{}\n');
      gitIn(dir, 'add', '--', 'src/ok.ts', '.claude/settings.json');
      // 沒進 git 的本機檔
      put('.claude/settings.local.json', `{ "permissions": { "allow": ["Read(//Users/me/GitHub/${REPO}/**)"] } }\n`);
      put('.claude/worktrees/old/src/state.ts', `createStore('${OLD}settings'); // ${JP}\n`);
      expect(residueHits(listFiles(STRICT, dir), TEMPLATE_RESIDUE, dir)).toEqual([]);
      expect(japaneseHits(listFiles(ROOTS, dir), dir)).toEqual([]);
      // 同樣的字放進 git 追蹤的檔：要報
      put('.claude/agents/note.md', `${REPO}\n${JP}\n`);
      gitIn(dir, 'add', '--', '.claude/agents/note.md');
      expect(residueHits(listFiles(STRICT, dir), TEMPLATE_RESIDUE, dir)).toEqual([`.claude/agents/note.md:1「${REPO.split('-')[0]}」`]);
      expect(japaneseHits(listFiles(ROOTS, dir), dir).map((h) => h.split(' ')[0])).toEqual([`.claude/agents/note.md:2「${JP}」`]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
