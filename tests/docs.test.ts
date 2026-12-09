// 使用說明與實機清單跟著功能走（F-01）：README 寫到加到主畫面與離線使用；實機清單列到功能地圖的每一頁
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import routes from '../docs/features/routes.json';
import { IRREGULAR_PLURALS } from '../src/lib/french.mjs';

const README = readFileSync('README.md', 'utf8');
const CHECKLIST = readFileSync('docs/device-checklist.md', 'utf8');

describe('README', () => {
  it('有「加到主畫面、離線使用」：iPhone 的加法、紀錄分開要匯出匯入、法文語音、離線檢查指令', () => {
    const section = README.split('## 加到主畫面、離線使用')[1]?.split('\n## ')[0] ?? '';
    expect(section, 'README 少了「## 加到主畫面、離線使用」').not.toBe('');
    for (const must of ['加入主畫面', '匯出備份', '匯入備份', '法文語音', 'npm run fra -- offline', 'docs/device-checklist.md']) expect(section).toContain(must);
  });
  it('首頁今天的任務、功能列表跟著現在的功能（F-01 拿掉、還沒加回來的功能不寫成已經有）', () => {
    // F-01 拿掉的功能：發音表、聽寫在 F-04 加回來，冠詞練習在 F-05 加回來（功能列表要寫）；今天的任務也有發音、聽寫、冠詞
    const features = README.split('\n---')[0].split('\n').filter((l) => l.startsWith('- **'));
    expect(features.length).toBeGreaterThan(3);
    expect(features.join('\n')).toContain('`#/sounds`');
    expect(features.join('\n')).toContain('`#/dictation`');
    expect(features.join('\n')).toContain('`#/articles`');
    expect(features.join('\n')).toContain('上課與單字複習，加上發音、聽寫、冠詞');
    // Z-02（T-0007）加的那句話留著：總舖師的驗收用它
    expect(README).toContain('學習紀錄只存在這台裝置的瀏覽器');
  });
});

describe('實機清單', () => {
  it('列到功能地圖的每一個網址（新增頁面時要補進清單）', () => {
    const missing = (routes.routes as { id: string; paths: string[] }[]).flatMap((r) => r.paths.filter((p) => !CHECKLIST.includes(`\`#${p}\``)).map((p) => `${r.id} #${p}`));
    expect(missing, `docs/device-checklist.md 少了：${missing.join('、')}`).toEqual([]);
  });
});

describe('法文審稿 agent（.claude/agents/french-reviewer.md）跟著內容格式（F-02 第一輪審查）', () => {
  const AGENT = readFileSync('.claude/agents/french-reviewer.md', 'utf8');
  it('不再寫 gender 的 mf；寫到陰陽同形、plural 只填不規則、number: "pl"、fem、h_aspire、marks 的 ‿ 與 {…}、say', () => {
    expect(AGENT).not.toMatch(/(?<![A-Za-z])mf(?![A-Za-z])/);
    for (const must of ['陰陽同形', '不規則', 'number: "pl"', 'fem', 'h_aspire', '‿', '{…}', 'say', 'accept']) expect(AGENT, must).toContain(must);
  });
});

describe('F-04 第一輪審查：審稿 agent 的 accept 說明和 dictation-accept 規則對得上', () => {
  const AGENT = readFileSync('.claude/agents/french-reviewer.md', 'utf8');
  it('內容檢查擋 il／elle、ils／elles（倒裝也擋）；-er 以外的動詞（il voit／ils voient、il faisait／ils faisaient）要審稿自己看有沒有 accept', () => {
    const line = AGENT.split('\n').find((l) => l.includes('`accept`')) ?? '';
    expect(line, 'french-reviewer.md 要有一行講 `accept`').not.toBe('');
    for (const must of ['il／elle、ils／elles', '倒裝', 'il voit／ils voient', 'il faisait／ils faisaient']) expect(line, must).toContain(must);
    expect(AGENT).not.toContain('內容檢查只擋 il／ils 接 -er 動詞');
  });
});

describe('F-04 第一輪審查：實機清單第 3 節（語音、聽寫）', () => {
  const S3 = CHECKLIST.split('## 3. 語音')[1]?.split('\n## ')[0] ?? '';
  it('用 iPhone 鍵盤打 Je m\'appelle Léa.（智慧型標點會打出 ’）要判「對了」', () => {
    expect(S3).toContain("用 iPhone 鍵盤打 Je m'appelle Léa.（智慧型標點會打出 ’）要判「對了」");
  });
  it('判分的例子是第 1 課聽寫出得來的句子：Ça va? 改 Et vous?；a → à、parle → parlé 註明之後的課才有', () => {
    expect(S3).not.toContain('Ça va?');
    expect(S3).toContain('Et vous?');
    expect(S3).toMatch(/a 寫成 à、parle 寫成 parlé[^\n]*之後的課/);
  });
  it('重音按鈕在輸入法組字中不插字；發音表與聽寫頁的靜音提示', () => {
    expect(S3).toMatch(/組字[^\n]*重音按鈕|重音按鈕[^\n]*組字/);
    expect(S3).toContain('聽不到？請檢查靜音開關與音量');
  });
});

