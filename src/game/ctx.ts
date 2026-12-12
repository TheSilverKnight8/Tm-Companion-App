import type { Answer, GameState, Prompt, Who } from './types';

// Working out one action. Prompts are answered from the action's stored choices, in order;
// when the choices run out the app stops and asks (NeedChoice), and the answer is added to
// the action, which is then worked out again from the start. The same answers always give
// the same result, so a saved game is just its actions.

export class NeedChoice extends Error {
  constructor(public prompt: Prompt) {
    super(prompt.title);
  }
}

export class Ctx {
  private i = 0;
  /** Production was raised during this action (Suitable Infrastructure pays once per action). */
  prodRaised = new Set<number>();
  /** Warnings for the log (requirements not met per the app, resources gone below zero). */
  warnings: string[] = [];
  /** A card in the middle of being played: its own "including this" effects use it. */
  playing?: string;
  /** World Government Terraforming: no TR and no card effects. */
  solar = false;

  constructor(
    public s: GameState,
    private choices: Answer[],
    public index: number,
  ) {}

  ask<T extends Answer>(prompt: Prompt): T {
    if (this.i < this.choices.length) return this.choices[this.i++] as T;
    throw new NeedChoice(prompt);
  }

  get me() {
    return this.s.config.me;
  }

  log(text: string, who?: Who) {
    this.s.log.push({ action: this.index, who, text });
  }

  warn(text: string) {
    this.warnings.push(text);
    this.log(`⚠ ${text}`);
  }
}
