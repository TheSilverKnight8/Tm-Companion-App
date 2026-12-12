import { Fragment, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { cx } from '../components/ui';
import { CARD_RESOURCES, RESOURCES, Round, Square, TAGS, Word, otherItem } from './symbols';
import type { RenderNode, RenderObject } from './types';

// Draws a card's render data (from the source repository) with the app's own symbols.
// Rows of icons are kept as the card lays them out; the rules text that comes with an
// effect or action is set under its icons, so the words can always be read.

export function RenderTree({ root }: { root: RenderObject }) {
  return (
    <div className="flex flex-col gap-1.5">
      {(root.rows ?? []).map((row, i) => (row.length > 0 ? <Row key={i} nodes={row} /> : null))}
    </div>
  );
}

function Row({ nodes }: { nodes: RenderNode[] }) {
  const blocks = nodes.filter((n) => typeof n === 'object' && isBlock(n));
  if (blocks.length === nodes.length) {
    return (
      <div className="flex flex-col gap-1.5">
        {nodes.map((n, i) => (
          <Node key={i} node={n} />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
      {nodes.map((n, i) => (
        <Node key={i} node={n} />
      ))}
    </div>
  );
}

function isBlock(n: RenderObject) {
  return n.is === 'effect' || n.is.startsWith('corp-box');
}

function Node({ node }: { node: RenderNode }): ReactNode {
  if (typeof node === 'string') return <span className="text-xs">{node}</span>;
  switch (node.is) {
    case 'item':
      return <Item node={node} />;
    case 'symbol':
      return <Symbol node={node} />;
    case 'tile':
      return otherItem('special-tile', node.tile);
    case 'production-box':
      return (
        <span className="inline-flex flex-col gap-0.5 rounded-[5px] border-2 border-[#8a5a33] bg-[#8a5a33]/12 px-1 py-0.5" title="production">
          {(node.rows ?? []).map((row, i) => (
            <span key={i} className="flex flex-wrap items-center gap-1">
              {row.map((n, j) => (
                <Node key={j} node={n} />
              ))}
            </span>
          ))}
        </span>
      );
    case 'effect':
      return <Effect node={node} />;
    case 'corp-box-effect':
    case 'corp-box-action':
    case 'corp-box-effect-action':
      return (
        <div className="flex flex-col gap-1.5 rounded-lg border border-line bg-raised/60 p-1.5">
          {(node.rows ?? []).map((row, i) => (
            <Row key={i} nodes={row} />
          ))}
        </div>
      );
    default:
      return null;
  }
}

/** An effect or action: its icons on one line (cause, then ':' or '→', then result), its words under them. */
function Effect({ node }: { node: RenderObject }) {
  const icons: RenderNode[] = [];
  const words: string[] = [];
  for (const row of node.rows ?? []) {
    for (const n of row) {
      if (typeof n === 'string') words.push(n);
      else icons.push(n);
    }
  }
  return (
    <div className="rounded-lg border border-line bg-surface px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-1">
        {icons.map((n, i) => (
          <Node key={i} node={n} />
        ))}
      </div>
      {words.map((w, i) => (
        <p key={i} className="mt-1 text-xs leading-snug">
          {w}
        </p>
      ))}
    </div>
  );
}

function Symbol({ node }: { node: RenderObject }) {
  const small = node.isSuperscript ? 'text-[0.625rem] -translate-y-1' : 'text-sm';
  switch (node.type) {
    case '->':
      return <ArrowRight className="size-4 shrink-0" strokeWidth={2.6} aria-label="then" />;
    case 'nbsp':
    case ' ':
      return <span className="w-1" aria-hidden />;
    case 'vspace':
      return <span className="basis-full" aria-hidden />;
    case 'OR':
      return <span className="px-0.5 font-display text-[0.6875rem] uppercase tracking-[0.06em]">or</span>;
    case '-':
      return <span className={cx('font-bold', small)}>−</span>;
    default:
      return <span className={cx('font-bold', small)}>{node.type}</span>;
  }
}

function Item({ node }: { node: RenderObject }) {
  if (node.type === 'text') return <TextItem node={node} />;
  if (node.type === 'plate') return <Word filled title={node.innerText ?? node.text}>{node.innerText ?? node.text}</Word>;

  const amount = node.amount;
  let symbol: ReactNode;
  let countOutside: ReactNode = null;
  if (node.type && node.type in RESOURCES) {
    const look = RESOURCES[node.type];
    if (node.type === 'megacredits') {
      // M€ always shows its amount inside the square.
      symbol = <Square look={look}>{amount === undefined ? 'M€' : amount}</Square>;
    } else {
      symbol = <Square look={look} />;
      if (amount !== undefined && (amount > 1 || amount < -1)) countOutside = amount;
    }
  } else if (node.type === 'tag' || node.type === 'wild') {
    const tag = node.type === 'wild' ? 'wild' : (node.tag ?? '');
    symbol = <Round look={TAGS[tag] ?? { bg: '#fff8ee', fg: '#002657', label: tag }} />;
    if (amount !== undefined && amount > 1) countOutside = amount;
  } else if (node.type === 'resource') {
    const r = node.resource ?? '';
    symbol = <Round look={CARD_RESOURCES[r] ?? { bg: '#fff8ee', fg: '#002657', label: r }} />;
    if (amount !== undefined && amount > 1) countOutside = amount;
  } else {
    symbol = otherItem(node.type ?? '');
    if (amount !== undefined && amount > 1) countOutside = amount;
  }

  return (
    <span
      className={cx('relative inline-flex items-center gap-0.5', node.isSuperscript && 'origin-left scale-75 -translate-y-1', node.anyPlayer && 'rounded-[5px] outline-2 outline-offset-1 outline-dashed outline-accent')}
      title={node.anyPlayer ? 'any player' : undefined}
    >
      {countOutside !== null && <span className="text-sm font-bold leading-none">{countOutside}</span>}
      {symbol}
      {node.secondaryTag && <Secondary tag={node.secondaryTag} />}
      {node.cancelled && <span className="pointer-events-none absolute left-[-2px] right-[-2px] top-1/2 h-0.5 -rotate-12 bg-accent" aria-label="not" />}
    </span>
  );
}

/** A small mark on an item's corner: a tag the item stands for, or that it raises oxygen. */
function Secondary({ tag }: { tag: string }) {
  const look = TAGS[tag] ?? CARD_RESOURCES[tag[0].toUpperCase() + tag.slice(1)];
  return (
    <span className="absolute -bottom-1 -right-1.5">
      {look ? (
        <Round look={look} small />
      ) : (
        <span className="rounded-full border border-navy/70 bg-surface px-0.5 text-[0.5rem] font-bold leading-tight" title={tag}>
          {tag === 'oxygen' ? 'O₂' : tag === 'no_tags' ? '∅' : tag}
        </span>
      )}
    </span>
  );
}

function TextItem({ node }: { node: RenderObject }) {
  const text = node.inParens ? `(${node.text})` : node.text;
  return (
    <span className={cx(node.size === 'XS' ? 'text-[0.6875rem]' : 'text-xs', node.isUppercase && 'uppercase tracking-[0.03em]', node.isBold && 'font-semibold', 'leading-snug')}>
      {text?.split('\n').map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </span>
  );
}
