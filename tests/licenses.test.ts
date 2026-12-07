import { describe, expect, it } from 'vitest';
import { addMissingLicenses, licensesWithoutText, MISSING_LICENSES } from '../scripts/fra-licenses.mjs';

// 套件沒附授權檔時要補的全文（測試用的假套件）
const TEXTS = { 'no-license-file': 'MIT License\n\nCopyright (c) 2023 Example Author\n\nPermission is hereby granted…' };

describe('網站附的第三方授權', () => {
  const md = [
    '# Licenses',
    '',
    '## react - 19.3.0 (MIT)',
    '',
    'MIT License',
    '',
    'Copyright (c) Meta Platforms, Inc. and affiliates.',
    '',
    '## no-license-file - 1.1.1 (MIT)',
    '',
    '## svg-path-properties - 2.1.0 (ISC)',
    '',
    'ISC text',
    '',
  ].join('\n');

  it('套件沒附授權檔、清單裡只有標題的，補上全文；其他的不動', () => {
    const out = addMissingLicenses(md, TEXTS);
    expect(out).toContain(`## no-license-file - 1.1.1 (MIT)\n\n${TEXTS['no-license-file']}\n\n## svg-path-properties`);
    expect(out.replace(`\n${TEXTS['no-license-file']}\n`, '')).toBe(md);
    // 再跑一次不會重複加；已經有全文的不動
    expect(addMissingLicenses(out, TEXTS)).toBe(out);
  });

  it('清單最後一個套件也補得到；清單裡沒有這個套件就不動', () => {
    const last = '# Licenses\n\n## no-license-file - 1.1.1 (MIT)\n';
    expect(addMissingLicenses(last, TEXTS)).toContain('Copyright (c) 2023 Example Author');
    expect(addMissingLicenses('# Licenses\n', TEXTS)).toBe('# Licenses\n');
  });

  it('補完還有只有標題的套件：找得出來（建置會失敗，不會默默少附授權）', () => {
    expect(licensesWithoutText(md)).toEqual(['no-license-file - 1.1.1 (MIT)']);
    expect(licensesWithoutText(addMissingLicenses(md, TEXTS))).toEqual([]);
    expect(licensesWithoutText('# Licenses\n\n## last - 1.0.0 (MIT)')).toEqual(['last - 1.0.0 (MIT)']);
  });

  it('現在打包的套件都有附授權檔：不用補任何全文', () => {
    expect(MISSING_LICENSES).toEqual({});
  });
});
