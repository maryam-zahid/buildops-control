import type { ReactNode } from "react";

type PageSize =
  | "default"
  | "form"
  | "compact"
  | "full";

type PageSpacing =
  | "default"
  | "compact"
  | "none";

type PageContainerProps = {
  children: ReactNode;
  size?: PageSize;
  spacing?: PageSpacing;
  className?: string;
};

const sizes: Record<PageSize, string> = {
  default: "max-w-[1600px]",
  form: "max-w-4xl",
  compact: "max-w-xl",
  full: "max-w-none",
};

const spacings: Record<PageSpacing, string> = {
  default:
    "py-6 tablet:py-8 desktop:py-8 wide:py-10",

  compact:
    "py-3 tablet:py-3 desktop:py-4 wide:py-4",

  none:
    "py-0",
};

export default function PageContainer({
  children,
  size = "default",
  spacing = "default",
  className = "",
}: PageContainerProps) {
  return (
    <div
      className={`
        mx-auto w-full min-w-0
        px-4
        tablet:px-6
        desktop:px-8
        wide:px-10
        ${sizes[size]}
        ${spacings[spacing]}
        ${className}
      `}
    >
      {children}
    </div>
  );
}