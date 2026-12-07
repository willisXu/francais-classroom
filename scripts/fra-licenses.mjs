/**
 * 補齊網站附的第三方授權（Vite 外掛）。
 *
 * Vite 會把打包進網站的套件授權全文輸出成 dist/THIRD-PARTY-LICENSES.md，但只抓得到套件裡附的授權檔。
 * 套件沒附授權檔時清單裡只有標題；MIT 這類授權要求散布時附上全文，所以建置完把全文補進去（MISSING_LICENSES）。
 * 補完還有只有標題的套件就讓建置失敗，不會默默少附授權。現在打包的套件（React、React Router）都有附，清單是空的。
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** 套件名稱 → 授權全文（來源寫進 THIRD_PARTY_NOTICES.md） */
export const MISSING_LICENSES = {};

/** 在授權清單裡，只有標題、沒有全文的套件下面補上全文（已經有全文的不動） */
export function addMissingLicenses(markdown, texts = MISSING_LICENSES) {
  let out = markdown;
  for (const [name, text] of Object.entries(texts)) {
    const heading = new RegExp(`^## ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} - [^\n]*\n`, 'm');
    const m = heading.exec(out);
    if (!m) continue;
    const after = out.slice(m.index + m[0].length);
    // 標題後面（空行之後）直接是下一個標題或檔案結尾：沒有全文
    if (!/^\s*(## |$)/.test(after)) continue;
    out = `${out.slice(0, m.index + m[0].length)}\n${text}\n${after}`;
  }
  return out;
}

/** 只有標題、沒有全文的套件（補完之後還有就是漏了） */
export function licensesWithoutText(markdown) {
  return markdown
    .split(/^## /m)
    .slice(1)
    .filter((part) => !part.slice(part.indexOf('\n') + 1).trim() || !part.includes('\n'))
    .map((part) => part.split('\n')[0].trim());
}

export function fraLicenses() {
  return {
    name: 'fra-licenses',
    apply: 'build',
    // Vite 在 generateBundle 才產生授權清單：等檔案都寫好了再補
    writeBundle(options) {
      const file = options.dir ? join(options.dir, 'THIRD-PARTY-LICENSES.md') : '';
      if (!file || !existsSync(file)) return;
      const md = readFileSync(file, 'utf8');
      const patched = addMissingLicenses(md);
      if (patched !== md) writeFileSync(file, patched);
      const missing = licensesWithoutText(patched);
      if (missing.length)
        this.error(`這些套件沒有附授權全文：${missing.join('、')}。在 scripts/fra-licenses.mjs 的 MISSING_LICENSES 補上全文，來源寫進 THIRD_PARTY_NOTICES.md`);
    },
  };
}
