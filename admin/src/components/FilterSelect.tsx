import React, { useEffect, useRef, useState } from 'react';

export interface FilterOption {
  value: string;
  label: string;
}

interface FilterSelectProps {
  ariaLabel: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  variant?: 'subtle' | 'surface';
}

export const FilterSelect: React.FC<FilterSelectProps> = ({
  ariaLabel,
  value,
  options,
  onChange,
  variant = 'subtle',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const active = options.find((o) => o.value === value) || options[0];
  const triggerClasses =
    variant === 'surface'
      ? 'inline-flex items-center gap-xs px-lg py-sm rounded-full bg-surface border border-outline font-label text-label-md text-on-surface hover:border-outline-strong transition-colors duration-state-change'
      : 'inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-subtle border border-outline font-label text-label-sm text-on-surface hover:border-outline-strong transition-colors duration-state-change';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={triggerClasses}
      >
        <span className="whitespace-nowrap">{active?.label ?? value}</span>
        <span
          className="material-symbols-outlined text-[16px] text-on-surface-variant"
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className="absolute right-0 mt-xs min-w-[168px] max-h-64 overflow-y-auto bg-surface border border-outline rounded-md shadow-lg py-xs z-30"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-sm text-left px-md py-sm font-label text-label-sm transition-colors duration-state-change ${
                  selected
                    ? 'bg-surface-muted text-on-surface font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-subtle hover:text-on-surface'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {selected && (
                  <span
                    className="material-symbols-outlined text-[15px] text-primary shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
