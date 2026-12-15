import type {
  HTMLAttributes,
  ReactNode,
} from "react";

type CardProps = HTMLAttributes<HTMLDivElement>;

export default function Card({
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`app-card ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

type CardHeaderProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function CardHeader({
  title,
  description,
  actions,
}: CardHeaderProps) {
  return (
    <div className="mb-5 flex flex-col gap-3 tablet:flex-row tablet:items-start tablet:justify-between">
      <div className="min-w-0 space-y-1">
        <h2 className="app-section-title break-words">
          {title}
        </h2>

        {description && (
          <p className="app-description">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}