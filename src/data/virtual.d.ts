// 建置時由 scripts/fra-content.mjs 產生：每一課的摘要（content/lessons/NNN.json 的 meta）
declare module 'virtual:fra-lesson-meta' {
  import type { LessonMeta } from './types';
  const metas: LessonMeta[];
  export default metas;
}
