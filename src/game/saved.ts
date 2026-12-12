// Where the game in progress is kept in this browser. Its own small module so Home can ask
// whether a game is saved without loading the rules engine.

export const GAME_FORMAT = 'mars-companion-game';
export const GAME_KEY = 'mars-companion.game';

export function savedGameExists(): boolean {
  try {
    const g = JSON.parse(localStorage.getItem(GAME_KEY) ?? 'null') as { format?: string } | null;
    return g?.format === GAME_FORMAT;
  } catch {
    return false;
  }
}
