import { formatDate } from "@/constants/project";

/* Dated status and revision entries, newest first. */

export type HistoryEntry = { date: string; text: string };

export default function HistoryList({ entries, label = "History" }: { entries: readonly HistoryEntry[]; label?: string }) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted">No history yet.</p>;
  }

  return (
    <ol aria-label={label} className="space-y-4 border-l-2 border-border pl-4">
      {entries.map((entry, index) => (
        <li key={`${entry.date}-${index}`} className="relative space-y-0.5 text-sm">
          <span aria-hidden="true" className="absolute -left-[23px] top-1.5 size-3 rounded-full border-2 border-surface bg-primary" />
          <p className="text-muted">{formatDate(entry.date)}</p>
          <p className="break-words">{entry.text}</p>
        </li>
      ))}
    </ol>
  );
}
