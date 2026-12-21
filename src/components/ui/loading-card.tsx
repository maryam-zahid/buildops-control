import Card from "@/components/ui/card";

/* Suspense fallback used by every workspace page. */

export default function LoadingCard({ label }: { label: string }) {
  return (
    <Card>
      <div role="status" className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />

        <p className="app-description">{label}</p>
      </div>
    </Card>
  );
}
