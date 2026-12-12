import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router';
import { twMerge } from 'tailwind-merge';

/** Joins class names. When two classes set the same thing (h-11 and h-9), the later one wins. */
export function cx(...parts: (string | false | null | undefined)[]) {
  return twMerge(parts.filter(Boolean).join(' '));
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'navy';
type Size = 'xs' | 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:brightness-105 active:brightness-95',
  navy: 'bg-navy text-on-accent hover:brightness-110 active:brightness-95',
  secondary: 'bg-surface text-ink border border-line hover:bg-raised active:bg-raised',
  ghost: 'text-ink hover:bg-raised active:bg-raised',
};
const sizes: Record<Size, string> = {
  xs: 'h-7 px-2 text-[0.8125rem] gap-1 rounded-lg',
  sm: 'h-9 px-3 text-[0.9375rem] gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-base gap-2 rounded-xl',
  lg: 'h-13 px-5 text-lg gap-2 rounded-xl',
};

export function buttonClass(variant: Variant = 'secondary', size: Size = 'md', className?: string, press = false) {
  return cx(
    // Norwester capitals, like the Portal's buttons.
    'inline-flex shrink-0 items-center justify-center whitespace-nowrap font-display uppercase tracking-[0.06em] leading-none transition select-none disabled:pointer-events-none disabled:opacity-50',
    variants[variant],
    sizes[size],
    press && (size === 'xs' || size === 'sm' ? 'press press-sm' : 'press'),
    press && variant === 'secondary' && 'border-navy',
    className,
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  press?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant, size, press, className, type = 'button', ...rest }, ref) {
  return <button ref={ref} type={type} className={buttonClass(variant, size, className, press)} {...rest} />;
});

export function ButtonLink({ variant, size, press, className, ...rest }: LinkProps & { variant?: Variant; size?: Size; press?: boolean }) {
  return <Link className={buttonClass(variant, size, className, press)} {...rest} />;
}

export function Chip({ children, tone = 'neutral', className, title }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'navy'; className?: string; title?: string }) {
  const tones = {
    neutral: 'border-line bg-raised text-ink',
    accent: 'border-accent/35 bg-accent/12 text-warn',
    navy: 'border-navy/30 bg-navy/10 text-navy',
  };
  return (
    <span title={title} className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium leading-none whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  );
}

/** "Stage N" tag on things that are not built yet. The tags go away as the stages land. */
export function StageTag({ stage, className }: { stage: number; className?: string }) {
  return (
    <Chip tone="navy" className={cx('px-1.5 font-display text-[0.625rem] tracking-[0.06em] uppercase', className)}>
      Stage {stage}
    </Chip>
  );
}

const inputBase =
  'w-full rounded-xl border border-line bg-raised px-3 text-[0.9375rem] text-ink placeholder:text-muted/70 outline-none transition focus:border-navy focus:bg-surface focus:ring-3 focus:ring-navy/15';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cx(inputBase, 'h-10', className)} {...rest} />;
});

/** A big on/off button for setup: quick to hit with a thumb, and the state reads at a glance. */
export function Toggle({ on, onChange, children, className, disabled, label }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode; className?: string; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cx(
        'flex min-h-11 items-center gap-2 rounded-xl border px-3 text-left text-sm leading-tight transition disabled:opacity-50',
        on ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface text-ink hover:bg-raised',
        className,
      )}
    >
      <span className={cx('grid size-4 shrink-0 place-items-center rounded-[3px] border-2', on ? 'border-cream bg-accent' : 'border-muted/60')} aria-hidden>
        {on && <span className="size-1.5 rounded-[1px] bg-cream" />}
      </span>
      <span className="min-w-0">{children}</span>
    </button>
  );
}
