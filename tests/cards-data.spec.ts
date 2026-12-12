import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Checks the card file written by scripts/export-cards.ts against the spec's scope.
const file = JSON.parse(readFileSync(new URL('../src/data/cards.json', import.meta.url), 'utf8'));
const cards: { name: string; module: string; type: string; render?: unknown; description?: string; vp?: unknown }[] = file.cards;
const library = cards.filter((c) => c.type !== 'standard_project' && c.type !== 'standard_action');

test('only the in-scope modules are in the card file', () => {
  const inScope = new Set(['base', 'corpera', 'venus', 'colonies', 'prelude', 'prelude2', 'turmoil', 'promo']);
  expect(cards.filter((c) => !inScope.has(c.module)).map((c) => c.name)).toEqual([]);
  for (const m of inScope) expect(cards.some((c) => c.module === m), m).toBe(true);
});

test('the card file holds every in-scope card once', () => {
  expect(new Set(cards.map((c) => c.name)).size).toBe(cards.length);
  expect(library.length).toBe(546);
  expect(library.filter((c) => c.type === 'corporation').length).toBe(48);
  expect(library.filter((c) => c.type === 'prelude').length).toBe(71);
  expect(library.filter((c) => ['automated', 'active', 'event'].includes(c.type)).length).toBe(427);
});

test('every card has something to show, and the source is recorded', () => {
  // A card with no effect still has victory points (Trans-Neptune Probe).
  expect(library.filter((c) => !c.render && !c.description && c.vp === undefined).map((c) => c.name)).toEqual([]);
  expect(file.source.commit).toMatch(/^[0-9a-f]{40}$/);
  expect(file.source.license).toBe('GPL-3.0');
});
