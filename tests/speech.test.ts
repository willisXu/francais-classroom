// 法文發音：只用法文的語音、自動挑語音先看地區（fr-FR 優先、fr-CA 最後）再看品質、不寫死人名、長句拆開念（數字裡的逗號與點不切）。
// F-04：縮寫與符號換成念法（src/lib/say.mjs，和 npm run fra -- say 共用）、有 say 念 say、只在標點切段；
// 假的語音合成（tests/fakeSpeech.ts）：只剩 fr-CA 時提示、沒有法文語音時說明卡且其他功能照常（聽力題看字作答）、線上語音失敗退回內建
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createElement, type FunctionComponent } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { isRemoteFailure, frenchVoices, onlyCanadian, pickVoice, regionRank, sayOf, speechChunks, speechFor, splitLimit, spokenChunks, spokenFr, voiceRank } from '../src/lib/speech';
import { ABBREVIATION, hasAbbreviation, numberFr, ordinalFr } from '../src/lib/say.mjs';
import { fakeVoice, loadSpeech } from './fakeSpeech';
import type { DrillItem } from '../src/data/types';
import sample from '../content/samples/000-sample.json';

const v = (name: string, local: boolean, uri = name) => ({ name, voiceURI: uri, localService: local, lang: 'fr-FR', default: false }) as SpeechSynthesisVoice;
/** 指定語言（地區）的語音：local 預設是裝置內建的 */
const voice = (name: string, lang: string, local = true) => ({ name, voiceURI: name, localService: local, lang, default: false }) as SpeechSynthesisVoice;

describe('挑語音', () => {
  it('內建的進階版 > 內建的增強版 > 線上的自然語音 > 內建的一般語音 > 其他', () => {
    expect(voiceRank(v('Audrey (Premium)', true))).toBe(0);
    expect(voiceRank(v('Thomas（增強）', true))).toBe(1);
    expect(voiceRank(v('Microsoft Denise Online (Natural) - French (France)', false))).toBe(2);
    expect(voiceRank(v('Thomas', true))).toBe(3);
    expect(voiceRank(v('Some remote voice', false))).toBe(4);
    const voices = [v('Thomas', true), v('Google français', false), v('Amélie (Enhanced)', true)];
    expect(pickVoice(voices, '', false)?.name).toBe('Amélie (Enhanced)');
  });

  it('指定的語音優先；離線或線上語音剛剛念不出來時只從內建的挑', () => {
    const voices = [v('Google français', false), v('Thomas', true)];
    expect(pickVoice(voices, 'Google français', false)?.name).toBe('Google français');
    expect(pickVoice(voices, 'Google français', true)?.name).toBe('Thomas');
    expect(pickVoice([v('Google français', false)], '', true)?.name).toBe('Google français');
  });
});

