import type { ReactNode } from 'react';
import {
  Atom, Award, Ban, Biohazard, Bug, Building2, Cloud, Crown, Droplet, Flame, FlaskConical, Gem, Globe, Hammer, Hexagon, Layers, Leaf, Megaphone, Mountain, Orbit, PawPrint, Plane,
  Rocket, Ship, ShieldCheck, Sprout, Star, Tent, Thermometer, TreePine, User, UserRound, Users, Waves, Zap, ArrowDown, Asterisk, Circle,
  type LucideIcon,
} from 'lucide-react';
import { cx } from '../components/ui';

// App-drawn symbols for the game's icons: flat shapes with navy outlines, in the Portal's
// manner, each kind in a color of its own so it reads at a glance. None of the game's or
// the source repository's artwork is used.

type Look = { bg: string; fg: string; icon?: LucideIcon; glyph?: string; label: string };

/** Standard resources: rounded squares. */
export const RESOURCES: Record<string, Look> = {
  megacredits: { bg: '#e3b23c', fg: '#002657', label: 'M€' },
  steel: { bg: '#8a5a33', fg: '#faeeda', icon: Hammer, label: 'steel' },
  titanium: { bg: '#3d4451', fg: '#f3d36b', icon: Star, label: 'titanium' },
  plants: { bg: '#3f8f3a', fg: '#faeeda', icon: Leaf, label: 'plants' },
  energy: { bg: '#7c4dab', fg: '#faeeda', icon: Zap, label: 'energy' },
  heat: { bg: '#d9572b', fg: '#faeeda', icon: Flame, label: 'heat' },
};

/** Tags: circles. */
export const TAGS: Record<string, Look> = {
  building: { bg: '#8a5a33', fg: '#faeeda', icon: Hammer, label: 'building' },
  space: { bg: '#1f2233', fg: '#faeeda', icon: Rocket, label: 'space' },
  science: { bg: '#f4f1ea', fg: '#002657', icon: FlaskConical, label: 'science' },
  power: { bg: '#7c4dab', fg: '#faeeda', icon: Zap, label: 'power' },
  earth: { bg: '#2f6fb5', fg: '#faeeda', icon: Globe, label: 'Earth' },
  jovian: { bg: '#d9822b', fg: '#faeeda', icon: Orbit, label: 'Jovian' },
  venus: { bg: '#2aa198', fg: '#faeeda', glyph: '♀', label: 'Venus' },
  plant: { bg: '#3f8f3a', fg: '#faeeda', icon: Sprout, label: 'plant' },
  microbe: { bg: '#7ab648', fg: '#1f2233', icon: Bug, label: 'microbe' },
  animal: { bg: '#2e6b3a', fg: '#faeeda', icon: PawPrint, label: 'animal' },
  city: { bg: '#6b7280', fg: '#faeeda', icon: Building2, label: 'city' },
  event: { bg: '#1f2233', fg: '#faeeda', icon: ArrowDown, label: 'event' },
  wild: { bg: '#d8d0c0', fg: '#002657', icon: Asterisk, label: 'wild' },
};

/** Resources that live on cards: small circles. */
export const CARD_RESOURCES: Record<string, Look> = {
  Animal: { bg: '#2e6b3a', fg: '#faeeda', icon: PawPrint, label: 'animal' },
  Microbe: { bg: '#7ab648', fg: '#1f2233', icon: Bug, label: 'microbe' },
  Floater: { bg: '#9cc3e6', fg: '#002657', icon: Cloud, label: 'floater' },
  Asteroid: { bg: '#6b5b4b', fg: '#faeeda', icon: Mountain, label: 'asteroid' },
  Science: { bg: '#f4f1ea', fg: '#002657', icon: Atom, label: 'science resource' },
  Disease: { bg: '#a83232', fg: '#faeeda', icon: Biohazard, label: 'disease' },
  Graphene: { bg: '#3d4451', fg: '#faeeda', icon: Hexagon, label: 'graphene' },
  Fighter: { bg: '#4b5563', fg: '#faeeda', icon: Plane, label: 'fighter' },
  'Hydroelectric resource': { bg: '#2f6fb5', fg: '#faeeda', icon: Droplet, label: 'water' },
  Camp: { bg: '#8a5a33', fg: '#faeeda', icon: Tent, label: 'camp' },
  Director: { bg: '#002657', fg: '#faeeda', icon: UserRound, label: 'director' },
  Preservation: { bg: '#3f8f3a', fg: '#faeeda', icon: ShieldCheck, label: 'preservation' },
};

const BOX = 'relative inline-grid size-[1.375rem] shrink-0 place-items-center border border-navy/70 text-[0.6875rem] font-bold leading-none';

export function Square({ look, children, className }: { look: Look; children?: ReactNode; className?: string }) {
  const Icon = look.icon;
  return (
    <span className={cx(BOX, 'rounded-[4px]', className)} style={{ background: look.bg, color: look.fg }} title={look.label}>
      {children ?? (Icon ? <Icon className="size-3.5" strokeWidth={2.4} /> : look.glyph ?? look.label)}
    </span>
  );
}

export function Round({ look, className, small }: { look: Look; className?: string; small?: boolean }) {
  const Icon = look.icon;
  return (
    <span className={cx(BOX, 'rounded-full', small && 'size-4 text-[0.5625rem]', className)} style={{ background: look.bg, color: look.fg }} title={look.label}>
      {Icon ? <Icon className={small ? 'size-2.5' : 'size-3.5'} strokeWidth={2.4} /> : (look.glyph ?? look.label.slice(0, 1))}
    </span>
  );
}

