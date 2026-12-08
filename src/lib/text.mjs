/**
 * 語言中立的文字工具：詞塊接成句子、撇號省略、比對用的正規化。
 * 網站（練習題、單字搜尋）和 tools/check-fr.mjs（內容檢查）共用，所以寫成純 JS；型別在 text.d.mts。
 * 法文的冠詞、省略、縮合、連音這類規則不放這裡（在 src/lib/french.mjs），這裡只放不管哪個語言都一樣的事。
 */

/**
 * 撇號的各種寫法：直的 '、彎的 ’ ‘、全形 ＇、ʼ（U+02BC）。詞塊接合（elides）、比對（normalizeText）、
 * 內容檢查（tools/check-fr-rules.mjs 的 apostrophe-typographic：內容一律寫直的，其他四種都報錯）用的都是這一組。
 */
export const APOSTROPHES = "'’‘＇ʼ";
/** 直的以外的四種 */
export const OTHER_APOSTROPHES = APOSTROPHES.slice(1);
const ENDS_WITH_APOSTROPHE = new RegExp(`[${APOSTROPHES}]$`);
const OTHER_APOSTROPHE = new RegExp(`[${OTHER_APOSTROPHES}]`, 'g');

/**
 * 這個詞塊是省略（以撇號結尾）、要直接接下一個字嗎：l'、j'、d'、qu'、c'、n'、s'、m'。
 * 撇號結尾的詞塊一律直接接；後面要空格的例外（截短）不在這裡，真的遇到再加規則與測試。
 */
export function elides(word) {
  return ENDS_WITH_APOSTROPHE.test(String(word));
}

/** 詞塊接成句子：中間空一格，以撇號結尾的詞塊直接接下一個字（l' + ami → l'ami、j' + ai → j'ai） */
export function joinTiles(tiles) {
  return tiles.reduce((s, t, i) => (i === 0 ? t : elides(tiles[i - 1]) ? s + t : `${s} ${t}`), '');
}

/**
 * 比對用的寫法：組合好的字（NFC）、撇號的各種寫法（APOSTROPHES）當成直的、連續空白當一個、前後空白拿掉、小寫。
 * 用在「兩段文字算不算一樣」（選項重複、單字卡的原形、單字搜尋），不用在畫面上。
 */
export function normalizeText(text) {
  return String(text)
    .normalize('NFC')
    .replace(OTHER_APOSTROPHE, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** 拿掉變音符號（é → e、ç → c、ï → i；撇號、œ 不變）：搜尋單字時不用打重音符號 */
export function stripAccents(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}

/** 單字搜尋用的寫法：比對用的寫法再拿掉變音符號（搜 s’app、enchante 找得到 s'appeler、enchanté） */
export function searchKey(text) {
  return stripAccents(normalizeText(text));
}
