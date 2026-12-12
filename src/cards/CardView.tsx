import { cx, Chip } from '../components/ui';
import { EXPANSION_NAMES, MODULE_NAMES, TYPE_COLORS, TYPE_NAMES } from './names';
import { RenderTree } from './RenderTree';
import { requirementParts } from './requirements';
import { CARD_RESOURCES, RESOURCES, Round, Square, TAGS } from './symbols';
import type { CardData, VpRender } from './types';
import { Fragment } from 'react';

// One card in full: cost, name, type and set, tags, requirements, victory points, its
// effects drawn from the render data, and its rules text. No art, no flavor text.

const HAS_COST = new Set(['automated', 'active', 'event']);

export function CardView({ card, className }: { card: CardData; className?: string }) {
  const typeColor = TYPE_COLORS[card.type];
  return (
    <article className={cx('overflow-hidden rounded-2xl border border-line bg-surface shadow-card', className)} style={{ borderLeft: `6px solid ${typeColor}` }} aria-label={card.name}>
      <header className="flex items-start gap-2.5 border-b border-line px-3 py-2">
        {HAS_COST.has(card.type) && card.cost !== undefined && (
          <Square look={RESOURCES.megacredits} className="size-9 text-base">
            {card.cost}
          </Square>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.375rem] leading-tight">{card.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <Chip className="text-cream" title="card type">
              <span className="size-2 rounded-full" style={{ background: typeColor }} />
              <span className="text-ink">{TYPE_NAMES[card.type]}</span>
            </Chip>
            <Chip>{MODULE_NAMES[card.module]}</Chip>
            {card.needs?.map((n) => (
              <Chip key={n} tone="navy" title="also needs this expansion">
                needs {EXPANSION_NAMES[n] ?? n}
              </Chip>
            ))}
            {card.number && <span className="text-[0.6875rem] text-muted">#{card.number}</span>}
          </div>
        </div>
        {card.tags && (
          <div className="flex shrink-0 gap-0.5 pt-0.5" aria-label="tags">
            {card.tags.map((t, i) => {
              const look = TAGS[t];
              return look ? <Round key={i} look={look} className="size-7" /> : <Chip key={i}>{t}</Chip>;
            })}
          </div>
        )}
      </header>

      <div className="flex flex-col gap-2 px-3 py-2">
        {(card.requirements?.length || card.vp !== undefined || card.resource) && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {card.requirements?.map((r, i) => {
              const { symbol, text } = requirementParts(r);
              return (
                <span key={i} className="inline-flex items-center gap-1 rounded-lg border border-accent/40 bg-accent/8 px-1.5 py-0.5" title="requirement">
                  <span className="label-caps text-[0.625rem] text-warn">Req</span>
                  {symbol}
                  <span>{text}</span>
                </span>
              );
            })}
            {card.vp !== undefined && <Vp card={card} />}
            {card.resource && (
              <span className="inline-flex items-center gap-1 rounded-lg border border-line bg-raised px-1.5 py-0.5">
                <span className="label-caps text-[0.625rem] text-muted">Holds</span>
                {CARD_RESOURCES[card.resource] && <Round look={CARD_RESOURCES[card.resource]} small />}
                <span>{CARD_RESOURCES[card.resource]?.label ?? card.resource}</span>
              </span>
            )}
          </div>
        )}

        {card.render && <RenderTree root={card.render} />}

        {card.description && <p className="border-t border-line pt-1.5 text-xs leading-snug text-ink">{card.description}</p>}
      </div>
    </article>
  );
}

function Vp({ card }: { card: CardData }) {
  const r: VpRender | undefined = card.vpRender;
  let body;
  if (typeof card.vp === 'number') body = <b>{card.vp} VP</b>;
  else if (r && typeof r === 'object') {
    body = (
      <Fragment>
        <b>{r.points} VP</b>
        <span>{r.targetOneOrMore ? 'if 1 or more' : `per ${r.target > 1 ? r.target : ''}`}</span>
        <VpItem item={r.item} />
        {r.asterisk && <span title="see the card's text">*</span>}
      </Fragment>
    );
  } else body = <b>VP: see the card's text</b>;
  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-navy/40 bg-navy/8 px-1.5 py-0.5" title="victory points">
      {body}
    </span>
  );
}

function VpItem({ item }: { item: { type?: string; resource?: string; tag?: string; anyPlayer?: boolean } }) {
  if (item.type === 'resource' && item.resource) return <span>{CARD_RESOURCES[item.resource]?.label ?? item.resource}{' here'}</span>;
  if (item.type === 'tag' && item.tag) return <span>{TAGS[item.tag]?.label ?? item.tag} tag</span>;
  const words: Record<string, string> = { city: 'city', oceans: 'ocean', colonies: 'colony' };
  return (
    <span>
      {words[item.type ?? ''] ?? item.type}
      {item.anyPlayer ? ' (any player)' : ''}
    </span>
  );
}
