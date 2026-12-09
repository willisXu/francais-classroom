// 聽寫的三級判分（F-04，src/lib/dictation.ts）：對、差一點、錯。
// 對：完全一樣（多的空白、不換行空格、撇號寫 ’、破折號不算），1990 新拼法也算對（只往一個方向：題目的 î、û 寫成 i、u）。
// 差一點：只差重音記號、撇號寫成 ` ´、標點前的空格、大小寫、句中與句尾的標點、œ 寫成 oe、連字號、大寫字母漏了重音（A demain）。
// 錯：拿掉重音變成另一個字的詞對（src/data/accent-pairs.json，複數形也算）、-er 動詞字尾 e／é、省略的字少了撇號、拼錯、漏寫、多寫。
// 題目的 accept（念法一樣的另一種寫法）也照樣判分。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import accentPairs from '../src/data/accent-pairs.json';
import * as dictationLib from '../src/lib/dictation';
import { dictationFixes, erVerbsOf, gradeDictation, gradeWord } from '../src/lib/dictation';

const PAIRS = accentPairs.pairs;
const RESPELL = accentPairs.respell.words;
const HYPHEN = accentPairs.hyphen.words;
const VERBS = erVerbsOf([
  { lemma: 'parler', pos: 'verb', verb: { class: 'er' } },
  { lemma: 'aimer', pos: 'verb', verb: { class: 'er' } },
  { lemma: "s'appeler", pos: 'verb', verb: { class: 'er' } },
  { lemma: 'préférer', pos: 'verb', verb: { class: 'er' } },
  { lemma: 'prendre', pos: 'verb', verb: { class: 'irregular' } },
  { lemma: 'chanter', pos: 'verb', verb: { class: 'er' } },
]);
const grade = (target: string, typed: string, accept?: string[]) => gradeDictation(target, typed, { pairs: PAIRS, verbs: VERBS, accept, respell: RESPELL, hyphen: HYPHEN });
const verdict = (target: string, typed: string, accept?: string[]) => grade(target, typed, accept).verdict;

describe('對：完全一樣', () => {
  it('一字不差；前後、中間多的空白和不換行空格不算', () => {
    expect(verdict("Bonjour ! Je m'appelle Léa. Et vous ?", "Bonjour ! Je m'appelle Léa. Et vous ?")).toBe('ok');
    expect(verdict('Ça va ?', '  Ça   va ? ')).toBe('ok');
    expect(verdict('Ça va ?', 'Ça va ?')).toBe('ok');
    expect(verdict('Ça va ?', 'Ça va ?')).toBe('ok');
  });
  it('拆開的重音記號（e＋U+0301）和組合好的字一樣', () => {
    expect(verdict('Léa est là.', 'Léa est là.')).toBe('ok');
  });
  it('破折號：— – 和前後有空格的 - 都一樣；... 和 … 一樣', () => {
    expect(verdict('Vous vous appelez Léa ? — Oui.', 'Vous vous appelez Léa ? - Oui.')).toBe('ok');
    expect(verdict('Vous vous appelez Léa ? — Oui.', 'Vous vous appelez Léa ? – Oui.')).toBe('ok');
    expect(verdict('Euh… oui.', 'Euh... oui.')).toBe('ok');
  });
  it('1990 新拼法（plait、connaitre、boite、gout、maitre、diner、ile、huitre、chaine）算對，答完說明課文用傳統拼法', () => {
    const words: [string, string][] = [
      ['plaît', 'plait'], ['connaître', 'connaitre'], ['boîte', 'boite'], ['goût', 'gout'], ['maître', 'maitre'],
      ['dîner', 'diner'], ['île', 'ile'], ['huître', 'huitre'], ['chaîne', 'chaine'],
    ];
    for (const [t, u] of words) {
      const g = gradeWord(t, u, PAIRS, VERBS);
      expect(g, `${u}`).toMatchObject({ status: 'ok', rectified: true });
    }
    const r = grade("S'il vous plaît.", "S'il vous plait.");
    expect(r.verdict).toBe('ok');
    expect(dictationFixes(r, PAIRS)).toEqual(['plait：1990 年的新拼法，也對（課文用傳統拼法 plaît）']);
    expect(verdict('Je veux connaître Paris.', 'Je veux connaitre Paris.')).toBe('ok');
  });
  it('拿掉 î、û 以外的 1990 新拼法（資料檔 respell：évènement、ognon、weekend）也算對，答完說明', () => {
    const r = grade('Bon week-end !', 'Bon weekend !');
    expect(r.verdict).toBe('ok');
    expect(dictationFixes(r, PAIRS)).toEqual(['weekend：1990 年的新拼法，也對（課文用傳統拼法 week-end）']);
    expect(verdict("C'est un événement.", "C'est un évènement.")).toBe('ok');
    expect(verdict('Un oignon.', 'Un ognon.')).toBe('ok');
    // 課文沒有那個字時不換
    expect(grade('Bon courage !', 'Bon weekend !').respelled).toEqual([]);
  });
});