/** A map hex (oceans, greenery, cities, special tiles). */
export function Hex({ fill, stroke = '#002657', icon: Icon, fg = '#faeeda', title, children }: { fill: string; stroke?: string; icon?: LucideIcon; fg?: string; title: string; children?: ReactNode }) {
  return (
    <span className="relative inline-grid size-6 shrink-0 place-items-center" title={title}>
      <svg viewBox="0 0 24 24" className="absolute inset-0 size-full" aria-hidden>
        <polygon points="12,1.5 21.1,6.75 21.1,17.25 12,22.5 2.9,17.25 2.9,6.75" fill={fill} stroke={stroke} strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
      <span className="relative text-[0.5rem] font-bold leading-none" style={{ color: fg }}>
        {Icon ? <Icon className="size-3" strokeWidth={2.4} /> : children}
      </span>
    </span>
  );
}

/** A small word in a navy-outlined box, for the game's less common icons. */
export function Word({ children, title, filled }: { children: ReactNode; title?: string; filled?: boolean }) {
  return (
    <span title={title} className={cx('inline-flex h-[1.375rem] shrink-0 items-center rounded-[4px] border border-navy/70 px-1 font-display text-[0.625rem] uppercase tracking-[0.04em] leading-none', filled ? 'bg-navy text-cream' : 'bg-surface text-navy')}>
      {children}
    </span>
  );
}

export function IconWord({ icon: Icon, title, bg = '#fff8ee', fg = '#002657' }: { icon: LucideIcon; title: string; bg?: string; fg?: string }) {
  return (
    <span title={title} className={cx(BOX, 'rounded-[4px]')} style={{ background: bg, color: fg }}>
      <Icon className="size-3.5" strokeWidth={2.4} />
    </span>
  );
}

/** Icons for item kinds that are not resources, tags or card resources. */
export function otherItem(type: string, tile?: string): ReactNode {
  switch (type) {
    case 'cards':
      return <IconWord icon={Layers} title="cards" bg="#002657" fg="#faeeda" />;
    case 'tr':
      return <Word title="terraform rating" filled>TR</Word>;
    case 'oceans':
      return <Hex fill="#2f6fb5" icon={Waves} title="ocean tile" />;
    case 'greenery':
      return <Hex fill="#3f8f3a" icon={TreePine} title="greenery tile" />;
    case 'city':
      return <Hex fill="#6b7280" icon={Building2} title="city tile" />;
    case 'empty_tile':
      return <Hex fill="#fff8ee" title="any tile" />;
    case 'city-or-special-tile':
      return <Hex fill="#a89f90" fg="#002657" title="city or special tile">C/S</Hex>;
    case 'special-tile':
      return <Hex fill="#c9a227" fg="#002657" title={tile ?? 'special tile'}>{(tile ?? 'S').slice(0, 2).toUpperCase()}</Hex>;
    case 'temperature':
      return <IconWord icon={Thermometer} title="temperature" bg="#d9572b" fg="#faeeda" />;
    case 'oxygen':
      return <Word title="oxygen">O₂</Word>;
    case 'venus':
      return <Square look={{ bg: '#2aa198', fg: '#faeeda', glyph: '♀', label: 'Venus scale' }} />;
    case 'colonies':
      return <IconWord icon={Circle} title="colony" bg="#e8e0d0" />;
    case 'colony_tile':
      return <IconWord icon={Orbit} title="colony tile" />;
    case 'trade':
      return <IconWord icon={Ship} title="trade" />;
    case 'trade_fleet':
      return <IconWord icon={Ship} title="trade fleet" bg="#002657" fg="#faeeda" />;
    case 'trade_discount':
      return <IconWord icon={Ship} title="trade discount" bg="#e3b23c" />;
    case 'delegates':
      return <IconWord icon={User} title="delegate" />;
    case 'influence':
      return <IconWord icon={Megaphone} title="influence" />;
    case 'chairman':
      return <IconWord icon={Crown} title="chairman" />;
    case 'party_leaders':
      return <IconWord icon={Users} title="party leader" />;
    case 'award':
      return <IconWord icon={Award} title="award" />;
    case 'ignore_global_requirements':
      return <IconWord icon={Ban} title="ignore global requirements" />;
    case 'prelude':
      return <Word title="prelude card">Prel</Word>;
    case 'corporation':
      return <Word title="corporation card">Corp</Word>;
    case 'vp':
      return <Word title="victory points">VP</Word>;
    case 'diverse_tag':
      return <Round look={{ bg: '#fff8ee', fg: '#002657', glyph: '≠', label: 'different tags' }} />;
    case 'empty_tag':
      return <Round look={{ bg: '#fff8ee', fg: '#002657', glyph: ' ', label: 'a tag' }} />;
    case 'no_tags':
      return <Round look={{ bg: '#fff8ee', fg: '#c62828', glyph: '∅', label: 'no tags' }} />;
    case 'one':
      return <Word title="one">1</Word>;
    case 'multiplier_white':
      return <Word title="times">×</Word>;
    case 'self_replicating':
      return <IconWord icon={Gem} title="self-replicating" />;
    default:
      // nomads, cathedral, community and the like: their name in a box.
      return <Word title={type}>{type.replace(/_/g, ' ')}</Word>;
  }
}
