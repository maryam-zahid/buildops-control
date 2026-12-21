import Card from "@/components/ui/card";

/* Shown when a role holds a permission key but a business rule
   stops it from acting (e.g. administrators and site progress). */

export default function RoleNotice({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <Card className="space-y-2 border-warning/40 bg-warning/5">
      <h2 className="app-section-title">{title}</h2>
      <p className="app-description">{description}</p>
    </Card>
  );
}