describe('差一點', () => {
  it('只差重音記號：漏打、方向錯（très／trés）、ç 寫成 c', () => {
    expect(gradeWord('très', 'tres', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['accent'] });
    expect(gradeWord('très', 'trés', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['accent'] });
    expect(verdict('Ça va ?', 'Ca va ?')).toBe('near');
    expect(dictationFixes(grade('Ça va ?', 'Ca va ?'), PAIRS)).toEqual(['Ca → Ça（c 在 a、o、u 前面要寫成 ç 才念 s）']);
    expect(gradeWord('garçon', 'garcon', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['cedilla'] });
    expect(verdict('Léa est là.', 'Lea est là.')).toBe('near');
    expect(verdict('Il est déjà là.', 'Il est deja là.')).toBe('near');
  });
  it('動詞以外的字尾 é 漏了重音只差重音記號（cafe）', () => {
    expect(gradeWord('café', 'cafe', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['accent'] });
    expect(verdict('Un café, merci.', 'Un cafe, merci.')).toBe('near');
  });
  it('撇號寫成反引號 `、´ 算差一點（彎撇號 ’ ‘ ʼ ＇ 算對：F-04 第一輪審查的決定，見最後一組）', () => {
    for (const a of ['`', '´']) {
      const r = grade("Je m'appelle Léa.", `Je m${a}appelle Léa.`);
      expect(r.verdict, a).toBe('near');
      expect(r.words.find((w) => w.status === 'near')?.reasons).toEqual(['apostrophe']);
    }
    expect(dictationFixes(grade("Je m'appelle Léa.", 'Je m`appelle Léa.'), PAIRS)).toEqual(["m` → m'（撇號要寫 ' 或 ’，不是 ` 或 ´）"]);
  });
  it('標點前的空格：? ! : ; 前面沒空格、多了空格', () => {
    const r = grade('Ça va ?', 'Ça va?');
    expect(r.verdict).toBe('near');
    expect(r.marks).toMatchObject([{ kind: 'space', expected: ' ?', text: '?' }]);
    expect(dictationFixes(r, PAIRS)).toEqual(['「va?」→「va ?」（? ! : ; 前面要空一格）']);
    expect(verdict('Merci, à demain !', 'Merci, à demain!')).toBe('near');
    expect(verdict('Attention : le train part.', 'Attention: le train part.')).toBe('near');
    expect(verdict('Bonjour, madame.', 'Bonjour , madame.')).toBe('near');
  });
  it('大小寫', () => {
    const r = grade('Bonjour, madame.', 'bonjour, madame.');
    expect(r.verdict).toBe('near');
    expect(r.words[0]).toMatchObject({ status: 'near', reasons: ['case'] });
    expect(verdict('Je viens de Paris.', 'Je viens de paris.')).toBe('near');
  });
  it('句尾的標點：沒寫、寫成別的', () => {
    const r = grade('Merci, madame.', 'Merci, madame');
    expect(r.verdict).toBe('near');
    expect(r.marks).toMatchObject([{ kind: 'final-punct' }]);
    expect(dictationFixes(r, PAIRS)).toEqual(['句尾少了「.」（句尾標點）']);
    expect(dictationFixes(grade('Merci, madame.', 'Merci, madame !'), PAIRS)).toEqual(['句尾的「!」→「.」（句尾標點）']);
    expect(dictationFixes(grade('Merci, madame', 'Merci, madame.'), PAIRS)).toEqual(['句尾多了「.」（句尾標點）']);
  });
  it('句中的標點、連字號', () => {
    expect(grade('Bonjour, madame.', 'Bonjour madame.').marks).toMatchObject([{ kind: 'punct' }]);
    const h = grade('Est-ce que tu viens ?', 'Est ce que tu viens ?');
    expect(h.verdict).toBe('near');
    expect(h.marks).toMatchObject([{ kind: 'hyphen' }]);
  });
  it('œ 寫成 oe', () => {
    expect(gradeWord('sœur', 'soeur', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['oe'] });
    expect(verdict('Ma sœur est là.', 'Ma soeur est là.')).toBe('near');
    expect(dictationFixes(grade('Ma sœur est là.', 'Ma soeur est là.'), PAIRS)).toEqual(['soeur → sœur（o 和 e 要連寫成 œ）']);
  });
  it('好幾種一起差：每一處都寫出來', () => {
    const r = grade("Bonjour ! Je m'appelle Léa. Et vous ?", 'bonjour! je m’appelle Lea. et vous?');
    expect(r.verdict).toBe('near');
    // m’ 的彎撇號算對（F-04 第一輪審查），不列
    expect(dictationFixes(r, PAIRS)).toEqual([
      'bonjour → Bonjour（大小寫）',
      'je → Je（大小寫）',
      'Lea → Léa（只差重音記號）',
      'et → Et（大小寫）',
      '「bonjour! je」→「Bonjour ! Je」（? ! : ; 前面要空一格）',
      '「vous?」→「vous ?」（? ! : ; 前面要空一格）',
    ]);
  });
});

