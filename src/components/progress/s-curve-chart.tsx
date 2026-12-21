/* ========================================
   S-CURVE (inline SVG, no chart library)
   Planned % comes from the CPM schedule; verified % only from
   supervisor-verified quantities.
======================================== */

type SCurvePoint = {
  label: string;
  planned: number;
  verified: number | null;
};

const WIDTH = 720;
const HEIGHT = 260;
const PAD = { top: 16, right: 16, bottom: 36, left: 44 };

export default function SCurveChart({ points }: { points: SCurvePoint[] }) {
  if (points.length === 0) {
    return <p className="app-description">No schedule data yet.</p>;
  }

  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;

  const x = (index: number) =>
    PAD.left + (points.length === 1 ? innerWidth : (index / (points.length - 1)) * innerWidth);
  const y = (value: number) => PAD.top + innerHeight - (value / 100) * innerHeight;

  const plannedPath = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index)},${y(point.planned)}`)
    .join(" ");

  const verifiedPoints = points
    .map((point, index) => ({ index, value: point.verified }))
    .filter((point): point is { index: number; value: number } => point.value !== null);

  const verifiedPath = verifiedPoints
    .map((point, order) => `${order === 0 ? "M" : "L"}${x(point.index)},${y(point.value)}`)
    .join(" ");

  const labelStep = Math.max(1, Math.ceil(points.length / 10));

  const last = verifiedPoints.at(-1);

  return (
    <figure className="space-y-3">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`S-curve: planned ${points.at(-1)?.planned ?? 0}% at the end; verified ${last?.value ?? 0}% so far`}
        className="h-auto w-full"
      >
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end" className="fill-muted text-[11px]">
              {tick}%
            </text>
          </g>
        ))}

        {points.map((point, index) =>
          index % labelStep === 0 || index === points.length - 1 ? (
            <text
              key={point.label + index}
              x={x(index)}
              y={HEIGHT - 12}
              textAnchor="middle"
              className="fill-muted text-[11px]"
            >
              {point.label}
            </text>
          ) : null
        )}

        <path d={plannedPath} fill="none" className="stroke-info" strokeWidth={2} strokeDasharray="6 4" />

        {verifiedPath && (
          <path d={verifiedPath} fill="none" className="stroke-primary-hover" strokeWidth={3} />
        )}

        {last && (
          <circle cx={x(last.index)} cy={y(last.value)} r={4} className="fill-primary-hover" />
        )}
      </svg>

      <figcaption className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-0.5 w-6 border-t-2 border-dashed border-info" />
          Planned (CPM schedule)
        </span>
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-1 w-6 rounded bg-primary-hover" />
          Verified progress
        </span>
      </figcaption>
    </figure>
  );
}
