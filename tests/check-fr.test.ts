// 內容檢查（tools/check-fr.mjs）：規則表的例子、「正確句不能報錯」語料、fixture、舊 id、新詞、範例課
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { checkContent, kindOf, loadContent, readLock } from '../tools/check-fr.mjs';
import { FUNCTION_WORDS, SIMPLIFIED_ONLY, SPELLING_RULES } from '../tools/check-fr-rules.mjs';
import { buildLexicon, checkArticles } from '../src/lib/french.mjs';

/** 拿一個檔換掉內容裡的某個路徑，只回報那個檔的問題 */
function checkAs(path: string, doc: unknown) {
  const files = loadContent();
  files.set(path, typeof doc === 'string' ? doc : JSON.stringify(doc));
  return checkContent(files, { only: new Set([path]), lock: readLock() });
}
const rulesOf = (findings: { rule: string }[]) => [...new Set(findings.map((f) => f.rule))];
const SAMPLE = 'content/samples/000-sample.json';
const sampleVocab = JSON.parse(readFileSync('content/samples/000-vocab.json', 'utf8')).items;
const LEX = buildLexicon(sampleVocab);

/** 只有一句例句的範例課（fixture 的樣子） */
const oneLiner = (fr: string, lemmas: string[], zh = '例句。') => ({
  meta: { id: 0, unit: '範例', title: 'Essai', headline: '一句例句', summary: '測試用。', minutes: 10, goals: ['測試'], grammar: [], words: [], sample: true },
  sections: [{ id: 's', title: '例句', blocks: [{ type: 'examples', items: [{ fr, zh, lemmas }] }] }],
  homework: [],
});

describe('拼寫規則', () => {
  it('每條規則：做錯的例子都報錯、對的例子都不報錯，改成建議的寫法之後就沒有問題', () => {
    for (const r of SPELLING_RULES) {
      for (const bad of r.bad) {
        expect([...bad.matchAll(r.pattern)].length, `${r.id} 沒抓到：${bad}`).toBeGreaterThan(0);
        const fixed = bad.replace(r.pattern, r.fix as unknown as (...a: string[]) => string);
        expect([...fixed.matchAll(r.pattern)], `${r.id} 改完還有問題：${fixed}`).toEqual([]);
      }
      for (const good of r.good) expect([...good.matchAll(r.pattern)].map((m) => m[0]), `${r.id} 誤報：${good}`).toEqual([]);
    }
  });
});

describe('「正確句不能報錯」語料', () => {
  // 審稿抓到的誤報一律加進來
  const CORPUS = [
    "l'eau", "l'ami", "l'hôtel", 'le haricot', 'le yaourt', 'les amis', 'une amie', 'un ami', 'mon amie', 'ma mère', 'mes parents',
    'du sucre', "de l'eau", 'de la bière', 'au café', 'aux amis', 'à la table', "à l'hôtel", 'Je le vois.', 'Je la connais.', 'Je les attends.',
    "Qu'est-ce que c'est ?", "Aujourd'hui, il fait beau.", "Quelqu'un arrive.", 'Ça va ?', 'Très bien, merci.', 'À bientôt !', 'Il a demain un examen.',
    'Bonjour ! Je voudrais un café et un croissant.', 'Voici le café. Le sucre est sur la table.', 'Non, merci. Ma mère nous attend.',
    "J'aime le thé.", "Il n'est pas ici.", 'le onze novembre', 'Quoi ?!', 'Merci ! — De rien.',
  ];
  it('冠詞、省略、縮合、所有格、拼寫規則都是 0 項', () => {
    const found: string[] = [];
    for (const s of CORPUS) {
      for (const r of SPELLING_RULES) for (const m of s.matchAll(r.pattern)) found.push(`${s} → [${r.id}] ${m[0]}`);
      for (const p of checkArticles(s, LEX)) found.push(`${s} → [${p.rule}] ${p.found}`);
    }
    expect(found).toEqual([]);
  });

  it('整個流程（課文裡的一句）也是 0 項', () => {
    for (const s of CORPUS) expect(checkAs(SAMPLE, oneLiner(s, ['café'])), s).toEqual([]);
  });
});

