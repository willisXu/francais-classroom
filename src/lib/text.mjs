/**
 * 語言中立的文字工具：詞塊接成句子、撇號省略、比對用的正規化。
 * 網站（練習題、單字搜尋）和 tools/check-fr.mjs（內容檢查）共用，所以寫成純 JS；型別在 text.d.mts。
 * 法文的冠詞、縮合、連音這類規則不放這裡：之後的卡（F-02）另外寫，這裡只放不管哪個語言都一樣的事。
 */

/** 撇號：直的 '、彎的 ’ 都算（內容一律寫直的，見內容檢查） */
const APOSTROPHE = /['’]$/;

/**
 * 這個詞塊是省略（以撇號結尾）、要直接接下一個字嗎：l'、j'、d'、qu'、c'、n'、s'、m'。
 * 撇號結尾的詞塊一律直接接；後面要空格的例外（截短）不在這裡，真的遇到再加規則與測試。
 */
export function elides(word) {
  return APOSTROPHE.test(String(word));
}

/** 詞塊接成句子：中間空一格，以撇號結尾的詞塊直接接下一個字（l' + ami → l'ami、j' + ai → j'ai） */
export function joinTiles(tiles) {
  return tiles.reduce((s, t, i) => (i === 0 ? t : elides(tiles[i - 1]) ? s + t : `${s} ${t}`), '');
}

/**
 * 比對用的寫法：組合好的字（NFC）、彎的撇號、反引號、全形撇號當成直的、連續空白當一個、前後空白拿掉、小寫。
 * 用在「兩段文字算不算一樣」（選項重複、單字卡的原形），不用在畫面上。
 */
export function normalizeText(text) {
  return String(text)
    .normalize('NFC')
    .replace(/[’‘`´ʼ＇]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/** 拿掉變音符號（é → e、ç → c、ï → i；撇號、œ 不變）：搜尋單字時不用打重音符號 */
export function stripAccents(text) {
  return String(text).normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC');
}
