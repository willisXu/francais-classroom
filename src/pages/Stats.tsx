import { Link } from 'react-router-dom';
import { LESSON_META } from '../data/content';
import { activityStore, lessonStore, srsStore } from '../state';
import { useStore } from '../state/store';
import { studyDayKey, studyDayStart } from '../lib/date';
import { nextLesson, streak } from '../lib/progress';
import {
  calendar, cardCounts, dayActivity, keyStart, niceMax, retention, studySummary, vocabLearnedSeries, weeklyTotals,
} from '../lib/stats';
import { usePageTitle } from '../lib/title';
import { here } from '../lib/pwa';
import { useNow } from '../lib/useNow';
import { Columns, DataTable, Heatmap, LineChart, fmt, md, ymd, ymdw } from '../components/Charts';
import { Fr } from '../components/Fr';

const CAL_WEEKS = 16;
const C = {
  s1: 'var(--series-1)',
  s2: 'var(--series-2)',
};

export default function Stats() {
  usePageTitle('學習紀錄');
  const activity = useStore(activityStore);
  const srs = useStore(srsStore);
  const lessons = useStore(lessonStore);
  const now = useNow();
  const todayKey = studyDayKey(now);
  // 不是今年的日期加上年份（用滿一年以後分得出是哪一年）；圖表的軸標照舊用短的
  const thisYear = new Date(studyDayStart(now)).getFullYear();

  const summary = studySummary(activity, now);
  const current = streak(activity, now);
  // 學過的單字照卡片算（張），和進步曲線一致
  const counts = cardCounts(srs.cards);
  const learned = counts.learned;
  const freshToday = srs.days[todayKey]?.fresh ?? 0;
  const ret = retention(srs, now, 30);

  const cal = calendar(activity, now, CAL_WEEKS);
  const calDays = cal.flat().filter((d) => !d.future && d.act.total > 0);
  // 每週練習量：從開始學習那週算起，至少 4 週、最多 12 週
  const sinceFirst = summary.first ? Math.ceil((now - keyStart(summary.first)) / (7 * 86_400_000)) + 1 : 1;
  const weekly = weeklyTotals(activity, now, Math.min(12, Math.max(4, sinceFirst)));
  const vocabSeries = vocabLearnedSeries(srs, now);
  const done = Object.entries(lessons.done)
    .map(([id, at]) => ({ lesson: LESSON_META.find((l) => l.id === Number(id)), at }))
    .filter((x) => x.lesson)
    .sort((a, b) => a.at - b.at);
  const next = nextLesson(lessons);

  // 練習題（課文練習題、單元小測驗、發音表的對比練習、聽寫、冠詞練習；之後的卡加動詞等練習時跟著改）：還沒做過練習題時不畫這張圖、不列這一欄，免得一直是 0
  const hasDrill = Object.keys(activity).some((k) => dayActivity(activity, k).drill > 0);
  type WeekPick = 'review' | 'drill';
  const weekCols = (pick: WeekPick) => weekly.map((w) => ({ label: md(w.start), tip: ymd(w.start, thisYear), value: w[pick] }));
  const weekMax = (pick: WeekPick) => niceMax(Math.max(...weekly.map((w) => w[pick])));

  return (
    <div className="wrap stats-page">
      <header className="ph">
        <p className="eyebrow">學習紀錄</p>
        <h1>看看自己的進步</h1>
        <p className="lede">每天練了多少、單字怎麼增加。紀錄都存在{here()}裡。</p>
      </header>

      <section className="kpis" aria-label="總覽">
        <div className="card kpi">
          <p className="kpi-label">學習天數</p>
          <p className="kpi-value">
            {summary.days}
            <small>天</small>
          </p>
          <p className="kpi-sub">{summary.first ? `從 ${ymd(keyStart(summary.first), thisYear)} 開始` : '還沒開始'}</p>
        </div>
        <div className="card kpi">
          <p className="kpi-label">連續學習</p>
          <p className="kpi-value">
            {current}
            <small>天</small>
          </p>
          <p className="kpi-sub">最長 {summary.longest} 天</p>
        </div>
        <div className="card kpi">
          <p className="kpi-label">學過的單字</p>
          <p className="kpi-value">
            {fmt(learned)}
            <small>張</small>
          </p>
          <p className="kpi-sub">{freshToday ? `今天新學 ${freshToday} 張` : `熟卡 ${counts.mature} 張`}</p>
        </div>
        <div className="card kpi">
          <p className="kpi-label">複習時記得</p>
          <p className="kpi-value">{ret.rate === null ? '—' : <>{Math.round(ret.rate * 100)}<small>%</small></>}</p>
          <p className="kpi-sub">{ret.rev ? `最近 30 天到期複習 ${ret.rev} 次` : '開始複習單字卡後會出現'}</p>
        </div>
      </section>

      <section className="block" aria-labelledby="h-cal">
        <h2 id="h-cal">學習日曆</h2>
        <p className="small">顏色越深，那天練習越多（{hasDrill ? '單字複習、練習題、完成課程' : '單字複習、完成課程'}的次數加起來）。</p>
        <Heatmap weeks={cal} todayKey={todayKey} label={`最近 ${CAL_WEEKS} 週的學習日曆，其中 ${calDays.length} 天有學習`} />
        {calDays.length ? (
          <DataTable
            caption="每天的練習次數"
            head={hasDrill ? ['日期', '單字', '練習題', '課程', '合計'] : ['日期', '單字', '課程', '合計']}
            rows={calDays
              .slice()
              .reverse()
              .map((d) =>
                hasDrill ? [ymdw(d.date, thisYear), d.act.review, d.act.drill, d.act.lesson, d.act.total] : [ymdw(d.date, thisYear), d.act.review, d.act.lesson, d.act.total],
              )}
          />
        ) : (
          <p className="muted">
            還沒有學習紀錄。從<Link to="/">今天的任務</Link>開始吧。
          </p>
        )}
      </section>

      <section className="block" aria-labelledby="h-week">
        <h2 id="h-week">每週練習量</h2>
        <div className="viz-multiples">
          <div>
            <p className="viz-title">單字卡複習（次）</p>
            <Columns data={weekCols('review')} max={weekMax('review')} unit="次" color={C.s1} label="每週單字卡複習次數" />
          </div>
          {hasDrill ? (
            <div>
              <p className="viz-title">練習題（題）</p>
              <Columns data={weekCols('drill')} max={weekMax('drill')} unit="題" color={C.s1} label="每週練習題題數（課文、單元小測驗、對比練習、聽寫、冠詞練習、動詞練習）" />
            </div>
          ) : null}
        </div>
        <DataTable
          caption="每週練習量"
          head={hasDrill ? ['那週（週日起）', '單字（次）', '練習題（題）'] : ['那週（週日起）', '單字（次）']}
          rows={weekly
            .slice()
            .reverse()
            .map((w) => (hasDrill ? [ymd(w.start, thisYear), w.review, w.drill] : [ymd(w.start, thisYear), w.review]))}
        />
      </section>

      <section className="block" aria-labelledby="h-growth">
        <h2 id="h-growth">進步曲線</h2>
        <div className="viz-multiples wide">
          <div>
            <p className="viz-title">學過的單字（張）</p>
            {vocabSeries.length ? (
              <>
                <LineChart
                  series={[{ name: '學過的單字', color: C.s1, points: vocabSeries }]}
                  max={niceMax(vocabSeries[vocabSeries.length - 1].value)}
                  unit="張"
                  label={`學過的單字：${vocabSeries[vocabSeries.length - 1].value} 張`}
                />
                <DataTable
                  caption="每天累計學過的單字"
                  head={['日期', '累計（張）']}
                  rows={vocabSeries
                    .map((p) => [ymdw(p.date, thisYear), p.value])
                    .slice(-30)
                    .reverse()}
                />
              </>
            ) : (
              <p className="muted">
                開始背<Link to="/vocab">單字卡</Link>之後，這裡會畫出學過的單字怎麼累積。
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="block" aria-labelledby="h-lessons">
        <h2 id="h-lessons">課程進度</h2>
        {done.length ? (
          <ol className={`lesson-log${done.some(({ at }) => new Date(at).getFullYear() !== thisYear) ? ' has-year' : ''}`}>
            {done.map(({ lesson, at }) => (
              <li key={lesson!.id}>
                <span className="lesson-log-date">{ymdw(at, thisYear)}</span>
                <Link to={`/lessons/${lesson!.id}`}>
                  第 {lesson!.id} 課 <Fr text={lesson!.title} />
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">還沒有完成的課。</p>
        )}
        {next ? (
          <p>
            下一課：
            <Link to={`/lessons/${next.id}`}>
              第 {next.id} 課 <Fr text={next.title} />
            </Link>
          </p>
        ) : (
          <p>課程全部完成了！</p>
        )}
      </section>
    </div>
  );
}
