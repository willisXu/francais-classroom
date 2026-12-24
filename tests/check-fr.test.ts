// 內容檢查（tools/check-fr.mjs）：規則表的例子、fixture、舊 id、新詞、範例課，以及 F-02 的法文規則每一條會報錯的例子
// （任務卡 T-0035 列的寫法）。正確句子的 0 誤報語料在 tests/check-fr-corpus.test.ts。
import { describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkContent, checkLines, kindOf, loadContent, readLock, RULES } from '../tools/check-fr.mjs';
import { FRENCH_RULES, FUNCTION_WORDS, MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES, exampleContext, frenchProblems } from '../tools/check-fr-rules.mjs';

/** 全部內容只讀一次（課多的時候，每一句都重讀、重查全部內容會逾時：F-02 第一輪審查） */
const BASE = loadContent();
const LOCK = readLock();
/** 拿一個檔換掉內容裡的某個路徑，只檢查、只回報那個檔（別課不讀） */
function checkAs(path: string, doc: unknown) {
  const files = new Map(BASE);
  files.set(path, typeof doc === 'string' ? doc : JSON.stringify(doc));
  return checkContent(files, { only: new Set([path]), lock: LOCK });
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

  it('語言中立的排版規則照舊；法文規則（F-02）是另一張表，範本帶來的規則名稱都沒有', () => {
    expect(SPELLING_RULES.map((r) => r.id)).toEqual(['fullwidth-punct', 'punct-space', 'apostrophe-typographic', 'spacing']);
    expect(FRENCH_RULES.map((r) => r.id)).toEqual(['elision', 'contraction', 'vowel-form', 'article-gender', 'negation-de', 'accent', 'inversion', 'number', 'capital', 'punct-fr', 'marks', 'say-needed', 'dictation-accept']);
    for (const r of FRENCH_RULES) expect(RULES[r.id], r.id).toBe(r.title);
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
    // 不綁第 1 課的句子：找第一個有 lemmas 的地方，加一個編出來、不會有卡的字
    const firstLemmas = (x: unknown): string[] | undefined => {
      if (!x || typeof x !== 'object') return undefined;
      if (Array.isArray((x as { lemmas?: unknown }).lemmas)) return (x as { lemmas: string[] }).lemmas;
      for (const v of Object.values(x)) {
        const found = firstLemmas(v);
        if (found) return found;
      }
      return undefined;
    };
    firstLemmas(lesson)!.push('zorblanc');
    const f = checkAs('content/lessons/001.json', lesson);
    expect(rulesOf(f)).toEqual(['new-word']);
    expect(f[0].message).toContain('content/vocab/001.json');
    // 功能詞不用卡：冠詞、介系詞、人稱代名詞、連接詞、否定詞；省略的寫法也收
    expect([...FUNCTION_WORDS]).toEqual(expect.arrayContaining(['le', 'la', "l'", 'un', 'de', 'à', 'je', "j'", 'vous', 'et', 'ne', 'pas']));
  });

  it('新詞：lemmas 可以寫變化形（F-03），還原的原形要有卡；沒有卡、看不出是動詞的照樣報，訊息寫出還原成什麼', () => {
    const vocab = (...items: [string, string][]) => JSON.stringify({ items: items.map(([lemma, pos], i) => ({ id: `sample-${9000 + i}`, lemma, pos, zh: '測試', level: 'A1', lesson: 0, ...(pos === 'noun' ? { gender: 'm' } : {}) })) });
    const check = (cards: [string, string][], doc: unknown) => {
      const files = new Map([...BASE].filter(([path]) => !path.startsWith('content/vocab/')));
      files.set('content/samples/000-vocab.json', vocab(...cards));
      files.set(SAMPLE, JSON.stringify(doc));
      return checkContent(files, { only: new Set([SAMPLE]) });
    };
    const eat: [string, string][] = [['être', 'verb'], ['avoir', 'verb'], ['manger', 'verb'], ['porter', 'verb'], ['là', 'adverb']];
    expect(check(eat, oneLiner('Je suis là.', ['je', 'suis', 'là']))).toEqual([]);
    expect(check(eat, oneLiner("J'ai mangé.", ['je', 'ai mangé']))).toEqual([]);
    // 選擇題：看填上答案的整句
    expect(check(eat, drillDoc({ kind: 'choice', fr: 'Je ___ là.', zh: '我在。', options: ['suis', 'ai'], answer: 0, lemmas: ['je', 'suis', 'là'] }))).toEqual([]);
    const noCard = check(eat.filter(([l]) => l !== 'manger'), oneLiner("J'ai mangé.", ['je', 'ai mangé']));
    expect(rulesOf(noCard)).toEqual(['new-word']);
    expect(noCard[0].message).toContain('還原成 avoir＋manger，「manger」沒有單字卡');
    // la porte「門」不能因為有 porter 的卡就放過
    const door = check(eat, oneLiner('La porte est là.', ['le', 'porte', 'être', 'là']));
    expect(rulesOf(door)).toEqual(['new-word']);
    expect(door[0].message).toContain('看不出是動詞 porter');
  });

  it('舊 id 不能改：原形被改、卡片被刪都報錯；新加的卡不用先登記', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    // 不綁卡片的順序：拿第 1 課單字檔裡登記過的卡（a1-0003 au revoir、a1-0005 non 都登記過）
    const locked = (id: string) => vocab.items.findIndex((it: { id: string }) => it.id === id && LOCK[id]);
    expect(locked('a1-0003')).toBeGreaterThanOrEqual(0);
    expect(locked('a1-0005')).toBeGreaterThanOrEqual(0);
    const renamed = structuredClone(vocab);
    renamed.items[locked('a1-0003')].lemma = 'à bientôt';
    expect(rulesOf(checkAs('content/vocab/001.json', renamed))).toEqual(['locked-id']);
    const removed = structuredClone(vocab);
    removed.items = removed.items.filter((it: { id: string }) => it.id !== 'a1-0005');
    // 第 1 課可能還列著 a1-0005：課文也會報「對不到單字卡」（只看單字檔的問題）
    expect(rulesOf(checkAs('content/vocab/001.json', removed))).toEqual(['locked-id']);
    // 新卡用還沒有人用的 id（照現在的內容和登記表算：課多了 a1-0099 可能已經有卡，F-05）
    const used = [...Object.keys(LOCK), ...[...BASE].filter(([f]) => kindOf(f)?.kind === 'vocab').flatMap(([, t]) => JSON.parse(t).items.map((it: { id: string }) => it.id))];
    const fresh = `a1-${String(Math.max(0, ...used.filter((id) => /^a1-\d{4}$/.test(id)).map((id) => Number(id.slice(3)))) + 1).padStart(4, '0')}`;
    const added = structuredClone(vocab);
    added.items.push({ id: fresh, lemma: 'bonsoir', pos: 'interjection', zh: '晚上好', level: 'A1', lesson: 1 });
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

  it('單字卡的格式：名詞要有陰陽性；動詞的類別、助動詞照法文；代動詞的助動詞是 être', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    // 不綁卡片的順序：照詞性找第一張名詞卡、第一張 -er 動詞卡
    // （代動詞卡 s'appeler 是登記過的 a1-0008，不會被拿掉）
    type Card = { pos: string; gender?: string; verb?: { class: string; reflexive?: boolean } };
    const noun = vocab.items.findIndex((it: Card) => it.pos === 'noun' && it.gender);
    const verb = vocab.items.findIndex((it: Card) => it.pos === 'verb' && it.verb?.class === 'er' && it.verb.reflexive);
    expect(noun).toBeGreaterThanOrEqual(0);
    expect(verb).toBeGreaterThanOrEqual(0);
    const noGender = structuredClone(vocab);
    delete noGender.items[noun].gender;
    expect(rulesOf(checkAs('content/vocab/001.json', noGender))).toEqual(['schema']);
    const oldVerb = structuredClone(vocab);
    oldVerb.items[verb].verb = { class: 'are', aux: 'essere' };
    expect(rulesOf(checkAs('content/vocab/001.json', oldVerb))).toEqual(['schema']);
    const reflexive = structuredClone(vocab);
    reflexive.items[verb].verb = { class: 'er', aux: 'avoir', reflexive: true };
    expect(rulesOf(checkAs('content/vocab/001.json', reflexive))).toEqual(['schema']);
    const article = structuredClone(vocab);
    article.items[noun].article = 'le';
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
    expect(vocab.items.length).toBeGreaterThan(0);
    delete vocab.items[vocab.items.length - 1].lesson;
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
    expect([...BASE.keys()].filter((f) => kindOf(f)?.sample)).toEqual(['content/samples/000-sample.json', 'content/samples/000-vocab.json']);
    expect(checkContent(BASE, { lock: LOCK })).toEqual([]);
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
    // 檔數照現在的內容算（不寫死：加課就會變）
    const n = { lesson: 0, vocab: 0, sample: 0 };
    for (const f of BASE.keys()) {
      const k = kindOf(f)!;
      if (k.sample) n.sample++;
      else n[k.kind]++;
    }
    expect(ok.stdout).toContain(`沒有問題（${BASE.size} 個檔：課文 ${n.lesson}、單字 ${n.vocab}、範例 ${n.sample}）`);
    // 只檢查一課：摘要只算那一課
    const one = run('content/lessons/001.json');
    expect(one.status).toBe(0);
    expect(one.stdout).toContain('沒有問題（1 個檔：課文 1、單字 0、範例 0）');
    const bad = run('--files', 'tests/fixtures/content/apostrophe.json', '--as', SAMPLE);
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain('[apostrophe-typographic] 用直的撇號');
    expect(bad.stdout).toContain("「’」→「'」");
    expect(run('--as', 'nowhere.json', '--files', 'x').status).toBe(2);
  });
});