describe('自動挑語音：先看地區，同一個地區裡再看品質', () => {
  // F-01 第一次驗收（dc8c86d）：pickVoice 只看品質，iPhone 上加拿大的 Amélie (Enhanced) 會勝過法國的 Thomas；
  // 兩個都是一般語音時也照清單的順序挑到 fr-CA。學的是法國的法文：先 fr-FR，其次 fr-BE、fr-CH、fr-LU 與沒寫地區的 fr，最後 fr-CA
  it('fr-CA 的增強版、一般語音都不會勝過 fr-FR 的一般語音（清單順序怎麼排都一樣）', () => {
    expect(pickVoice([voice('Amélie (Enhanced)', 'fr-CA'), voice('Thomas', 'fr-FR')], '', false)?.name).toBe('Thomas');
    expect(pickVoice([voice('Amélie', 'fr-CA'), voice('Thomas', 'fr-FR')], '', false)?.name).toBe('Thomas');
    expect(pickVoice([voice('Thomas', 'fr-FR'), voice('Amélie (Enhanced)', 'fr-CA')], '', false)?.name).toBe('Thomas');
  });

  it('其次 fr-BE、fr-CH、fr-LU 與沒寫地區的 fr，最後 fr-CA；別的地區的進階版也不會勝過 fr-FR', () => {
    for (const lang of ['fr-BE', 'fr-CH', 'fr-LU', 'fr']) expect(pickVoice([voice('Amélie (Premium)', 'fr-CA'), voice('X', lang)], '', false)?.lang, lang).toBe(lang);
    expect(pickVoice([voice('Ariane (Premium)', 'fr-CH'), voice('Thomas', 'fr-FR')], '', false)?.name).toBe('Thomas');
  });

  it('同一個地區裡照原本的品質：進階 > 增強 > 線上的自然語音 > 內建的一般語音', () => {
    const voices = [voice('Thomas', 'fr-FR'), voice('Google français', 'fr-FR', false), voice('Audrey (Enhanced)', 'fr-FR'), voice('Amélie (Premium)', 'fr-CA')];
    expect(pickVoice(voices, '', false)?.name).toBe('Audrey (Enhanced)');
    expect(pickVoice(voices.filter((x) => x.name !== 'Audrey (Enhanced)'), '', false)?.name).toBe('Google français');
    expect(pickVoice([voice('Chantal', 'fr-CA'), voice('Amélie (Enhanced)', 'fr-CA')], '', false)?.name).toBe('Amélie (Enhanced)');
  });

  it('只有 fr-CA 時照樣挑 fr-CA；fr_FR、FR-fr 這種寫法也認得是法國', () => {
    expect(pickVoice([voice('Amélie', 'fr-CA')], '', false)?.name).toBe('Amélie');
    expect(pickVoice([voice('Amélie (Enhanced)', 'fr-CA'), voice('Thomas', 'fr_FR')], '', false)?.name).toBe('Thomas');
    expect(pickVoice([voice('Amélie (Enhanced)', 'fr-CA'), voice('Thomas', 'FR-fr')], '', false)?.name).toBe('Thomas');
  });

  it('離線或線上語音剛剛念不出來時只從內建的挑，內建的裡面照樣地區優先', () => {
    const voices = [voice('Google français', 'fr-FR', false), voice('Amélie (Enhanced)', 'fr-CA'), voice('Thomas', 'fr-FR')];
    expect(pickVoice(voices, '', true)?.name).toBe('Thomas');
  });

  it('地區的先後：fr-FR 0；fr-BE、fr-CH、fr-LU、沒寫地區的 fr 1；其他地區 2（很少見）；fr-CA 3（fr_FR、FR-fr、fr-Latn-FR 也認得）', () => {
    expect(['fr-FR', 'fr_FR', 'FR-fr', 'fr-Latn-FR'].map(regionRank)).toEqual([0, 0, 0, 0]);
    expect(['fr-BE', 'fr-CH', 'fr-LU', 'fr', 'fr_ch'].map(regionRank)).toEqual([1, 1, 1, 1, 1]);
    expect(['fr-MC', 'fr-SN'].map(regionRank)).toEqual([2, 2]);
    expect(['fr-CA', 'fr_CA', 'fr-ca'].map(regionRank)).toEqual([3, 3, 3]);
  });

  it('it-IT 永遠不挑：清單裡只有它時不挑，有法文的就挑法文的，設定指到它也不用', () => {
    expect(pickVoice([voice('Alice (Enhanced)', 'it-IT')], '', false)).toBeUndefined();
    expect(pickVoice([voice('Alice (Premium)', 'it-IT'), voice('Amélie', 'fr-CA')], '', false)?.name).toBe('Amélie');
    expect(pickVoice([voice('Alice', 'it-IT'), voice('Thomas', 'fr-FR')], 'Alice', false)?.name).toBe('Thomas');
  });
});