describe('錯', () => {
  it('詞對資料檔有任務卡列的每一對（a／à、ou／où、la／là、du／dû、sur／sûr、mur／mûr、des／dès、jeune／jeûne、tache／tâche、pêcher／pécher、mais／maïs、cote／côte／côté、marche／marché），每個字都附意思', () => {
    const flat = PAIRS.map((p) => p.words.join('/'));
    for (const want of ['a/à', 'ou/où', 'la/là', 'du/dû', 'sur/sûr', 'mur/mûr', 'des/dès', 'jeune/jeûne', 'tache/tâche', 'pêcher/pécher', 'mais/maïs', 'cote/côte/côté', 'marche/marché'])
      expect(flat).toContain(want);
    for (const p of PAIRS) expect(p.zh.length, p.words.join('/')).toBe(p.words.length);
  });
  for (const p of PAIRS)
    for (const t of p.words)
      for (const u of p.words.filter((w) => w !== t))
        it(`寫成詞對裡的另一個字算錯：${t} 寫成 ${u}`, () => {
          expect(gradeWord(t, u, PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'pair' });
          expect(verdict(`Il dit ${t} ici.`, `Il dit ${u} ici.`)).toBe('wrong');
        });
  it('動詞以外字尾 e／é 不同、意思也不同的詞（sale／salé、rose／rosé、âge／âgé）列在詞對，算錯', () => {
    expect(verdict('La soupe est salée.', 'La soupe est sale.')).toBe('wrong');
    expect(gradeWord('salé', 'sale', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'pair' });
    expect(gradeWord('vôtre', 'votre', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'pair' });
  });
  it('拿掉連字號意思就變了的詞（peut-être 也許／peut être 可以是）算錯，其他的連字號只差一點', () => {
    const r = grade('Il vient peut-être demain.', 'Il vient peut être demain.');
    expect(r.verdict).toBe('wrong');
    expect(dictationFixes(r, PAIRS)).toEqual(['peut être → peut-être（peut-être：也許（peut être：可以是）。連字號不能省）']);
    expect(verdict('Est-ce que tu viens ?', 'Est ce que tu viens ?')).toBe('near');
  });
  it('句首的 Où 也一樣（重音在小寫的 ù 上：Ou est 算錯）；大寫字母漏了重音的 A demain 是差一點（F-04 第一輪審查，見最後一組），寫成小寫的 a 還是錯', () => {
    expect(verdict('À demain !', 'a demain !')).toBe('wrong');
    expect(dictationFixes(grade('À demain !', 'a demain !'), PAIRS)[0]).toContain('大寫也要寫重音');
    expect(verdict('Où est la gare ?', 'Ou est la gare ?')).toBe('wrong');
    expect(dictationFixes(grade('Où est la gare ?', 'Ou est la gare ?'), PAIRS)).toEqual(['Ou → Où（Ou：或者；Où：哪裡。重音不能省，省了是另一個字）']);
  });
  it('-er 動詞字尾的 e／é：parle／parlé、aime／aimé 兩個方向都算錯（é 要念、e 不念，時態不一樣）', () => {
    expect(verdict('Il a parlé.', 'Il a parle.')).toBe('wrong');
    expect(verdict('Il parle.', 'Il parlé.')).toBe('wrong');
    expect(verdict("J'ai aimé ce film.", "J'ai aime ce film.")).toBe('wrong');
    expect(gradeWord('appelé', 'appele', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'final-e' });
    expect(gradeWord('préféré', 'préfère', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'final-e' });
    expect(gradeWord('parlés', 'parles', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'final-e' });
    expect(dictationFixes(grade('Il a parlé.', 'Il a parle.'), PAIRS)).toEqual(['parle → parlé（字尾的 é 要念 [e]、e 不念：寫錯就是另一個時態或詞形）']);
  });
  it('只有給的 -er 動詞（沒給時是全部單字卡的 -er 動詞，F-04 第一輪審查）字尾 e／é 寫錯算錯；不是動詞的 cafe 只差重音記號', () => {
    expect(gradeWord('parlé', 'parle', PAIRS, VERBS)).toEqual({ status: 'wrong', why: 'final-e' });
    expect(gradeWord('café', 'cafe', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['accent'] });
    expect(gradeWord('parlé', 'parle', PAIRS, new Set(['aimer']))).toEqual({ status: 'near', reasons: ['accent'] });
  });
  it('1990 新拼法也保留長音符的字（dû、sûr、mûr、jeûne）：拿掉就是另一個字', () => {
    expect(verdict("C'est sûr.", "C'est sur.")).toBe('wrong');
    expect(verdict('Le fruit est mûr.', 'Le fruit est mur.')).toBe('wrong');
    expect(gradeWord('crû', 'cru', PAIRS, VERBS)).toMatchObject({ status: 'wrong' });
  });
  it('省略的字少了撇號（jaime、j aime）、不該省略的地方寫了撇號都算錯，說明少了撇號', () => {
    expect(verdict("J'aime le café.", 'Jaime le café.')).toBe('wrong');
    expect(dictationFixes(grade("J'aime le café.", 'Jaime le café.'), PAIRS)).toEqual(["Jaime → J'aime（少了撇號：省略的字要寫撇號）"]);
    expect(verdict("J'aime le café.", 'J aime le café.')).toBe('wrong');
    expect(dictationFixes(grade("J'aime le café.", 'J aime le café.'), PAIRS)).toEqual(["J → J'（少了撇號：省略的字要寫撇號）"]);
    expect(verdict('Je le vois.', "Je l' vois.")).toBe('wrong');
    // 撇號後面多一個空格只差一點
    expect(verdict("J'aime le café.", "J' aime le café.")).toBe('near');
  });
  it('拼錯、漏寫、多寫、沒寫都算錯，每一處都標出來', () => {
    const miss = grade('Bonjour, madame.', 'Bonjour.');
    expect(miss.verdict).toBe('wrong');
    expect(miss.words).toContainEqual({ text: '', expected: 'madame', status: 'missing' });
    const extra = grade('Bonjour, madame.', 'Bonjour, madame Martin.');
    expect(extra.words).toContainEqual({ text: 'Martin', expected: '', status: 'extra' });
    const other = grade("Je m'appelle Léa.", "Je m'appelles Léa.");
    expect(other.words).toContainEqual({ text: 'appelles', expected: 'appelle', status: 'wrong', why: 'word' });
    expect(dictationFixes(miss, PAIRS)).toEqual(['少寫了 madame']);
    expect(dictationFixes(extra, PAIRS)).toEqual(['多寫了 Martin']);
    expect(verdict('Merci !', '')).toBe('wrong');
    expect(verdict('Merci !', '   ')).toBe('wrong');
  });
  it('Enchanté 和 Enchantée 是不同的寫法（念法一樣的要寫在題目的 accept）', () => {
    expect(verdict('Enchantée !', 'Enchanté !')).toBe('wrong');
    expect(verdict('Enchantée !', 'Enchanté !', ['Enchanté !'])).toBe('ok');
  });
});

