import type { ReactNode } from 'react';
import { Round, TAGS, otherItem, RESOURCES, Square } from './symbols';
import type { Requirement } from './types';

// A card's requirements in short words, with symbols where the game has one. The card's
// own rules text (shown under its effects) gives the full wording.

const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function requirementParts(r: Requirement): { symbol?: ReactNode; text: string } {
  const max = r.max ? 'max ' : '';
  const anyone = r.all ? ' (any player)' : '';
  if (r.tag) {
    const look = TAGS[r.tag];
    return { symbol: look && <Round look={look} small />, text: `${max}${plural(r.count ?? 1, `${look?.label ?? r.tag} tag`)}${anyone}` };
  }
  if (r.oxygen !== undefined) return { symbol: otherItem('oxygen'), text: `${max}${r.oxygen}% oxygen` };
  if (r.temperature !== undefined) return { symbol: otherItem('temperature'), text: `${max}${r.temperature} °C` };
  if (r.oceans !== undefined) return { symbol: otherItem('oceans'), text: `${max}${plural(r.oceans, 'ocean')}` };
  if (r.venus !== undefined) return { symbol: otherItem('venus'), text: `${max}${r.venus}% Venus` };
  if (r.greeneries !== undefined) return { symbol: otherItem('greenery'), text: `${max}${plural(r.greeneries, 'greenery', 'greeneries')}${anyone}` };
  if (r.cities !== undefined) return { symbol: otherItem('city'), text: `${max}${plural(r.cities, 'city', 'cities')}${anyone}` };
  if (r.colonies !== undefined) return { symbol: otherItem('colonies'), text: `${max}${plural(r.colonies, 'colony', 'colonies')}${anyone}` };
  if (r.floaters !== undefined) return { text: `${max}${plural(r.floaters, 'floater')}` };
  if (r.production) {
    const look = RESOURCES[r.production];
    return { symbol: look && <Square look={look} />, text: `${plural(r.count ?? 1, `${look?.label ?? r.production} production`, `${look?.label ?? r.production} production`)}` };
  }
  if (r.plantsRemoved) return { text: 'plants removed this generation' };
  if (r.resourceTypes !== undefined) return { text: `${max}${plural(r.resourceTypes, 'resource type')}` };
  if (r.tr !== undefined) return { symbol: otherItem('tr'), text: `${max}TR ${r.tr}` };
  // Turmoil: the repository counts a party requirement as met when the party rules or the player has 2 delegates in it.
  if (r.party) return { text: `${r.party} ruling, or 2 of your delegates there` };
  if (r.chairman) return { symbol: otherItem('chairman'), text: 'you are chairman' };
  if (r.partyLeader !== undefined) return { symbol: otherItem('party_leaders'), text: `${max}${plural(r.partyLeader, 'party leader')}` };
  return { text: JSON.stringify(r) };
}
