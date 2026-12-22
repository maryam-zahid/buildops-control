import { LinkButton } from "@/components/ui/button";

/* Links between the Project Manager's CostTrace finance screens. */

const pages = [
  { key: "boq", label: "BOQ", path: "boq" },
  { key: "costs", label: "Labour and Other Costs", path: "costs" },
  { key: "client-invoices", label: "Client Invoices", path: "client-invoices" },
  { key: "cost-reports", label: "Cost Reports", path: "cost-reports" },
] as const;

export default function CostTraceLinks({ projectId, current }: { projectId: string; current: (typeof pages)[number]["key"] }) {
  return (
    <nav aria-label="CostTrace screens" className="flex flex-wrap gap-2">
      {pages.map((page) => (
        <LinkButton
          key={page.key}
          href={`/dashboard/projects/${projectId}/${page.path}`}
          size="small"
          variant={page.key === current ? "primary" : "secondary"}
          aria-current={page.key === current ? "page" : undefined}
        >
          {page.label}
        </LinkButton>
      ))}
    </nav>
  );
}
