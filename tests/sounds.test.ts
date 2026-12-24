// 發音表與對比練習（F-04）：資料完整（例字附中文、IPA、拼寫通過內容檢查的規則、中文是台灣繁體）、規劃要的組與說明方式、
// 對比練習是任務卡列的那幾組、出題不重複上一題、聽錯的組進錯題本（錯題本與首頁的題數）；
// 沒有法文語音（測試環境不能發音）時頁面照常畫出來：發音鍵換成說明卡、對比練習先不出題；有語音時有播放鍵。IPA 預設顯示、設定可以關。
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import data from '../src/data/sounds.json';
import routes from '../docs/features/routes.json';
import { SEEDS } from '../tools/fra-seeds.mjs';
import { ipaText, nextContrast, type ContrastQuestion } from '../src/lib/sounds';
import { onceEach } from '../src/lib/once';
import { SOUND_GOAL, todayTasks } from '../src/lib/today';
import { studyDayKey } from '../src/lib/date';
import { readFileSync } from 'node:fs';
import { mistakeCount, soundMistakes } from '../src/lib/mistakes';
import { clearSoundMiss, lastExportStore, missStore, recordSoundMiss, resetAllProgress, settingsStore, updateSettings } from '../src/state';
import { MAINLAND_TERMS, SIMPLIFIED_ONLY, SPELLING_RULES, frenchProblems } from '../tools/check-fr-rules.mjs';
import { AppRoutes } from '../src/App';
import { fakeStorage } from './fakeStorage';
import { fakeVoice, loadSpeech } from './fakeSpeech';

const HAN = /\p{Script=Han}/u;
type Word = { fr: string; zh: string; ipa?: string };
const rule = (group: string, spell: string) => data.groups.find((g) => g.id === group)?.rules.find((r) => r.spell === spell);

