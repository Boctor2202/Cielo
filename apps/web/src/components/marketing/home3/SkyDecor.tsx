/** Decor behind the top of the home page: clouds, a compass rose and two dashed routes, each with its aircraft.
 * Purely visual. The routes keep to the sides so nothing runs behind the headline. */
const PLANE = "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5Z";

function Route({ side, d, from, to }: { side: "left" | "right"; d: string; from: string; to: string }) {
  return (
    <div className={`h3-way h3-way-${side}`}>
      <svg viewBox="0 0 300 380" fill="none">
        <path className="h3-dash" d={d} />
        <g className="h3-plane" style={{ offsetPath: `path("${d}")` }}>
          <path d={PLANE} transform="rotate(90) translate(-11.5 -12)" />
        </g>
      </svg>
      <span className="h3-code h3-code-a">{from}</span>
      <span className="h3-code h3-code-b">{to}</span>
    </div>
  );
}

export function SkyDecor() {
  return (
    <div aria-hidden className="h3-decor">
      {[1, 2, 3, 4].map((n) => <i key={n} className={`h3-cloud h3-cloud-${n}`} />)}
      <svg className="h3-rose" viewBox="0 0 200 200" fill="none">
        <circle cx="100" cy="100" r="96" />
        <circle cx="100" cy="100" r="70" />
        {Array.from({ length: 72 }, (_, i) => <line key={i} x1="100" y1="4" x2="100" y2={i % 9 === 0 ? 18 : 10} transform={`rotate(${i * 5} 100 100)`} />)}
        <path d="M100 34 108 100 100 166 92 100Z M34 100 100 92 166 100 100 108Z" />
      </svg>
      <Route side="left" d="M40 340 C 20 220, 250 220, 220 40" from="LFPG" to="LIRF" />
      <Route side="right" d="M70 40 C 40 170, 290 190, 250 330" from="EGLL" to="LGAV" />
    </div>
  );
}
