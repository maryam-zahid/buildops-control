import { LinkButton } from "@/components/ui/button";

/* Links between the CostTrace screens of one project. */

const pages = [
  { key: "boq", label: "BOQ", path: "boq" },
  { key: "summary", label: "Estimated Cost", path: "boq/summary" },
  { key: "versions", label: "Versions", path: "boq/versions" },
  { key: "budget-changes", label: "Budget Changes", path: "budget-changes" },
] as const;

type CostPageKey = (typeof pages)[number]["key"];

export default function CostPageLinks({ projectId, current }: { projectId: string; current: CostPageKey }) {
  return (
    <nav aria-label="Cost screens" className="flex flex-wrap gap-2">
      {pages.map((page) => (
        <LinkButton
          key={page.key}
          href={`/dashboard/projects/${projectId}/${page.path}`}
          variant={page.key === current ? "primary" : "secondary"}
          size="small"
          aria-current={page.key === current ? "page" : undefined}
        >
          {page.label}
        </LinkButton>
      ))}
    </nav>
  );
}
