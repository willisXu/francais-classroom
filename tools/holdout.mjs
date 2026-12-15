#!/usr/bin/env node
/**
 * 用一份外面準備的題目考動詞引擎（src/lib/verbs.mjs）：node tools/holdout.mjs <檔案>
 *
 * 檔案：{ "lang": "fr", "items": [{ "id", "verb": "manger", "tense": "present"｜"passe-compose", "person": "1s"…"3p", "gender"?: "m"｜"f", "expect": "ai mangé" }] }
 * - expect 不含主詞；複合時態是「助動詞現在式 過去分詞」，être 的分詞照 gender、person 變（tomber 3s f → est tombée）。gender 沒寫算 m。
 * - 比對：NFC、去掉頭尾空白、連續空白當一個，其他一字不差。aux、participle、source 這類欄位不看。
 * 每題印一行；最後一行 HOLDOUT PASS（結束碼 0）或 HOLDOUT FAIL N（結束碼 1）。檔案讀不到或格式不對：結束碼 2。
 */
import { readFileSync } from 'node:fs';
import { conjugate, PERSONS } from '../src/lib/verbs.mjs';

const LANG = 'fr';
const HOLDOUT_TENSES = ['present', 'passe-compose'];

class Bad extends Error {}
const norm = (s) => s.normalize('NFC').trim().replace(/\s+/g, ' ');

function read(file) {
  if (!file) throw new Bad('用法：node tools/holdout.mjs <題目檔.json>');
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Bad(`讀不到題目檔 ${file}：${e.message}`);
  }
  if (doc?.lang !== LANG) throw new Bad(`lang 要是 "${LANG}"（現在是 ${JSON.stringify(doc?.lang)}）`);
  if (!Array.isArray(doc.items) || !doc.items.length) throw new Bad('items 要是有題目的清單');
  doc.items.forEach((it, i) => {
    const at = `第 ${i + 1} 題`;
    for (const k of ['id', 'verb', 'tense', 'person', 'expect']) if (typeof it?.[k] !== 'string' || !it[k].trim()) throw new Bad(`${at}少了 ${k}`);
    if (!HOLDOUT_TENSES.includes(it.tense)) throw new Bad(`${at}的 tense 要是 ${HOLDOUT_TENSES.join('、')}（現在是 ${it.tense}）`);
    if (!PERSONS.includes(it.person)) throw new Bad(`${at}的 person 要是 ${PERSONS.join('、')}（現在是 ${it.person}）`);
    if (it.gender !== undefined && it.gender !== 'm' && it.gender !== 'f') throw new Bad(`${at}的 gender 要是 m 或 f（現在是 ${JSON.stringify(it.gender)}）`);
  });
  return doc.items;
}

try {
  const items = read(process.argv[2]);
  let wrong = 0;
  for (const it of items) {
    let got;
    try {
      got = conjugate(it.verb, it.tense, it.person, { gender: it.gender ?? 'm' });
    } catch (e) {
      got = `（算不出來：${e.message}）`;
    }
    const ok = norm(got) === norm(it.expect);
    if (!ok) wrong += 1;
    console.log(`${it.id}  ${it.verb}  ${it.tense}  ${it.person}${it.gender ? ` ${it.gender}` : ''}  算出 ${norm(got)}  預期 ${norm(it.expect)}  ${ok ? '對' : '錯'}`);
  }
  console.log(wrong ? `HOLDOUT FAIL ${wrong}` : 'HOLDOUT PASS');
  process.exitCode = wrong ? 1 : 0;
} catch (e) {
  if (!(e instanceof Bad)) throw e;
  console.error(`HOLDOUT ERROR ${e.message}`);
  process.exitCode = 2;
}
