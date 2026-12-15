import { here, isNativeApp } from '../lib/pwa';
import { createStore, isObj, num, bool, str, oneOf, plainKey, readJSON, removeKey, storageReadable, tryWriteJSON } from './store';
import { clockState, clockStore, noteClock } from './clock';
import { isCardId, LESSON_META } from '../data/content';
import { pullBack, type CardState } from '../lib/srs';
import { EARLIEST_TIME, studyDayKey } from '../lib/date';

/*
 * 每一類紀錄的 normalize 只修正「認得、但格式不對」的欄位，不認得的欄位原樣留著：
 * 比較新版的網站加了欄位以後，舊版的網站（快取的離線版、還開著沒重新整理的分頁）記一次紀錄、把整份寫回去時，
 * 才不會把新版的欄位刪掉。修改紀錄的函式也一樣，用 { ...原本的, 改的欄位 } 改。
 * 一筆一筆的紀錄（卡片、學習日…）照舊檢查 key 和值的形狀，壞掉的那一筆不收。
 * 所有的鍵都以 fra. 開頭：和日文教室（nk.）、另一個語言教室同在 willisxu.github.io 底下，localStorage 是同一個來源，不能撞名。
 */

/* ---------------- 設定 ---------------- */
export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  theme: ThemePref;
  /** 慢速發音 */
  slow: boolean;
  /** 指定的法文語音（空字串 = 自動挑選） */
  voiceURI: string;
  /** 單字卡翻到下一張時自動念 */
  autoplay: boolean;
  /** 每天新單字上限 */
  newPerDay: number;
  /** 每天最多複習幾張到期的複習卡（0 = 不限） */
  reviewPerDay: number;
  /** 例句、會話顯示中文翻譯 */
  showTranslation: boolean;
  /** 每天提醒的時間（HH:MM），產生行事曆提醒用 */
  remindAt: string;
  /** 發音表顯示國際音標（IPA） */
  showIpa: boolean;
}

const defaultSettings = (): Settings => ({
  theme: 'system',
  slow: false,
  voiceURI: '',
  autoplay: true,
  newPerDay: 10,
  reviewPerDay: 100,
  showTranslation: true,
  remindAt: '20:30',
  showIpa: true,
});

export const settingsStore = createStore<Settings>('fra.settings', defaultSettings, (raw) => {
  const d = defaultSettings();
  if (!isObj(raw)) return d;
  const review = num(raw.reviewPerDay, d.reviewPerDay);
  return {
    ...raw,
    theme: oneOf(raw.theme, ['system', 'light', 'dark'] as const, d.theme),
    slow: bool(raw.slow, d.slow),
    voiceURI: str(raw.voiceURI, d.voiceURI),
    autoplay: bool(raw.autoplay, d.autoplay),
    newPerDay: Math.min(50, Math.max(0, Math.round(num(raw.newPerDay, d.newPerDay)))),
    reviewPerDay: review >= 0 ? Math.min(9999, Math.round(review)) : d.reviewPerDay,
    showTranslation: bool(raw.showTranslation, d.showTranslation),
    remindAt: typeof raw.remindAt === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.remindAt) ? raw.remindAt : d.remindAt,
    showIpa: bool(raw.showIpa, d.showIpa),
  };
});

/** 每天新卡的選項（單字頁和設定頁共用） */
export const NEW_PER_DAY_OPTIONS = [0, 5, 10, 15, 20, 30, 50];
/** 每天最多複習的選項（0 = 不限） */
export const REVIEW_PER_DAY_OPTIONS = [50, 100, 200, 0];

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set((s) => ({ ...s, ...patch }));
}

/* ---------------- 課程進度 ---------------- */
export interface LessonProgress {
  /** 完成的課 → 完成時間 */
  done: Record<string, number>;
  /** 作業勾選，key = 課次:第幾項 */
  hw: Record<string, boolean>;
  /** 每一課第一次完成的時間：取消完成時留著，再勾回去沿用原本的日期，學習日曆也不會多記一課 */
  first?: Record<string, number>;
}

