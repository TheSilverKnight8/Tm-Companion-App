import type { CardData } from '../../cards/types';
import type { Ctx } from '../ctx';
import { baseName } from '../data';
import type { GameState, Param, Res, Tile, Who } from '../types';

// Hand-written rules for the cards whose effects are not all data (the repository marks them
// "triggered" or "custom"). Data effects (behavior, action) run first; these add the rest.

export interface Handler {
  /** After the card's data behavior. */
  play?(ctx: Ctx, p: Who): void;
  /** Replaces the card's data action. */
  action?(ctx: Ctx, p: Who): void;
  /** A corporation's first action, when it is not data. */
  firstAction?(ctx: Ctx, p: Who): void;
  /** Any player played a card (the card is already in play). */
  onCardPlayed?(ctx: Ctx, owner: Who, actor: Who, card: CardData): void;
  onTilePlaced?(ctx: Ctx, owner: Who, actor: Who, tile: Tile, space: string): void;
  onTR?(ctx: Ctx, owner: Who, actor: Who, steps: number): void;
  onCardResource?(ctx: Ctx, owner: Who, card: string, type: string, n: number): void;
  onProductionGain?(ctx: Ctx, owner: Who, res: Res, n: number): void;
  onRaise?(ctx: Ctx, owner: Who, actor: Who, param: Param, steps: number): void;
  onStandardProject?(ctx: Ctx, owner: Who, actor: Who, project: string): void;
  onColony?(ctx: Ctx, owner: Who, actor: Who, colony: string): void;
  /** Start of the production phase. */
  onProduction?(ctx: Ctx, owner: Who): void;
  /** Extra discount on a card the owner plays. */
  discount?(s: GameState, owner: Who, card: CardData): number;
  /** Victory points that are not data. */
  vp?(s: GameState, owner: Who): number;
}

export const HANDLERS: Record<string, Handler> = {};

export function register(map: Record<string, Handler>) {
  Object.assign(HANDLERS, map);
}

export function handlerOf(name: string): Handler | undefined {
  return HANDLERS[baseName(name)];
}
