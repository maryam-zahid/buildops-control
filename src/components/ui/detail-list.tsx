import type { ReactNode } from "react";

/* Label and value grid for detail screens. */

export default function DetailList({
  items,
  columns = 3,
}: {
  items: { label: string; value: ReactNode }[];
  columns?: 2 | 3 | 4;
}) {
  const desktop = { 2: "desktop:grid-cols-2", 3: "desktop:grid-cols-3", 4: "desktop:grid-cols-4" }[columns];

  return (
    <dl className={`grid grid-cols-1 gap-4 tablet:grid-cols-2 ${desktop}`}>
      {items.map((item) => (
        <div key={item.label} className="min-w-0 space-y-1">
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd className="break-words text-sm font-medium">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
