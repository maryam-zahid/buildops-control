import type { ReactNode } from "react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";

/* Search and filter controls above a list, with a result count. */

type FilterBarProps = {
  children: ReactNode;
  resultText: string;
  canReset: boolean;
  onReset: () => void;
};

export default function FilterBar({
  children,
  resultText,
  canReset,
  onReset,
}: FilterBarProps) {
  return (
    <Card className="space-y-4">
      <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-[repeat(auto-fit,minmax(200px,1fr))_auto] desktop:items-end">
        {children}

        <Button
          type="button"
          variant="secondary"
          onClick={onReset}
          disabled={!canReset}
        >
          Reset Filters
        </Button>
      </div>

      <p aria-live="polite" className="border-t border-border pt-4 text-sm text-muted">
        {resultText}
      </p>
    </Card>
  );
}
