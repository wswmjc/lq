import { describe, it, expect } from 'vitest';
import { createGame, applyMove, legalMoves } from '../src/game/engine.js';
import { chooseMove } from '../src/game/ai.js';

describe('AI smoke tests', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    it(`${diff} AI returns a legal move at start`, () => {
      const s = createGame();
      const m = chooseMove(s, diff);
      expect(m).toBeTruthy();
      const legal = legalMoves(s);
      expect(legal.some((l) => JSON.stringify(l) === JSON.stringify(m) || (l.type === m.type && l.to === m.to && l.from === m.from))).toBe(true);
    });
  }

  it('can play 10 half-moves with medium AI vs easy AI without error', () => {
    let s = createGame();
    for (let i = 0; i < 10 && !s.winner; i++) {
      const m = chooseMove(s, i % 2 === 0 ? 'medium' : 'easy');
      if (!m) break;
      s = applyMove(s, m).state;
    }
    expect(s.moveCount).toBeGreaterThan(0);
  });

  it('hard AI completes within reasonable time', () => {
    let s = createGame();
    // 快进几步让局面非空
    for (let i = 0; i < 6; i++) {
      const m = chooseMove(s, 'easy');
      s = applyMove(s, m).state;
    }
    const t0 = Date.now();
    const m = chooseMove(s, 'hard');
    const dt = Date.now() - t0;
    expect(m).toBeTruthy();
    expect(dt).toBeLessThan(2500);
  });
});