describe('accept：念法一樣的另一種寫法', () => {
  it('寫成 accept 的寫法也照三級判分，取最好的一個，標出比對到的是另一種寫法', () => {
    const r = grade('Il parle avec le serveur.', 'Ils parlent avec le serveur.', ['Ils parlent avec le serveur.']);
    expect(r).toMatchObject({ verdict: 'ok', alternative: true, target: 'Ils parlent avec le serveur.' });
    expect(grade('Il parle avec le serveur.', 'ils parlent avec le serveur', ['Ils parlent avec le serveur.']).verdict).toBe('near');
    expect(grade('Il parle avec le serveur.', 'Il parle avec le serveur.', ['Ils parlent avec le serveur.'])).toMatchObject({ verdict: 'ok', alternative: false });
    // 沒有 accept：寫成複數算錯
    expect(verdict('Il parle avec le serveur.', 'Ils parlent avec le serveur.')).toBe('wrong');
  });
  it('一句有兩處、accept 寫的是全部都換的那一句：只換其中一處的寫法也算對', () => {
    const accept = ['Ils parlent et elles chantent.'];
    expect(grade('Il parle et elle chante.', 'Ils parlent et elle chante.', accept)).toMatchObject({ verdict: 'ok', alternative: true });
    expect(grade('Il parle et elle chante.', 'Il parle et elles chantent.', accept)).toMatchObject({ verdict: 'ok', alternative: true });
    // 主詞和動詞要一起換（Ils parle 不算）
    expect(verdict('Il parle et elle chante.', 'Ils parle et elle chante.', accept)).toBe('wrong');
  });
});

