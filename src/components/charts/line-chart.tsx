/* Line chart in inline SVG for rate trends. All series share the
   x labels; a null value leaves a gap. */

export type LineSeries = { name: string; values: (number | null)[]; colorClass: string };

const W = 720;
const H = 280;
const PAD = { top: 16, right: 24, bottom: 48, left: 64 };

export default function LineChart({
  labels,
  series,
  formatValue,
  label,
}: {
  labels: readonly string[];
  series: readonly LineSeries[];
  formatValue: (value: number) => string;
  label: string;
}) {
  const values = series.flatMap((item) => item.values.filter((value): value is number => value !== null));
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const spread = rawMax - rawMin || Math.max(1, rawMax * 0.1);
  const min = Math.max(0, rawMin - spread * 0.2);
  const max = rawMax + spread * 0.2;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (index: number) => PAD.left + (labels.length <= 1 ? plotW / 2 : (index / (labels.length - 1)) * plotW);
  const y = (value: number) => PAD.top + plotH - ((value - min) / (max - min)) * plotH;
  const ticks = [0, 1 / 3, 2 / 3, 1].map((share) => min + share * (max - min));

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
        {labels.map((text, index) => (
          <text key={`${text}-${index}`} x={x(index)} y={H - PAD.bottom + 20} textAnchor="middle" className="fill-muted text-[11px]">
            {text}
          </text>
        ))}
        {series.map((item) => {
          const points = item.values
            .map((value, index) => (value === null ? null : { index, value }))
            .filter((point): point is { index: number; value: number } => point !== null);
          const path = points.map((point, index) => `${index === 0 ? "M" : "L"}${x(point.index)},${y(point.value)}`).join(" ");

          return (
            <g key={item.name}>
              <path d={path} fill="none" strokeWidth={2.5} className={item.colorClass.replace("fill-", "stroke-")} />
              {points.map((point) => (
                <circle key={point.index} cx={x(point.index)} cy={y(point.value)} r={4} className={item.colorClass}>
                  <title>{`${labels[point.index]} · ${item.name}: ${formatValue(point.value)}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      {series.length > 1 && (
        <figcaption className="flex flex-wrap gap-4 text-sm">
          {series.map((item) => (
            <span key={item.name} className="flex items-center gap-2">
              <svg width="12" height="12" aria-hidden="true">
                <circle cx="6" cy="6" r="5" className={item.colorClass} />
              </svg>
              {item.name}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
