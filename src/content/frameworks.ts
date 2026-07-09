/**
 * Phase 4 | Copywriting framework helpers.
 *
 * Typed builders so tool authors pick a framework instead of freestyling. Each
 * helper returns strings safe to drop into `Tool.content.hero` and the benefits
 * block. Keep outputs verb-first, no em-dashes, no hype (see voice.ts).
 */

export interface JtbdInput {
  actor: string;
  motivation: string;
  outcome: string;
}
/** Jobs-To-Be-Done: "When ___, I want to ___, so I can ___." */
export const jtbd = ({ actor, motivation, outcome }: JtbdInput) =>
  `When ${actor}, I want to ${motivation}, so I can ${outcome}.`;

export interface PasInput {
  problem: string;
  agitation: string;
  solution: string;
}
/** Problem | Agitate | Solve. */
export const pas = ({ problem, agitation, solution }: PasInput) =>
  `${problem} ${agitation} ${solution}`;

export interface BabInput {
  before: string;
  after: string;
  bridge: string;
}
/** Before | After | Bridge. */
export const bab = ({ before, after, bridge }: BabInput) =>
  `${before} ${after} ${bridge}`;

export interface AidaInput {
  attention: string;
  interest: string;
  desire: string;
  action: string;
}
/** Attention | Interest | Desire | Action. */
export const aida = ({ attention, interest, desire, action }: AidaInput) =>
  `${attention} ${interest} ${desire} ${action}`;
