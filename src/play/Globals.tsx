import { Droplets, Landmark, Thermometer, Wind } from 'lucide-react';
import { fmtParam, limits } from '../game/rules';
import type { GameState } from '../game/types';
import { cx } from '../components/ui';

// The global parameters in one line, with the ruling party when Turmoil is in.

export function Globals({ s, className }: { s: GameState; className?: string }) {
  const l = limits(s);
  const item = (icon: React.ReactNode, label: string, value: string, done: boolean) => (
    <span className={cx('flex items-center gap-1 rounded-lg border px-1.5 py-0.5', done ? 'border-navy bg-navy text-on-accent' : 'border-line bg-surface')} title={label} aria-label={`${label}: ${value}`}>
      {icon}
      <span className="tabular-nums">{value}</span>
    </span>
  );
  return (
    <div className={cx('flex flex-wrap items-center gap-1 text-[0.8125rem]', className)} data-testid="globals">
      {item(<Thermometer className="size-3.5" />, 'Temperature', fmtParam('temperature', s.temperature), s.temperature >= l.temperature.max)}
      {item(<Wind className="size-3.5" />, 'Oxygen', fmtParam('oxygen', s.oxygen), s.oxygen >= l.oxygen.max)}
      {item(<Droplets className="size-3.5" />, 'Oceans', `${s.oceans}/${l.oceans.max}`, s.oceans >= l.oceans.max)}
      {s.config.modules.venus && item(<span className="text-xs font-bold">♀</span>, 'Venus', fmtParam('venus', s.venus), s.venus >= l.venus.max)}
      {s.turmoil && item(<Landmark className="size-3.5" />, 'Ruling party', s.turmoil.ruling, false)}
    </div>
  );
}
