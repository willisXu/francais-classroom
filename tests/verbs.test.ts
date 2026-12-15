// 動詞（F-03）：引擎（src/lib/verbs.mjs）的變化、公開題、驗收用的 tools/holdout.mjs，和 #/verbs 的出題（src/lib/verbDrill.ts）。
// 還原成原形在 tests/lemmatize.test.ts；內容檢查接上原形在 tests/check-fr.test.ts。
import { afterAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { agree, BOTH_AUX, conjugate, IRREGULAR, knowsVerb, PERSONS, TenseNotReady, UnknownVerb, verbInfo, withSubject, type Person, type Tense } from '../src/lib/verbs.mjs';
import { allDrillVerbs, asWrite, BUILTIN_VERBS, drillVerbs, ROUND_TENSES, soundKey, verbQuestion, verbRound, wrongForms } from '../src/lib/verbDrill';
import { lintSource } from '../tools/lint-rules.mjs';
import fixture from './fixtures/verbs-public.json';

const six = (verb: string) => PERSONS.map((p) => conjugate(verb, 'present', p)).join(' ');
const READY: Tense[] = ['present', 'passe-compose', 'futur-proche', 'passe-recent'];

describe('現在式', () => {
  it('規則的 -er、-ir（finir）、-re（attendre）', () => {
    expect(six('parler')).toBe('parle parles parle parlons parlez parlent');
    expect(six('finir')).toBe('finis finis finit finissons finissez finissent');
    expect(six('attendre')).toBe('attends attends attend attendons attendez attendent');
  });
  it('-er 的拼字變化：mangeons、commençons、achète、appelle、préfère、envoie；créer、étudier 不受影響', () => {
    expect(six('manger')).toBe('mange manges mange mangeons mangez mangent');
    expect(six('commencer')).toBe('commence commences commence commençons commencez commencent');
    expect(six('acheter')).toBe('achète achètes achète achetons achetez achètent');
    expect(six('appeler')).toBe('appelle appelles appelle appelons appelez appellent');
    expect(six('jeter')).toBe('jette jettes jette jetons jetez jettent');
    expect(six('préférer')).toBe('préfère préfères préfère préférons préférez préfèrent');
    expect(six('protéger')).toBe('protège protèges protège protégeons protégez protègent');
    expect(six('envoyer')).toBe('envoie envoies envoie envoyons envoyez envoient');
    expect(six('créer')).toBe('crée crées crée créons créez créent');
    expect(six('étudier')).toBe('étudie étudies étudie étudions étudiez étudient');
  });
  it('A1 的不規則動詞都有，六個人稱、分詞都填了；加字首的照原來的變（comprendre、décrire、découvrir）', () => {
    for (const v of ['être', 'avoir', 'aller', 'faire', 'venir', 'prendre', 'pouvoir', 'vouloir', 'devoir', 'savoir', 'connaître', 'mettre', 'dire', 'voir', 'boire', 'lire', 'écrire', 'sortir', 'partir', 'dormir', 'ouvrir'])
      expect(Object.keys(IRREGULAR), v).toContain(v);
    for (const [v, { present, pp }] of Object.entries(IRREGULAR)) {
      expect(present, v).toHaveLength(6);
      expect(pp, v).toMatch(/^\p{L}+$/u);
    }
    expect(six('comprendre')).toBe('comprends comprends comprend comprenons comprenez comprennent');
    expect(six('décrire')).toBe('décris décris décrit décrivons décrivez décrivent');
    expect(six('découvrir')).toBe('découvre découvres découvre découvrons découvrez découvrent');
  });
  it('反身動詞：代名詞跟著人稱，母音前省略', () => {
    expect(six('se lever')).toBe('me lève te lèves se lève nous levons vous levez se lèvent');
    expect(six("s'appeler")).toBe("m'appelle t'appelles s'appelle nous appelons vous appelez s'appellent");
  });
});

describe('複合過去式、近未來、剛剛過去', () => {
  it('助動詞 avoir：分詞不變；不規則分詞 pris、fait、eu、été', () => {
    expect(PERSONS.map((p) => conjugate('manger', 'passe-compose', p, { gender: 'f' })).join(', ')).toBe('ai mangé, as mangé, a mangé, avons mangé, avez mangé, ont mangé');
    expect(['prendre', 'faire', 'avoir', 'être'].map((v) => conjugate(v, 'passe-compose', '1s'))).toEqual(['ai pris', 'ai fait', 'ai eu', 'ai été']);
  });
  it('助動詞 être：分詞跟著主詞的性別、單複數；沒給性別算陽性', () => {
    expect(conjugate('tomber', 'passe-compose', '3s', { gender: 'f' })).toBe('est tombée');
    expect(conjugate('tomber', 'passe-compose', '3s')).toBe('est tombé');
    expect(conjugate('aller', 'passe-compose', '3p', { gender: 'm' })).toBe('sont allés');
    expect(conjugate('naître', 'passe-compose', '1p', { gender: 'f' })).toBe('sommes nées');
    expect(conjugate('se lever', 'passe-compose', '1s', { gender: 'f' })).toBe('me suis levée');
    expect(agree('pris', 'm', true)).toBe('pris');
    expect(agree('dû', 'f')).toBe('due');
  });
  it("近未來 aller＋原形、剛剛過去 venir de＋原形（母音前 d'；反身代名詞跟著人稱）", () => {
    expect(conjugate('manger', 'futur-proche', '1s')).toBe('vais manger');
    expect(conjugate('se lever', 'futur-proche', '1p')).toBe('allons nous lever');
    expect(conjugate('manger', 'passe-recent', '3p')).toBe('viennent de manger');
    expect(conjugate('arriver', 'passe-recent', '1s')).toBe("viens d'arriver");
  });
  it('se 是間接受詞的反身動詞：分詞不變（elles se sont parlé），練習不把對的當錯的', () => {
    expect(conjugate('se parler', 'passe-compose', '3p', { gender: 'f' })).toBe('se sont parlé');
    expect(conjugate('se téléphoner', 'passe-compose', '1p', { gender: 'f' })).toBe('nous sommes téléphoné');
    const q = verbQuestion({ lemma: 'se parler', zh: '互相說話' }, 'passe-compose', '3p', 'f', 'write');
    expect(q).toMatchObject({ answer: 'se sont parlé' });
    expect(q!.options).toContain('se sont parlées');
  });
  it('se 要看整句才知道是哪一種受詞的（se rappeler）：不出複合過去式', () => {
    expect(conjugate('se rappeler', 'passe-compose', '3s', { gender: 'f' })).toBe("s'est rappelé");
    expect(verbQuestion({ lemma: 'se rappeler', zh: '記得' }, 'passe-compose', '3s', 'f', 'write')).toBeNull();
    expect(verbQuestion({ lemma: 'se rappeler', zh: '記得' }, 'present', '3s', 'f', 'write')?.answer).toBe('se rappelle');
  });
  it('容易推錯的 -er：étiquette、rejette；retomber、apparaître 用 être', () => {
    expect(['étiqueter', 'empaqueter', 'rejeter'].map((v) => conjugate(v, 'present', '1s'))).toEqual(['étiquette', 'empaquette', 'rejette']);
    expect(['déléguer', 'disséquer', 'sevrer'].map((v) => conjugate(v, 'present', '1s'))).toEqual(['délègue', 'dissèque', 'sèvre']);
    expect(conjugate('déléguer', 'present', '1p')).toBe('déléguons');
    expect(conjugate('se souvenir', 'passe-compose', '3s', { gender: 'f' })).toBe("s'est souvenue");
    expect(conjugate('retomber', 'passe-compose', '3s')).toBe('est retombé');
    expect(conjugate('apparaître', 'passe-compose', '3s')).toBe('est apparu');
  });
  it('還沒做的時態、不認得的動詞、寫錯的人稱都丟錯，不硬推', () => {
    expect(() => conjugate('parler', 'imparfait', '1s')).toThrow(TenseNotReady);
    for (const v of ['résoudre', 'falloir', 'blabla', '']) expect(() => conjugate(v, 'present', '1s'), v).toThrow(UnknownVerb);
    expect(() => conjugate('parler', 'present', '4s' as Person)).toThrow();
    expect(() => conjugate('parler', 'toString' as Tense, '1s')).toThrow();
    expect(knowsVerb('constructor')).toBe(false);
  });
  it('加主詞：母音前 je 省略', () => {
    expect(withSubject('1s', 'ai mangé')).toBe("j'ai mangé");
    expect(withSubject('3s', 'est tombée', 'f')).toBe('elle est tombée');
    expect(withSubject('1s', 'me lève')).toBe('je me lève');
  });
});

describe('公開題（tests/fixtures/verbs-public.json）', () => {
  it('至少 12 題、兩種時態都有、至少 2 題 être 的分詞要變、每題寫出處', () => {
    expect(fixture.items.length).toBeGreaterThanOrEqual(12);
    expect(new Set(fixture.items.map((i) => i.tense))).toEqual(new Set(['present', 'passe-compose']));
    expect(fixture.items.filter((i) => i.aux === 'être' && (i.gender === 'f' || i.person.endsWith('p'))).length).toBeGreaterThanOrEqual(2);
    for (const i of fixture.items) expect(i.source, i.id).toMatch(/^https:\/\//);
  });
  it.each(fixture.items.map((i) => [i.id, i] as const))('%s', (_id, i) => {
    expect(conjugate(i.verb, i.tense as Tense, i.person as Person, { gender: (i.gender ?? 'm') as 'm' | 'f' })).toBe(i.expect);
    if (i.aux) expect(verbInfo(i.verb)).toMatchObject({ aux: i.aux, pp: i.participle });
  });
});

describe('tools/holdout.mjs', { timeout: 60_000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'fra-holdout-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const run = (doc: unknown) => {
    const file = join(dir, 'q.json');
    writeFileSync(file, typeof doc === 'string' ? doc : JSON.stringify(doc));
    return spawnSync(process.execPath, ['tools/holdout.mjs', file], { encoding: 'utf8' });
  };
  const item = { id: 'a', verb: 'tomber', tense: 'passe-compose', person: '3s', gender: 'f', expect: 'est tombée' };
  it('全對：最後一行 HOLDOUT PASS、結束碼 0；空白、NFD 的寫法照樣算對，多的欄位不看', () => {
    const r = run({ lang: 'fr', items: [item, { ...item, id: 'b', expect: ' est  tombée '.normalize('NFD'), aux: '亂寫', source: 1 }] });
    expect(r.status).toBe(0);
    const lines = r.stdout.trim().split('\n');
    expect(lines).toHaveLength(3);
    for (const must of ['a', 'tomber', 'passe-compose', '3s', 'est tombée', '對']) expect(lines[0]).toContain(must);
    expect(lines.at(-1)).toBe('HOLDOUT PASS');
  });
  it('有錯（含不認得的動詞）：HOLDOUT FAIL N、結束碼 1；少了重音也算錯；gender 沒寫算陽性', () => {
    const r = run({ lang: 'fr', items: [{ ...item, expect: 'est tombee' }, { ...item, verb: 'blabla' }, { ...item, gender: undefined, expect: 'est tombé' }] });
    expect(r.status).toBe(1);
    expect(r.stdout.trim().split('\n').at(-1)).toBe('HOLDOUT FAIL 2');
  });
  it('格式不對、讀不到：結束碼 2', () => {
    for (const bad of ['{', { lang: 'xx', items: [item] }, { lang: 'fr' }, { lang: 'fr', items: [] }, { lang: 'fr', items: [null] }, { lang: 'fr', items: [{ ...item, tense: 'imparfait' }] }, { lang: 'fr', items: [{ ...item, person: '1' }] }, { lang: 'fr', items: [{ ...item, gender: 'x' }] }, { lang: 'fr', items: [{ ...item, expect: undefined }] }])
      expect(run(bad).status, JSON.stringify(bad)).toBe(2);
    expect(spawnSync(process.execPath, ['tools/holdout.mjs', join(dir, 'none.json')]).status).toBe(2);
    expect(spawnSync(process.execPath, ['tools/holdout.mjs']).status).toBe(2);
  });
});

describe('動詞練習的題目', { timeout: 60_000 }, () => {
  const every = BUILTIN_VERBS.flatMap((v) => READY.flatMap((t) => PERSONS.flatMap((p) => (['m', 'f'] as const).flatMap((g) => (['write', 'listen'] as const).map((m) => verbQuestion(v, t, p, g, m))))).filter((q) => q !== null));
  it('內建的動詞引擎都認得、不重複；每一個都出得了「寫」和「聽」的現在式、複合過去式', () => {
    expect(new Set(BUILTIN_VERBS.map((v) => v.lemma)).size).toBe(BUILTIN_VERBS.length);
    for (const v of BUILTIN_VERBS) for (const t of ['present', 'passe-compose'] as const) for (const p of PERSONS) for (const m of ['write', 'listen'] as const) expect(verbQuestion(v, t, p, 'f', m), `${m} ${t} ${p} ${v.lemma}`).not.toBeNull();
  });
  it('每一題：答案是引擎算的、只出現一次，選項 3～4 個不重複', () => {
    for (const q of every) {
      expect(q.answer, q.id).toBe(conjugate(q.verb.lemma, q.tense, q.person, { gender: q.gender }));
      expect(q.options.filter((o) => o === q.answer), q.id).toHaveLength(1);
      expect(new Set(q.options).size, q.id).toBe(q.options.length);
      expect(q.options.length, q.id).toBeGreaterThanOrEqual(3);
      expect(q.options.length, q.id).toBeLessThanOrEqual(4);
      expect(q.why, q.id).not.toBe('');
    }
  });
  it('同一個動詞其他人稱的寫法不當錯的選項（兩種性別都算）', () => {
    for (const q of every) {
      const others = new Set(PERSONS.filter((p) => p !== q.person).flatMap((p) => (['m', 'f'] as const).map((g) => conjugate(q.verb.lemma, q.tense, p, { gender: g }))));
      expect(q.options.filter((o) => o !== q.answer && others.has(o)), q.id).toEqual([]);
    }
  });
  it('現在式的錯選項不會剛好是虛擬式的正確寫法（que je parte、que tu dises）', () => {
    for (const v of BUILTIN_VERBS.filter((x) => verbInfo(x.lemma).group !== 'er' && !['être', 'avoir', 'aller'].includes(x.lemma))) {
      const { inf } = verbInfo(v.lemma);
      const stem = conjugate(inf, 'present', '3p').slice(0, -3);
      const real = inf === 'faire' ? ['fasse', 'fasses', 'fassent'] : [`${stem}e`, `${stem}es`];
      for (const p of PERSONS) expect(wrongForms(v.lemma, 'present', p, 'm').filter((w) => real.includes(w)), `${v.lemma} ${p}`).toEqual([]);
    }
  });
  it('「寫」的錯選項不會剛好是未來式、簡單過去式的正確寫法（nous finirons、je vendis、il parla）', () => {
    for (const v of BUILTIN_VERBS) {
      const { inf, group, pp } = verbInfo(v.lemma);
      if (group === 'irr') continue;
      const fut = inf.replace(/e$/, '');
      const stem = inf.slice(0, -2);
      const real = [...['ai', 'as', 'a', 'ons', 'ez', 'ont'].map((e) => fut + e), ...(group === 'er' ? ['ai', 'as', 'a'] : group === 're' ? ['is', 'it', 'irent'] : []).map((e) => stem + e)].filter((w) => w !== pp);
      for (const p of PERSONS) expect(wrongForms(v.lemma, 'present', p, 'm').filter((w) => real.includes(w.replace(/^\S+ |^[mts]'/, ''))), `${v.lemma} ${p}`).toEqual([]);
    }
  });
  it('常見的錯都出得到：être／avoir 用反、prendu、faisé、eu／été 用反、mangons、achete、分詞沒有跟著變', () => {
    expect(wrongForms('tomber', 'passe-compose', '3s', 'f')).toEqual(expect.arrayContaining(['a tombé', 'est tombé']));
    expect(wrongForms('prendre', 'passe-compose', '1s', 'm')).toEqual(expect.arrayContaining(['suis pris', 'ai prendu']));
    expect(wrongForms('faire', 'passe-compose', '1s', 'm')).toContain('ai faisé');
    expect(wrongForms('être', 'passe-compose', '1s', 'm')).toContain('ai eu');
    expect(wrongForms('avoir', 'passe-compose', '1s', 'm')).toContain('ai été');
    expect(wrongForms('être', 'present', '3p', 'm')).toContain('ont');
    expect(wrongForms('manger', 'present', '1p', 'm')).toContain('mangons');
    expect(wrongForms('acheter', 'present', '1s', 'm')).toContain('achete');
    expect(wrongForms('manger', 'futur-proche', '1s', 'm')).toContain('vais mangé');
    // 有受詞時用 avoir 也對的（J'ai sorti le chien.）：助動詞用反不當錯；je paye 也對
    for (const v of BUILTIN_VERBS.filter((x) => BOTH_AUX.has(x.lemma))) expect(wrongForms(v.lemma, 'passe-compose', '3s', 'm').filter((w) => w.startsWith('a '))).toEqual([]);
    expect(wrongForms('payer', 'present', '1s', 'm')).not.toContain('paye');
  });
  it('「聽」的選項念起來都不一樣，也和答案不一樣（parle／parles／parlent、mangé／manger、tombé／tombée 當成一樣）', () => {
    expect(new Set(['parle', 'parles', 'parlent'].map(soundKey)).size).toBe(1);
    expect(new Set(['est tombé', 'est tombée', 'est tomber'].map(soundKey)).size).toBe(1);
    expect(soundKey('prend')).toBe(soundKey('prends'));
    // 同音的照真的念法寫死，不拿 soundKey 自己檢查自己
    for (const [x, y] of [['fais', 'faie'], ['sais', 'saies'], ['connaît', 'connaie'], ['vois', 'voys'], ['crois', 'croys']]) expect(soundKey(x), `${x} ${y}`).toBe(soundKey(y));
    expect(soundKey('attend')).not.toBe(soundKey('attendent'));
    expect(soundKey('ont')).not.toBe(soundKey('sont'));
    expect(soundKey('mangeons')).not.toBe(soundKey('mangons'));
    for (const q of every.filter((x) => x.mode === 'listen')) expect(new Set(q.options.map(soundKey)).size, `${q.id} ${q.options}`).toBe(q.options.length);
  });
  it('分詞要看性別的題目寫明男生、女生；看不出性別又不用變的不出兩次', () => {
    const tomber = BUILTIN_VERBS.find((v) => v.lemma === 'tomber')!;
    expect(verbQuestion(tomber, 'passe-compose', '1s', 'f', 'write')).toMatchObject({ subject: 'je', subjectZh: '我（女生）', answer: 'suis tombée', full: 'je suis tombée' });
    expect(verbQuestion(tomber, 'present', '1s', 'f', 'write')).toMatchObject({ subjectZh: '我', gender: 'm' });
  });
  it('一輪 10 題，寫、聽各半，現在式和複合過去式為主；沒有法文語音時全部是「寫」；題目不重複', () => {
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 50; i++) {
      const r = verbRound(allDrillVerbs(), { rand });
      expect(r).toHaveLength(ROUND_TENSES.length);
      expect(r.filter((q) => q.mode === 'listen')).toHaveLength(ROUND_TENSES.length / 2);
      expect(r.map((q) => q.tense).sort()).toEqual([...ROUND_TENSES].sort());
      expect(new Set(r.map((q) => q.id)).size).toBe(r.length);
      expect(verbRound(allDrillVerbs(), { voice: false, rand }).every((q) => q.mode === 'write')).toBe(true);
      for (const q of r) expect(asWrite(q)).toMatchObject({ mode: 'write', answer: q.answer, person: q.person });
    }
  });
  it('課程單字卡的動詞也出題（引擎不認得的、內建已有的不加）', () => {
    const card = (lemma: string, pos = 'verb') => ({ id: 'a1-9999', lemma, pos, zh: '測試', level: 'A1' }) as never;
    const added = drillVerbs([card('chanter'), card('falloir'), card('parler'), card('porte', 'noun')]).slice(BUILTIN_VERBS.length);
    expect(added.map((v) => v.lemma)).toEqual(['chanter']);
    // 單字卡寫的助動詞和引擎不一樣：不出題
    expect(drillVerbs([{ ...(card('chanter') as object), verb: { class: 'er', aux: 'être' } } as never])).toHaveLength(BUILTIN_VERBS.length);
    expect(drillVerbs([{ ...(card('chanter') as object), verb: { class: 'er', aux: 'both' } } as never])).toHaveLength(BUILTIN_VERBS.length);
  });
  it('每題只記一次：頁面用 onceEach 包住 logActivity（log-once 規則看得到）', () => {
    const src = readFileSync('src/pages/Verbs.tsx', 'utf8');
    expect(src).toContain("if (shouldLog(q.id)) logActivity('verb')");
    expect(lintSource(src, 'src/pages/Verbs.tsx')).toEqual([]);
    expect(lintSource(src.replace('if (shouldLog(q.id)) ', ''), 'src/pages/Verbs.tsx').map((p) => p.rule)).toContain('log-once');
  });
});
