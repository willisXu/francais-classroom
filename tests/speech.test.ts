// 法文發音：只用法文的語音、自動挑語音先看地區（fr-FR 優先、fr-CA 最後）再看品質、不寫死人名、長句拆開念（數字裡的逗號與點不切）
import { describe, expect, it } from 'vitest';
import { isRemoteFailure, frenchVoices, pickVoice, regionRank, speechChunks, speechFor, splitLimit, voiceRank } from '../src/lib/speech';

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