describe('只用法文的語音', () => {
  it('fr-FR、fr_FR、fr-CA、fr-BE、fr 都是法文的語音（大小寫不拘；只有 fr-CA 時照樣用），但自動挑選時地區有先後：fr-FR → fr-BE、fr-CH、fr-LU、沒寫地區的 fr → fr-CA；別的語言、三個字母的代碼、沒寫語言的不算', () => {
    const all = ['fr-FR', 'fr_FR', 'fr-CA', 'fr-BE', 'fr', 'FR-fr', 'it-IT', 'en-US', 'es-ES', 'fra', 'fy-NL', ''].map((lang) => ({ lang }));
    expect(frenchVoices(all).map((x) => x.lang)).toEqual(['fr-FR', 'fr_FR', 'fr-CA', 'fr-BE', 'fr', 'FR-fr']);
    expect(frenchVoices([{ lang: 'en-US' }])).toEqual([]);
    // 品質一樣（都是內建的一般語音）時一個一個挑出來：挑的順序就是地區的順序
    const order: string[] = [];
    for (let rest = ['fr-CA', 'fr-LU', 'fr-CH', 'fr', 'fr-BE', 'fr-FR'].map((lang) => voice(`V ${lang}`, lang)); rest.length; ) {
      const picked = pickVoice(rest, '', false)!;
      order.push(picked.lang);
      rest = rest.filter((x) => x !== picked);
    }
    expect(order[0]).toBe('fr-FR');
    expect(order.slice(1, 5).sort()).toEqual(['fr', 'fr-BE', 'fr-CH', 'fr-LU']);
    expect(order[5]).toBe('fr-CA');
  });
  it('念的時候 utterance 的語言是 fr-FR', async () => {
    const src = (await import('node:fs')).readFileSync('src/lib/speech.ts', 'utf8');
    expect(src).toContain("u.lang = 'fr-FR';");
  });
  it('排序只看「進階、增強、自然」這類字樣和是不是內建，不看人名', () => {
    const named = (name: string) => voiceRank(v(name, true));
    expect(named('Amélie')).toBe(named('Thomas'));
    expect(named('Thomas (Enhanced)')).toBe(named('Amélie (Enhanced)'));
  });
  it('線上語音連不到合成服務才改用內建的重念；取消、被打斷、還不能出聲都不算', () => {
    for (const e of ['network', 'synthesis-unavailable', 'synthesis-failed', 'language-unavailable', 'voice-unavailable']) expect(isRemoteFailure(e)).toBe(true);
    for (const e of ['canceled', 'interrupted', 'not-allowed', 'audio-busy', 'text-too-long']) expect(isRemoteFailure(e)).toBe(false);
  });
});

describe('拆句', () => {
  it('短句不拆（? ! 前面的空格照原樣念）', () => {
    expect(speechChunks('Bonjour ! Je m\'appelle Léa. Et vous ?')).toEqual(["Bonjour ! Je m'appelle Léa. Et vous ?"]);
  });

  it('長的段落照句尾拆開；價格的小數逗號、千位的點不切', () => {
    const long = 'Bonjour ! Un café coûte 2,50 euros et un croissant coûte 1,20 euro. ' + 'Le billet pour Lyon coûte 1.300 francs ? Non, maintenant on paie en euros. '.repeat(2);
    const parts = speechChunks(long, 0.9);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join(' ')).toContain('2,50 euros');
    expect(parts.join(' ')).toContain('1.300 francs ?');
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(splitLimit(0.9) + 60);
  });

  it('破折號念成停頓', () => {
    expect(speechFor('Merci ! — De rien.')).toBe('Merci !, De rien.');
  });
});