/* ---------------- F-02：法文規則 ---------------- */

/** 一句法文的法文規則（照規則表例子的寫法：字串或 { text, lemmas, cards, say, saySlot, marks }） */
const frRules = (ex: Parameters<typeof exampleContext>[0]) => {
  const [text, ctx] = exampleContext(ex);
  return frenchProblems(text, ctx);
};

describe('法文規則表（tools/check-fr-rules.mjs 的 FRENCH_RULES）', () => {
  it('每條規則：bad 都報這一條（不報別條），good 任何一條法文規則都不報', () => {
    for (const r of FRENCH_RULES) {
      expect(r.bad.length, `${r.id} 沒有做錯的例子`).toBeGreaterThan(0);
      expect(r.good.length, `${r.id} 沒有不能報錯的例子`).toBeGreaterThan(0);
      for (const ex of r.bad) {
        const f = frRules(ex);
        expect(f.length, `${r.id} 沒抓到：${JSON.stringify(ex)}`).toBeGreaterThan(0);
        expect([...new Set(f.map((x) => x.rule))], `${r.id}：${JSON.stringify(ex)}`).toEqual([r.id]);
      }
      for (const ex of r.good) expect(frRules(ex).map((x) => `[${x.rule}] ${x.found}`), `${r.id} 誤報：${JSON.stringify(ex)}`).toEqual([]);
    }
  });

  it('同一個位置最多一條規則（不重複、不矛盾：F-02 第一輪審查的 cet table、ma ami、à le hôtel、pas du eau）', () => {
    const clashes: string[] = [];
    for (const r of FRENCH_RULES)
      for (const ex of [...r.bad, ...r.good]) {
        const f = frRules(ex).filter((x) => x.index >= 0);
        for (const a of f)
          for (const b of f)
            if (a !== b && a.rule !== b.rule && a.index < b.index + b.found.length && b.index < a.index + a.found.length)
              clashes.push(`${JSON.stringify(ex)}：[${a.rule}] ${a.found} ／ [${b.rule}] ${b.found}`);
      }
    expect(clashes).toEqual([]);
  });

  it('有建議寫法的，換成建議的寫法以後這一條就不報了', () => {
    for (const r of FRENCH_RULES)
      for (const ex of r.bad) {
        const [text, ctx] = exampleContext(ex);
        const fixes = frenchProblems(text, ctx).filter((f) => f.fix !== undefined && f.index >= 0);
        if (!fixes.length) continue;
        let fixed = text;
        for (const f of [...fixes].sort((a, b) => b.index - a.index)) fixed = fixed.slice(0, f.index) + f.fix + fixed.slice(f.index + f.found.length);
        expect(frenchProblems(fixed, ctx).filter((f) => f.rule === r.id), `${r.id}：${text} → ${fixed}`).toEqual([]);
      }
  });
});

/** 只有作業參考答案的範例課（不會念、沒有 lemmas：只看拼寫與排版） */
const answersDoc = (answers: string[]) => ({ ...oneLiner('Voilà le café.', ['voilà', 'le', 'café']), homework: answers.map((a) => ({ text: '寫寫看。', answers: [a] })) });
/** 每一句都只報 rule 這一條（整個流程：範例課的作業參考答案或例句） */
function onlyRule(rule: string, answers: string[]) {
  for (const a of answers) {
    const f = checkAs(SAMPLE, answersDoc([a]));
    expect(rulesOf(f), `${rule}：${a}`).toEqual([rule]);
  }
}
const examplesDoc = (items: Record<string, unknown>[]) => ({
  ...oneLiner('x', ['café']),
  sections: [{ id: 's', title: '例句', blocks: [{ type: 'examples', items: items.map((it) => ({ zh: '例句。', ...it })) }] }],
});

