import type { ReactNode } from "react";

import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";

/* One column definition renders a card list below desktop and a
   table on desktop (ResponsiveList in the Frontend Completion Plan). */

export type DataColumn<T> = {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  align?: "right";
  // Shown in the mobile card body (the title and status are shown anyway).
  mobile?: boolean;
};

type DataListProps<T> = {
  rows: readonly T[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  title: (row: T) => ReactNode;
  status?: (row: T) => ReactNode;
  actions?: (row: T) => ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  label: string;
};

export default function DataList<T>({
  rows,
  columns,
  rowKey,
  title,
  status,
  actions,
  emptyTitle = "Nothing to show",
  emptyDescription = "Try another filter.",
  label,
}: DataListProps<T>) {
  if (rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      <ul aria-label={label} className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)}>
            <Card className="h-full space-y-3">
              <div className="flex items-start justify-between gap-3">
                <h3 className="min-w-0 break-words font-semibold">{title(row)}</h3>
                {status && <div className="shrink-0 text-sm">{status(row)}</div>}
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {columns
                  .filter((column) => column.mobile)
                  .map((column) => (
                    <div key={column.key} className="min-w-0">
                      <dt className="text-muted">{column.header}</dt>
                      <dd className="break-words font-medium">{column.cell(row)}</dd>
                    </div>
                  ))}
              </dl>
              {actions && <div className="flex flex-wrap gap-2 [&>*]:flex-1">{actions(row)}</div>}
            </Card>
          </li>
        ))}
      </ul>

      <Card className="hidden desktop:block">
        <div className="overflow-x-auto">
          <table aria-label={label} className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                {columns.map((column) => (
                  <th key={column.key} scope="col" className={`p-3 ${column.align === "right" ? "text-right" : ""}`}>
                    {column.header}
                  </th>
                ))}
                {actions && (
                  <th scope="col" className="p-3">
                    <span className="sr-only">Actions</span>
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={rowKey(row)} className="border-b border-border align-top last:border-b-0">
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`p-3 ${column.align === "right" ? "whitespace-nowrap text-right tabular-nums" : ""}`}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                  {actions && (
                    <td className="p-3">
                      <div className="flex justify-end gap-2">{actions(row)}</div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
