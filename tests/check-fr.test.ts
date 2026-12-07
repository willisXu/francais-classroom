// 內容檢查（tools/check-fr.mjs）：規則表的例子、「正確句不能報錯」語料、fixture、舊 id、新詞、範例課。
// F-01 只有語言中立的規則；法文的拼寫、冠詞規則由 F-02 加（加的時候這裡跟著加例子與語料）。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkContent, kindOf, loadContent, readLock, RULES } from '../tools/check-fr.mjs';
import { FUNCTION_WORDS, MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES } from '../tools/check-fr-rules.mjs';

/** 拿一個檔換掉內容裡的某個路徑，只回報那個檔的問題 */
function checkAs(path: string, doc: unknown) {
  const files = loadContent();
  files.set(path, typeof doc === 'string' ? doc : JSON.stringify(doc));
  return checkContent(files, { only: new Set([path]), lock: readLock() });
}
const rulesOf = (findings: { rule: string }[]) => [...new Set(findings.map((f) => f.rule))];
const SAMPLE = 'content/samples/000-sample.json';

/** 只有一句例句的範例課（fixture 的樣子） */
const oneLiner = (fr: string, lemmas: string[], zh = '例句。') => ({
  meta: { id: 0, unit: '範例', title: 'Essai', headline: '一句例句', summary: '測試用。', minutes: 10, goals: ['測試'], grammar: [], words: [], sample: true },
  sections: [{ id: 's', title: '例句', blocks: [{ type: 'examples', items: [{ fr, zh, lemmas }] }] }],
  homework: [],
});
const drillDoc = (item: Record<string, unknown>) => ({
  ...oneLiner('Voilà le café.', ['voilà', 'le', 'café']),
  sections: [{ id: 's', title: '練習', blocks: [{ type: 'drill', items: [item] }] }],
});

describe('規則表', () => {
  it('每條文字規則：做錯的例子都報錯、對的例子都不報錯，改成建議的寫法之後就沒有問題', () => {
    for (const r of SPELLING_RULES) {
      for (const bad of r.bad) {
        expect([...bad.matchAll(r.pattern)].length, `${r.id} 沒抓到：${bad}`).toBeGreaterThan(0);
        const fixed = bad.replace(r.pattern, r.fix as unknown as (...a: string[]) => string);
        expect([...fixed.matchAll(r.pattern)], `${r.id} 改完還有問題：${fixed}`).toEqual([]);
      }
      for (const good of r.good) expect([...good.matchAll(r.pattern)].map((m) => m[0]), `${r.id} 誤報：${good}`).toEqual([]);
    }
  });

  it('只留語言中立的規則：沒有範本帶來的拼寫、冠詞、所有格規則（法文的由 F-02 加）', () => {
    expect(SPELLING_RULES.map((r) => r.id)).toEqual(['fullwidth-punct', 'punct-space', 'apostrophe-typographic', 'spacing']);
    for (const gone of ['article', 'un-apostrophe', 'possessive', 'accent-che', 'accent-tre', 'po', 'qual-e', 'accent-e-verb', 'accent-apostrophe', 'accent-direction', 'missing-accent', 'apostrophe-space'])
      expect(Object.keys(RULES), gone).not.toContain(gone);
  });
});

describe('「正確句不能報錯」語料', () => {
  // 審稿抓到的誤報一律加進來
  const CORPUS = [
    "Bonjour ! Je m'appelle Léa. Et vous ?", "Je m'appelle Willis. Enchanté.", 'Enchantée !', 'Bonjour, madame.', 'Merci, monsieur.',
    'Au revoir !', 'Oui, merci.', 'Non, merci.', "J'aime le café.", "Je voudrais un café, s'il vous plaît.", "Aujourd'hui", "Qu'est-ce que c'est ?",
    'Vous vous appelez Léa ? — Oui.', 'Le café est très chaud.', 'Voilà le café et le thé.', 'Ça va ? Ça va bien : merci !',
  ];
  it('規則表的規則都是 0 項', () => {
    const found: string[] = [];
    for (const s of CORPUS) for (const r of SPELLING_RULES) for (const m of s.matchAll(r.pattern)) found.push(`${s} → [${r.id}] ${m[0]}`);
    expect(found).toEqual([]);
  });

  it('整個流程（範例課裡的一句）也是 0 項', () => {
    for (const s of CORPUS) expect(checkAs(SAMPLE, oneLiner(s, ['café'])), s).toEqual([]);
  });
});