describe('任務卡 T-0035 列的寫法：每條法文規則會報錯的例子（整個流程）', () => {
  it('省略：le ami、je ai、de eau、que il、si il、la école、ce est、ne aime、me appelle', () => {
    onlyRule('elision', ['Voilà le ami de Léa.', 'Je ai faim.', 'Un verre de eau.', 'Je sais que il vient.', 'Je viens si il pleut.', 'Voilà la école.', 'Ce est bon.', 'Je ne aime pas ça.', 'Je me appelle Léa.']);
    const f = checkAs(SAMPLE, answersDoc(['Le ami de Léa.']));
    expect(f[0]).toMatchObject({ found: 'Le ami', fix: "L'ami" });
  });

  it('縮合：à le、à les、de le、de les 接名詞 → au、aux、du、des', () => {
    onlyRule('contraction', ['Je vais à le cinéma.', 'Je parle à les enfants.', 'Le livre de le professeur.', 'La chambre de les enfants.']);
    expect(checkAs(SAMPLE, answersDoc(['Je vais à le cinéma.']))[0]).toMatchObject({ found: 'à le', fix: 'au' });
  });

  it('母音前的變形：ma amie、ce homme、un beau ami', () => {
    onlyRule('vowel-form', ['Voilà ma amie.', 'Ce homme est grand.', "C'est un beau ami."]);
    expect(checkAs(SAMPLE, answersDoc(["C'est un beau ami."]))[0]).toMatchObject({ found: 'beau ami', fix: 'bel ami' });
  });

  it('冠詞與陰陽性：冠詞和單字卡的 gender 不合（用 lemmas 找到卡片）；同形不同性的 livre 看卡片 id', () => {
    const bad = [
      { fr: 'Je voudrais une café.', lemmas: ['je', 'vouloir', 'un', 'café'] },
      { fr: 'La livre est ici.', lemmas: ['le', 'sample-0028', 'être', 'ici'] },
      { fr: 'Je voudrais un livre.', lemmas: ['je', 'vouloir', 'un', 'livre'] },
    ];
    for (const it of bad) expect(rulesOf(checkAs(SAMPLE, examplesDoc([it]))), it.fr).toEqual(['article-gender']);
    const amb = checkAs(SAMPLE, examplesDoc([bad[2]]));
    expect(amb[0].path).toMatch(/\.lemmas$/);
    expect(amb[0].message).toContain('sample-0028');
    const good = [
      { fr: 'Le livre est ici.', lemmas: ['le', 'sample-0028', 'être', 'ici'] },
      { fr: 'La livre de sucre est ici.', lemmas: ['le', 'sample-0029', 'de', 'sucre', 'être', 'ici'] },
    ];
    expect(checkAs(SAMPLE, examplesDoc(good))).toEqual([]);
  });

  it("否定後的 de：Je n'ai pas un chat.、Je ne mange pas du pain.", () => {
    onlyRule('negation-de', ["Je n'ai pas un chat.", 'Je ne mange pas du pain.']);
    // 建議的寫法連下一個字一起給（換上去就對：pas de pain、pas d'ami）
    expect(checkAs(SAMPLE, answersDoc(['Je ne mange pas du pain.']))[0]).toMatchObject({ found: 'du pain', fix: 'de pain' });
  });

  it('重音與拼字：ca va、deja、voila、tres、francais、garcon、lecon、recu、soeur、coeur、oeuf、mangons、commencons、a bientot、Ou est、Ou sont；plait、connaitre、boite、gout、maitre', () => {
    onlyRule('accent', [
      'Ca va ?', 'Il est deja là.', 'Voila le café.', "C'est tres bon.", 'Je parle francais.', 'Un garcon.', 'La lecon.', "J'ai recu.", 'Ma soeur.', 'Le coeur.', 'Un oeuf.',
      'Nous mangons.', 'Nous commencons.', 'Merci, a bientot !', 'Ou est la gare ?', 'Ou sont les toilettes ?', "S'il vous plait.", 'Je veux connaitre Paris.', 'Une boite.', 'Le gout.', 'Le maitre.',
    ]);
    const fixes = checkAs(SAMPLE, answersDoc(['Merci, a bientot !', 'Ou est la gare ?', 'Ma soeur.'])).map((f) => `${f.found}→${f.fix}`);
    expect(fixes).toEqual(['a→à', 'bientot→bientôt', 'Ou→Où', 'soeur→sœur']);
  });

  it('倒裝：parle-il、a-elle、va-on', () => {
    onlyRule('inversion', ['Parle-il français ?', 'A-elle faim ?', 'Va-on au cinéma ?']);
    expect(checkAs(SAMPLE, answersDoc(['Parle-il français ?']))[0]).toMatchObject({ found: 'Parle-il', fix: 'Parle-t-il' });
  });

  it('數字：單獨的 quatre-vingt、deux cent、milles', () => {
    onlyRule('number', ['Ça coûte quatre-vingt euros.', 'Il y a deux cent personnes.', 'Ça coûte deux milles euros.']);
  });

  it('大小寫：句中的 Lundi、Janvier，parler 後面的 Français', () => {
    onlyRule('capital', ['Je travaille Lundi.', 'Mon anniversaire est en Janvier.', 'Il parle Français.']);
  });

  it('標點：? ! : ; 前沒有空格、« » 內側沒有空格；內容裡的不換行空格也報（畫面才會自己換）', () => {
    onlyRule('punct-fr', ['Ça va?', 'Bonjour!', 'Attention: le train part.', 'Vraiment;', '«Bonjour»', 'Ça va ?', 'Ça va ?']);
  });

  it('念法標記：拿掉標記後和 fr 不同、et‿、h aspiré 前的連音、‿ 後面接子音', () => {
    const bad = [
      { fr: 'Les amis prennent un café.', marks: 'Les‿amis prenn{ent} un café', lemmas: ['le', 'ami', 'prendre', 'un', 'café'] },
      { fr: 'Un café et un thé.', marks: 'Un café et‿un thé.', lemmas: ['un', 'café', 'et', 'thé'] },
      { fr: 'Les héros prennent un café.', marks: 'Les‿héros prennent un café.', lemmas: ['le', 'héros', 'prendre', 'un', 'café'] },
      { fr: 'Les croissants sont ici.', marks: 'Les‿croissants sont ici.', lemmas: ['le', 'croissant', 'être', 'ici'] },
    ];
    for (const it of bad) expect(rulesOf(checkAs(SAMPLE, examplesDoc([it]))), it.marks).toEqual(['marks']);
  });

  it('縮寫與符號要有 say：M.、Mme、Mlle、1er、1re、2e、€、%、14 h 30', () => {
    for (const fr of ['M. Martin prend un café.', 'Mme Martin prend un café.', 'Mlle Martin prend un café.', 'Le 1er café.', 'La 1re table.', 'La 2e table.', 'Un café à 2 €.', 'Le café à 50 %.', 'Un café à 14 h 30.']) {
      const f = checkAs(SAMPLE, examplesDoc([{ fr, lemmas: ['café'] }]));
      expect(rulesOf(f), fr).toEqual(['say-needed']);
      expect(checkAs(SAMPLE, examplesDoc([{ fr, say: 'Un café.', lemmas: ['café'] }])), fr).toEqual([]);
    }
    // 排列題排好會念，但沒有 say 可以寫；作業的參考答案不念，不用 say
    const order = { kind: 'order', zh: '八點。', tiles: ['Il', 'est', '8 h.'], lemmas: ['il', 'être', 'heure'] };
    expect(rulesOf(checkAs(SAMPLE, drillDoc(order)))).toEqual(['say-needed']);
    expect(checkAs(SAMPLE, answersDoc(['Il est 8 h.']))).toEqual([]);
    // [[ ]] 點了會念：念法寫在 | 後面
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'le', 'café'], '縮寫 [[M. Martin]]。')))).toEqual(['say-needed']);
    expect(checkAs(SAMPLE, oneLiner('Voilà le café.', ['voilà', 'le', 'café'], '縮寫 [[M. Martin|monsieur Martin]]。'))).toEqual([]);
  });
});

