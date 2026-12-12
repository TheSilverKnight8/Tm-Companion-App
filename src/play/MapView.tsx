import { useMemo } from 'react';
import { mapOf, OFF_MARS_NAMES, rowsOf } from '../game/data';
import type { GameState, Tile } from '../game/types';
import { cx } from '../components/ui';

// The board as a hex map, drawn by the app. Legal spaces for a placement are outlined in red;
// everything else is dimmed. The map scales to the space it is given; `zoom` makes it larger
// than its box (the box scrolls), for the 11-row Amazonis Planitia map on a small phone.

const H = 100;
const W = (Math.sqrt(3) / 2) * H;
const hexPoints = (cx: number, cy: number, h = H * 0.96) => {
  const r = h / 2;
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const a = (Math.PI / 180) * (60 * i - 90);
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
};

const BONUS: Record<string, { fill: string; text: string; label: string }> = {
  steel: { fill: '#8a5a33', text: 'S', label: 'steel' },
  titanium: { fill: '#3d4451', text: 'T', label: 'titanium' },
  plant: { fill: '#3f8f3a', text: 'P', label: 'plant' },
  draw_card: { fill: '#002657', text: 'C', label: 'card' },
  heat: { fill: '#d9572b', text: 'H', label: 'heat' },
  energy: { fill: '#7c4dab', text: 'E', label: 'energy' },
  ocean: { fill: '#2f6fb5', text: 'O', label: 'ocean (6 M€)' },
  temperature: { fill: '#d9572b', text: '°', label: 'temperature (4 M€)' },
  colony: { fill: '#a89f90', text: 'Co', label: 'colony (5 M€)' },
  delegate: { fill: '#002657', text: 'D', label: 'delegate' },
  standard_resource: { fill: '#e3b23c', text: '?', label: 'any resource' },
  microbe: { fill: '#7ab648', text: 'm', label: 'microbe' },
  animal: { fill: '#2e6b3a', text: 'a', label: 'animal' },
  science: { fill: '#f4f1ea', text: 's', label: 'science' },
  data: { fill: '#9cc3e6', text: 'd', label: 'data' },
  energy_production: { fill: '#7c4dab', text: 'E+', label: 'energy production' },
};

const TILE_FILL: Record<Tile['kind'], string> = { ocean: '#2f6fb5', greenery: '#3f8f3a', city: '#6b7280', special: '#c9a227' };

