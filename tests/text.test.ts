// 語言中立的文字工具（src/lib/text.mjs）：網站的練習題、單字搜尋和 tools/check-fr.mjs 共用同一份
import { describe, expect, it } from 'vitest';
import { elides, joinTiles, normalizeText, stripAccents } from '../src/lib/text.mjs';

describe('撇號省略', () => {
  it('以撇號（直的、彎的）結尾的詞塊直接接下一個字；其他詞塊空一格', () => {
    for (const w of ["l'", "j'", "d'", "qu'", "c'", "n'", "s'", "m'", 'J’']) expect(elides(w), w).toBe(true);
    for (const w of ['le', 'je', "aujourd'hui", "m'appelle", 'vous ?', '']) expect(elides(w), w).toBe(false);
    expect(joinTiles(["l'", 'ami'])).toBe("l'ami");
    expect(joinTiles(["j'", 'ai'])).toBe("j'ai");
    expect(joinTiles(['Bonjour !', 'Et', 'vous', '?'])).toBe('Bonjour ! Et vous ?');
    expect(joinTiles([])).toBe('');
    expect(joinTiles(['Merci.'])).toBe('Merci.');
  });
});

describe('撇號的認定：直的 \'、彎的 ’ ‘、全形 ＇、ʼ 是同一組', () => {
  // F-01 第一次審查（dc8c86d）：elides 只認 ' ’，normalizeText 認得 ＇ ʼ，內容檢查只擋 ’ ‘：
  // 內容寫了全形的 l＇ 時，排列題接成「l＇ ami」、內容檢查也不擋
  const ALL = ["'", '’', '‘', '＇', 'ʼ'];
  it('詞塊接合、比對用的正規化：五種寫法都當成撇號', () => {
    for (const a of ALL) {
      expect(elides(`l${a}`), `l${a}`).toBe(true);
      expect(joinTiles([`l${a}`, 'ami']), a).toBe(`l${a}ami`);
      expect(normalizeText(`L${a}ami`), a).toBe("l'ami");
    }
  });
});

describe('比對用的正規化', () => {
  it('組合好的字、撇號的各種寫法、空白、大小寫都統一', () => {
    expect(normalizeText('  Je  m’appelle\tLÉA ')).toBe("je m'appelle léa");
    expect(normalizeText('e\u0301')).toBe('é');
    expect(normalizeText("J`aime")).toBe("j'aime");
    expect(normalizeText('Enchantée')).not.toBe(normalizeText('Enchanté'));
  });

  it('拿掉變音符號：搜尋時不用打重音（é è ê ë à â ç î ï ô û ù；撇號、œ 不變）', () => {
    expect(stripAccents('enchanté')).toBe('enchante');
    expect(stripAccents('Ça, à, où, être, Noël, naïf, garçon')).toBe('Ca, a, ou, etre, Noel, naif, garcon');
    expect(stripAccents("s'appeler")).toBe("s'appeler");
    expect(stripAccents('œuf')).toBe('œuf');
  });
});