describe('做錯的內容會報錯（tools/prove-checks.mjs 也證明一次）', () => {
  it('簡體字、大陸用語、選項重複、彎的撇號、全形標點、標點後少空白、多的空白', () => {
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'café'], '我们的咖啡來了。')))).toEqual(['simplified']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'café'], '看一段視頻。')))).toEqual(['mainland-term']);
    expect(rulesOf(checkAs(SAMPLE, readFileSync('tests/fixtures/content/duplicate-options.json', 'utf8')))).toEqual(['duplicate-options']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('J’aime le café.', ['je', 'aimer', 'café'])))).toEqual(['apostrophe-typographic']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voilà le café！', ['voilà', 'café'])))).toEqual(['fullwidth-punct']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Merci !Au revoir !', ['merci', 'au revoir'])))).toEqual(['punct-space']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Merci , monsieur.', ['merci', 'monsieur'])))).toEqual(['spacing']);
  });

  it('撇號：內容一律寫直的 \'，彎的 ’ ‘、全形 ＇、ʼ 四種都報錯（和詞塊接合、比對認得的是同一組）', () => {
    for (const a of ['’', '‘', '＇', 'ʼ']) {
      const f = checkAs(SAMPLE, oneLiner(`J${a}aime le café.`, ['je', 'aimer', 'le', 'café']));
      expect(rulesOf(f), a).toEqual(['apostrophe-typographic']);
      expect(f[0], a).toMatchObject({ found: a, fix: "'" });
    }
    expect(checkAs(SAMPLE, oneLiner("J'aime le café.", ['je', 'aimer', 'le', 'café']))).toEqual([]);
  });

  it('選項重複：法文的 ? ! 前面有空格，連空格一起拿掉再比（Merci ! 和 Merci 算一樣）', () => {
    const item = { kind: 'choice', q: '哪一個？', options: ['Merci !', 'Merci', 'Bonjour !'], answer: 0, lemmas: ['merci', 'bonjour'] };
    expect(rulesOf(checkAs(SAMPLE, drillDoc(item)))).toEqual(['duplicate-options']);
  });

  it('中文欄位裡 [[ ]] 標起來的法文也檢查', () => {
    const doc = oneLiner('Voilà le café.', ['voilà', 'café'], '咖啡來了（[[J’aime le café.]]）。');
    expect(rulesOf(checkAs(SAMPLE, doc))).toEqual(['apostrophe-typographic']);
  });

  it('新詞沒有單字卡：第 1 課用了沒有卡（或範例課才有卡）的字', () => {
    const lesson = JSON.parse(readFileSync('content/lessons/001.json', 'utf8'));
    lesson.sections[0].blocks[0].lines[0].lemmas.push('café');
    const f = checkAs('content/lessons/001.json', lesson);
    expect(rulesOf(f)).toEqual(['new-word']);
    expect(f[0].message).toContain('content/vocab/001.json');
    // 功能詞不用卡：冠詞、介系詞、人稱代名詞、連接詞、否定詞；省略的寫法也收
    expect([...FUNCTION_WORDS]).toEqual(expect.arrayContaining(['le', 'la', "l'", 'un', 'de', 'à', 'je', "j'", 'vous', 'et', 'ne', 'pas']));
  });

  it('舊 id 不能改：原形被改、卡片被刪都報錯；新加的卡不用先登記', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    const renamed = structuredClone(vocab);
    renamed.items[2].lemma = 'à bientôt';
    expect(rulesOf(checkAs('content/vocab/001.json', renamed))).toEqual(['locked-id']);
    const removed = structuredClone(vocab);
    removed.items = removed.items.filter((it: { id: string }) => it.id !== 'a1-0005');
    // 第 1 課還列著 a1-0005：課文也會報「對不到單字卡」（只看單字檔的問題）
    expect(rulesOf(checkAs('content/vocab/001.json', removed))).toEqual(['locked-id']);
    const added = structuredClone(vocab);
    added.items.push({ id: 'a1-0099', lemma: 'bonsoir', pos: 'interjection', zh: '晚上好', level: 'A1', lesson: 1 });
    expect(checkAs('content/vocab/001.json', added)).toEqual([]);
  });

  it('格式錯：欄位拼錯、少了 lemmas、題目的答案編號超出選項、還用舊的 it 欄位', () => {
    const doc = oneLiner('Voilà le café.', ['voilà', 'café']);
    (doc.sections[0].blocks[0].items[0] as Record<string, unknown>).zh_tw = '多的欄位';
    expect(rulesOf(checkAs(SAMPLE, doc))).toEqual(['schema']);
    const drill = JSON.parse(readFileSync('tests/fixtures/content/duplicate-options.json', 'utf8'));
    drill.sections[0].blocks[0].items[0].options = ['un', 'une'];
    drill.sections[0].blocks[0].items[0].answer = 5;
    expect(rulesOf(checkAs(SAMPLE, drill))).toEqual(['schema']);
    const old = { ...oneLiner('x', ['café']), sections: [{ id: 's', title: '例句', blocks: [{ type: 'examples', items: [{ it: 'Voilà le café.', zh: '咖啡來了。', lemmas: ['café'] }] }] }] };
    expect(rulesOf(checkAs(SAMPLE, old))).toEqual(['schema']);
  });

  it('單字卡的格式：名詞要有陰陽性與複數；動詞的類別、助動詞照法文；代動詞的助動詞是 être', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    const noGender = structuredClone(vocab);
    delete noGender.items[5].gender;
    expect(rulesOf(checkAs('content/vocab/001.json', noGender))).toEqual(['schema']);
    const oldVerb = structuredClone(vocab);
    oldVerb.items[7].verb = { class: 'are', aux: 'essere' };
    expect(rulesOf(checkAs('content/vocab/001.json', oldVerb))).toEqual(['schema']);
    const reflexive = structuredClone(vocab);
    reflexive.items[7].verb = { class: 'er', aux: 'avoir', reflexive: true };
    expect(rulesOf(checkAs('content/vocab/001.json', reflexive))).toEqual(['schema']);
    const article = structuredClone(vocab);
    article.items[5].article = 'le';
    expect(rulesOf(checkAs('content/vocab/001.json', article))).toEqual(['schema']);
  });
});