describe('F-02 的內容格式：單字卡的 gender、plural、fem、h_aspire，句子的 marks、say、卡片 id', () => {
  const vocab = () => JSON.parse(readFileSync('content/samples/000-vocab.json', 'utf8'));
  const VOCAB = 'content/samples/000-vocab.json';
  const withCard = (card: Record<string, unknown>) => {
    const v = vocab();
    v.items.push({ zh: '測試', level: 'A1', lesson: 0, ...card });
    return checkAs(VOCAB, v);
  };

  it('gender 只收 m、f：陰陽同形（mf）改成 gender m 加 fem 同一個字', () => {
    const f = withCard({ id: 'sample-0901', lemma: 'touriste', pos: 'noun', gender: 'mf' });
    expect(rulesOf(f)).toEqual(['schema']);
    expect(f[0].message).toContain('fem');
    expect(withCard({ id: 'sample-0901', lemma: 'touriste', pos: 'noun', gender: 'm', fem: 'touriste' })).toEqual([]);
  });

  it('plural 推導不了才寫：照規則推導得出來的（加 s；s、x、z 結尾不變；-eau 加 x）寫了算錯；名詞片語一定要寫', () => {
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'œil', pos: 'noun', gender: 'm', plural: 'yeux' }))).toEqual([]);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'gâteau', pos: 'noun', gender: 'm', plural: 'gâteaux' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'pomme', pos: 'noun', gender: 'f', plural: 'pommes' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'nez', pos: 'noun', gender: 'm', plural: 'nez' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'pomme de terre', pos: 'noun', gender: 'f' }))).toEqual(['schema']);
    expect(withCard({ id: 'sample-0901', lemma: 'pomme de terre', pos: 'noun', gender: 'f', plural: 'pommes de terre' })).toEqual([]);
  });

  it('fem 寫在陽性的名詞卡上；其他詞性不能有 gender、plural、fem', () => {
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'actrice', pos: 'noun', gender: 'f', fem: 'actrice' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'grand', pos: 'adjective', fem: 'grande' }))).toEqual(['schema']);
  });

  it('h_aspire：只給 h 開頭的字；資料檔列的 h aspiré（haricot）卡片一定要寫 true', () => {
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'haricot', pos: 'noun', gender: 'm' }))).toEqual(['schema']);
    expect(withCard({ id: 'sample-0901', lemma: 'haricot', pos: 'noun', gender: 'm', h_aspire: true })).toEqual([]);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'ami', pos: 'noun', gender: 'm', h_aspire: true }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'hôtel', pos: 'noun', gender: 'm', h_aspire: 'oui' }))).toEqual(['schema']);
  });

  it('卡片標了 h_aspire 的字，課文裡也不省略（清單以外的字）', () => {
    const v = vocab();
    v.items.push({ id: 'sample-0901', lemma: 'hippie', pos: 'noun', gender: 'm', h_aspire: true, zh: '嬉皮', level: 'A1', lesson: 0 });
    const files = new Map(BASE);
    files.set(VOCAB, JSON.stringify(v));
    files.set(SAMPLE, JSON.stringify(answersDoc(["Voilà l'hippie.", 'Voilà le hippie.'])));
    expect(checkContent(files, { only: new Set([SAMPLE]), lock: LOCK }).map((f) => `${f.rule} ${f.found}`)).toEqual(["elision l'hippie"]);
  });

  it('lemmas 可以寫卡片 id；沒有那張卡（或還沒教到）照樣報新詞', () => {
    expect(checkAs(SAMPLE, examplesDoc([{ fr: 'Voilà le livre.', lemmas: ['voilà', 'le', 'sample-0028'] }]))).toEqual([]);
    expect(rulesOf(checkAs(SAMPLE, examplesDoc([{ fr: 'Voilà le livre.', lemmas: ['voilà', 'le', 'sample-0999'] }])))).toEqual(['new-word']);
    expect(rulesOf(checkAs(SAMPLE, examplesDoc([{ fr: 'Voilà le livre.', lemmas: ['voilà', 'le', 'A1-0001'] }])))).toEqual(['schema']);
  });

  it('marks 只給會話與例句；say 給會話、例句、選擇題、聽力、對話聽力', () => {
    expect(checkAs(SAMPLE, examplesDoc([{ fr: 'Voilà le café.', marks: 'Voilà le café.', lemmas: ['voilà', 'le', 'café'] }]))).toEqual([]);
    const listen = { kind: 'listen', fr: 'Voilà le café.', marks: 'Voilà le café.', options: ['咖啡來了。', '茶來了。'], answer: 0, lemmas: ['voilà', 'le', 'café'] };
    expect(rulesOf(checkAs(SAMPLE, drillDoc(listen)))).toEqual(['schema']);
  });
});

