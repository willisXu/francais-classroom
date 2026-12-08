// 聽寫的三級判分（F-04，src/lib/dictation.ts）：對、差一點、錯。
// 對：完全一樣（多的空白、不換行空格不算），1990 新拼法也算對。
// 差一點：只差重音記號、撇號的寫法、標點前的空格、大小寫、句中與句尾的標點、œ 寫成 oe、連字號。
// 錯：拿掉重音變成另一個字的詞對（src/data/accent-pairs.json）、-er 動詞字尾 e／é、省略的字少了撇號、拼錯、漏寫、多寫。
// 題目的 accept（念法一樣的另一種寫法）也照樣判分。
import { describe, expect, it } from 'vitest';
import accentPairs from '../src/data/accent-pairs.json';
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
  it('撇號的寫法：彎的 ’ ‘、反引號、´ 都算差一點（網站用直的 \'）', () => {
    for (const a of ['’', '‘', '`', '´', 'ʼ', '＇']) {
      const r = grade("Je m'appelle Léa.", `Je m${a}appelle Léa.`);
      expect(r.verdict, a).toBe('near');
      expect(r.words.find((w) => w.status === 'near')?.reasons).toEqual(['apostrophe']);
    }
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
    expect(dictationFixes(r, PAIRS)).toEqual([
      'bonjour → Bonjour（大小寫）',
      'je → Je（大小寫）',
      "m’ → m'（撇號的寫法：網站用直的 '）",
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
  it('句首大寫的 À、Où 也一樣（A demain、Ou est），說明大寫也要寫重音', () => {
    expect(verdict('À demain !', 'A demain !')).toBe('wrong');
    expect(dictationFixes(grade('À demain !', 'A demain !'), PAIRS)[0]).toContain('大寫也要寫重音');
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
  it('不知道是不是動詞時（沒給單字卡的 -er 動詞）字尾 e／é 一律算錯（從嚴）', () => {
    expect(gradeWord('café', 'cafe')).toEqual({ status: 'wrong', why: 'final-e' });
    expect(gradeWord('parlé', 'parle')).toEqual({ status: 'wrong', why: 'final-e' });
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
