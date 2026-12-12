import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { cx } from '../components/ui';

// A panel that slides over the right of the screen: the action composer, the prompts and
// the strategizer. `wide` takes the whole screen right of the rail (the map prompt).

export function Sheet({
  title,
  subtitle,
  onClose,
  closeOnBackdrop = true,
  actions,
  wide,
  children,
  className,
  label,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  actions?: ReactNode;
  wide?: boolean;
  children: ReactNode;
  className?: string;
  label: string;
}) {
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-navy/25" onClick={closeOnBackdrop ? onClose : undefined}>
      <section
        role="dialog"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={cx(
          'animate-fade flex h-full flex-col border-l-2 border-navy bg-bg pb-[env(safe-area-inset-bottom)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] shadow-pop',
          wide ? 'w-[calc(100%-4.75rem-env(safe-area-inset-left))]' : 'w-[min(36rem,74vw)]',
        )}
      >
        <header className="flex min-h-11 shrink-0 items-center gap-2 border-b border-line px-2 py-1">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg leading-tight">{title}</h2>
            {subtitle && <p className="truncate text-[0.6875rem] leading-tight text-muted">{subtitle}</p>}
          </div>
          {actions}
          {onClose && (
            <button type="button" aria-label="Close" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-lg hover:bg-raised">
              <X className="size-5" />
            </button>
          )}
        </header>
        <div className={cx('min-h-0 flex-1 overflow-y-auto overscroll-contain p-2', className)}>{children}</div>
      </section>
    </div>
  );
}

/** A big tappable choice in a sheet. */
export function Choice({ children, onClick, active, disabled, className, sub }: { children: ReactNode; onClick: () => void; active?: boolean; disabled?: boolean; className?: string; sub?: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cx(
        'flex min-h-11 flex-col items-start justify-center rounded-xl border px-2.5 py-1 text-left text-sm leading-tight transition disabled:opacity-45',
        active ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface hover:bg-raised',
        className,
      )}
    >
      <span className="w-full truncate font-medium">{children}</span>
      {sub && <span className={cx('w-full truncate text-[0.6875rem]', active ? 'text-cream/80' : 'text-muted')}>{sub}</span>}
    </button>
  );
}

/** − n + stepper. */
export function Stepper({ value, onChange, min = -99, max = 99, label, className }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string; className?: string }) {
  return (
    <span className={cx('inline-flex items-center rounded-lg border border-line bg-surface', className)}>
      <button type="button" aria-label={`${label}: less`} disabled={value <= min} onClick={() => onChange(value - 1)} className="grid h-9 w-9 place-items-center text-lg font-bold disabled:opacity-30">
        −
      </button>
      <span className="min-w-8 text-center tabular-nums font-semibold" aria-label={label}>
        {value}
      </span>
      <button type="button" aria-label={`${label}: more`} disabled={value >= max} onClick={() => onChange(value + 1)} className="grid h-9 w-9 place-items-center text-lg font-bold disabled:opacity-30">
        +
      </button>
    </span>
  );
}