describe('一行一句的 fixture（checkLines：tools/prove-checks.mjs 用）', () => {
  it('標了「// ← 要報錯」的行報在那一行；例句、單字卡、作業參考答案都對得到行號', () => {
    const text = [
      '# 註解',
      '{"id": "sample-0901", "lemma": "hôtel", "pos": "noun", "gender": "m"}',
      'Le ami arrive.  // ← 要報錯',
      '{"fr": "Voilà le hôtel.", "lemmas": ["voilà", "le", "hôtel"]}  // ← 要報錯',
      "L'ami arrive.",
    ].join('\n');
    const r = checkLines(text);
    expect(r.marked).toEqual([3, 4]);
    expect(r.findings.map((f) => [f.rule, r.lineOf(f)])).toEqual([
      ['elision', 4],
      ['elision', 3],
    ]);
  });
});

/* ---------------- F-02 第一輪審查與法文審稿（review-round1）的漏報、誤報、重複 ---------------- */

/** 一句法文的問題寫成 [規則, 找到的字, 建議]（比對用） */
const triples = (ex: Parameters<typeof exampleContext>[0]) => frRules(ex).map((f) => [f.rule, f.found, f.fix]);
/** 把第一個問題換成建議的寫法 */
function applyFirst(s: string) {
  const [f] = frRules(s);
  return f ? s.slice(0, f.index) + f.fix + s.slice(f.index + f.found.length) : s;
}

describe('F-02 第一輪審查：否定後的 de', () => {
  it("de la、un 要整個字對到：Je ne bois pas de lait. 不報；pas une voiture 建議 de voiture（不是 d'e）", () => {
    expect(frRules('Je ne bois pas de lait.')).toEqual([]);
    expect(frRules("Il n'a pas de lapin.")).toEqual([]);
    expect(triples("Je n'ai pas une voiture.")).toEqual([['negation-de', 'une voiture', 'de voiture']]);
  });

  it("建議的寫法換上去就對：pas d'ami、pas d'amie、pas d'eau、pas de frites、pas de bière", () => {
    expect(applyFirst("Je n'ai pas un ami.")).toBe("Je n'ai pas d'ami.");
    expect(applyFirst("Je n'ai pas une amie.")).toBe("Je n'ai pas d'amie.");
    expect(applyFirst("Je ne bois pas de l'eau.")).toBe("Je ne bois pas d'eau.");
    expect(applyFirst('Je ne veux pas des frites.')).toBe('Je ne veux pas de frites.');
    expect(applyFirst('Il ne boit pas de la bière.')).toBe('Il ne boit pas de bière.');
  });

  it("強調不報：pas un seul、pas une seule、Il n'y a pas un chat.、Je n'ai pas une minute.", () => {
    for (const s of ["Je n'ai pas un seul euro.", "Je n'ai pas une seule minute.", "Il n'y a pas un chat.", "Je n'ai pas une minute.", "Il n'y a pas un nuage."]) expect(frRules(s), s).toEqual([]);
  });

  it("否定問句只放行 Vous n'avez pas／Tu n'as pas／Vous n'auriez pas 開頭的是非問句；Pourquoi tu ne manges pas de la viande ? 要報", () => {
    for (const s of ["Vous n'avez pas une table pour deux ?", "Tu n'as pas un stylo ?", "Vous n'auriez pas une chambre ?", "Excusez-moi, vous n'avez pas une table ?"])
      expect(frRules(s), s).toEqual([]);
    expect(triples('Pourquoi tu ne manges pas de la viande ?')).toEqual([['negation-de', 'de la viande', 'de viande']]);
    expect(triples("Pourquoi vous ne buvez pas de l'eau ?")).toEqual([['negation-de', "de l'eau", "d'eau"]]);
  });
});

describe('F-02 第一輪審查：h 後面接 y 是母音開頭（hypermarché、hygiène、hypothèse、hymne）', () => {
  const cards = [
    { id: 'x-hyper', lemma: 'hypermarché', pos: 'noun', gender: 'm' },
    { id: 'x-hygiene', lemma: 'hygiène', pos: 'noun', gender: 'f' },
  ];
  it("L'hypermarché、Cet hypermarché、Mon hygiène 都不報；Le hypermarché 要報", () => {
    for (const text of ["L'hypermarché est grand.", 'Cet hypermarché est grand.', 'Mon hygiène est bonne.', "L'hypothèse est bonne.", "C'est l'hymne national."])
      expect(frRules({ text, cards }), text).toEqual([]);
    expect(triples('Le hypermarché est grand.')).toEqual([['elision', 'Le hypermarché', "L'hypermarché"]]);
  });
});

describe('F-02 第一輪審查：先省略再縮合；au、du 接母音', () => {
  it("à le hôtel 只建議 à l'hôtel（省略），不同時建議 au", () => {
    expect(triples('Je vais à le hôtel.')).toEqual([['elision', 'le hôtel', "l'hôtel"]]);
    expect(triples("C'est le prix de le hôtel.")).toEqual([['elision', 'le hôtel', "l'hôtel"]]);
  });

  it("au、du 接母音或 h muet 要報：au aéroport → à l'aéroport、du argent → de l'argent", () => {
    expect(triples('Je vais au aéroport.')).toEqual([['contraction', 'au aéroport', "à l'aéroport"]]);
    expect(triples('Il a du argent.')).toEqual([['contraction', 'du argent', "de l'argent"]]);
    expect(triples('Le prix du hôtel.')).toEqual([['contraction', 'du hôtel', "de l'hôtel"]]);
    for (const s of ["Je vais à l'aéroport.", "Il a de l'argent.", 'Le prix du haricot.', 'Le menu du onze novembre.', 'Je vais au cinéma.']) expect(frRules(s), s).toEqual([]);
  });
});