describe('念法：縮寫與符號換成念的樣子（src/lib/say.mjs，網站念的和 npm run fra -- say 印的是同一套）', () => {
  it('稱呼、時間、序數、錢、百分比、溫度、編號', () => {
    expect(spokenFr('M. Dupont arrive à 14 h 30.')).toBe('Monsieur Dupont arrive à quatorze heures trente.');
    expect(spokenFr('Bonjour, Mme Martin et Mlle Léa.')).toBe('Bonjour, Madame Martin et Mademoiselle Léa.');
    expect(spokenFr('MM. Dupont et Martin, Mmes Roy.')).toBe('Messieurs Dupont et Martin, Mesdames Roy.');
    expect(spokenFr('Le Dr Martin.')).toBe('Le Docteur Martin.');
    expect(spokenFr('Il est 8 h.')).toBe('Il est huit heures.');
    expect(spokenFr('Il est 1 h 05.')).toBe('Il est une heure cinq.');
    expect(spokenFr('Le train de 21 h.')).toBe('Le train de vingt et une heures.');
    expect(spokenFr('Rendez-vous à 14:30.')).toBe('Rendez-vous à quatorze heures trente.');
    expect(spokenFr('Le 1er mai, la 1re fois, le 2e étage, la 3e rue.')).toBe('Le premier mai, la première fois, le deuxième étage, la troisième rue.');
    expect(spokenFr('Le 21e siècle.')).toBe('Le vingt et unième siècle.');
    expect(spokenFr('Ça coûte 2,50 €.')).toBe('Ça coûte deux euros cinquante.');
    expect(spokenFr('Ça coûte 1 €, pas 0,50 €.')).toBe('Ça coûte un euro, pas cinquante centimes.');
    expect(spokenFr('Le billet coûte 1 300 €.')).toBe('Le billet coûte mille trois cents euros.');
    expect(spokenFr('Une réduction de 15 %.')).toBe('Une réduction de quinze pour cent.');
    expect(spokenFr('Il fait 20 °C.')).toBe('Il fait vingt degrés.');
    expect(spokenFr('La chambre n° 12.')).toBe('La chambre numéro douze.');
    // 獨立審稿補的：M. et Mme、口語的 5 €50、有小數的溫度、羅馬數字的世紀
    expect(spokenFr('M. et Mme Martin arrivent.')).toBe('Monsieur et Madame Martin arrivent.');
    expect(spokenFr('Ça coûte 5 €50.')).toBe('Ça coûte cinq euros cinquante.');
    expect(spokenFr('Il fait 2,5 °C.')).toBe('Il fait deux virgule cinq degrés.');
    expect(spokenFr('Le XXe siècle, le XVIe arrondissement, la Ve République, le Ier arrondissement.')).toBe(
      'Le vingtième siècle, le seizième arrondissement, la cinquième République, le premier arrondissement.',
    );
  });

  it('數字照傳統拼法：vingt et un、soixante et onze、quatre-vingts、deux cents、deux cent mille；heure 是陰性', () => {
    const cases: [number, string][] = [
      [21, 'vingt et un'], [71, 'soixante et onze'], [77, 'soixante-dix-sept'], [80, 'quatre-vingts'], [81, 'quatre-vingt-un'],
      [91, 'quatre-vingt-onze'], [200, 'deux cents'], [201, 'deux cent un'], [280, 'deux cent quatre-vingts'], [1001, 'mille un'],
      [2026, 'deux mille vingt-six'], [80000, 'quatre-vingt mille'], [200000, 'deux cent mille'],
    ];
    for (const [n, w] of cases) expect(numberFr(n), String(n)).toBe(w);
    expect(numberFr(21, { feminine: true })).toBe('vingt et une');
    expect(numberFr(1, { feminine: true })).toBe('une');
    expect([2, 5, 9, 21, 80, 100, 1000, 1000000].map((n) => ordinalFr(n))).toEqual(['deuxième', 'cinquième', 'neuvième', 'vingt et unième', 'quatre-vingtième', 'centième', 'millième', 'millionième']);
  });

  it('沒有縮寫的句子照原樣；一般的數字交給語音引擎（J\'ai 20 ans）；句尾的 M. 不動', () => {
    for (const s of ["Bonjour ! Je m'appelle Léa.", "J'ai 20 ans.", 'Je voudrais 3 hôtels.', 'Il a dit M.', 'Ce livre est là.', 'Le chat dort.', 'Ce siècle.']) expect(spokenFr(s)).toBe(s);
  });

  it('內容檢查要求寫 say 的縮寫（say-needed 用的 ABBREVIATION），念的時候全部換掉', () => {
    expect(ABBREVIATION.flags).toContain('g');
    for (const s of ['M. Martin', 'M. et Mme Martin', 'MM. Dupont', 'Mme Martin', 'Mmes Roy', 'Mlle Léa', 'Dr Martin', '1er', '1re', '1ère', '2e', '2ème', '2nd', 'XXe siècle', '14 h 30', '8 h', '14:30', 'n° 5', '5 €', '5 €50', '5 $', '5 £', '15 %', '20 °', '2,5 °C']) {
      expect(hasAbbreviation(s), s).toBe(true);
      expect(hasAbbreviation(spokenFr(s)), `${s} → ${spokenFr(s)}`).toBe(false);
    }
  });

  it('npm run fra -- say 印出 speak 實際送出的字串；課文裡有 say 的句子念 say', () => {
    const say = (text: string) => spawnSync(process.execPath, ['tools/fra.mjs', 'say', text], { encoding: 'utf8' });
    const r = say('M. Dupont arrive à 14 h 30.');
    expect(r.status).toBe(0);
    expect(r.stdout.trim()).toBe(spokenChunks('M. Dupont arrive à 14 h 30.').join('\n'));
    expect(r.stdout.trim()).toBe('Monsieur Dupont arrive à quatorze heures trente.');
    const s = say('M. Martin prend un café.');
    expect(s.stdout.trim()).toBe('Monsieur Martin prend un café.');
    expect(s.stderr).toContain('content/samples/000-sample.json');
    expect(spawnSync(process.execPath, ['tools/fra.mjs', 'say'], { encoding: 'utf8' }).status).toBe(2);
  });
});

