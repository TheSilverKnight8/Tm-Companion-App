import { displayName } from '../game/data';
import { nameOf } from '../game/rules';
import type { Action, GameState } from '../game/types';

// One line for an action, for the prompt header and the undo button.

export function describeAction(s: GameState, a: Action): string {
  const who = a.p >= 0 ? nameOf(s, a.p) : '';
  const by = (t: string) => (who ? `${who}: ${t}` : t);
  switch (a.t) {
    case 'corp':
      return by(`starts with ${displayName(a.card)}`);
    case 'prelude':
      return by(`prelude ${displayName(a.card)}`);
    case 'research':
      return 'Research phase';
    case 'play':
      return by(`plays ${displayName(a.card)}`);
    case 'cardAction':
      return by(`uses ${displayName(a.card)}`);
    case 'firstAction':
      return by('first action');
    case 'sp':
      return by(`standard project ${displayName(a.name)}`);
    case 'convert':
      return by(a.what === 'plants' ? 'plants into a greenery' : 'heat into temperature');
    case 'milestone':
      return by(`claims ${a.name}`);
    case 'award':
      return by(`funds ${a.name}`);
    case 'trade':
      return by(`trades with ${a.colony}`);
    case 'lobby':
      return by('lobbies');
    case 'partyAction':
      return by('ruling party action');
    case 'pass':
      return by('passes');
    case 'draw':
      return by(`draws ${a.count}`);
    case 'discard':
      return by(`discards ${a.count}`);
    case 'adjust':
      return by('adjustment');
    case 'production':
      return `Generation ${s.generation}: production`;
    case 'finish':
      return 'Finish the game';
    case 'begin':
      return 'Start the action phase';
    case 'soloSetup':
      return 'Neutral player setup';
    case 'turmoilSetup':
      return 'Turmoil setup';
  }
}