describe('發音表的資料', () => {
  it('六組：母音、鼻母音、R、不發音的字尾、ch／gn／ill／qu／ç／g、連音滑音省略；每一條都有寫法、說明、IPA、至少兩個例字（附中文）', () => {
    expect(data.groups.map((g) => g.id)).toEqual(['vowels', 'nasals', 'r', 'silent', 'letters', 'linking']);
    for (const g of data.groups) {
      expect(g.title && g.intro, g.id).toBeTruthy();
      for (const r of g.rules) {
        expect(r.spell && r.approx && r.ipa, `${g.id} ${r.spell}`).toBeTruthy();
        expect(r.examples.length, `${g.id} ${r.spell}`).toBeGreaterThanOrEqual(2);
        for (const e of r.examples as Word[]) {
          expect(e.fr, r.spell).toMatch(/^[\p{L}' -]+$/u);
          expect(e.zh, `${e.fr} 要附中文`).toMatch(HAN);
        }
      }
    }
  });

  it('寫法照任務卡：ch、gn、ill、qu、ç、g 與 ge／gu 都有一列', () => {
    const spells = data.groups.find((g) => g.id === 'letters')!.rules.map((r) => r.spell);
    for (const s of ['ch', 'gn', 'ill、il', 'qu', 'ç', 'g（e、i、y 前）', 'g（a、o、u 和子音前）', 'gu（e、i 前）', 'ge（a、o 前）']) expect(spells).toContain(s);
  });

  it('中文說明是起點：u 用注音ㄩ記；鼻母音、eu、R 用口型說明', () => {
    expect(rule('vowels', 'u、û')?.approx).toContain('ㄩ');
    expect(rule('vowels', 'eu、œu')?.approx).toContain('口型');
    for (const r of data.groups.find((g) => g.id === 'nasals')!.rules) expect(r.approx, r.spell).toContain('口型');
    expect(rule('r', 'r、rr')?.approx).toContain('口型');
  });

  it('連音分三類（一定要連、可連可不連、不能連）各有例子，另有滑音、省略；連音的例子附 IPA', () => {
    const linking = data.groups.find((g) => g.id === 'linking')!.rules;
    expect(linking.map((r) => r.spell)).toEqual(['連音：一定要連', '連音：可連可不連', '連音：不能連', '滑音', '省略']);
    for (const r of linking) for (const e of r.examples as Word[]) expect(e.ipa, e.fr).toBeTruthy();
  });

  it('不發音的字尾：-er 的 r 多半不念（parler、premier），mer、hiver 才念', () => {
    const er = rule('silent', '-er')!;
    const ex = (er.examples as Word[]).map((e) => e.fr);
    expect(ex).toEqual(expect.arrayContaining(['parler', 'premier', 'mer', 'hiver']));
    expect(er.approx).toMatch(/r 不念/);
    expect(er.approx).toMatch(/mer、hiver/);
  });

  it('例字和對比詞的拼寫通過內容檢查的規則（ça 不是 ca、sœur 不是 soeur、l\'ami 不是 le ami）', () => {
    const words = [...data.groups.flatMap((g) => g.rules.flatMap((r) => r.examples.map((e) => e.fr))), ...data.contrasts.flatMap((c) => c.words.map((w) => w.fr))];
    for (const w of words) {
      for (const r of SPELLING_RULES) {
        r.pattern.lastIndex = 0;
        expect(r.pattern.test(w), `${w} 被 ${r.id} 抓到`).toBe(false);
      }
      expect(frenchProblems(w, {}).map((f) => f.rule), w).toEqual([]);
    }
  });

  it('中文是台灣繁體、台灣用語（和內容檢查用同一份字表）', () => {
    const zh = JSON.stringify(data);
    expect([...zh].filter((c) => SIMPLIFIED_ONLY.includes(c))).toEqual([]);
    expect(Object.keys(MAINLAND_TERMS).filter((t) => zh.includes(t))).toEqual([]);
  });

  it('對比練習是任務卡列的那幾組：tu／tout、rue／roue、le／les、un／une、vent／vin／vont、deux／de、poisson／poison、bon／bonne', () => {
    expect(data.contrasts.map((c) => c.words.map((w) => w.fr).join('／'))).toEqual([
      'tu／tout', 'rue／roue', 'le／les', 'un／une', 'vent／vin／vont', 'deux／de', 'poisson／poison', 'bon／bonne',
    ]);
    for (const c of data.contrasts) {
      expect(c.id, c.id).toMatch(/^[a-z-]+$/);
      expect(c.hint).toMatch(HAN);
      expect(new Set(c.words.map((w) => w.zh)).size, c.id).toBe(c.words.length);
      for (const w of c.words) expect(w.ipa, w.fr).toBeTruthy();
    }
    expect(new Set(data.contrasts.map((c) => c.id)).size).toBe(data.contrasts.length);
  });
});

describe('F-04 獨立法文審稿：說明不能讓學習者學錯', () => {
  const linking = (spell: string) => rule('linking', spell)!;
  it('省略的清單沒有 ce（名詞前面要用 cet：cet ami）；ce 只在 est、était 前面寫成 c\'', () => {
    const r = linking('省略');
    expect(r.approx).not.toMatch(/que、ce 遇到/);
    expect(r.approx).toContain('cet ami');
  });
  it('peu 是「很少、不多」（un peu 才是「一點點」）', () => {
    expect((rule('vowels', 'eu、œu')!.examples as Word[]).find((e) => e.fr === 'peu')?.zh).toMatch(/^很少/);
  });
  it('e 念 [ə] 是在音節結尾、後面沒有子音時（不是所有單音節的字：les、et、mer 都不是）', () => {
    expect(rule('vowels', 'e')!.approx).not.toContain('單音節');
    expect(rule('vowels', 'e')!.approx).toContain('後面沒有子音');
  });
  it('不念的 -ent 只有第三人稱複數的動詞字尾（il vient、moment 的 -ent 照念；F-04 第一輪審查補上複數名詞當主詞）', () => {
    const r = data.groups.find((g) => g.id === 'silent')!.rules.find((x) => x.spell.startsWith('-ent'))!;
    expect(r.spell).toContain('第三人稱複數');
    expect(r.approx).toContain('ils、elles');
    expect(r.approx).toContain('il vient');
  });
  it('滑音、省略的 IPA 不寫「不念」（子音本來就念）；les haricots 是豆子（四季豆是 haricots verts）', () => {
    expect(ipaText(linking('滑音').ipa)).not.toBe('不念');
    expect(ipaText(linking('省略').ipa)).not.toBe('不念');
    expect((linking('連音：不能連').examples as Word[]).find((e) => e.fr === 'les haricots')?.zh).toBe('豆子');
  });
  it('字首的 h 放在字母那一組（不在「不發音的字尾」）', () => {
    expect(rule('letters', 'h')).toBeTruthy();
    expect(rule('silent', 'h')).toBeUndefined();
  });
});

describe('對比練習', () => {
  const seq = (...xs: number[]) => {
    let i = 0;
    return () => xs[i++ % xs.length];
  };
  const sizes = data.contrasts.map((c) => c.words.length);
  const TOTAL = sizes.reduce((a, b) => a + b, 0);
  const key = (q: ContrastQuestion) => `${data.contrasts[q.group].id}-${q.which}`;
  /** 照發音表頁的做法出 n 題：第一題 nextContrast(sizes, [])，之後每一題都把出過的題目傳進去 */
  const session = (n: number, rand: () => number) => {
    const asked: ContrastQuestion[] = [];
    while (asked.length < n) asked.push(nextContrast(sizes, asked, rand));
    return asked;
  };
  const RANDS = () => [() => 0, () => 0.999, seq(0.4, 0.2, 0.9, 0.1, 0.6), seq(0.73, 0.05, 0.31)];

  it(`同一輪不重複出同一題（F-05 第一輪審查）：每一組的每個字各出一次（${TOTAL} 題）才重新開始；下一題不和上一題一樣`, () => {
    for (const rand of RANDS()) {
      const asked = session(TOTAL * 2 + 3, rand);
      expect(new Set(asked.slice(0, TOTAL).map(key)).size).toBe(TOTAL);
      expect(new Set(asked.slice(TOTAL, TOTAL * 2).map(key)).size).toBe(TOTAL);
      for (let i = 1; i < asked.length; i++) expect(key(asked[i]), `第 ${i + 1} 題`).not.toBe(key(asked[i - 1]));
    }
    // 三個字的組（vent／vin／vont）三個字都會出
    const three = data.contrasts.findIndex((c) => c.id === 'vent-vin-vont');
    expect(session(TOTAL, seq(0.37, 0.61)).filter((q) => q.group === three).map((q) => q.which).sort()).toEqual([0, 1, 2]);
  });

  it(`發音任務的對比練習 ${SOUND_GOAL} 題：答 ${SOUND_GOAL} 題就記滿 ${SOUND_GOAL} 次、首頁的發音打勾（同一個字只記一次，所以題目不能重複）`, () => {
    const now = new Date(2026, 11, 9, 20, 0).getTime();
    for (const rand of RANDS()) {
      const shouldLog = onceEach();
      const logged = session(SOUND_GOAL, rand).filter((q) => shouldLog(key(q))).length;
      expect(logged).toBe(SOUND_GOAL);
      const tasks = todayTasks({ activity: { [studyDayKey(now)]: { sound: logged } }, lessons: { done: {}, hw: {} }, srs: { cards: {}, days: {} }, newPerDay: 10, now });
      expect(tasks.find((t) => t.id === 'sounds')?.done).toBe(true);
    }
    // 發音表頁照這個做法出題、照同一個 key 記學習紀錄
    const page = readFileSync('src/pages/Sounds.tsx', 'utf8');
    expect(page).toContain('nextContrast(sizes, asked');
    expect(page).toContain('if (shouldLog(`${group.id}-${q.which}`)) logActivity(\'sound\');');
  });
  it('IPA：[o]、[ɔ]；— 是不念', () => {
    expect(ipaText('o、ɔ')).toBe('[o]、[ɔ]');
    expect(ipaText('—')).toBe('不念');
  });
});

describe('聽錯的組進錯題本', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    resetAllProgress();
    settingsStore.reset();
  });
  afterEach(() => {
    resetAllProgress();
    settingsStore.reset();
    lastExportStore.reset();
  });
  it('記在錯題本的紀錄（fra.misses 的 sound:組，格式和單字一樣）；按「記住了」拿掉，再聽錯才回來；首頁的題數算進去', () => {
    recordSoundMiss('tu-tout');
    recordSoundMiss('tu-tout');
    recordSoundMiss('no-such-group');
    expect(missStore.get()['sound:tu-tout']).toMatchObject({ n: 2, ok: 0 });
    expect(soundMistakes(missStore.get())).toEqual([{ id: 'tu-tout', n: 2, t: expect.any(Number), words: [{ fr: 'tu', zh: '你' }, { fr: 'tout', zh: '全部；所有的' }] }]);
    expect(mistakeCount(missStore.get(), {})).toBe(1);
    clearSoundMiss('tu-tout');
    expect(soundMistakes(missStore.get())).toEqual([]);
    expect(mistakeCount(missStore.get(), {})).toBe(0);
  });
  it('錯題本頁列出聽錯的組（可以點字聽、按「記住了」）', async () => {
    recordSoundMiss('vent-vin-vont');
    const { html, errors } = await render('/mistakes');
    expect(errors).toEqual([]);
    expect(html).toContain('聽錯的音');
    for (const w of ['vent', 'vin', 'vont']) expect(html).toContain(`>${w}</`);
    expect(html).toContain('聽錯 1 次');
  });
});

