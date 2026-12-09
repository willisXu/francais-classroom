// 法文發音：挑語音不寫死人名、長句拆開念（數字裡的逗號與點不切）
import { describe, expect, it } from 'vitest';
import { isRemoteFailure, frenchVoices, pickVoice, speechChunks, speechFor, splitLimit, voiceRank } from '../src/lib/speech';

const v = (name: string, local: boolean, uri = name) => ({ name, voiceURI: uri, localService: local, lang: 'fr-FR', default: false }) as SpeechSynthesisVoice;

describe('挑語音', () => {
  it('內建的進階版 > 內建的增強版 > 線上的自然語音 > 內建的一般語音 > 其他', () => {
    expect(voiceRank(v('Amélie (Premium)', true))).toBe(0);
    expect(voiceRank(v('Alice（增強）', true))).toBe(1);
    expect(voiceRank(v('Microsoft Denise Online (Natural) - French (France)', false))).toBe(2);
    expect(voiceRank(v('Thomas', true))).toBe(3);
    expect(voiceRank(v('Some remote voice', false))).toBe(4);
    const voices = [v('Thomas', true), v('Google français', false), v('Alice (Enhanced)', true)];
    expect(pickVoice(voices, '', false)?.name).toBe('Alice (Enhanced)');
  });

  it('指定的語音優先；離線或線上語音剛剛念不出來時只從內建的挑', () => {
    const voices = [v('Google français', false), v('Thomas', true)];
    expect(pickVoice(voices, 'Google français', false)?.name).toBe('Google français');
    expect(pickVoice(voices, 'Google français', true)?.name).toBe('Thomas');
    expect(pickVoice([v('Google français', false)], '', true)?.name).toBe('Google français');
  });
});

describe('只用法文的語音（I-04）', () => {
  it('fr-FR、fr_FR、fr-CA、fr 都算；英文、西班牙文、義大利文、沒寫語言的不算', () => {
    const all = ['fr-FR', 'fr_FR', 'fr-CA', 'fr', 'FR-fr', 'en-US', 'es-ES', 'it-IT', 'fra', ''].map((lang) => ({ lang }));
    expect(frenchVoices(all).map((x) => x.lang)).toEqual(['fr-FR', 'fr_FR', 'fr-CA', 'fr', 'FR-fr']);
    expect(frenchVoices([{ lang: 'en-US' }])).toEqual([]);
  });
  it('排序只看「進階、增強、自然」這類字樣和是不是內建，不看人名', () => {
    const named = (name: string) => voiceRank(v(name, true));
    expect(named('Federica')).toBe(named('Thomas'));
    expect(named('Luca (Enhanced)')).toBe(named('Federica (Enhanced)'));
  });
  it('線上語音連不到合成服務才改用內建的重念；取消、被打斷、還不能出聲都不算', () => {
    for (const e of ['network', 'synthesis-unavailable', 'synthesis-failed', 'language-unavailable', 'voice-unavailable']) expect(isRemoteFailure(e)).toBe(true);
    for (const e of ['canceled', 'interrupted', 'not-allowed', 'audio-busy', 'text-too-long']) expect(isRemoteFailure(e)).toBe(false);
  });
});

describe('拆句', () => {
  it('短句不拆', () => {
    expect(speechChunks("Un café, s'il vous plaît.")).toEqual(["Un café, s'il vous plaît."]);
  });

  it('長的段落照句尾拆開；價格的小數逗號、千位的點不切', () => {
    const long = 'Bonjour ! Un café coûte 1,50 euro et un croissant coûte 1,20 euro. ' + 'Le billet pour Paris coûte 1.300 francs ? Non, maintenant on paie en euros. '.repeat(2);
    const parts = speechChunks(long, 0.9);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.join(' ')).toContain('1,50 euro');
    expect(parts.join(' ')).toContain('1.300 francs ?');
    for (const p of parts) expect(p.length).toBeLessThanOrEqual(splitLimit(0.9) + 60);
  });

  it('破折號念成停頓', () => {
    expect(speechFor('Merci ! — De rien.')).toBe('Merci !, De rien.');
  });
});