/* ---------------- F-04 第一輪（獨立驗收、第三階段審查、法文審稿：review-round1.md） ---------------- */

/** 答完怎麼提 accept（念法一樣的另一種寫法）：src/lib/dictation.ts 的 acceptNotes */
type AcceptNotes = (
  result: { verdict: 'ok' | 'near' | 'wrong'; alternative: boolean; target: string },
  accept?: string[],
) => { typed: string | null; comparedWith: string | null; others: string[] };

describe('F-04 第一輪審查：聽寫判分', () => {
  it('長音符只往一個方向放行：題目是 î／û、寫成 i／u 才是 1990 新拼法；自己多加的（pû、vû、bû、plûs、sûis、Îl）照一般的重音判斷，訂正不說新拼法', () => {
    const cases: [string, string, string][] = [
      ['Il a pu venir.', 'Il a pû venir.', 'pû → pu（只差重音記號）'],
      ["Je l'ai vu.", "Je l'ai vû.", 'vû → vu（只差重音記號）'],
      ['Il a bu un café.', 'Il a bû un café.', 'bû → bu（只差重音記號）'],
      ['Je ne sais plus.', 'Je ne sais plûs.', 'plûs → plus（只差重音記號）'],
      ['Je suis là.', 'Je sûis là.', 'sûis → suis（只差重音記號）'],
      ['Il est là.', 'Îl est là.', 'Îl → Il（只差重音記號）'],
    ];
    for (const [t, u, fix] of cases) {
      const r = grade(t, u);
      expect(r.verdict, u).toBe('near');
      expect(dictationFixes(r, PAIRS), u).toEqual([fix]);
    }
    expect(gradeWord('pu', 'pû', PAIRS, VERBS)).toEqual({ status: 'near', reasons: ['accent'] });
    // 題目是 î／û、寫成 i／u：照舊算對
    expect(gradeWord('plaît', 'plait', PAIRS, VERBS)).toMatchObject({ status: 'ok', rectified: true });
    expect(gradeWord('Île', 'Ile', PAIRS, VERBS)).toMatchObject({ status: 'ok', rectified: true });
  });

  it('彎撇號 ’（和 ‘ ʼ ＇）算對：iPhone 的智慧型標點打出來的是 ’；反引號 `、´ 才算差一點', () => {
    for (const a of ['’', '‘', 'ʼ', '＇']) {
      const r = grade("Je m'appelle Léa.", `Je m${a}appelle Léa.`);
      expect(r.verdict, a).toBe('ok');
      expect(dictationFixes(r, PAIRS), a).toEqual([]);
    }
    expect(verdict("Bonjour ! Je m'appelle Léa. Et vous ?", 'Bonjour ! Je m’appelle Léa. Et vous ?')).toBe('ok');
    for (const a of ['`', '´']) {
      const r = grade("Je m'appelle Léa.", `Je m${a}appelle Léa.`);
      expect(r.verdict, a).toBe('near');
      expect(r.words.find((w) => w.status === 'near')?.reasons, a).toEqual(['apostrophe']);
    }
  });

  it('詞對認得複數形：pâtes／pâtés、roses／rosés、âges／âgés、côtes／côtés 寫成另一個算錯，說明照單數的意思', () => {
    for (const [x, y] of [['pâtes', 'pâtés'], ['roses', 'rosés'], ['âges', 'âgés'], ['côtes', 'côtés']]) {
      expect(gradeWord(x, y, PAIRS, VERBS), `${x} 寫成 ${y}`).toEqual({ status: 'wrong', why: 'pair' });
      expect(gradeWord(y, x, PAIRS, VERBS), `${y} 寫成 ${x}`).toEqual({ status: 'wrong', why: 'pair' });
    }
    const r = grade("J'aime les pâtes.", "J'aime les pâtés.");
    expect(r.verdict).toBe('wrong');
    expect(dictationFixes(r, PAIRS)).toEqual(['pâtés → pâtes（pâtés：肉醬；pâtes：麵團；麵食。重音不能省，省了是另一個字）']);
  });

  it('詞對資料：補 ne／né；marché 也是「走了（marcher 的過去分詞）」、du 也是「…的、從…（de＋le）」', () => {
    expect(PAIRS.map((p) => p.words.join('/'))).toContain('ne/né');
    const gloss = (w: string) => {
      const p = PAIRS.find((x) => x.words.includes(w));
      return p ? p.zh[p.words.indexOf(w)] : '';
    };
    expect(gloss('marché')).toContain('走了（marcher 的過去分詞）');
    expect(gloss('du')).toContain('…的、從…（de＋le）');
    expect(verdict('Je ne sais pas.', 'Je né sais pas.')).toBe('wrong');
    expect(verdict('Il est né à Paris.', 'Il est ne à Paris.')).toBe('wrong');
  });

  it('大寫字母只差重音（A demain、Ecoute）算差一點，說明大寫也要寫重音；寫成小寫的 a、重音在小寫字母上的 Ou 還是錯', () => {
    const r = grade('À demain !', 'A demain !');
    expect(r.verdict).toBe('near');
    expect(dictationFixes(r, PAIRS)).toEqual(['A → À（大寫也要寫重音；A：（他、她）有；À：在、到、往）']);
    const e = grade('Écoute !', 'Ecoute !');
    expect(e.verdict).toBe('near');
    expect(dictationFixes(e, PAIRS)).toEqual(['Ecoute → Écoute（大寫也要寫重音）']);
    expect(verdict('À demain !', 'a demain !')).toBe('wrong');
    expect(verdict('Où est la gare ?', 'Ou est la gare ?')).toBe('wrong');
  });

  it('1990 新拼法也收 -é-er 動詞未來式、條件式的 è（je préfèrerais、je cèderai），答完說明課文用傳統拼法；現在式照舊', () => {
    const r = grade('Je préférerais un café.', 'Je préfèrerais un café.');
    expect(r.verdict).toBe('ok');
    expect(dictationFixes(r, PAIRS)).toEqual(['préfèrerais：1990 年的新拼法，也對（課文用傳統拼法 préférerais）']);
    expect(verdict('Je céderai ma place.', 'Je cèderai ma place.')).toBe('ok');
    expect(verdict('Vous préférez le thé ?', 'Vous préfèrez le thé ?')).toBe('near');
  });

  it('破折號聽不出來：— – 單獨成詞時判分不算（第 1 課的「— Oui.」）', () => {
    const r = grade('Vous vous appelez Léa ? — Oui.', 'Vous vous appelez Léa ? Oui.');
    expect(r.verdict).toBe('ok');
    expect(dictationFixes(r, PAIRS)).toEqual([]);
    expect(verdict('Vous vous appelez Léa ? — Oui.', 'Vous vous appelez Léa ? – Oui.')).toBe('ok');
    expect(verdict('Oui, merci.', '— Oui, merci.')).toBe('ok');
  });

  it('沒傳 verbs 時用全部單字卡的 -er 動詞（不從嚴）：cafe 只差重音；單字卡有的 s\'appeler 字尾 e／é 寫錯還是錯', () => {
    expect(gradeWord('café', 'cafe')).toEqual({ status: 'near', reasons: ['accent'] });
    expect(gradeDictation('Un café, merci.', 'Un cafe, merci.').verdict).toBe('near');
    expect(gradeWord('appelé', 'appele')).toEqual({ status: 'wrong', why: 'final-e' });
  });

  it('判錯時不說「也算對」，也不把使用者沒寫的 accept 說成「你寫的是」（acceptNotes）', () => {
    const notes = (dictationLib as unknown as { acceptNotes?: AcceptNotes }).acceptNotes;
    expect(notes, 'src/lib/dictation.ts 要匯出 acceptNotes').toBeTypeOf('function');
    const accept = ['Ils parlent avec le serveur.'];
    // 比對到 accept 那一句、但還是錯：只說訂正是和哪一種寫法比的
    const r = grade('Il parle avec le serveur.', 'Ils parlent avec le serveu.', accept);
    expect(r).toMatchObject({ verdict: 'wrong', alternative: true, target: accept[0] });
    expect(notes!(r, accept)).toEqual({ typed: null, comparedWith: accept[0], others: [] });
    expect(notes!({ verdict: 'wrong', alternative: false, target: 'Il parle avec le serveur.' }, accept)).toEqual({ typed: null, comparedWith: null, others: [] });
    // 對、差一點：寫的是哪一種寫法、其他也算對的寫法
    expect(notes!({ verdict: 'ok', alternative: true, target: accept[0] }, accept)).toEqual({ typed: accept[0], comparedWith: null, others: [] });
    expect(notes!({ verdict: 'near', alternative: true, target: accept[0] }, accept)).toEqual({ typed: accept[0], comparedWith: null, others: [] });
    expect(notes!({ verdict: 'ok', alternative: false, target: 'Il parle avec le serveur.' }, accept)).toEqual({ typed: null, comparedWith: null, others: accept });
    // 聽寫頁照這個函式顯示（不再自己看 shown.alternative）
    const src = readFileSync('src/pages/Dictation.tsx', 'utf8');
    expect(src).toContain('acceptNotes(');
    expect(src).not.toContain('shown.alternative ?');
  });
});

