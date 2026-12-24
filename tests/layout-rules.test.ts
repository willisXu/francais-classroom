import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/*
 * 幾條只能用 CSS 修的版面問題：實際效果要在瀏覽器裡看（第五次審查的量測），這裡擋住規則被改掉或刪掉。
 */

/** app.css 的每一條規則：{ media（外層的 @media 條件，沒有就是空字串）, selector, body } */
function rules(css: string) {
  const out: { media: string; selector: string; body: string }[] = [];
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (text: string, media: string) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf('{', i);
      if (open < 0) break;
      const head = text.slice(i, open).trim();
      // 找對應的 }
      let depth = 1;
      let j = open + 1;
      for (; j < text.length && depth; j++) depth += text[j] === '{' ? 1 : text[j] === '}' ? -1 : 0;
      const body = text.slice(open + 1, j - 1);
      if (head.startsWith('@media')) walk(body, head.slice(6).trim());
      else out.push({ media, selector: head, body });
      i = j;
    }
  };
  walk(clean, '');
  return out;
}

describe('版面規則', () => {
  const all = rules(readFileSync('src/styles/app.css', 'utf8'));
  const find = (sel: RegExp, decl: RegExp) => all.filter((r) => sel.test(r.selector) && decl.test(r.body));

  it('觸控螢幕：清單裡的連結高、寬都至少 44（兩個字的連結只有約 33 寬，範本的 A-0035 Mac 稽核抓到）', () => {
    const hit = find(/\.link-list a/, /min-width:\s*44px/).filter((r) => /pointer:\s*coarse/.test(r.media));
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].body).toMatch(/min-height:\s*44px/);
  });

  it('iPhone 的狀態列後面有底色：往下捲時內文不會從時間、電池後面透出來（App、加到主畫面）', () => {
    const cover = find(/^body::before$/, /height:\s*env\(safe-area-inset-top, 0px\)/);
    expect(cover).toHaveLength(1);
    expect(cover[0].body).toMatch(/position:\s*fixed/);
    expect(cover[0].body).toMatch(/background:\s*var\(--paper\)/);
  });

  it('手機底部選單的欄數和項目數一樣（範本是 5 欄，這裡 4 項，右邊會空一格）', () => {
    const items = /const PRIMARY[^=]*=\s*\[([\s\S]*?)\n\];/.exec(readFileSync('src/components/Layout.tsx', 'utf8'))?.[1].match(/\bto:/g)?.length;
    expect(items).toBeGreaterThan(0);
    expect(find(/^\.bottombar$/, new RegExp(`repeat\\(${items},`))).toHaveLength(1);
  });

  it('觸控螢幕：聽寫的重音按鈕（é à ç…、大寫）高、寬都至少 44；平常也至少 40（F-04）', () => {
    const hit = find(/(^|,\s*)\.accent-key(\s*,|$)/, /min-width:\s*44px/).filter((r) => /pointer:\s*coarse/.test(r.media));
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].body).toMatch(/min-height:\s*44px/);
    const base = find(/^\.accent-key$/, /min-width:\s*40px/);
    expect(base).toHaveLength(1);
    expect(base[0].body).toMatch(/min-height:\s*40px/);
  });

  it("觸控螢幕：練習題與冠詞練習的選項（l'、d'、un 這種一兩個字母的）高、寬都至少 44（F-05）", () => {
    const hit = find(/(^|,\s*)\.dq-opt(\s*,|$)/, /min-width:\s*44px/).filter((r) => /pointer:\s*coarse/.test(r.media));
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].body).toMatch(/min-height:\s*44px/);
    expect(readFileSync('src/pages/Articles.tsx', 'utf8')).toContain('className={`dq-opt');
  });

  it('觸控螢幕：發音表、錯題本「聽錯的音」的例字鍵（.snd-ex 裡的 .say-inline）本體高、寬都至少 44；::after 不往外加大，不蓋到上下一列（F-04 第一輪審查：tu 約 31×47）', () => {
    const hit = find(/(^|,\s*)\.snd-ex \.say-inline(\s*,|$)/, /min-width:\s*44px/).filter((r) => /pointer:\s*coarse/.test(r.media));
    expect(hit.length).toBeGreaterThan(0);
    expect(hit[0].body).toMatch(/min-height:\s*44px/);
    const after = find(/(^|,\s*)\.snd-ex \.say-inline::after(\s*,|$)/, /content:\s*none/).filter((r) => /pointer:\s*coarse/.test(r.media));
    expect(after).toHaveLength(1);
    // 例字鍵都放在 .snd-ex 清單裡（發音表的 Example、對比練習的結果、錯題本的聽錯的音）
    for (const f of ['src/pages/Sounds.tsx', 'src/pages/Mistakes.tsx']) expect(readFileSync(f, 'utf8'), f).toContain('<ul className="snd-ex">');
  });

  it('頁面還在載入（「載入中…」）時不顯示頁尾：內容出來時頁尾才不會被推走（版面位移）', () => {
    expect(find(/:has\([^)]*\.loading\)[^,]*\.site-foot/, /display:\s*none/)).toHaveLength(1);
  });

  it('手機上評分按鈕固定在下面；很矮的畫面（橫拿、放大 200% 以上）不固定，才不會蓋住翻出來的意思', () => {
    const sticky = find(/^\.flash-actions$/, /position:\s*sticky/);
    expect(sticky.map((r) => r.media)).toEqual(['(max-width: 720px)']);
    const short = find(/^\.flash-actions$/, /position:\s*static/);
    expect(short).toHaveLength(1);
    expect(short[0].media).toMatch(/^\(max-width: 720px\) and \(max-height: \d+px\)$/);
    // 這時底部留給按鈕的捲動空間也要拿掉（只留底部選單的）
    expect(all.some((r) => r.media === short[0].media && /html:has\(\.flash-actions\)/.test(r.selector) && /scroll-padding-bottom/.test(r.body))).toBe(true);
  });

});
