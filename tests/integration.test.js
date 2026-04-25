import { describe, it, expect } from 'vitest';
import { createGame, applyMove, legalMoves } from '../src/game/engine.js';
import { chooseMove } from '../src/game/ai.js';

describe('integration: full-game playthroughs', () => {
  it('easy vs easy finishes a game (or hits move cap)', () => {
    let s = createGame({ vsAI: true, aiSide: 'black', difficulty: 'easy' });
    let steps = 0;
    while (!s.winner && steps < 400) {
      const m = chooseMove(s, 'easy');
      if (!m) break;
      s = applyMove(s, m).state;
      steps++;
    }
    expect(s.moveCount).toBeGreaterThan(10);
  });

  it('medium vs easy: medium wins more often (loose check)', () => {
    let mWins = 0;
    const N = 6;
    for (let i = 0; i < N; i++) {
      let s = createGame();
      let steps = 0;
      const mediumSide = i % 2 === 0 ? 'white' : 'black';
      while (!s.winner && steps < 300) {
        const diff = s.turn === mediumSide ? 'medium' : 'easy';
        const m = chooseMove(s, diff);
        if (!m) break;
        s = applyMove(s, m).state;
        steps++;
      }
      if (s.winner === mediumSide) mWins++;
    }
    // 只断言 medium 不比 easy 差：至少赢一半
    expect(mWins).toBeGreaterThanOrEqual(Math.floor(N / 2));
  });

  it('hard AI finishes a single move in time budget', () => {
    let s = createGame();
    // 快进至移子阶段
    for (let i = 0; i < 18; i++) {
      const m = chooseMove(s, 'easy');
      if (!m) break;
      s = applyMove(s, m).state;
    }
    const t0 = Date.now();
    const m = chooseMove(s, 'hard');
    const dt = Date.now() - t0;
    expect(m).toBeTruthy();
    expect(dt).toBeLessThan(2500);
  });
});