describe('拆句：只在標點切段（不會切在連音中間）', () => {
  const LONG =
    "Bonjour ! Les amis de Léa arrivent à la gare, vous êtes déjà là ; ils ont faim et ils prennent un café. Après, nous allons à l'hôtel : les enfants sont fatigués. Est-ce que vous avez une chambre pour trois nuits ? Oui, bien sûr, madame.";
  it('每一段都在標點結束，接起來就是原文', () => {
    const parts = speechChunks(LONG, 0.6);
    expect(parts.length).toBeGreaterThan(2);
    for (const p of parts.slice(0, -1)) expect(p, p).toMatch(/[.!?…,;:»]$/);
    expect(parts.join(' ')).toBe(LONG);
  });
  it('沒有標點的長句整句念：不會從 les‿amis、vous‿êtes、ils‿ont 中間切開', () => {
    const run = 'Les amis de Léa et vous êtes avec eux quand ils ont faim et quand les enfants arrivent avec leurs amis et leurs parents dans la grande maison de vacances près de la mer en été';
    expect(run.length).toBeGreaterThan(splitLimit(0.6));
    expect(speechChunks(run, 0.6)).toEqual([run]);
  });
  it('M. 不會被當成句尾切開：先換成 Monsieur 再分段', () => {
    const t = `${LONG} Je vous présente M. Dupont, le directeur de l'hôtel.`;
    const parts = spokenChunks(t, 0.6);
    expect(parts.some((p) => /\bM\.$/.test(p))).toBe(false);
    expect(parts.join(' ')).toContain('Monsieur Dupont');
  });
});

/** 畫出一個元件（要 Link 的放在 MemoryRouter 裡） */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const html = (el: FunctionComponent<any>, props: Record<string, unknown> = {}) => renderToString(createElement(MemoryRouter, null, createElement(el, props)));
const sampleDrill = () => (sample.sections.flatMap((s) => s.blocks as { type: string }[]).find((b) => b.type === 'drill') as unknown as { items: DrillItem[] }).items;