export const lessonStore = createStore<LessonProgress>('fra.lessons', () => ({ done: {}, hw: {} }), (raw) => {
  if (!isObj(raw)) return { done: {}, hw: {} };
  const out: LessonProgress = { ...raw, done: {}, hw: {} };
  // 課次一定是正整數（壞掉或手改過的備份裡的 abc、0 不收）；比現在的課多的課次留著，換到新版的網站還用得到
  if (isObj(raw.done)) for (const [k, v] of Object.entries(raw.done)) if (typeof v === 'number' && /^[1-9]\d*$/.test(k)) out.done[k] = v;
  if (isObj(raw.hw)) for (const [k, v] of Object.entries(raw.hw)) if (v === true && plainKey(k)) out.hw[k] = true;
  const first: Record<string, number> = {};
  if (isObj(raw.first)) for (const [k, v] of Object.entries(raw.first)) if (typeof v === 'number' && /^[1-9]\d*$/.test(k)) first[k] = v;
  if (Object.keys(first).length) out.first = first;
  else delete out.first;
  return out;
});

export function setLessonDone(id: number, done: boolean) {
  let firstTime = false;
  lessonStore.set((p) => {
    if (!!p.done[id] === done) return p;
    const first = { ...p.first };
    const already = first[id] ?? p.done[id];
    const next = { ...p.done };
    // 手機時間在 2026 年以前（一定錯了）：記成上次用這個網站的時間，課程進度才不會出現 2000 年完成的課
    const t = Date.now();
    if (done) next[id] = already ?? (t < EARLIEST_TIME ? Math.max(clockStore.get(), EARLIEST_TIME) : t);
    else {
      if (already) first[id] = already;
      delete next[id];
    }
    firstTime = done && !already;
    return { ...p, done: next, ...(Object.keys(first).length ? { first } : {}) };
  });
  // 第一次完成才算一次學習（取消再勾回去不重複記）
  if (firstTime) logActivity('lesson');
}

export function setHomework(key: string, value: boolean) {
  lessonStore.set((p) => {
    const hw = { ...p.hw };
    if (value) hw[key] = true;
    else delete hw[key];
    return { ...p, hw };
  });
}

/* ---------------- 單字卡 ---------------- */
export interface SrsDay {
  /** 作答次數（含新卡和學習中的卡片） */
  reviews: number;
  /** 學了幾張新卡 */
  fresh: number;
  /** 到期複習（已經學會、間隔一天以上的卡片）的次數；每天的複習上限照這個算 */
  rev: number;
  /** 其中按「忘記了」的次數（算「記得的比例」用） */
  forgot: number;
}

export interface SrsData {
  cards: Record<string, CardState>;
  /** 每個學習日的作答紀錄 */
  days: Record<string, SrsDay>;
}

export const srsStore = createStore<SrsData>('fra.srs', () => ({ cards: {}, days: {} }), (raw) => {
  if (!isObj(raw)) return { cards: {}, days: {} };
  const out: SrsData = { ...raw, cards: {}, days: {} };
  if (isObj(raw.cards)) {
    for (const [id, v] of Object.entries(raw.cards)) {
      // 沒有到期時間的卡片不收：補成 0 的話，下次按「記得」會被排到十年後
      if (!isObj(v) || typeof v.due !== 'number' || !Number.isFinite(v.due) || !plainKey(id)) continue;
      const reps = num(v.reps);
      out.cards[id] = {
        ...v,
        due: v.due,
        ivl: num(v.ivl),
        ease: num(v.ease, 2.5),
        reps,
        lapses: num(v.lapses),
        // 沒有記到學習階段：複習過的卡片當成已經畢業的複習卡
        step: num(v.step, reps > 0 ? -1 : 0),
        last: num(v.last),
      };
    }
  }
  if (isObj(raw.days)) {
    for (const [k, v] of Object.entries(raw.days)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && isObj(v)) out.days[k] = { ...v, reviews: num(v.reviews), fresh: num(v.fresh), rev: num(v.rev), forgot: num(v.forgot) };
    }
  }
  return out;
});