describe('F-02 第一輪法文審稿：h aspiré 補字與 -er 動詞的變化形、bel／nouvel／vieil、a → à、大小寫、ce après-midi', () => {
  it("je hume 不報、j'hume 要報；je hisse、il hoche、je harcèle 同樣", () => {
    for (const s of ["Je hume l'air.", 'Je hisse la voile.', 'Il hoche la tête.', 'Je ne harcèle personne.']) expect(frRules(s), s).toEqual([]);
    expect(triples("J'hume l'air.")).toEqual([['elision', "J'hume", 'Je hume']]);
    expect(triples("Il m'harcèle.")).toEqual([['elision', "m'harcèle", 'me harcèle']]);
  });

  it('Le nouveau arrive.／Le vieux habite ici.：後面是動詞、不是名詞時不換成 nouvel、vieil；後面是名詞照樣報', () => {
    expect(frRules('Le nouveau arrive.')).toEqual([]);
    expect(frRules('Le vieux habite ici.')).toEqual([]);
    const cards = [
      { id: 'x-nouveau', lemma: 'nouveau', pos: 'adjective' },
      { id: 'x-arriver', lemma: 'arriver', pos: 'verb' },
      { id: 'x-ami', lemma: 'ami', pos: 'noun', gender: 'm' },
      { id: 'x-an', lemma: 'an', pos: 'noun', gender: 'm' },
    ];
    expect(frRules({ text: 'Le nouveau arrive.', lemmas: ['le', 'nouveau', 'arriver'], cards })).toEqual([]);
    expect(triples({ text: 'Un beau ami.', cards })).toEqual([['vowel-form', 'beau ami', 'bel ami']]);
    expect(triples({ text: 'Le nouveau an.', lemmas: ['le', 'nouveau', 'an'], cards })).toEqual([['vowel-form', 'nouveau an', 'nouvel an']]);
  });

  it('a → à 只在時間說法直接接句尾標點時報：Merci, a demain ! 要報；Marie, ma sœur, a ce soir un rendez-vous. 不報', () => {
    expect(triples('Merci, a demain !')).toEqual([['accent', 'a', 'à']]);
    expect(frRules('Marie, ma sœur, a ce soir un rendez-vous.')).toEqual([]);
    expect(frRules('Paul, mon frère, a demain un examen.')).toEqual([]);
  });

  it("大小寫：J'apprends l'Anglais. 要報；冒號後的引語、帶連字號的街名不報", () => {
    expect(triples("J'apprends l'Anglais.")).toEqual([['capital', 'Anglais', 'anglais']]);
    for (const s of ['Il dit : « Lundi, je travaille. »', 'Rendez-vous place du 14-Juillet.', 'Il habite rue du 8-Mai-1945.']) expect(frRules(s), s).toEqual([]);
  });

  it('Ce après-midi 要報（cet après-midi）；ce après quoi 照舊不報', () => {
    expect(triples('Ce après-midi, je travaille.')).toEqual([['vowel-form', 'Ce après-midi', 'Cet après-midi']]);
    expect(frRules("C'est ce après quoi je cours.")).toEqual([]);
  });
});

describe('F-02 第一輪法文審稿：有爭議的處理', () => {
  it('1990 新拼法：訊息寫「本站統一用傳統拼法（新拼法也對）」；主詞後的 boite（boiter）不報', () => {
    const [f] = frRules('Une boite de chocolats.');
    expect(f).toMatchObject({ rule: 'accent', found: 'boite', fix: 'boîte' });
    expect(f.message).toContain('本站統一用傳統拼法（新拼法也對）');
    expect(frRules('Ca va ?')[0].message).not.toContain('新拼法');
    for (const s of ['Je boite un peu.', 'Il boite depuis hier.', 'Tu boites ?', 'Elle ne boite plus.']) expect(frRules(s), s).toEqual([]);
  });

  it('句首 Ou est-ce que：訊息註明當「還是」用要寫 Ou bien est-ce que…', () => {
    const [f] = frRules('Ou est-ce que tu habites ?');
    expect(f).toMatchObject({ rule: 'accent', found: 'Ou', fix: 'Où' });
    expect(f.message).toContain('Ou bien est-ce que');
  });
});

describe('F-02 第一輪審查：同一處只報一條規則（不重複、不矛盾）', () => {
  const cards = [
    { id: 'x-table', lemma: 'table', pos: 'noun', gender: 'f' },
    { id: 'x-ami', lemma: 'ami', pos: 'noun', gender: 'm', fem: 'amie' },
    { id: 'x-eau', lemma: 'eau', pos: 'noun', gender: 'f' },
  ];
  it('cet table 只建議 cette table；ma ami 只報一次（mon ami）', () => {
    expect(triples({ text: 'Cet table est petite.', cards })).toEqual([['article-gender', 'Cet table', 'Cette table']]);
    expect(triples({ text: 'Voilà ma ami.', cards })).toEqual([['vowel-form', 'ma ami', 'mon ami']]);
  });

  it("du eau、pas du eau、pas un amie：各只有一個建議（de l'eau、d'eau、d'amie）", () => {
    expect(triples({ text: 'Je voudrais du eau.', cards })).toEqual([['contraction', 'du eau', "de l'eau"]]);
    expect(triples({ text: 'Je ne bois pas du eau.', cards })).toEqual([['negation-de', 'du eau', "d'eau"]]);
    expect(triples({ text: "Je n'ai pas un amie.", cards })).toEqual([['negation-de', 'un amie', "d'amie"]]);
  });
});

describe('F-02 第一輪審查：複數的寫法（plural 只填推導不了的、連字號複合名詞、只有複數的 number: "pl"）', () => {
  const VOCAB = 'content/samples/000-vocab.json';
  const withCard = (card: Record<string, unknown>) => {
    const v = JSON.parse(readFileSync(VOCAB, 'utf8'));
    v.items.push({ zh: '測試', level: 'A1', lesson: 0, ...card });
    return checkAs(VOCAB, v);
  };

  it('寫了和推導一樣的 plural 報「不用寫」：gâteau → gâteaux、journal → journaux、festival → festivals、travail → travaux、bijou → bijoux', () => {
    for (const [lemma, plural] of [['gâteau', 'gâteaux'], ['journal', 'journaux'], ['festival', 'festivals'], ['travail', 'travaux'], ['bijou', 'bijoux']]) {
      const f = withCard({ id: 'sample-0901', lemma, pos: 'noun', gender: 'm', plural });
      expect(rulesOf(f), lemma).toEqual(['schema']);
      expect(f[0].path, lemma).toMatch(/\.plural$/);
    }
    // 推導不了或不規則才填
    expect(withCard({ id: 'sample-0901', lemma: 'œil', pos: 'noun', gender: 'm', plural: 'yeux' })).toEqual([]);
  });

  it('有連字號的複合名詞一定要寫 plural：grand-mère → grands-mères', () => {
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'grand-mère', pos: 'noun', gender: 'f' }))).toEqual(['schema']);
    expect(withCard({ id: 'sample-0901', lemma: 'grand-mère', pos: 'noun', gender: 'f', plural: 'grands-mères' })).toEqual([]);
  });

  it('只有複數的字寫 number: "pl"（gens、toilettes、vacances、lunettes、États-Unis）；其他值、再寫 plural、不是名詞都報錯', () => {
    // États-Unis 是國名：F-05 第一輪審查起專有名詞要寫 proper: true（冠詞練習不出 des États-Unis）
    const cases: [string, string, Record<string, unknown>?][] = [['gens', 'm'], ['toilettes', 'f'], ['vacances', 'f'], ['lunettes', 'f'], ['États-Unis', 'm', { proper: true }]];
    for (const [lemma, gender, extra] of cases) expect(withCard({ id: 'sample-0901', lemma, pos: 'noun', gender, number: 'pl', ...extra }), lemma).toEqual([]);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'toilettes', pos: 'noun', gender: 'f', number: 'sg' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'toilettes', pos: 'noun', gender: 'f', number: 'pl', plural: 'toilettes' }))).toEqual(['schema']);
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'grand', pos: 'adjective', number: 'pl' }))).toEqual(['schema']);
  });

  it('漏寫 h_aspire 的訊息照陰陽性用 le／la，動詞舉 je hurle', () => {
    expect(withCard({ id: 'sample-0901', lemma: 'honte', pos: 'noun', gender: 'f' })[0].message).toContain('la honte');
    expect(withCard({ id: 'sample-0901', lemma: 'hurler', pos: 'verb', verb: { class: 'er', aux: 'avoir' } })[0].message).toContain('je hurle');
  });
});

