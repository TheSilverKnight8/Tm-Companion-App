import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router';
import { Hexagon, Layers, SlidersHorizontal, Wallet } from 'lucide-react';
import { AppMark } from '../graphics/AppMark';
import { CroswellLogo, CroswellMark } from '../graphics/Logo';
import { APP_NAME } from '../config';
import { cx, StageTag } from './ui';

// Two frames, following the Portal:
//  - HomeLayout for Home: header, stripes at the top, and the full Croswell Industries logo
//    in the gap left of the bottom stripes.
//  - AppLayout for every other screen: built for a phone held sideways, with the screens
//    in a rail down the left edge, and a slim stripe with the C mark at the bottom.

export function HomeLayout({ children }: { children: ReactNode }) {
  return (
    <div className="app-surface flex min-h-dvh flex-col px-[env(safe-area-inset-left)]">
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-line bg-surface px-4 pt-[env(safe-area-inset-top)] box-content">
        <AppMark size={28} />
        <span className="font-display text-lg uppercase leading-none tracking-wide">{APP_NAME}</span>
      </header>
      <div className="stripes stripes-tl mt-2 shrink-0" aria-hidden />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-5 py-4 sm:px-8">{children}</main>
      <footer className="mb-3 pb-[env(safe-area-inset-bottom)]">
        {/* Narrow screens: the full logo is too wide for the gap, so it sits above the stripes. */}
        <CroswellLogo className="mb-3 ml-4 w-40 text-ink sm:hidden" />
        <div className="relative">
          <div className="stripes stripes-br" aria-hidden />
          {/* The logo sits in the gap between the left edge and the bars, centered. The
              longest bar reaches 77% of the way, which leaves 23%. */}
          <div className="absolute inset-y-0 left-0 hidden w-[23%] items-center justify-center sm:flex">
            <CroswellLogo className="w-[85%] max-w-[15rem] text-ink" />
          </div>
        </div>
      </footer>
    </div>
  );
}

type RailItem = { to: string; label: string; icon: typeof Layers; stage?: number };

// Screens not built yet show which stage brings them.
const RAIL: RailItem[] = [
  { to: '/setup', label: 'Setup', icon: SlidersHorizontal },
  { to: '/cards', label: 'Cards', icon: Layers },
  { to: '/resources', label: 'Resources', icon: Wallet, stage: 2 },
  { to: '/board', label: 'Board', icon: Hexagon, stage: 3 },
];

export function AppLayout({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className="app-surface flex h-dvh flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1">
        <nav aria-label="Screens" className="flex w-[4.75rem] shrink-0 flex-col items-stretch gap-1 border-r border-line bg-surface py-2 pl-[env(safe-area-inset-left)] pt-[max(0.5rem,env(safe-area-inset-top))] box-content">
          <Link to="/" aria-label="Home" className="mx-auto mb-1 rounded-lg p-1 transition hover:bg-raised">
            <AppMark size={30} />
          </Link>
          {RAIL.map((item) =>
            item.stage ? (
              <span key={item.to} aria-disabled className="mx-1 flex flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-muted/70">
                <item.icon className="size-5" aria-hidden />
                <span className="font-display text-[0.6875rem] uppercase tracking-[0.05em]">{item.label}</span>
                <StageTag stage={item.stage} className="px-1 py-px text-[0.5625rem]" />
              </span>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cx('mx-1 flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 transition', isActive ? 'bg-navy text-on-accent' : 'text-ink hover:bg-raised')
                }
              >
                <item.icon className="size-5" aria-hidden />
                <span className="font-display text-[0.6875rem] uppercase tracking-[0.05em]">{item.label}</span>
              </NavLink>
            ),
          )}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
          <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line px-3">
            <h1 className="truncate text-xl">{title}</h1>
            <div className="flex-1" />
            {actions}
          </header>
          <main className={cx('relative min-h-0 flex-1', className)}>{children}</main>
        </div>
      </div>
      <footer className="relative shrink-0 border-t border-line bg-bg py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="stripes stripes-br stripes-sm" aria-hidden />
        <div className="absolute inset-y-0 left-0 flex w-[23%] items-center justify-center">
          <CroswellMark className="h-4 text-ink" />
        </div>
      </footer>
    </div>
  );
}