/**
 * 存一次作答。review：這次是不是到期複習（作答前已經是學會的卡片），以及有沒有按「忘記了」，
 * 學習紀錄頁用來算「到期複習時記得的比例」。
 */
export function saveCard(id: string, card: CardState, wasNew: boolean, review?: { due: boolean; forgot: boolean }) {
  const key = studyDayKey(Date.now());
  srsStore.set((d) => {
    const day = d.days[key] ?? { reviews: 0, fresh: 0, rev: 0, forgot: 0 };
    const due = review?.due ? 1 : 0;
    return {
      ...d,
      cards: { ...d.cards, [id]: card },
      days: {
        ...d.days,
        [key]: {
          ...day,
          reviews: day.reviews + 1,
          fresh: day.fresh + (wasNew ? 1 : 0),
          rev: day.rev + due,
          forgot: day.forgot + (due && review?.forgot ? 1 : 0),
        },
      },
    };
  });
  logActivity('review');
}

/* ---------------- 錯題本：單字卡按「忘記了」的紀錄 ---------------- */
export interface VocabMiss {
  /** 按「忘記了」的次數 */
  n: number;
  /** 最後一次忘記的時間 */
  t: number;
  /** 在錯題本按「記住了」的時間；比 t 晚就不算錯題 */
  ok: number;
}
export type VocabMisses = Record<string, VocabMiss>;

export const missStore = createStore<VocabMisses>('fra.misses', () => ({}), (raw) => {
  const out: VocabMisses = {};
  if (!isObj(raw)) return out;
  for (const [id, v] of Object.entries(raw)) if (isObj(v) && plainKey(id)) out[id] = { ...v, n: num(v.n), t: num(v.t), ok: num(v.ok) };
  return out;
});

export function recordVocabMiss(id: string) {
  missStore.set((m) => {
    const e = m[id] ?? { n: 0, t: 0, ok: 0 };
    return { ...m, [id]: { ...e, n: e.n + 1, t: Date.now() } };
  });
}

/** 錯題本裡按「記住了」：之後再忘記才會回到錯題本 */
export function clearVocabMiss(id: string) {
  missStore.set((m) => {
    const e = m[id] ?? { n: 0, t: 0, ok: 0 };
    return { ...m, [id]: { ...e, ok: Date.now() } };
  });
}

/**
 * 對比練習聽錯的那一組（tu／tout…）也進錯題本：和單字卡的紀錄存在同一個地方（fra.misses），鍵是「sound:組的 id」，
 * 格式一樣（次數、最後一次的時間、按「記住了」的時間），備份格式不變；不認得這種鍵的版本照樣留著、不顯示（錯題本的單字只列認得的卡片 id）。
 */
export const SOUND_MISS_TAG = 'sound:';

export function recordSoundMiss(groupId: string) {
  recordVocabMiss(`${SOUND_MISS_TAG}${groupId}`);
}

export function clearSoundMiss(groupId: string) {
  clearVocabMiss(`${SOUND_MISS_TAG}${groupId}`);
}

/**
 * 冠詞練習答錯的題目也進錯題本（F-05）：和聽錯的音一樣存在 fra.misses，鍵是「article:題目的 id」（題目的 id 見 src/lib/articleDrill.ts 的
 * questionId：kind:單複數:陰陽性:原形），格式一樣，備份格式不變；不認得這種鍵的版本照樣留著、不顯示。
 */
export const ARTICLE_MISS_TAG = 'article:';

export function recordArticleMiss(questionId: string) {
  recordVocabMiss(`${ARTICLE_MISS_TAG}${questionId}`);
}

export function clearArticleMiss(questionId: string) {
  clearVocabMiss(`${ARTICLE_MISS_TAG}${questionId}`);
}

