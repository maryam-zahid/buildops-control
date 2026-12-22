import { formatPKRMillions } from "@/constants/format";

/* Donut chart of material, labour and other cost (inline SVG, no library). */

type Part = { label: string; value: number; color: string };

export default function CostSplitChart({ parts, caption }: { parts: Part[]; caption: string }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0);
  const radius = 80;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="flex flex-col items-center gap-6 tablet:flex-row">
      <svg
        viewBox="0 0 220 220"
        className="h-52 w-52 shrink-0"
        role="img"
        aria-label={`Cost split: ${parts
          .map((part) => `${part.label} ${total ? Math.round((part.value / total) * 100) : 0}%`)
          .join(", ")}`}
      >
        <g transform="rotate(-90 110 110)">
          {parts.map((part, index) => {
            const length = total ? (part.value / total) * circumference : 0;
            const offset = total
              ? (parts.slice(0, index).reduce(
                  (sum, previousPart) => sum + previousPart.value,
                  0
                ) / total) * circumference
              : 0;

            const circle = (
              <circle
                key={part.label}
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke={part.color}
                strokeWidth="34"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
              />
            );
            return circle;
          })}
        </g>
        <text x="110" y="106" textAnchor="middle" className="fill-foreground text-[20px] font-bold">
          {formatPKRMillions(total).replace("PKR ", "")}
        </text>
        <text x="110" y="128" textAnchor="middle" className="fill-muted text-[11px]">
          {caption}
        </text>
      </svg>

      <ul className="w-full space-y-3 text-sm">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-3">
            <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-sm" style={{ background: part.color }} />
            <span className="min-w-0 flex-1">{part.label}</span>
            <span className="font-semibold tabular-nums">
              {total ? Math.round((part.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
