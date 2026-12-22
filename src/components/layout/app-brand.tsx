import Image from "next/image";
import Link from "next/link";

type AppBrandProps = {
  compact?: boolean;
  id?: string;
  onNavigate?: () => void;
};

export default function AppBrand({
  compact = false,
  id,
  onNavigate,
}: AppBrandProps) {
  return (
    <Link
      id={id}
      href="/dashboard"
      onClick={onNavigate}
      className="flex min-w-0 items-center gap-1"
    >
      <Image
        src="/images/buildops-logo.png"
        alt=""
        width={64}
        height={64}
        className={
          compact
            ? "h-10 w-10 shrink-0 object-contain"
            : "h-12 w-12 shrink-0 object-contain"
        }
      />

      <span
        className={`min-w-0 truncate font-bold leading-tight text-primary ${
          compact ? "text-sm" : "text-base wide:text-lg"
        }`}
      >
        BuildOps Control
      </span>
    </Link>
  );
}