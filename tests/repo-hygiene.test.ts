// repo 衛生：node_modules 不能進 git（資料夾、符號連結都不行）。
// I-04 的 7cf672a 曾把暫存複本裡指向 /tmp 的 node_modules 連結收進 commit：.gitignore 寫 node_modules/（有斜線）只擋資料夾、擋不住連結。
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('repo 衛生', () => {
  it('git 裡沒有 node_modules（資料夾或連結）', () => {
    const tracked = execFileSync('git', ['ls-files', '--', 'node_modules', 'node_modules/**'], { encoding: 'utf8' }).trim();
    expect(tracked, `git 裡有 node_modules：${tracked}`).toBe('');
  });
  it('.gitignore 用 node_modules（不加斜線）：資料夾和連結都擋得住', () => {
    const lines = readFileSync('.gitignore', 'utf8').split('\n').map((l) => l.trim());
    expect(lines).toContain('node_modules');
    expect(lines).not.toContain('node_modules/');
  });
});