export function MapView({
  state,
  highlight,
  onPick,
  zoom = 1,
  className,
  colors,
}: {
  state: GameState;
  highlight?: string[];
  onPick?: (id: string) => void;
  zoom?: number;
  className?: string;
  colors: string[];
}) {
  const { map } = mapOf(state.config.map);
  const rows = rowsOf(map);
  const mid = (rows - 1) / 2;
  const layout = useMemo(() => {
    const spaces = map.spaces.filter((s) => s.type !== 'colony').map((s) => ({ s, px: (s.x - Math.abs(s.y - mid) / 2) * W + W / 2, py: s.y * 0.75 * H + H / 2 }));
    const maxX = Math.max(...spaces.map((x) => x.px)) + W / 2;
    const maxY = Math.max(...spaces.map((x) => x.py)) + H / 2;
    return { spaces, width: maxX, height: maxY };
  }, [map, mid]);
  const hl = highlight ? new Set(highlight) : undefined;
  const offMars = Object.keys(OFF_MARS_NAMES).filter((id) => state.board[id] || hl?.has(id));

  return (
    <div className={cx('flex h-full min-h-0 flex-col', className)}>
      <div className={cx('min-h-0 flex-1', zoom > 1 ? 'overflow-auto' : 'overflow-hidden')}>
        <svg
          viewBox={`-4 -4 ${layout.width + 8} ${layout.height + 8}`}
          className="block"
          style={zoom > 1 ? { width: `${zoom * 100}%`, height: `${zoom * 100}%` } : { width: '100%', height: '100%' }}
          role="group"
          aria-label="Mars board"
        >
          {layout.spaces.map(({ s, px, py }) => {
            const tile = state.board[s.id];
            const legal = hl?.has(s.id);
            const dim = hl && !legal;
            const claim = state.claims[s.id];
            const fill = tile ? TILE_FILL[tile.kind] : s.type === 'ocean' ? '#cfe3f3' : '#ecd5ad';
            const bonus = !tile ? (s.bonus ?? []) : [];
            const label = `Space ${s.id}${tile ? `: ${tile.name ?? tile.kind}` : s.type === 'ocean' ? ', ocean area' : ''}${bonus.length ? `, bonus ${bonus.map((b) => BONUS[b]?.label ?? b).join(' ')}` : ''}`;
            return (
              <g
                key={s.id}
                opacity={dim ? 0.38 : 1}
                onClick={legal && onPick ? () => onPick(s.id) : undefined}
                className={legal && onPick ? 'cursor-pointer' : undefined}
                role={legal && onPick ? 'button' : undefined}
                aria-label={label}
                data-space={s.id}
              >
                <polygon points={hexPoints(px, py)} fill={fill} stroke={legal ? '#fc3f3f' : '#002657'} strokeWidth={legal ? 7 : 1.6} strokeOpacity={legal ? 1 : 0.45} />
                {s.volcanic && !tile && <polygon points={`${px - 9},${py + 34} ${px},${py + 20} ${px + 9},${py + 34}`} fill="#7a3b22" opacity={0.7} />}
                {bonus.slice(0, 3).map((b, i) => {
                  const n = Math.min(bonus.length, 3);
                  const bx = px + (i - (n - 1) / 2) * 26;
                  const look = BONUS[b] ?? { fill: '#fff', text: '?', label: b };
                  return (
                    <g key={i}>
                      <circle cx={bx} cy={py - 4} r={12} fill={look.fill} stroke="#002657" strokeWidth={1.2} />
                      <text x={bx} y={py + 1} textAnchor="middle" fontSize={look.text.length > 1 ? 11 : 14} fontWeight={700} fill={look.fill === '#f4f1ea' || look.fill === '#e3b23c' ? '#002657' : '#faeeda'}>
                        {look.text}
                      </text>
                    </g>
                  );
                })}
                {tile && <TileMark tile={tile} px={px} py={py} colors={colors} />}
                {claim !== undefined && !tile && <polygon points={hexPoints(px, py, H * 0.78)} fill="none" stroke={colors[claim] ?? '#002657'} strokeWidth={5} strokeDasharray="10 7" />}
                {state.nomads === s.id && <text x={px} y={py + 30} textAnchor="middle" fontSize={16} fontWeight={700} fill="#002657">Nomads</text>}
                {state.cathedrals.includes(s.id) && <text x={px} y={py - 22} textAnchor="middle" fontSize={18} fill="#faeeda">✝</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {offMars.length > 0 && (
        <div className="flex shrink-0 flex-wrap gap-1 pt-1">
          {offMars.map((id) => {
            const tile = state.board[id];
            const legal = hl?.has(id);
            return (
              <button
                key={id}
                type="button"
                disabled={!legal || !onPick}
                onClick={() => onPick?.(id)}
                className={cx('flex items-center gap-1 rounded-lg border px-2 py-1 text-xs', legal ? 'border-accent bg-accent/10' : 'border-line bg-surface')}
              >
                {tile?.owner !== undefined && <span className="size-2.5 rounded-full" style={{ background: colors[tile.owner] ?? '#888' }} />}
                {OFF_MARS_NAMES[id]}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TileMark({ tile, px, py, colors }: { tile: Tile; px: number; py: number; colors: string[] }) {
  const owner = tile.owner !== undefined ? (tile.owner < 0 ? '#9ca3af' : colors[tile.owner]) : undefined;
  const glyph = tile.kind === 'ocean' ? '≈' : tile.kind === 'greenery' ? '♣' : tile.kind === 'city' ? '▦' : (tile.name ?? 'S').slice(0, 2).toUpperCase();
  return (
    <g>
      <text x={px} y={py + 9} textAnchor="middle" fontSize={tile.kind === 'special' ? 22 : 30} fontWeight={700} fill={tile.kind === 'special' ? '#002657' : '#faeeda'}>
        {glyph}
      </text>
      {owner && <rect x={px - 13} y={py + 16} width={26} height={16} rx={3} fill={owner} stroke="#faeeda" strokeWidth={2} />}
    </g>
  );
}