describe('裝置的語音（假的語音合成）', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('只剩加拿大法文語音：照樣念（挑 fr-CA），發音表、聽寫頁的說明卡提示口音和課文的法國法文不同', async () => {
    const { speech, spoken } = await loadSpeech([fakeVoice('Amélie', 'fr-CA'), fakeVoice('Samantha', 'en-US')]);
    expect(speech.speechState()).toMatchObject({ hasFrench: true, canadianOnly: true });
    expect(speech.noFrenchVoice(speech.speechState())).toBe(false);
    expect(speech.speak('Bonjour !')).toBe(true);
    expect(spoken[0].voice?.name).toBe('Amélie');
    const { NoVoiceHint, CANADIAN_ONLY } = await import('../src/components/NoVoiceHint');
    expect(CANADIAN_ONLY).toContain('這台裝置只有加拿大法文語音，口音和課文的法國法文不同');
    expect(html(NoVoiceHint)).toContain(CANADIAN_ONLY);
  });

  it('有法國的法文語音時不提示；fr_CA 的寫法也認得', async () => {
    expect(onlyCanadian([{ lang: 'fr_CA' }])).toBe(true);
    expect(onlyCanadian([{ lang: 'fr-CA' }, { lang: 'fr-FR' }])).toBe(false);
    expect(onlyCanadian([{ lang: 'en-US' }])).toBe(false);
    const { speech } = await loadSpeech([fakeVoice('Amélie', 'fr-CA'), fakeVoice('Thomas', 'fr-FR')]);
    expect(speech.speechState().canadianOnly).toBe(false);
    const { NoVoiceHint } = await import('../src/components/NoVoiceHint');
    expect(html(NoVoiceHint)).toBe('');
  });

  it('沒有法文語音：語音清單等夠久才算沒有（不先閃說明卡）；說明卡寫 iPhone、iPad、Windows、Android 怎麼下載，其他功能照常', async () => {
    vi.useFakeTimers();
    const { speech } = await loadSpeech([fakeVoice('Samantha', 'en-US')], { refresh: false });
    speech.initSpeech();
    const { NoVoiceHint } = await import('../src/components/NoVoiceHint');
    expect(speech.noFrenchVoice(speech.speechState())).toBe(false);
    expect(html(NoVoiceHint)).toBe('');
    vi.advanceTimersByTime(speech.VOICE_WAIT_MS);
    expect(speech.noFrenchVoice(speech.speechState())).toBe(true);
    const card = html(NoVoiceHint);
    for (const must of ['iPhone、iPad：設定 → 輔助使用 → 朗讀內容（新版系統叫「閱讀與朗讀」）→ 聲音 → 法文', 'Windows：', 'Android：', '發音鍵先換成這張說明', '課文、單字卡、練習題照常可以用'])
      expect(card, must).toContain(must);
  });

  it('沒有法文語音：課文的聽力題、對話聽力改成看字作答，選擇題、排列題照常', async () => {
    vi.useFakeTimers();
    const { speech } = await loadSpeech([fakeVoice('Samantha', 'en-US')], { refresh: false });
    speech.initSpeech();
    vi.advanceTimersByTime(speech.VOICE_WAIT_MS);
    const { DrillBlock } = await import('../src/components/Drill');
    const out = html(DrillBlock, { items: sampleDrill() }).replace(/<!--[\s\S]*?-->/g, '');
    expect(out).toContain('看句子，選出意思');
    expect(out).toContain('Voilà le sucre.');
    expect(out).toContain('對話先看字作答');
    expect(out).toContain('Un chocolat chaud, s&#x27;il vous plaît.');
    expect(out).not.toContain('播放對話');
    for (let n = 1; n <= 4; n++) expect(out).toContain(`第 ${n} 題`);
    expect(out).toContain('排成句子：我喜歡咖啡。');
  });

  it('有法文語音：聽力題有播放鍵，答之前不顯示句子', async () => {
    const { speech } = await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    expect(speech.noFrenchVoice(speech.speechState())).toBe(false);
    const { DrillBlock } = await import('../src/components/Drill');
    const out = html(DrillBlock, { items: sampleDrill() }).replace(/<!--[\s\S]*?-->/g, '');
    expect(out).toContain('聽聽看，選出意思');
    expect(out).toContain('播放對話');
    expect(out).not.toContain('Voilà le sucre.');
    expect(out).not.toContain('看字作答');
  });

  it('線上語音念不出來（連不到）：改用裝置內建的法文語音再念一次，之後先用內建的', async () => {
    const { speech, spoken } = await loadSpeech([fakeVoice('Google français', 'fr-FR', false), fakeVoice('Thomas', 'fr-FR')]);
    speech.speak('Bonjour !');
    expect(spoken[0].voice?.name).toBe('Google français');
    spoken[0].onerror?.({ error: 'network' });
    expect(spoken[1]).toMatchObject({ text: 'Bonjour !', lang: 'fr-FR' });
    expect(spoken[1].voice?.name).toBe('Thomas');
    expect(speech.speechState().remoteFailed).toBe(true);
    speech.speak('Merci.');
    expect(spoken[2].voice?.name).toBe('Thomas');
  });

  it('線上語音 3 秒還沒開始念：也改用內建的；取消、被打斷不算念不出來', async () => {
    vi.useFakeTimers();
    const { speech, spoken } = await loadSpeech([fakeVoice('Google français', 'fr-FR', false), fakeVoice('Thomas', 'fr-FR')]);
    speech.speak('Bonjour !');
    vi.advanceTimersByTime(3000);
    expect(spoken.map((u) => u.voice?.name)).toEqual(['Google français', 'Thomas']);
    vi.resetModules();
    const again = await loadSpeech([fakeVoice('Google français', 'fr-FR', false), fakeVoice('Thomas', 'fr-FR')]);
    again.speech.speak('Bonjour !');
    again.spoken[0].onerror?.({ error: 'interrupted' });
    expect(again.spoken).toHaveLength(1);
    expect(again.speech.speechState().remoteFailed).toBe(false);
  });

  it('有 say 念 say；沒有 say 的縮寫也換成念法', async () => {
    const { speech, spoken } = await loadSpeech([fakeVoice('Thomas', 'fr-FR')]);
    expect(sayOf({ fr: 'Il est 8 h.', say: 'Il est huit heures.' })).toBe('Il est huit heures.');
    expect(sayOf({ fr: 'Bonjour !' })).toBe('Bonjour !');
    speech.speak(speech.sayOf({ fr: 'M. Martin prend un café.', say: 'Monsieur Martin prend un café.' }));
    speech.speak('M. Dupont arrive à 14 h 30.');
    expect(spoken.map((u) => u.text)).toEqual(['Monsieur Martin prend un café.', 'Monsieur Dupont arrive à quatorze heures trente.']);
  });
});