describe('第一次驗收發現的漏報與誤報（範本留下來的、語言中立的部分）', () => {
  it('排列題照畫面的接法檢查：撇號結尾的詞塊接起來是 J’aime，會報彎的撇號', () => {
    const item = { kind: 'order', zh: '我喜歡咖啡。', tiles: ['J’', 'aime', 'le', 'café.'], lemmas: ['je', 'aimer', 'le', 'café'] };
    const f = checkAs(SAMPLE, drillDoc(item));
    expect(rulesOf(f)).toEqual(['apostrophe-typographic']);
    expect(f[0].path).toMatch(/\.tiles$/);
  });

  it('考拼寫的選擇題（spellingOptions）：故意寫錯的選項不報；說明裡用 {{ }} 標的錯誤寫法也不報', () => {
    const item = { kind: 'choice', q: '哪一個寫法對？', options: ['Merci, monsieur.', 'Merci,monsieur.'], answer: 0, why: '{{Merci,monsieur.}} 的逗號後面少了空格。', spellingOptions: true, lemmas: ['merci', 'monsieur'] };
    expect(checkAs(SAMPLE, drillDoc(item))).toEqual([]);
    const { spellingOptions: _s, ...plain } = item;
    void _s;
    expect(rulesOf(checkAs(SAMPLE, drillDoc(plain)))).toEqual(['punct-space']);
    // 只差撇號的寫法（直的、彎的）看起來一樣：算重複的選項，考拼寫也一樣
    const curly = { ...item, options: ["J'aime", 'J’aime'], lemmas: ['je', 'aimer'] };
    expect(rulesOf(checkAs(SAMPLE, drillDoc(curly)))).toEqual(['duplicate-options']);
  });

  it('lemma 可以有撇號、空格、連字號（s\'appeler、au revoir、week-end）；沒有卡的照樣報新詞', () => {
    expect(checkAs(SAMPLE, oneLiner("Je m'appelle Léa.", ['je', "s'appeler"]))).toEqual([]);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'café', 'week-end'])))).toEqual(['new-word']);
  });

  it('單字卡要寫課次；課文的 meta.id 要和檔名一樣', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    delete vocab.items[6].lesson;
    expect(rulesOf(checkAs('content/vocab/001.json', vocab))).toEqual(['lesson-mismatch']);
    const lesson = JSON.parse(readFileSync('content/lessons/001.json', 'utf8'));
    lesson.meta.id = 2;
    expect(rulesOf(checkAs('content/lessons/001.json', lesson))).toContain('schema');
  });

  it('大陸用語只報沒有別的意思的詞：今天早上好冷、等於默認了、台語叫土豆都不報', () => {
    for (const zh of ['今天早上好冷，我們去喝杯咖啡吧。', '他沒有回答，等於默認了。', '我喜歡吃花生，台語叫土豆。'])
      expect(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'café'], zh)), zh).toEqual([]);
    expect(Object.keys(MAINLAND_TERMS)).toContain('出租車');
  });

  it('簡體字表補上常見字（黄、柠、篮、尽、弯、壶、樱、铅）', () => {
    for (const ch of '黄柠篮尽弯壶樱铅') expect(SIMPLIFIED_ONLY.includes(ch), ch).toBe(true);
  });
});