describe('做錯的內容會報錯（tools/prove-checks.mjs 也證明一次）', () => {
  it('陰陽性、省略、縮合、所有格、漏打重音、簡體字、選項重複', () => {
    expect(rulesOf(checkAs(SAMPLE, oneLiner('La sucre est sur la table.', ['sucre', 'être', 'table'])))).toEqual(['article']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Le ami prend un café.', ['ami', 'prendre', 'café'])))).toEqual(['elision']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Je prends de le sucre.', ['prendre', 'sucre'])))).toEqual(['contraction']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('La ma mère attend.', ['mon', 'mère', 'attendre'])))).toEqual(['possessive']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Ma amie attend.', ['mon', 'amie', 'attendre'])))).toEqual(['possessive']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Un cafe, merci.', ['café', 'merci'])))).toEqual(['missing-accent']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café.', ['voici', 'café'], '我们的咖啡來了。')))).toEqual(['simplified']);
    expect(rulesOf(checkAs(SAMPLE, readFileSync('tests/fixtures/content/duplicate-options.json', 'utf8')))).toEqual(['duplicate-options']);
  });

  it('中文欄位裡 [[ ]] 標起來的法文也檢查', () => {
    const doc = oneLiner('Voici le café.', ['voici', 'café'], '咖啡來了（[[Ca va ?]]）。');
    expect(rulesOf(checkAs(SAMPLE, doc))).toEqual(['missing-accent']);
  });

  it('新詞沒有單字卡：第 1 課用了第 2 課以後才教（或沒有卡）的字', () => {
    const lesson = JSON.parse(readFileSync('content/lessons/001.json', 'utf8'));
    lesson.sections[0].blocks[0].lines[0].lemmas.push('café');
    const f = checkAs('content/lessons/001.json', lesson);
    expect(rulesOf(f)).toEqual(['new-word']);
    expect(f[0].message).toContain('content/vocab/001.json');
    // 功能詞不用卡
    expect([...FUNCTION_WORDS]).toEqual(expect.arrayContaining(['le', 'de', 'je', 'et', 'ne', 'pas', 'ça']));
  });

  it('舊 id 不能改：原形被改、卡片被刪都報錯；新加的卡不用先登記', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    const renamed = structuredClone(vocab);
    renamed.items[2].lemma = 'coucou';
    expect(rulesOf(checkAs('content/vocab/001.json', renamed))).toEqual(['locked-id']);
    const removed = structuredClone(vocab);
    removed.items = removed.items.filter((it: { id: string }) => it.id !== 'a1-0005');
    // 第 1 課還列著 a1-0005：課文也會報「對不到單字卡」（只看單字檔的問題）
    expect(rulesOf(checkAs('content/vocab/001.json', removed))).toEqual(['locked-id']);
    const added = structuredClone(vocab);
    added.items.push({ id: 'a1-0099', lemma: 'oui', pos: 'adverb', zh: '是；對', level: 'A1', lesson: 1 });
    expect(checkAs('content/vocab/001.json', added)).toEqual([]);
  });

  it('格式錯：欄位拼錯、少了 lemmas、題目的答案編號超出選項、動詞的變化類別', () => {
    const doc = oneLiner('Voici le café.', ['voici', 'café']);
    (doc.sections[0].blocks[0].items[0] as Record<string, unknown>).zh_tw = '多的欄位';
    expect(rulesOf(checkAs(SAMPLE, doc))).toEqual(['schema']);
    const drill = JSON.parse(readFileSync('tests/fixtures/content/duplicate-options.json', 'utf8'));
    drill.sections[0].blocks[0].items[0].options = ['le', 'la'];
    drill.sections[0].blocks[0].items[0].answer = 5;
    expect(rulesOf(checkAs(SAMPLE, drill))).toEqual(['schema']);
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    vocab.items[7].verb = { class: 'are', aux: 'essere' };
    expect(rulesOf(checkAs('content/vocab/001.json', vocab))).toEqual(['schema']);
  });
});

