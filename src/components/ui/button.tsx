import Link from "next/link";

import type {
  ButtonHTMLAttributes,
  ComponentProps,
} from "react";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "ghost";

type ButtonSize = "default" | "small" | "large";

const variants = {
  primary:
    "border border-primary bg-primary text-primary-foreground hover:border-primary-hover hover:bg-primary-hover",

  secondary:
    "border border-primary bg-transparent text-primary-text hover:bg-primary/10",

  danger:
    "border border-red-700 bg-red-700 text-white hover:bg-red-600",

  ghost:
    "border border-transparent bg-transparent text-muted hover:bg-surface-hover hover:text-primary-text",
};

const sizes: Record<ButtonSize, string> = {
  small: "min-h-11 px-3 py-2 text-sm",

  default: "min-h-11 px-5 py-2.5 text-sm",

  large: "min-h-12 px-6 py-3 text-base",
};

type StyleProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  className?: string;
};

function getButtonClasses({
  variant = "primary",
  size = "default",
  fullWidth = false,
  className = "",
}: StyleProps) {
  return `
    inline-flex min-w-0 items-center
    justify-center gap-2 rounded-lg
    text-center font-semibold
    transition-colors
    disabled:cursor-not-allowed
    disabled:opacity-50
    ${variants[variant]}
    ${sizes[size]}
    ${fullWidth ? "w-full" : "w-full tablet:w-auto"}
    ${className}
  `;
}

type ButtonProps =
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "size"> &
  StyleProps;

export default function Button({
  variant,
  size,
  fullWidth,
  className,
  type = "button",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={getButtonClasses({
        variant,
        size,
        fullWidth,
        className,
      })}
      {...props}
    >
      {children}
    </button>
  );
}

type LinkButtonProps =
  ComponentProps<typeof Link> & StyleProps;

export function LinkButton({
  variant,
  size,
  fullWidth,
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link
      className={getButtonClasses({
        variant,
        size,
        fullWidth,
        className,
      })}
      {...props}
    >
      {children}
    </Link>
  );
}