async function render(path: string) {
  const errors: string[] = [];
  const { prelude } = await prerender(createElement(MemoryRouter, { initialEntries: [path] }, createElement(AppRoutes)), {
    progressiveChunkSize: Infinity,
    onError: (e: unknown) => void errors.push(String(e)),
  });
  return { html: (await new Response(prelude).text()).replace(/<!--[\s\S]*?-->/g, ''), errors };
}

describe('發音表頁', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    settingsStore.reset();
  });
  afterEach(() => {
    settingsStore.reset();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('沒有法文語音（測試環境不能發音）：畫得出來，說明聽不到、其他功能照常；例字是一般的字，對比練習先不出題', async () => {
    const { html, errors } = await render('/sounds');
    expect(errors).toEqual([]);
    expect(html).toContain('法文怎麼念');
    expect(html).toContain('這個瀏覽器不支援語音合成');
    expect(html).toContain('其他功能照常可以用');
    expect(html).not.toContain('say-inline');
    expect(html).toContain('對比練習要聽得到法文語音');
    expect(html).not.toContain('你聽到的是');
  });

  it('IPA 預設顯示；設定關掉就不顯示（設定頁也有同一個開關）', async () => {
    const on = await render('/sounds');
    expect(on.html).toContain('[ʁ]');
    expect(on.html).toContain('顯示國際音標（IPA）');
    updateSettings({ showIpa: false });
    const off = await render('/sounds');
    expect(off.html).not.toContain('[ʁ]');
    const settings = await render('/settings');
    expect(settings.html).toContain('發音表顯示國際音標（IPA）');
  });

  it('有法文語音：例字點了會念、對比練習出題（播放、慢速、選項）', async () => {
    await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    const { default: Sounds } = await import('../src/pages/Sounds');
    const html = renderToString(createElement(MemoryRouter, null, createElement(Sounds))).replace(/<!--[\s\S]*?-->/g, '');
    expect(html).toContain('say-inline');
    expect(html).toContain('你聽到的是');
    expect(html).toContain('>播放<');
    expect(html).toContain('>慢速<');
    expect(html).not.toContain('對比練習要聽得到法文語音');
  });
});

