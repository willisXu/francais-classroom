// 內容檢查（tools/check-fr.mjs）：規則表的例子、fixture、舊 id、新詞、範例課，以及 F-02 的法文規則每一條會報錯的例子
// （任務卡 T-0035 列的寫法）。正確句子的 0 誤報語料在 tests/check-fr-corpus.test.ts。
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkContent, checkLines, kindOf, loadContent, readLock, RULES } from '../tools/check-fr.mjs';
import { FRENCH_RULES, FUNCTION_WORDS, MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES, exampleContext, frenchProblems } from '../tools/check-fr-rules.mjs';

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

  it('語言中立的排版規則照舊；法文規則（F-02）是另一張表，範本帶來的規則名稱都沒有', () => {
    expect(SPELLING_RULES.map((r) => r.id)).toEqual(['fullwidth-punct', 'punct-space', 'apostrophe-typographic', 'spacing']);
    expect(FRENCH_RULES.map((r) => r.id)).toEqual(['elision', 'contraction', 'vowel-form', 'article-gender', 'negation-de', 'accent', 'inversion', 'number', 'capital', 'punct-fr', 'marks', 'say-needed']);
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

  it('單字卡的格式：名詞要有陰陽性；動詞的類別、助動詞照法文；代動詞的助動詞是 être', () => {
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
    expect(checkAs(SAMPLE, answersDoc(['Je ne mange pas du pain.']))[0]).toMatchObject({ found: 'du', fix: 'de' });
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

  it('plural 不規則才寫：規則的（加 s；s、x、z 結尾不變）寫了算錯；名詞片語一定要寫', () => {
    expect(rulesOf(withCard({ id: 'sample-0901', lemma: 'gâteau', pos: 'noun', gender: 'm', plural: 'gâteaux' }))).toEqual([]);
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
    const files = loadContent();
    files.set(VOCAB, JSON.stringify(v));
    files.set(SAMPLE, JSON.stringify(answersDoc(["Voilà l'hippie.", 'Voilà le hippie.'])));
    expect(checkContent(files, { only: new Set([SAMPLE]), lock: readLock() }).map((f) => `${f.rule} ${f.found}`)).toEqual(["elision l'hippie"]);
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