describe('會念的地方都先挑 say', () => {
  const walk = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) ? [p] : [];
    });
  /** 沒有 say 欄位可以寫的字（內容格式不給寫）：直接念 .fr */
  const NO_SAY: Record<string, string> = {
    'src/components/LessonBlocks.tsx：<SpeakIcon text={w.fr}': '課文單字區塊的字（LessonWord 沒有 say）',
    'src/pages/Sounds.tsx：speak(w.fr': '發音表的例字、對比練習的字（src/data/sounds.json 沒有 say）',
  };
  /** speak(…)、發音鍵（SpeakIcon、SpeakButton）的 text={…}：用到句子的 .fr 時要先挑 say（x.say ?? x.fr、sayOf(x)） */
  it('src 裡念句子的地方沒有直接念 .fr（沒有 say 欄位的字列在 NO_SAY）', () => {
    const bad: string[] = [];
    for (const f of walk('src')) {
      const src = readFileSync(f, 'utf8');
      for (const m of src.matchAll(/\bspeak\(([^;]*?)\)(?:;|,\s*\{)|<Speak(?:Icon|Button)\b[^>]*?\btext=\{([^}]*)\}/g)) {
        const arg = m[1] ?? m[2] ?? '';
        const where = `${f.split('\\').join('/')}：${m[0]}`;
        if (/\.fr\b/.test(arg) && !/say\s*\?\?|sayOf\(/.test(arg) && !Object.keys(NO_SAY).some((k) => where.startsWith(k))) bad.push(where.slice(0, 100));
      }
    }
    expect(bad).toEqual([]);
  });
});