/* ---------------- F-04 第一輪（獨立驗收、第三階段審查、法文審稿：review-round1.md） ---------------- */

describe('F-04 第一輪法文審稿：發音表的說明', () => {
  const group = (id: string) => data.groups.find((g) => g.id === id)!;
  it('鼻母音 in 那一列加 -ien：bien、chien、il vient [vjɛ̃]（client、patient 的 -ient 不是）', () => {
    const r = group('nasals').rules.find((x) => x.spell.startsWith('in、'))!;
    expect(r.spell).toContain('ien');
    const ex = r.examples as Word[];
    expect(ex.map((e) => e.fr)).toEqual(expect.arrayContaining(['bien', 'chien', 'il vient']));
    expect(ex.find((e) => e.fr === 'il vient')?.ipa).toContain('vjɛ̃');
    expect(ipaText(r.ipa)).toContain('[jɛ̃]');
    expect(r.approx).toMatch(/client/);
  });

  it('-ent 不念的是第三人稱複數的動詞（ils、elles 或複數名詞當主詞：les amis parlent）；il vient 的 -ient 念 in 那個鼻母音（和 bien 一樣）', () => {
    const g = group('silent');
    const r = g.rules.find((x) => x.spell.startsWith('-ent'))!;
    expect(r.spell).toContain('第三人稱複數');
    expect(r.approx).toContain('ils、elles 或複數名詞當主詞：les amis parlent');
    expect(r.approx).toMatch(/il vient[^。]*bien/);
    expect(g.intro).toContain('第三人稱複數');
  });

  it('e 那一列也說 é、è 的念法：les、et、chez 念 [e]；merci、elle、avec 念 [ɛ]（例字附 IPA）', () => {
    const r = rule('vowels', 'e')!;
    expect(ipaText(r.ipa)).toBe('[ə]、[e]、[ɛ]');
    const ex = Object.fromEntries((r.examples as Word[]).map((e) => [e.fr, e.ipa]));
    expect(ex).toMatchObject({ les: 'le', et: 'e', chez: 'ʃe', merci: 'mɛʁsi', elle: 'ɛl', avec: 'avɛk' });
    expect(r.approx).toContain('les、et、chez');
    // F-05（F-04 複驗）：說明改成看同一個音節（mer-ci、a-vec、el-le），例字照樣是 merci、elle、avec
    expect(r.approx).toContain('mer-ci、a-vec');
    expect(r.approx).toContain('el-le');
  });

  it('enn-、emm- 開頭的字（ennuyeux、emmener）en、em 照樣念鼻母音 [ɑ̃]：寫成兩個 n、m 不是鼻母音的例外', () => {
    const nasals = group('nasals');
    expect(nasals.intro).toMatch(/enn-、emm-/);
    const an = nasals.rules.find((x) => x.spell.startsWith('an、'))!;
    const ex = Object.fromEntries((an.examples as Word[]).map((e) => [e.fr, e.ipa ?? '']));
    expect(ex.ennuyeux).toMatch(/^ɑ̃n/);
    expect(ex.emmener).toMatch(/^ɑ̃m/);
  });
});