describe('格式說明（docs/content-format.md）跟著程式的清單（F-02 複驗）', () => {
  const FORMAT = readFileSync('docs/content-format.md', 'utf8');
  it('列出每一個推導不了的複數（src/lib/french.mjs 的 IRREGULAR_PLURALS），內容卡才知道哪些字一定要寫 plural', () => {
    for (const [word, [plural]] of Object.entries(IRREGULAR_PLURALS)) expect(FORMAT, word).toContain(`${word} → ${plural}`);
    expect(FORMAT).toContain('IRREGULAR_PLURALS');
  });
});

/* ---------------- F-05 第一輪審查：先寫會失敗的重現，修正在下一個 commit ---------------- */

describe('F-05 第一輪審查：README', () => {
  it('骨架的說明不再說冠詞練習由之後的任務卡加上（F-05 已經加了）', () => {
    const note = README.split('\n').find((l) => l.startsWith('> 目前是骨架')) ?? '';
    expect(note, 'README 少了「> 目前是骨架」那一段').not.toBe('');
    expect(note).not.toMatch(/冠詞練習由之後/);
    expect(note).toMatch(/F-05 加了[^。]*冠詞練習/);
  });
  it('已知事項：升級當天以前做的聽寫記在發音（sound），那一天會算進首頁的發音任務（不掉資料）', () => {
    const known = README.split('\n').find((l) => l.includes('已知事項')) ?? '';
    expect(known, 'README 少了「已知事項」那一句').not.toBe('');
    expect(known).toMatch(/升級[^\n]*聽寫[^\n]*發音/);
    expect(known).toContain('不掉資料');
  });
});

describe('F-05 第一輪審查：實機清單', () => {
  const S3 = CHECKLIST.split('## 3. 語音')[1]?.split('\n## ')[0] ?? '';
  const S31 = CHECKLIST.split('## 3-1. ')[1]?.split('\n## ')[0] ?? '';
  it('沒有法文語音的裝置：上完第 1 課、單字卡也做完以後才會全部完成（不是冠詞練完一輪就完成）', () => {
    const line = S3.split('\n').find((l) => l.includes('沒有下載法文語音的另一台裝置')) ?? '';
    expect(line).toContain('上完第 1 課、單字卡也做完以後');
    expect(line).not.toMatch(/冠詞練完一輪以後首頁顯示/);
  });
  it('3-1 用 VoiceOver 走一次冠詞練習', () => {
    expect(S31).toContain('用 VoiceOver 走一次冠詞練習：題目、選項、答對答錯、下一題都念得出來');
  });
  it('今天的任務的標題是「單字複習」（不是「單字卡」）', () => {
    expect(CHECKLIST).not.toMatch(/上課[^\n、]{0,6}、單字卡、發音/);
    expect(CHECKLIST.match(/單字複習、發音、聽寫、冠詞/g)?.length).toBe(2);
  });
});

describe('F-05 第一輪審查：審稿 agent 跟著格式寫到 proper、count', () => {
  it('french-reviewer.md 寫到 "proper": true（國名、城市、語言名）與 "count": "mass"（不可數：內容檢查擋不到，要審稿看）', () => {
    const AGENT = readFileSync('.claude/agents/french-reviewer.md', 'utf8');
    const line = AGENT.split('\n').find((l) => l.includes('"proper": true')) ?? '';
    for (const must of ['"proper": true', '"count": "mass"', 'États-Unis', 'farine']) expect(line, must).toContain(must);
  });
});

describe('F-05 第一輪審查：格式說明寫清楚單字卡什麼時候要寫 proper、count', () => {
  const FORMAT = readFileSync('docs/content-format.md', 'utf8');
  it('冠詞練習那一條：專有名詞（國名、城市、語言名）寫 "proper": true、不可數寫 "count": "mass"，不再說內容卡「不用寫」', () => {
    expect(FORMAT).not.toContain('內容卡不用寫');
    const lines = FORMAT.split('\n').filter((l) => l.includes('`#/articles`'));
    expect(lines.length).toBeGreaterThan(0);
    const text = FORMAT.split('\n').filter((l) => l.includes('"proper": true') || l.includes('"count": "mass"')).join('\n');
    for (const must of ['"proper": true', '"count": "mass"', 'États-Unis', 'français', 'farine', 'santé']) expect(text, must).toContain(must);
  });
});
