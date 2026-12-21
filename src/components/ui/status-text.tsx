/* Coloured status text, matching the Active/Inactive style in Module 1. */

type StatusTextProps = {
  label: string;
  colorClass: string;
  className?: string;
};

export default function StatusText({
  label,
  colorClass,
  className = "",
}: StatusTextProps) {
  return (
    <span className={`font-medium ${colorClass} ${className}`}>
      {label}
    </span>
  );
}
