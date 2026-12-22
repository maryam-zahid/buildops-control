/* Slim banner shown on every screen that runs on demo data.
   Demo screens never write to the database. */

type DemoDataNoticeProps = {
  message?: string;
};

export default function DemoDataNotice({
  message = "Demo data. Actions on this screen show how the workflow behaves; nothing is saved.",
}: DemoDataNoticeProps) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-foreground"
    >
      <span className="shrink-0 rounded-md bg-info px-2 py-0.5 text-xs font-bold tracking-wide text-white">
        DEMO
      </span>
      <span className="min-w-0 break-words">{message}</span>
    </div>
  );
}