describe('拼寫與標點', () => {
  const drillDoc = (item: Record<string, unknown>) => ({
    ...oneLiner('Voici le café.', ['voici', 'café']),
    sections: [{ id: 's', title: '練習', blocks: [{ type: 'drill', items: [item] }] }],
  });

  it('重音方向、À、省略號後多空白、全形標點、標點前後的空格、大陸用語', () => {
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Ma mére attend.', ['mon', 'mère', 'attendre'])))).toEqual(['accent-direction']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('A bientôt, merci !', ['merci'])))).toEqual(['a-grave']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner("Voici l' eau.", ['voici', 'eau'])))).toEqual(['apostrophe-space']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café！', ['voici', 'café'])))).toEqual(['fullwidth-punct']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici !Le café.', ['voici', 'café'])))).toEqual(['punct-space']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café!', ['voici', 'café'])))).toEqual(['space-before']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café , merci.', ['voici', 'café', 'merci'])))).toEqual(['spacing']);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café.', ['voici', 'café'], '咖啡和酸奶。')))).toEqual(['mainland-term']);
  });

  it("排列題照畫面的接法檢查：拆在省略號的詞塊接起來是 l'sucre，會報省略", () => {
    const item = { kind: 'order', zh: '糖在這裡。', tiles: ["L'", 'sucre', 'est', 'ici.'], lemmas: ['sucre', 'être'] };
    expect(rulesOf(checkAs(SAMPLE, drillDoc(item)))).toEqual(['elision']);
  });

  it('考拼寫的選擇題（spellingOptions）：故意寫錯的選項不報；說明裡用 {{ }} 標的錯誤寫法也不報', () => {
    const item = { kind: 'choice', q: '哪一個寫法對？', options: ['très', 'trés'], answer: 0, why: '{{trés}} 的重音方向錯了。', spellingOptions: true, lemmas: ['bien'] };
    expect(checkAs(SAMPLE, drillDoc(item))).toEqual([]);
    const { spellingOptions: _s, ...plain } = item;
    void _s;
    expect(rulesOf(checkAs(SAMPLE, drillDoc(plain)))).toEqual(['accent-direction']);
  });

  it('lemma 可以有空格和連字號（au revoir、de rien、week-end）', () => {
    const hyphen = oneLiner('Voici le café.', ['voici', 'café', 'week-end']);
    expect(rulesOf(checkAs(SAMPLE, hyphen))).toEqual(['new-word']);
    expect(checkAs(SAMPLE, oneLiner('Merci ! — De rien.', ['merci', 'de rien']))).toEqual([]);
  });

  it('單字卡要寫課次；課文的 meta.id 要和檔名一樣', () => {
    const vocab = JSON.parse(readFileSync('content/vocab/001.json', 'utf8'));
    delete vocab.items[6].lesson;
    expect(rulesOf(checkAs('content/vocab/001.json', vocab))).toEqual(['lesson-mismatch']);
    const lesson = JSON.parse(readFileSync('content/lessons/001.json', 'utf8'));
    lesson.meta.id = 2;
    expect(rulesOf(checkAs('content/lessons/001.json', lesson))).toContain('schema');
  });

  it("省略的字接子音一定錯（沒有單字卡的字也報）", () => {
    const f = checkAs(SAMPLE, oneLiner("Je prends l'train.", ['prendre']));
    expect(rulesOf(f)).toEqual(['elision']);
    expect(f[0].message).toContain("只能接母音或不發音的 h 開頭的字");
  });
});

describe('中文欄位', () => {
  it('大陸用語只報沒有別的意思的詞：今天早上好冷、等於默認了、台語叫土豆都不報', () => {
    for (const zh of ['今天早上好冷，我們去喝杯咖啡吧。', '他沒有回答，等於默認了。', '我喜歡吃花生，台語叫土豆。'])
      expect(checkAs(SAMPLE, oneLiner('Voici le café.', ['voici', 'café'], zh)), zh).toEqual([]);
    expect(rulesOf(checkAs(SAMPLE, oneLiner('Voici le café.', ['voici', 'café'], '看一段視頻。')))).toEqual(['mainland-term']);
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
    expect(Object.keys(lock)).toEqual(expect.arrayContaining(['a1-0001', 'a1-0002', 'a1-0003', 'a1-0004', 'a1-0005', 'a1-0006']));
    expect(lock['a1-0003'].lemma).toBe('salut');
  });

  it('簡體字表只收台灣不用的字（台、里、后、干、只、余、云、几、于、斗、才、面都不在裡面）', () => {
    for (const ch of '台里后干只余云几于斗才面胜丰') expect(SIMPLIFIED_ONLY.includes(ch), ch).toBe(false);
    expect(new Set(SIMPLIFIED_ONLY).size).toBe([...SIMPLIFIED_ONLY].length);
  });

  it('命令列：沒有問題結束碼 0、有問題 1、用法錯 2', () => {
    const run = (...args: string[]) => spawnSync(process.execPath, ['tools/check-fr.mjs', ...args], { encoding: 'utf8' });
    const ok = run();
    expect(ok.status).toBe(0);
    expect(ok.stdout).toMatch(/沒有問題（8 個檔：課文 3、單字 3、範例 2）/);
    const bad = run('--files', 'tests/fixtures/content/article.json', '--as', SAMPLE);
    expect(bad.status).toBe(1);
    expect(bad.stdout).toContain('[article] 冠詞推導');
    expect(bad.stdout).toContain('「La sucre」→「Le sucre」');
    expect(run('--as', 'nowhere.json', '--files', 'x').status).toBe(2);
  });
});