describe('F-05：1990 新拼法的長音符只在陽性單數的 dû、mûr、sûr 保留（F-04 複驗）', () => {
  it('陰性、複數拿掉長音符是新拼法，算對（sure、sures、surs、mure、mures、murs），答完說明課文用傳統拼法', () => {
    for (const [t, u] of [['sûre', 'sure'], ['sûres', 'sures'], ['sûrs', 'surs'], ['mûre', 'mure'], ['mûres', 'mures'], ['mûrs', 'murs']])
      expect(gradeWord(t, u, PAIRS, VERBS), `${t} 寫成 ${u}`).toEqual({ status: 'ok', rectified: true });
    expect(verdict('Elle est sûre.', 'Elle est sure.')).toBe('ok');
    expect(verdict('Les fruits sont mûrs.', 'Les fruits sont murs.')).toBe('ok');
    expect(dictationFixes(grade('Elle est sûre.', 'Elle est sure.'), PAIRS)).toEqual(['sure：1990 年的新拼法，也對（課文用傳統拼法 sûre）']);
  });

  it('陽性單數照樣錯（sûr／sur、mûr／mur、dû／du）；自己加上長音符變成另一個字的也錯（牆 murs 寫成 mûrs、sur 寫成 sûr）', () => {
    for (const [t, u] of [['sûr', 'sur'], ['mûr', 'mur'], ['dû', 'du'], ['murs', 'mûrs'], ['sur', 'sûr'], ['du', 'dû']])
      expect(gradeWord(t, u, PAIRS, VERBS), `${t} 寫成 ${u}`).toEqual({ status: 'wrong', why: 'pair' });
    expect(verdict("C'est sûr.", "C'est sur.")).toBe('wrong');
  });
});