describe('F-02 第一輪審查：只檢查一個檔時不會讀其他檔（44 課時單元測試逾時）', () => {
  /** 記下哪些檔的內容被讀了：get、逐項讀值（entries、values、for…of、forEach）都算，只列檔名（keys）不算 */
  class Watched extends Map<string, string> {
    read = new Set<string>();
    override get(key: string) {
      if (this.has(key)) this.read.add(key);
      return super.get(key);
    }
    private all() {
      for (const k of this.keys()) this.read.add(k);
    }
    override entries() {
      this.all();
      return super.entries();
    }
    override values() {
      this.all();
      return super.values();
    }
    override [Symbol.iterator]() {
      this.all();
      return super[Symbol.iterator]();
    }
    override forEach(cb: (value: string, key: string, map: Map<string, string>) => void, thisArg?: unknown) {
      this.all();
      super.forEach(cb, thisArg);
    }
  }

  it('checkContent：別課的內容不讀（值都沒取）也不檢查；結果照樣只有那個檔的問題', () => {
    const files = new Watched(BASE);
    // 多放幾課壞掉的 JSON：讀了就會被記下來
    for (const n of [2, 3, 4]) files.set(`content/lessons/00${n}.json`, '{ 壞掉的 JSON');
    expect(checkContent(files, { only: new Set([SAMPLE]), lock: readLock() })).toEqual([]);
    expect([...files.read].filter((f) => kindOf(f)?.kind === 'lesson')).toEqual([SAMPLE]);
  });

  it('loadContent：給了 only 時，only 以外的課文不從磁碟讀（讀了會出錯的檔也沒事）；單字檔照讀（課文的背景）', () => {
    const root = mkdtempSync(join(tmpdir(), 'fra-only-'));
    try {
      mkdirSync(join(root, 'content/lessons'), { recursive: true });
      mkdirSync(join(root, 'content/vocab'), { recursive: true });
      writeFileSync(join(root, 'content/lessons/001.json'), '{}');
      writeFileSync(join(root, 'content/vocab/001.json'), '{"items": []}');
      // 檔名像課文、其實是資料夾：讀它就會出錯（EISDIR）
      mkdirSync(join(root, 'content/lessons/002.json'));
      const load = loadContent as unknown as (root: string, opts?: { only?: Set<string> }) => Map<string, string>;
      const files = load(root, { only: new Set(['content/lessons/001.json']) });
      expect([...files.keys()].sort()).toEqual(['content/lessons/001.json', 'content/vocab/001.json']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

/* ---------------- F-02 複驗（第三回合）：不規則複數、au／du＋地名、a → à ---------------- */

describe('F-02 複驗：推導不了的複數（œil → yeux、ciel → cieux…）卡上一定要寫 plural', () => {
  const VOCAB = 'content/samples/000-vocab.json';
  const withCard = (card: Record<string, unknown>) => {
    const v = JSON.parse(readFileSync(VOCAB, 'utf8'));
    v.items.push({ zh: '測試', level: 'A1', lesson: 0, ...card });
    return checkAs(VOCAB, v);
  };
  /** 複驗列的推導不了的名詞（至少這幾個） */
  const IRREGULAR: [string, 'm' | 'f', string][] = [
    ['œil', 'm', 'yeux'],
    ['ciel', 'm', 'cieux'],
    ['aïeul', 'm', 'aïeux'],
    ['bonhomme', 'm', 'bonshommes'],
    ['gentilhomme', 'm', 'gentilshommes'],
    ['monsieur', 'm', 'messieurs'],
    ['madame', 'f', 'mesdames'],
    ['mademoiselle', 'f', 'mesdemoiselles'],
  ];

  it('沒寫 plural 要報錯，訊息寫出正確的複數；寫對了不報；自己加 s 的寫法（œils、monsieurs）也報', () => {
    for (const [lemma, gender, plural] of IRREGULAR) {
      const missing = withCard({ id: 'sample-0901', lemma, pos: 'noun', gender });
      expect(rulesOf(missing), lemma).toEqual(['schema']);
      expect(missing[0].path, lemma).toMatch(/\.plural$/);
      expect(missing[0].message, lemma).toContain(`"plural": "${plural}"`);
      expect(withCard({ id: 'sample-0901', lemma, pos: 'noun', gender, plural }), lemma).toEqual([]);
    }
    for (const [lemma, gender, wrong] of [['œil', 'm', 'œils'], ['monsieur', 'm', 'monsieurs'], ['madame', 'f', 'madames'], ['bonhomme', 'm', 'bonhommes']]) {
      const f = withCard({ id: 'sample-0901', lemma, pos: 'noun', gender, plural: wrong });
      expect(rulesOf(f), lemma).toEqual(['schema']);
      expect(f[0].message, lemma).toContain(IRREGULAR.find(([l]) => l === lemma)![2]);
    }
  });

  it('意思不同時的另一個複數也收：ciel → ciels（天空的景色、天氣）、aïeul → aïeuls（祖父母），不報「不用寫」', () => {
    expect(withCard({ id: 'sample-0901', lemma: 'ciel', pos: 'noun', gender: 'm', plural: 'ciels' })).toEqual([]);
    expect(withCard({ id: 'sample-0901', lemma: 'aïeul', pos: 'noun', gender: 'm', plural: 'aïeuls' })).toEqual([]);
  });

  it('命令列：範例單字的 œil 拿掉 plural，check-fr 要報錯（結束碼 1、訊息寫出 yeux），不再回「沒有問題」', () => {
    const dir = mkdtempSync(join(tmpdir(), 'fra-plural-'));
    try {
      const v = JSON.parse(readFileSync(VOCAB, 'utf8'));
      for (const card of v.items) if (card.lemma === 'œil') delete card.plural;
      const file = join(dir, '000-vocab.json');
      writeFileSync(file, JSON.stringify(v));
      const r = spawnSync(process.execPath, ['tools/check-fr.mjs', '--files', file, '--as', VOCAB], { encoding: 'utf8' });
      expect(r.status).toBe(1);
      expect(r.stdout).toContain('"plural": "yeux"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('F-02 複驗：au／du＋大寫開頭的地名（複數用 aux、陰性或母音開頭的國名用 en）', () => {
  it("複數的地名：au États-Unis → aux États-Unis、du États-Unis → des États-Unis（不是 à l'États-Unis）", () => {
    expect(triples('Je vais au États-Unis.')).toEqual([['contraction', 'au États-Unis', 'aux États-Unis']]);
    expect(triples('Il vient du États-Unis.')).toEqual([['contraction', 'du États-Unis', 'des États-Unis']]);
    expect(triples('Je vais au Émirats arabes unis.')).toEqual([['contraction', 'au Émirats', 'aux Émirats']]);
    // 單字卡寫了 number: "pl" 的地名也一樣
    const cards = [{ id: 'x-usa', lemma: 'États-Unis', pos: 'noun', gender: 'm', number: 'pl' }];
    expect(triples({ text: 'Je vais au États-Unis.', cards })).toEqual([['contraction', 'au États-Unis', 'aux États-Unis']]);
    expect(applyFirst('Je vais au États-Unis.')).toBe('Je vais aux États-Unis.');
    for (const s of ['Je vais aux États-Unis.', 'Il vient des États-Unis.']) expect(frRules(s), s).toEqual([]);
  });

  it("陰性或母音開頭的國名：au Italie → en Italie、au Iran → en Iran；du Italie → d'Italie；訊息寫出地名的規則；一般名詞照舊", () => {
    expect(triples('Je vais au Italie.')).toEqual([['contraction', 'au Italie', 'en Italie']]);
    expect(triples('Il habite au Iran.')).toEqual([['contraction', 'au Iran', 'en Iran']]);
    expect(triples('Je viens du Italie.')).toEqual([['contraction', 'du Italie', "d'Italie"]]);
    const [f] = frRules('Je vais au Italie.');
    expect(f.message).toContain('陰性或母音開頭的國名用 en');
    expect(f.message).toContain('複數');
    expect(f.message).toContain('aux');
    expect(f.message).not.toContain("à l'Italie");
    for (const s of ['Je vais en Italie.', "Je viens d'Italie.", 'Il habite en Iran.']) expect(frRules(s), s).toEqual([]);
    // 一般名詞（小寫、或有單字卡的普通名詞）照舊：先省略再縮合
    expect(triples('Je vais au aéroport.')).toEqual([['contraction', 'au aéroport', "à l'aéroport"]]);
    expect(triples('Il a du argent.')).toEqual([['contraction', 'du argent', "de l'argent"]]);
    const opera = [{ id: 'x-opera', lemma: 'opéra', pos: 'noun', gender: 'm' }];
    expect(triples({ text: 'Je vais au Opéra ce soir.', cards: opera })).toEqual([['contraction', 'au Opéra', "à l'Opéra"]]);
  });
});

describe('F-02 複驗：a → à 的時間說法加上 matin、soir、midi', () => {
  it('Merci, a demain matin !、À bientôt, a ce soir !、Merci, a midi !、Salut, a lundi soir ! 都要報；a 是動詞的句子照舊不報', () => {
    for (const s of ['Merci, a demain matin !', 'À bientôt, a ce soir !', 'Merci, a midi !', 'Salut, a lundi soir !', 'Merci, a demain après-midi !'])
      expect(triples(s), s).toEqual([['accent', 'a', 'à']]);
    for (const s of ['Paul, mon frère, a demain matin un examen.', 'Marie, ma sœur, a ce soir un rendez-vous.', 'Merci, à demain matin !', 'À midi !'])
      expect(frRules(s), s).toEqual([]);
  });
});

describe('F-04 第一輪審查：聽寫題念法一樣的寫法要有 accept（dictation-accept）', () => {
  const card = (id: string, lemma: string) => JSON.stringify({ id, lemma, pos: 'verb', verb: { class: 'er', aux: 'avoir' } });
  /** 一行一句（checkLines）跑一遍，回傳每一項 [規則, 第幾行] */
  const found = (lines: string[]) => {
    const r = checkLines(lines.join('\n'));
    return r.findings.map((f) => [f.rule, r.lineOf(f)]);
  };
  it('lemmas 漏列動詞時退回用全部的 -er 動詞卡：照樣要報（不會因為 lemmas 少寫 parler 就放過）', () => {
    expect(found([card('sample-9801', 'parler'), JSON.stringify({ fr: 'Il parle avec le serveur.', lemmas: ['il', 'avec', 'le', 'serveur'] })])).toEqual([['dictation-accept', 2]]);
    expect(found([card('sample-9801', 'parler'), JSON.stringify({ fr: 'Il parle avec le serveur.', accept: ['Ils parlent avec le serveur.'], lemmas: ['il', 'avec', 'le', 'serveur'] })])).toEqual([]);
  });
  it('geler 只在主詞是 il 時當非人稱：Elle gèle.、Ils gèlent. 要報；Il gèle.（天氣）不報', () => {
    const geler = card('sample-9802', 'geler');
    expect(found([geler, JSON.stringify({ fr: 'Elle gèle.', lemmas: ['elle', 'geler'] })])).toEqual([['dictation-accept', 2]]);
    expect(found([geler, JSON.stringify({ fr: 'Ils gèlent.', lemmas: ['il', 'geler'] })])).toEqual([['dictation-accept', 2]]);
    expect(found([geler, JSON.stringify({ fr: 'Il gèle.', lemmas: ['il', 'geler'] })])).toEqual([]);
    expect(found([geler, JSON.stringify({ fr: 'Elle gèle.', accept: ['Elles gèlent.'], lemmas: ['elle', 'geler'] })])).toEqual([]);
  });
});
