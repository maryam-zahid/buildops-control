import Card from "@/components/ui/card";

/* The steps of a workflow with the current one highlighted. */

export default function StatusFlow({
  steps,
  current,
  label,
}: {
  steps: readonly string[];
  current: number;
  label: string;
}) {
  return (
    <Card>
      <ol aria-label={label} className="flex flex-col gap-2 text-sm font-semibold tablet:flex-row tablet:gap-0">
        {steps.map((step, index) => (
          <li
            key={step}
            aria-current={index === current ? "step" : undefined}
            className={`flex-1 border px-4 py-2 first:rounded-t-lg last:rounded-b-lg tablet:first:rounded-l-lg tablet:first:rounded-tr-none tablet:last:rounded-r-lg tablet:last:rounded-bl-none ${
              index === current
                ? "border-primary bg-primary text-primary-foreground"
                : index < current
                  ? "border-border text-success"
                  : "border-border text-muted"
            }`}
          >
            {step}
          </li>
        ))}
      </ol>
    </Card>
  );
}