describe('現在的內容', () => {
  it('課文、單字、範例課全部通過；範例課與範例單字不進課程', () => {
    const files = loadContent();
    expect([...files.keys()].filter((f) => kindOf(f)?.sample)).toEqual(['content/samples/000-sample.json', 'content/samples/000-vocab.json']);
    expect(checkContent(files, { lock: readLock() })).toEqual([]);
  });

  it('登記過的舊 id 都還在（tools/content-ids.json），原形一樣', () => {
    const lock = readLock();
    expect(Object.keys(lock)).toEqual(expect.arrayContaining(['a1-0001', 'a1-0002', 'a1-0003', 'a1-0004', 'a1-0005', 'a1-0006', 'a1-0007', 'a1-0008', 'a1-0009']));
    expect(lock['a1-0003'].lemma).toBe('au revoir');
    expect(lock['a1-0008'].lemma).toBe("s'appeler");
  });

  it('簡體字表只收台灣不用的字（台、里、后、干、只、余、云、几、于、斗、才、面都不在裡面）', () => {
    for (const ch of '台里后干只余云几于斗才面胜丰') expect(SIMPLIFIED_ONLY.includes(ch), ch).toBe(false);
    expect(new Set(SIMPLIFIED_ONLY).size).toBe([...SIMPLIFIED_ONLY].length);
  });

  it('命令列：沒有問題結束碼 0、有問題 1、用法錯 2', () => {
    const run = (...args: string[]) => spawnSync(process.execPath, ['tools/check-fr.mjs', ...args], { encoding: 'utf8' });
    const ok = run();
    expect(ok.status).toBe(0);
    expect(ok.stdout).toMatch(/沒有問題（4 個檔：課文 1、單字 1、範例 2）/);
    const bad = run('--files', 'tests/fixtures/content/apostrophe.json', '--as', SAMPLE);
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain('[apostrophe-typographic] 用直的撇號');
    expect(bad.stdout).toContain("「’」→「'」");
    expect(run('--as', 'nowhere.json', '--files', 'x').status).toBe(2);
  });
});
