/* Grouped vertical bar chart in inline SVG (no chart library),
   same approach as the S-curve. Values must be zero or more. */

export type BarSeries = { name: string; values: number[]; colorClass: string };

const W = 720;
const H = 300;
const PAD = { top: 16, right: 16, bottom: 56, left: 64 };

function niceMax(value: number) {
  if (value <= 0) {
    return 1;
  }

  const power = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 2.5, 5, 10].find((candidate) => candidate * power >= value) ?? 10;

  return step * power;
}

export default function BarChart({
  categories,
  series,
  formatValue,
  label,
}: {
  categories: readonly string[];
  series: readonly BarSeries[];
  formatValue: (value: number) => string;
  label: string;
}) {
  const max = niceMax(Math.max(0, ...series.flatMap((item) => item.values)));
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const groupW = plotW / Math.max(1, categories.length);
  const barW = Math.min(36, (groupW * 0.75) / Math.max(1, series.length));
  const y = (value: number) => PAD.top + plotH - (value / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((share) => share * max);

  return (
    <figure className="min-w-0 space-y-3">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="h-auto w-full">
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} className="stroke-border" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted text-[11px]">
              {formatValue(tick)}
            </text>
          </g>
        ))}
        {categories.map((category, categoryIndex) => {
          const groupX = PAD.left + categoryIndex * groupW + (groupW - barW * series.length) / 2;

          return (
            <g key={category}>
              {series.map((item, seriesIndex) => {
                const value = item.values[categoryIndex] ?? 0;

                return (
                  <rect
                    key={item.name}
                    x={groupX + seriesIndex * barW}
                    y={y(value)}
                    width={barW - 3}
                    height={Math.max(0, PAD.top + plotH - y(value))}
                    rx={3}
                    className={item.colorClass}
                  >
                    <title>{`${category} · ${item.name}: ${formatValue(value)}`}</title>
                  </rect>
                );
              })}
              <text
                x={PAD.left + categoryIndex * groupW + groupW / 2}
                y={H - PAD.bottom + 18}
                textAnchor="middle"
                className="fill-muted text-[11px]"
              >
                {category.length > 16 ? `${category.slice(0, 15)}…` : category}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="flex flex-wrap gap-4 text-sm">
        {series.map((item) => (
          <span key={item.name} className="flex items-center gap-2">
            <svg width="12" height="12" aria-hidden="true">
              <rect width="12" height="12" rx="2" className={item.colorClass} />
            </svg>
            {item.name}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