/* ---------------- 每日活動（連續天數） ---------------- */
/**
 * review 單字卡的作答、lesson 完成一課；drill 課文的練習題、單元小測驗；sound 發音表的對比練習；dictation 聽寫；article 冠詞練習；verb 動詞練習（F-03）
 * （練習都是每一題第一次作答記一次）。首頁「今天的任務」看 sound、dictation、article、verb 判斷完成了沒有（F-05；F-04 的聽寫記在 sound，
 * 那些舊紀錄照樣算在練習題）。學習紀錄頁把 drill、sound、dictation、article、verb 都算「練習題」（lib/stats.ts 的 dayActivity）。
 * 之後的卡加種類時，合計一起改。
 */
export type ActivityKind = 'review' | 'lesson' | 'drill' | 'sound' | 'dictation' | 'article' | 'verb';
export const ACTIVITY_KINDS: readonly ActivityKind[] = ['review', 'lesson', 'drill', 'sound', 'dictation', 'article', 'verb'];
export type Activity = Record<string, Partial<Record<ActivityKind, number>>>;

export const activityStore = createStore<Activity>('fra.activity', () => ({}), (raw) => {
  const out: Activity = {};
  if (!isObj(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(v)) continue;
    // 比較新版的網站加的練習種類原樣留著（合計只加認得的種類，見 lib/stats.ts 的 dayActivity）；認得的種類不是數字就拿掉
    const day: Record<string, unknown> = { ...v };
    for (const kind of ACTIVITY_KINDS) if (kind in day && !(typeof day[kind] === 'number' && Number.isFinite(day[kind]))) delete day[kind];
    out[k] = day as Partial<Record<ActivityKind, number>>;
  }
  return out;
});

export function logActivity(kind: ActivityKind) {
  const now = Date.now();
  // 手機時間是 2026 年以前（一定錯了）：不知道是哪一天，先不記在學習日曆上
  if (now < EARLIEST_TIME) return;
  const key = studyDayKey(now);
  activityStore.set((a) => {
    const day = a[key] ?? {};
    return { ...a, [key]: { ...day, [kind]: (day[kind] ?? 0) + 1 } };
  });
  noteClock(now);
}

/* ---------------- 手機時間錯亂（見 clock.ts） ---------------- */
export { CLOCK_SLACK_MS, clockState, clockStore, type ClockState } from './clock';

/** 現在的時間對不對（首頁提醒、複習頁先不評分） */
export function currentClockState(now = Date.now()) {
  return clockState(now, clockStore.get(), srsStore.get().cards);
}

/**
 * 使用者確認現在的時間是對的（之前手機的時間調快過）：記在未來的單字卡改成照現在的時間排（見 srs.ts 的 pullBack）；
 * 錯題本的時間也改成現在（「記住了」和忘記的先後不變），之後從現在的時間重新記。
 */
export function confirmClock(now = Date.now()) {
  srsStore.set((d) => {
    let changed = false;
    const cards = { ...d.cards };
    for (const [id, c] of Object.entries(d.cards)) {
      if (c.last <= now) continue;
      cards[id] = pullBack(c, now);
      changed = true;
    }
    return changed ? { ...d, cards } : d;
  });
  missStore.set((m) => {
    let changed = false;
    const out = { ...m };
    for (const [id, e] of Object.entries(m)) {
      if (e.t <= now && e.ok <= now) continue;
      const t = Math.min(e.t, now);
      // 按「記住了」之後又忘記的，仍然算錯題
      const ok = e.t > e.ok ? Math.min(e.ok, t - 1) : Math.min(e.ok, now);
      out[id] = { ...e, t, ok };
      changed = true;
    }
    return changed ? out : m;
  });
  clockStore.set(now);
}

/* ---------------- 上次匯出備份的時間（提醒用，不放進備份檔） ---------------- */
export const lastExportStore = createStore<number>('fra.lastExport', () => 0, (raw) => num(raw));

export function markExported() {
  lastExportStore.set(Date.now());
}

/* ---------------- 備份：匯出／匯入 ---------------- */
const BACKUP_STORES = [settingsStore, lessonStore, srsStore, missStore, activityStore];

