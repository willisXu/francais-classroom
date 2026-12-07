/** 今天的任務全部完成時蓋的章（法文也說「Bravo !」，! 前面空一格；取代日文教室的花丸） */
export function Bravo({ size = 96 }: { size?: number }) {
  return (
    <svg className="bravo" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="今天的任務全部完成">
      <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="5" strokeDasharray="6 4" />
      <circle cx="50" cy="50" r="34" fill="none" stroke="currentColor" strokeWidth="2" />
      <text x="50" y="58" textAnchor="middle" fontSize="20" fontStyle="italic" fontWeight="700" fill="currentColor">
        Bravo !
      </text>
    </svg>
  );
}
