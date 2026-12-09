// 樣式跟著程式走：app.css 的每個 class 都有程式在用、tokens.css 的變數都有人用、沒有日文專屬的樣式。
// I-01 驗收時 app.css 的 610 個 class 有 409 個沒人用（照搬日文教室的五十音、手寫、AI 家教樣式）：拿掉功能時樣式要跟著拿掉。
// 程式用到的 class：className="…"、className={…} 裡的字、cls／base 欄位的字串、classList、querySelector；
// 動態的 class（className={`tone-${x}`}）照前綴算。真的只由別處加上的 class 寫進 EXTERNAL 並說明原因。
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const EXTERNAL: Record<string, string> = {};

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|html)$/.test(n) ? [p] : [];
  });

function usedClasses() {
  const names = new Set<string>();
  const prefixes = new Set<string>();
  for (const f of [...walk('src'), 'index.html']) {
    const src = readFileSync(f, 'utf8');
    // className="a b"、class="a b"（index.html）
    for (const m of src.matchAll(/class(?:Name)?="([^"]*)"/g)) for (const t of m[1].matchAll(/[A-Za-z_][\w-]*/g)) names.add(t[0]);
    // className={…}：只算字串裡的字（變數名稱不是 class）：'is-done'、`card ${x}` 的 card；`tone-${x}` 算前綴
    for (const m of src.matchAll(/class(?:Name)?=\{/g)) {
      let depth = 1;
      let i = m.index + m[0].length;
      for (; i < src.length && depth; i++) depth += src[i] === '{' ? 1 : src[i] === '}' ? -1 : 0;
      const expr = src.slice(m.index + m[0].length, i - 1);
      const quoted = [...expr.matchAll(/'([^'\n]*)'|"([^"\n]*)"/g)].map((q) => q[1] ?? q[2] ?? '');
      const templates = [...expr.matchAll(/`([^`]*)`/g)].map((q) => q[1].replace(/\$\{[^}]*\}/g, ' '));
      for (const text of [...quoted, ...templates]) for (const t of text.matchAll(/[A-Za-z_][\w-]*/g)) names.add(t[0]);
      for (const t of expr.matchAll(/([A-Za-z_][\w-]*-)\$\{/g)) prefixes.add(t[1]);
    }
    for (const m of src.matchAll(/\b(?:cls|className|base)\s*[:=]\s*['"`]([^'"`]*)['"`]/g)) for (const t of m[1].matchAll(/[A-Za-z_][\w-]*/g)) names.add(t[0]);
    for (const m of src.matchAll(/classList\.(?:add|remove|toggle)\(\s*['"]([^'"]+)['"]/g)) names.add(m[1]);
    for (const m of src.matchAll(/querySelector(?:All)?(?:<[^>]*>)?\(\s*['"`]([^'"`]+)['"`]/g)) for (const t of m[1].matchAll(/\.([A-Za-z_][\w-]*)/g)) names.add(t[1]);
  }
  return { names, prefixes };
}

/** CSS 裡的 class（註解、url(…) 裡的字不算）和它在第幾行 */
function cssClasses(file: string): { name: string; line: number }[] {
  const css = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/url\([^)]*\)/g, (m) => m.replace(/[^\n]/g, ' '));
  const seen = new Map<string, number>();
  for (const m of css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) if (!seen.has(m[1])) seen.set(m[1], css.slice(0, m.index).split('\n').length);
  return [...seen].map(([name, line]) => ({ name, line }));
}

describe('樣式跟著程式走', () => {
  it('app.css 的每個 class 都有程式在用', () => {
    const { names, prefixes } = usedClasses();
    const unused = cssClasses('src/styles/app.css').filter(
      ({ name }) => !names.has(name) && !(name in EXTERNAL) && ![...prefixes].some((p) => name.startsWith(p)),
    );
    expect(
      unused.map(({ name, line }) => `.${name}（app.css:${line}）`),
      '這些 class 沒有程式在用：拿掉功能時樣式跟著拿掉；真的由別處加上的寫進這個測試的 EXTERNAL 並說明',
    ).toEqual([]);
  });

  it('EXTERNAL 裡的 class 還在 app.css 裡（不再用了就從清單拿掉）', () => {
    const live = new Set(cssClasses('src/styles/app.css').map((c) => c.name));
    expect(Object.keys(EXTERNAL).filter((c) => !live.has(c))).toEqual([]);
  });

  it('tokens.css 定義的變數都有人用', () => {
    const tokens = readFileSync('src/styles/tokens.css', 'utf8');
    // 用到的地方：app.css、tokens.css 自己（深色模式沿用別的變數）、程式裡的 style、index.html
    const all = [...walk('src'), 'index.html', 'src/styles/app.css', 'src/styles/tokens.css'].map((f) => readFileSync(f, 'utf8')).join('\n');
    const defined = [...new Set([...tokens.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]))];
    expect(defined.filter((d) => !all.includes(`var(${d}`))).toEqual([]);
  });

  it('沒有日文專屬的樣式：ruby 標音、:lang(ja)、日文字型', () => {
    const css = readFileSync('src/styles/app.css', 'utf8') + readFileSync('src/styles/tokens.css', 'utf8');
    expect(css).not.toMatch(/\bruby\b|(^|[\s,>+~])rt\b|:lang\(ja\)|Hiragino|Noto Sans JP|Yu Gothic|Meiryo|Klee|Kosugi/);
  });
});