/**
 * 這個版本的網站寫出的備份格式。加欄位不用改（舊版的網站會原樣留著不認得的欄位，見最上面的說明）；
 * 格式真的不相容（例如卡片改存成陣列）時才加一，舊版的網站就會拒絕匯入
 */
const BACKUP_VERSION = 1;

export function exportBackup(): string {
  const data: Record<string, unknown> = {};
  for (const s of BACKUP_STORES) data[s.key] = s.get();
  // 不縮排：全部卡片都學過、用了半年的紀錄，檔案（和匯入前留在瀏覽器的那一份）小一半（約 520 → 270 KB）。
  // 以前縮排的備份檔照樣讀得懂
  return JSON.stringify({ app: 'francais-classroom', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data });
}

/** 檢查整個備份檔，回傳裡面的資料和匯出時間；有問題就丟出錯誤訊息（什麼都不改） */
export function checkBackup(text: string): { data: Record<string, unknown>; exportedAt: number | null } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('這不是有效的備份檔（JSON 格式錯誤）。');
  }
  if (!isObj(parsed) || parsed.app !== 'francais-classroom' || !isObj(parsed.data)) {
    throw new Error('這個檔案不是法文自學教室的備份。');
  }
  if (num(parsed.version, 1) > BACKUP_VERSION) {
    throw new Error(
      isNativeApp()
        ? '這個備份是比較新版的法文教室匯出的（網站通常比 App 先更新）。請先到 App Store 更新 App，再匯入一次。'
        : '這個備份是比較新版的網站匯出的。請先重新整理，讓網站更新到最新版，再匯入一次。',
    );
  }
  const data = parsed.data;
  if (BACKUP_STORES.some((s) => s.key in data && !isObj(data[s.key]))) {
    throw new Error('備份檔的內容有問題（有些資料格式不對），這次沒有匯入任何東西。請用「匯出備份」產生的原始檔案。');
  }
  // 一類紀錄都沒有：匯入只會把現有的紀錄清光
  if (!BACKUP_STORES.some((s) => s.key in data)) {
    throw new Error('這個備份檔裡沒有任何學習紀錄，這次沒有匯入。請用「匯出備份」產生的原始檔案。');
  }
  const at = typeof parsed.exportedAt === 'string' ? Date.parse(parsed.exportedAt) : NaN;
  return { data, exportedAt: Number.isFinite(at) ? at : null };
}

/** 備份或目前紀錄的摘要：匯入前讓使用者比一比，避免拿舊的備份蓋掉新的紀錄 */
export interface BackupSummary {
  /** 完成的課 */
  lessons: number;
  /** 學過的單字卡（這個版本認得的卡片，和學習紀錄頁一致） */
  words: number;
  /** 有學習紀錄的天數 */
  days: number;
}

function summarize(lessons: LessonProgress, srs: SrsData, activity: Activity): BackupSummary {
  return {
    // 只算課程裡有的課（和首頁、課程列表的「完成幾課」一樣）
    lessons: LESSON_META.filter((l) => lessons.done[l.id]).length,
    words: Object.entries(srs.cards).filter(([id, c]) => c.reps > 0 && isCardId(id)).length,
    // 和連續天數、學習紀錄頁的學習天數一樣（lib/progress.ts 的 hasActivity）
    days: Object.values(activity).filter((d) => Object.values(d).some((v) => typeof v === 'number' && v > 0)).length,
  };
}

export interface BackupPreview {
  /** 備份匯出的時間（很舊的備份可能沒有） */
  exportedAt: number | null;
  backup: BackupSummary;
  current: BackupSummary;
}

/** 匯入前先看備份的內容（不改任何東西）；格式不對時丟出錯誤訊息 */
export function peekBackup(text: string): BackupPreview {
  const { data, exportedAt } = checkBackup(text);
  return {
    exportedAt,
    backup: summarize(lessonStore.parse(data[lessonStore.key]), srsStore.parse(data[srsStore.key]), activityStore.parse(data[activityStore.key])),
    current: summarize(lessonStore.get(), srsStore.get(), activityStore.get()),
  };
}

