/* Horizontal progress indicator using the amber brand colour. */

import { formatPercent } from "@/constants/project";

type ProgressBarProps = {
  value: number;
  label: string;
  showValue?: boolean;
  tone?: "primary" | "success" | "danger";
};

const tones = {
  primary: "bg-primary",
  success: "bg-success",
  danger: "bg-danger",
};

export default function ProgressBar({
  value,
  label,
  showValue = true,
  tone = "primary",
}: ProgressBarProps) {
  const percent = Math.round(Math.max(0, Math.min(100, value)) * 10) / 10;

  return (
    <div className="min-w-0 space-y-1">
      {showValue && (
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 break-words text-muted">{label}</span>
          <span className="shrink-0 font-semibold tabular-nums">{formatPercent(percent)}</span>
        </div>
      )}

      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-surface-hover"
      >
        <div
          className={`h-full rounded-full ${tones[tone]}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