describe('F-04 第一輪審查：UI 稽核量得到錯題本「聽錯的音」、靜音的提示', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', fakeStorage());
    resetAllProgress();
    settingsStore.reset();
  });
  afterEach(() => {
    resetAllProgress();
    settingsStore.reset();
    lastExportStore.reset();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('有「聽錯的音」的瀏覽器狀態（tools/fra-seeds.mjs 的 sound-misses，IPA 關）：錯題本與發音表都用它稽核，錯題本畫得出每一組的例字鍵', async () => {
    const seed = SEEDS['sound-misses'];
    expect(seed, 'tools/fra-seeds.mjs 要有 sound-misses').toBeTypeOf('function');
    const s = seed(Date.now()) as { 'fra.misses': Record<string, unknown>; 'fra.settings': { showIpa?: boolean } };
    expect(s['fra.settings'].showIpa).toBe(false);
    expect(Object.keys(s['fra.misses']).sort()).toEqual(data.contrasts.map((c) => `sound:${c.id}`).sort());
    for (const id of ['sounds', 'mistakes']) expect(routes.routes.find((r) => r.id === id)?.seeds, id).toContain('sound-misses');
    // 照稽核寫進瀏覽器的資料載入：錯題本列出每一組，例字鍵都在清單（.snd-ex）裡
    missStore.load(s['fra.misses']);
    settingsStore.load(s['fra.settings']);
    expect(settingsStore.get().showIpa).toBe(false);
    const { html, errors } = await render('/mistakes');
    expect(errors).toEqual([]);
    expect(html).toContain('聽錯的音');
    expect(html.match(/<ul class="snd-ex"><li><button type="button" class="say-inline/g)).toHaveLength(data.contrasts.length);
  });

  it('有法文語音時提示「聽不到？請檢查靜音開關與音量」；沒有法文語音時不提（上面的說明卡會說怎麼下載）', async () => {
    const none = await render('/sounds');
    expect(none.html).not.toContain('聽不到？請檢查靜音開關與音量');
    await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    const { default: Sounds } = await import('../src/pages/Sounds');
    const html = renderToString(createElement(MemoryRouter, null, createElement(Sounds)));
    expect(html).toContain('聽不到？請檢查靜音開關與音量');
    expect(html).toContain('網頁念的法文可能沒有聲音');
    // App 裡不說「網頁念的法文」（那一段講的是網頁；App 的發音用 playback）
    vi.stubGlobal('window', Object.assign(Object.create(globalThis.window ?? null), { francaisNative: { platform: 'ios' } }));
    const app = renderToString(createElement(MemoryRouter, null, createElement(Sounds)));
    expect(app).toContain('聽不到？請檢查音量');
    expect(app).not.toContain('靜音');
    expect(app).not.toContain('網頁念的法文');
  });
});

describe('F-05：F-04 複驗的發音表小修', () => {
  it('e 念 è 的條件是「同一個音節裡 e 後面還有念出來的子音」（mer-ci、a-vec）；petit 的 pe 在音節結尾，照樣念 [ə]', () => {
    const e = rule('vowels', 'e')!;
    expect(e.approx).toContain('同一個音節裡 e 後面還有念出來的子音');
    expect(e.approx).toContain('mer-ci');
    expect(e.approx).toContain('a-vec');
    // 舊的說法只看「後面接念出來的子音」：petit 的 e 後面也接了念出來的 t，會被當成 è
    expect(e.approx).not.toContain('e 後面接念出來的子音');
    const ipa = Object.fromEntries((e.examples as Word[]).map((w) => [w.fr, w.ipa]));
    expect(ipa).toMatchObject({ merci: 'mɛʁsi', avec: 'avɛk', petit: 'pəti', elle: 'ɛl' });
  });

  it('enn- 開頭的例外：ennemi 念 [ɛnmi]（en 不念鼻母音）；ennuyeux、emmener 照樣念鼻母音', () => {
    const nasals = data.groups.find((g) => g.id === 'nasals')!;
    const an = rule('nasals', 'an、am、en、em')!;
    expect(nasals.intro).toContain('ennemi');
    expect(an.approx).toContain('ennemi');
    const ex = an.examples as Word[];
    expect(ex.find((w) => w.fr === 'ennemi')).toMatchObject({ ipa: 'ɛnmi' });
    expect(ex.find((w) => w.fr === 'ennemi')?.zh).toMatch(HAN);
    expect(ex.find((w) => w.fr === 'ennuyeux')?.ipa).toMatch(/^ɑ̃n/);
    expect(ex.find((w) => w.fr === 'emmener')?.ipa).toMatch(/^ɑ̃m/);
  });
});

describe('F-05 法文審稿：e 列的例外', () => {
  it('兩個一樣的子音的例外：femme 念 [fam]', () => {
    expect(rule('vowels', 'e')!.approx).toContain('femme');
    expect(rule('vowels', 'e')!.approx).toContain('[fam]');
  });
});