/* ---------- 匯入前的紀錄：匯入錯了可以復原（存不進去時，這次開網頁之內還能復原） ---------- */
const PRE_IMPORT_KEY = 'fra.preImport';
/** 匯入前的紀錄留多久 */
const PRE_IMPORT_DAYS = 30;

export interface PreImport {
  /** 匯入的時間 */
  at: number;
  lastExport: number;
  /** 匯入前的紀錄（和匯出的備份檔同樣格式） */
  backup: string;
}

function readPreImport(): PreImport | null {
  const raw = readJSON(PRE_IMPORT_KEY);
  if (!isObj(raw) || typeof raw.backup !== 'string' || typeof raw.at !== 'number') return null;
  if (Date.now() - raw.at > PRE_IMPORT_DAYS * 86_400_000) {
    removeKey(PRE_IMPORT_KEY);
    return null;
  }
  return { at: raw.at, lastExport: num(raw.lastExport), backup: raw.backup };
}

let preImport: PreImport | null = typeof window === 'undefined' ? null : readPreImport();
/** 匯入前的紀錄有沒有存進瀏覽器（儲存空間不夠時只在記憶體裡：關掉、重新整理這一頁就不能復原了） */
let preImportKept = true;
const preImportListeners = new Set<() => void>();
const emitPreImport = () => preImportListeners.forEach((l) => l());

function setPreImport(next: PreImport | null) {
  preImport = next;
  if (next) {
    // 空間不夠存不進去：不算存檔失敗（學習紀錄本身存進去了），這次開網頁之內仍然可以復原，設定頁會說明
    preImportKept = tryWriteJSON(PRE_IMPORT_KEY, next);
  } else {
    removeKey(PRE_IMPORT_KEY);
    preImportKept = true;
  }
  emitPreImport();
}

if (typeof window !== 'undefined') {
  // 另一個分頁匯入了備份、按了復原或「全部清除」：這個分頁的「復原」跟著換（全部清除之後就不能再復原）
  const reread = () => {
    preImport = readPreImport();
    preImportKept = true;
    emitPreImport();
  };
  window.addEventListener('storage', (e) => {
    if (e.key === PRE_IMPORT_KEY || e.key === null) reread();
  });
  // 從瀏覽器的快取（bfcache）回來：在快取裡的這段時間收不到 storage 事件。這次開網頁之內只在記憶體裡的那一份（存不進去的）留著
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && preImportKept) reread();
  });
}

export const preImportStore = {
  get: (): PreImport | null => preImport,
  /** 匯入前的紀錄有沒有存進瀏覽器（false：只能在這次開著網頁時復原） */
  kept: (): boolean => preImportKept,
  subscribe(listener: () => void): () => void {
    preImportListeners.add(listener);
    return () => preImportListeners.delete(listener);
  },
};

/** 每一類紀錄現在的內容（換到一半失敗時換回去用） */
function currentData(): Record<string, unknown> {
  return Object.fromEntries(BACKUP_STORES.map((s) => [s.key, s.get()]));
}

/**
 * 每一類紀錄整份換成 data 的（data 裡沒有的清空），回傳換了幾類。
 * 有一類存不進去（儲存空間不夠）：已經換掉的全部換回 before（記憶體和瀏覽器裡的都是），丟出 failMsg，不會只換一部分。
 * 瀏覽器封鎖了網站資料（讀都讀不到）時照舊只換記憶體裡的：瀏覽器裡的紀錄本來就改不到，這次開著網頁時照樣能用、能再匯出
 */
