/* Shown after a demo action instead of a success message.
   The wording never claims that anything was saved. */

type DemoResultMessageProps = {
  message: string | null;
};

export default function DemoResultMessage({ message }: DemoResultMessageProps) {
  if (!message) {
    return null;
  }

  return (
    <p
      role="status"
      aria-live="polite"
      className="rounded-lg border border-info/30 bg-info/10 px-4 py-3 text-sm text-foreground"
    >
      {message} <span className="font-semibold">Nothing was saved.</span>
    </p>
  );
}
