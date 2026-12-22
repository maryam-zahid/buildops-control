/* Labelled search and select inputs for use inside FilterBar. */

type Option = { value: string; label: string };

export function SearchFilter({
  id,
  label = "Search",
  placeholder,
  value,
  onChange,
}: {
  id: string;
  label?: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="app-label">
        {label}
      </label>
      <input
        id={id}
        type="search"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="app-input"
      />
    </div>
  );
}

export function SelectFilter({
  id,
  label,
  value,
  options,
  allLabel,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  options: readonly Option[];
  allLabel?: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <label htmlFor={id} className="app-label">
        {label}
      </label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="app-input">
        {allLabel && <option value="ALL">{allLabel}</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function CheckboxFilter({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label htmlFor={id} className="flex min-h-11 items-center gap-3 text-sm font-medium desktop:self-end">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-[var(--primary)]"
      />
      {label}
    </label>
  );
}

/* Turns a label map into select options. */
export function optionsFrom<K extends string>(labels: Record<K, string>, keys?: readonly K[]): Option[] {
  return (keys ?? (Object.keys(labels) as K[])).map((key) => ({ value: key, label: labels[key] }));
}