function replaceAll(data: Record<string, unknown>, before: Record<string, unknown>, failMsg: string): number {
  const strict = storageReadable();
  // 換之前瀏覽器裡有沒有存這一類（沒有的話換回去時也不存，瀏覽器裡的才會和換之前完全一樣）
  const had = new Map(BACKUP_STORES.map((s) => [s.key, s.size() > 0]));
  const touched: (typeof BACKUP_STORES)[number][] = [];
  let n = 0;
  for (const s of BACKUP_STORES) {
    touched.push(s);
    if (!(s.key in data)) {
      s.reset();
      continue;
    }
    n++;
    // 空的紀錄（例如沒有錯題、沒改過設定）和沒有存一樣：不存，少佔一點空間
    if (JSON.stringify(s.parse(data[s.key])) === JSON.stringify(s.parse(undefined))) {
      s.reset();
      continue;
    }
    if (s.load(data[s.key], true) || !strict) continue;
    // 換回去：先放回會變小的、再放回會變大的，每一步用的空間都不超過換之前（不會因為空間不夠又存不回去）。
    // 真的存不回去（很少見）時會跳出「存不了學習紀錄」的提醒，記憶體裡仍是換之前的紀錄
    const restore = touched.map((t) => {
      const text = JSON.stringify(before[t.key]);
      // 本來就沒存、內容也是空的：清掉就好
      const empty = !had.get(t.key) && text === JSON.stringify(t.parse(undefined));
      return { t, empty, grow: (empty ? 0 : text.length) - t.size() };
    });
    restore.sort((a, b) => a.grow - b.grow);
    for (const { t, empty } of restore) {
      if (empty) t.reset();
      else t.load(before[t.key]);
    }
    throw new Error(failMsg);
  }
  return n;
}

/**
 * 匯入備份（覆蓋這個瀏覽器的學習紀錄）；回傳匯入了幾類，格式不對、存不進去時丟出錯誤訊息。
 * 先檢查整個檔案，有問題就什麼都不改；存到一半空間不夠，就全部換回匯入前，不會只還原一半。
 * 備份裡沒有的項目清空，不和原本的紀錄混在一起。
 * 匯入前先把目前的紀錄留一份，可以用 undoImport 復原（存不進去時只在這次開著網頁時能復原，見 preImportStore.kept）。
 */
export function importBackup(text: string): number {
  const { data } = checkBackup(text);
  const before = currentData();
  const snap: PreImport = { at: Date.now(), lastExport: lastExportStore.get(), backup: exportBackup() };
  const prev = preImport && preImportKept ? preImport : null;
  // 上一次匯入留的那一份會換成這一次的：先拿掉，騰出空間給要匯入的紀錄
  removeKey(PRE_IMPORT_KEY);
  let n: number;
  try {
    n = replaceAll(data, before, `儲存空間不夠，這次沒有匯入。${here()}的紀錄還是匯入前的樣子。`);
  } catch (e) {
    // 沒有匯入：上一次匯入留的那一份放回去，仍然可以復原上一次的匯入
    if (prev) preImportKept = tryWriteJSON(PRE_IMPORT_KEY, prev);
    throw e;
  }
  // 匯入的紀錄存進去之後才留匯入前的那一份：空間只夠放其中一份時，先保住使用者要匯入的紀錄
  setPreImport(snap);
  // 現在這個瀏覽器的紀錄和備份檔一樣：從現在起算「多久沒備份」，不會一匯入就提醒備份
  markExported();
  return n;
}

/** 換回匯入前的紀錄；回傳還原了幾類。存不進去時什麼都不改，丟出錯誤訊息 */
export function undoImport(): number {
  const snap = preImport;
  if (!snap) throw new Error('沒有匯入前的紀錄可以復原。');
  const { data } = checkBackup(snap.backup);
  const kept = preImportKept;
  // 先拿掉留著的那一份騰出空間（它就是要換回來的紀錄）；沒有復原成功再放回去
  removeKey(PRE_IMPORT_KEY);
  let n: number;
  try {
    n = replaceAll(data, currentData(), `儲存空間不夠，這次沒有復原。${here()}的紀錄還是匯入後的樣子。`);
  } catch (e) {
    if (kept) preImportKept = tryWriteJSON(PRE_IMPORT_KEY, snap);
    throw e;
  }
  lastExportStore.set(snap.lastExport);
  setPreImport(null);
  return n;
}

export function resetAllProgress() {
  for (const s of [lessonStore, srsStore, missStore, activityStore, clockStore]) s.reset();
  // 全部清除就是全部：匯入前留的那一份也不留
  setPreImport(null);
}
