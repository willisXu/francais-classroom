/**
 * 課文摘要（Vite 外掛）：content/lessons/NNN.json 一課一檔，課程列表、首頁只需要每一課的 meta。
 * 這個外掛在建置時讀出每一課的 meta，做成 virtual:fra-lesson-meta 模組；整課的課文照樣在打開那一課時才下載
 * （直接用 import.meta.glob 的 eager 讀 meta 的話，整課的 JSON 都會被打包進首頁的程式）。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = 'virtual:fra-lesson-meta';
const RESOLVED = '\0' + ID;
const DIR = fileURLToPath(new URL('../content/lessons/', import.meta.url));

/** 讀出每一課的 meta（照課次排）；dir 給測試用 */
export function readLessonMetas(dir = DIR) {
  return readdirSync(dir)
    .filter((f) => /^\d{3}\.json$/.test(f))
    .map((f) => {
      const data = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      if (!data || typeof data.meta !== 'object') throw new Error(`content/lessons/${f} 沒有 meta`);
      return { file: f, meta: data.meta };
    })
    .sort((a, b) => a.meta.id - b.meta.id);
}

export function fraContent() {
  return {
    name: 'fra-content',
    resolveId(id) {
      return id === ID ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) return null;
      const metas = readLessonMetas();
      for (const { file } of metas) this.addWatchFile(join(DIR, file));
      return `export default ${JSON.stringify(metas.map((m) => m.meta))};`;
    },
  };
}
