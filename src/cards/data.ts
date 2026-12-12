import { useEffect, useState } from 'react';
import cardsUrl from '../data/cards.json?url';
import type { CardData, CardFile } from './types';

// The card file is a separate asset, fetched once and kept: it stays out of the app's
// script, and the service worker stores it with the rest of the app for offline use.

let loading: Promise<CardFile> | null = null;
let loaded: CardFile | null = null;

export function loadCards(): Promise<CardFile> {
  loading ??= fetch(cardsUrl)
    .then((r) => {
      if (!r.ok) throw new Error(`Card data: ${r.status}`);
      return r.json() as Promise<CardFile>;
    })
    .then((file) => (loaded = file));
  return loading;
}

export function useCards(): CardFile | null {
  const [file, setFile] = useState<CardFile | null>(loaded);
  useEffect(() => {
    if (!file) void loadCards().then(setFile);
  }, [file]);
  return file;
}

/** Cards that exist as physical cards (the standard projects are on the board, not in the library). */
export function isLibraryCard(c: CardData) {
  return c.type !== 'standard_project' && c.type !== 'standard_action';
}

/** Lower case, no accents, punctuation as spaces: "Lunar Beam" and "lunar-beam" match. */
export function normalize(s: string) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/**
 * Search by name. Names that start with the query come first, then names with a word that
 * starts with it, then names that contain it anywhere (spaces ignored). Alphabetical within each.
 */
export function searchCards(cards: CardData[], query: string): CardData[] {
  const q = normalize(query);
  const byName = (a: CardData, b: CardData) => a.name.localeCompare(b.name);
  if (!q) return [...cards].sort(byName);
  const compactQ = q.replace(/ /g, '');
  const ranked: [number, CardData][] = [];
  for (const c of cards) {
    const n = normalize(c.name);
    let rank = -1;
    if (n.startsWith(q)) rank = 0;
    else if ((' ' + n).includes(' ' + q)) rank = 1;
    else if (n.includes(q)) rank = 2;
    else if (n.replace(/ /g, '').includes(compactQ)) rank = 3;
    if (rank >= 0) ranked.push([rank, c]);
  }
  return ranked.sort((a, b) => a[0] - b[0] || byName(a[1], b[1])).map(([, c]) => c);
}
