import type { DelayLinkItem } from "@/types/project-records.types";

/* Left-to-right delay chain in SVG: causes → delay → affected tasks. */

const BOX_W = 190;
const BOX_H = 58;
const GAP_Y = 16;

function Box({ x, y, title, subtitle, tone }: { x: number; y: number; title: string; subtitle: string; tone: "cause" | "suggested" | "delay" | "task" }) {
  const styles = {
    cause: "fill-surface stroke-danger",
    suggested: "fill-surface stroke-warning",
    delay: "fill-primary/20 stroke-primary-hover",
    task: "fill-surface stroke-info",
  }[tone];

  return (
    <g>
      <rect x={x} y={y} width={BOX_W} height={BOX_H} rx={8} className={styles} strokeWidth={2} strokeDasharray={tone === "suggested" ? "6 4" : undefined} />
      <text x={x + 12} y={y + 23} className="fill-foreground text-[13px] font-semibold">
        {title.length > 24 ? `${title.slice(0, 23)}…` : title}
      </text>
      <text x={x + 12} y={y + 42} className="fill-muted text-[11px]">
        {subtitle.length > 30 ? `${subtitle.slice(0, 29)}…` : subtitle}
      </text>
    </g>
  );
}

export default function ChainDiagram({
  links,
  delay,
  affected,
}: {
  links: readonly Pick<DelayLinkItem, "id" | "reference" | "description" | "status">[];
  delay: { code: string; days: number; taskName: string };
  affected: readonly { code: string; name: string }[];
}) {
  const causes = links.filter((link) => link.status !== "REMOVED");
  const rows = Math.max(causes.length, affected.length, 1);
  const height = rows * (BOX_H + GAP_Y) + GAP_Y;
  const width = BOX_W * 3 + 160;
  const yFor = (index: number, count: number) => GAP_Y + index * (BOX_H + GAP_Y) + ((rows - count) * (BOX_H + GAP_Y)) / 2;
  const delayY = (height - BOX_H) / 2;
  const midX = BOX_W + 80;
  const rightX = midX + BOX_W + 80;

  return (
    <figure className="min-w-0 space-y-3">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Delay chain for ${delay.code}`} className="h-auto min-w-[640px] w-full">
          <defs>
            <marker id="chain-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" className="fill-muted" />
            </marker>
          </defs>
          {causes.length === 0 && <Box x={0} y={delayY} title="No cause linked" subtitle="Add or confirm a link" tone="suggested" />}
          {causes.map((link, index) => {
            const y = yFor(index, causes.length);

            return (
              <g key={link.id}>
                <path d={`M ${BOX_W} ${y + BOX_H / 2} C ${BOX_W + 40} ${y + BOX_H / 2}, ${midX - 40} ${delayY + BOX_H / 2}, ${midX} ${delayY + BOX_H / 2}`} fill="none" className="stroke-muted" strokeWidth={1.5} markerEnd="url(#chain-arrow)" />
                <Box x={0} y={y} title={link.reference} subtitle={link.description} tone={link.status === "CONFIRMED" ? "cause" : "suggested"} />
              </g>
            );
          })}
          <Box x={midX} y={delayY} title={`${delay.code} · ${delay.days} days`} subtitle={delay.taskName} tone="delay" />
          {affected.map((task, index) => {
            const y = yFor(index, affected.length);

            return (
              <g key={`${task.code}-${index}`}>
                <path d={`M ${midX + BOX_W} ${delayY + BOX_H / 2} C ${midX + BOX_W + 40} ${delayY + BOX_H / 2}, ${rightX - 40} ${y + BOX_H / 2}, ${rightX} ${y + BOX_H / 2}`} fill="none" className="stroke-muted" strokeWidth={1.5} markerEnd="url(#chain-arrow)" />
                <Box x={rightX} y={y} title={task.code} subtitle={task.name} tone="task" />
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="flex flex-wrap gap-4 text-sm text-muted">
        <span>Solid red: confirmed cause</span>
        <span>Dashed amber: suggested, not confirmed</span>
        <span>Blue: following tasks affected</span>
      </figcaption>
    </figure>
  );
}
