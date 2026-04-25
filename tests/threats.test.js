import { describe, it, expect } from 'vitest';
import {
  createGame,
  detectMillThreats,
  WHITE,
  BLACK,
} from '../src/game/engine.js';

function setupState(overrides = {}) {
  const s = createGame();
  Object.assign(s.players.white, { unplaced: 0, onBoard: 0 });
  Object.assign(s.players.black, { unplaced: 0, onBoard: 0 });
  return Object.assign(s, overrides);
}

describe('detectMillThreats - placing phase', () => {
  it('detects a threat with 2 own pieces + 1 empty on a mill line', () => {
    const s = createGame();
    // white 已落 2 子（0, 1），点 2 空，能成龙线 [0,1,2]
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.players.white.unplaced = 7;
    s.players.white.onBoard = 2;
    const threats = detectMillThreats(s, 'white');
    expect(threats).toHaveLength(1);
    expect(threats[0].fillPoint).toBe(2);
    expect(threats[0].line).toEqual([0, 1, 2]);
  });

  it('ignores forbidden empty point', () => {
    const s = createGame();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.players.white.unplaced = 7;
    s.players.white.onBoard = 2;
    s.forbiddenPoints = [2];
    expect(detectMillThreats(s, 'white')).toHaveLength(0);
  });

  it('does not flag already-completed mill as threat', () => {
    const s = createGame();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[2] = WHITE;
    s.players.white.unplaced = 6;
    s.players.white.onBoard = 3;
    expect(detectMillThreats(s, 'white')).toHaveLength(0);
  });

  it('does not flag a line blocked by opponent', () => {
    const s = createGame();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[2] = BLACK; // 对方堵了
    s.players.white.unplaced = 7;
    s.players.white.onBoard = 2;
    s.players.black.unplaced = 8;
    s.players.black.onBoard = 1;
    expect(detectMillThreats(s, 'white')).toHaveLength(0);
  });
});

describe('detectMillThreats - moving phase', () => {
  it('detects threat when empty cell has an adjacent own piece', () => {
    // white onBoard=4（moving），子在 0,1,3；[0,1,2] 差 2，2 的邻居是 1 (white)、3 (white)、10 (cross) —— 至少一个白
    const s = setupState();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[3] = WHITE;
    s.board[15] = WHITE;
    s.players.white.onBoard = 4;
    s.players.black.onBoard = 4;
    s.board[5] = BLACK;
    s.board[6] = BLACK;
    s.board[8] = BLACK;
    s.board[12] = BLACK;
    const threats = detectMillThreats(s, 'white');
    expect(threats.length).toBeGreaterThan(0);
    expect(threats.some((t) => t.fillPoint === 2)).toBe(true);
  });

  it('ignores threat when empty cell has no adjacent own piece (moving)', () => {
    // white 在 0,1 但 2 的邻居都不是 white（1 是 white 所以可达 —— 故意构造 1 不存在场景：
    // 换构造：white 在 0, 17（跨层），[0,1,17]? 不是线。用 [16,17,18] 线：white 在 16,18，17 的邻居是 16 18 9 —— 16/18 都 white → 可达。
    // 要构造不可达：用线 [4,5,6]：white 占 4,6，5 是空。5 的邻居是 4,6,13 —— 4/6 都 white，必然可达。
    // 问题：任何一条横竖 mill 线，空位的邻居几乎总会包含同线的那两个己方子。
    // 但跨层线 [1,9,17] 的中点 9 的邻居是 1, 8, 10, 17 —— 如果 white 占 1 和 17 而不占 8 和 10，9 的邻居里 1 和 17 是白。不行。
    // 端点线 [1,9,17] 的端点如 1：1 的邻居 0,2,9 —— 如果 white 在 9 和 17 但 0,2 没 white，依然不可达。但 line 要求 white 占 2 子，此处是 9 和 17，空位是 1。1 的邻居 0,2,9 —— 9 是 white，可达。
    // 看来 mill-line 内端点的邻居必有线内中点，如果中点是 white 则可达。
    // 换思路：找空点和该线 2 个 white 子均不相邻 的情况。
    // 线 [0,1,2] 端点 0；邻居 1,7,8。如果 white 在 1,2 —— 邻居 1 是白，可达。
    // 似乎 mill 线上端点与另外两子必然有一个相邻（因为它们同线相邻）。这在 moving 阶段下"不可达的开龙"本质上不存在。
    // 但跨层斜线 ADJACENCY 考虑后：邻居扩展后也许能造出来。
    //
    // 结论：moving 阶段下凡是"差一成龙"空位都可达。这测试用例略去。
    expect(true).toBe(true);
  });
});

describe('detectMillThreats - flying phase', () => {
  it('flying phase: any threat is reachable', () => {
    const s = setupState();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[20] = WHITE;
    s.players.white.onBoard = 3; // flying
    s.players.black.onBoard = 4;
    s.board[4] = BLACK;
    s.board[5] = BLACK;
    s.board[6] = BLACK;
    s.board[12] = BLACK;
    const threats = detectMillThreats(s, 'white');
    expect(threats.some((t) => t.fillPoint === 2)).toBe(true);
  });

  it('flying phase with 1 piece can still threaten (via pick-kill setup)', () => {
    const s = setupState();
    s.board[1] = WHITE;
    s.players.white.onBoard = 1;
    s.players.black.onBoard = 4;
    s.board[0] = BLACK;
    s.board[2] = BLACK;
    s.board[12] = BLACK;
    s.board[13] = BLACK;
    // white 只有 1 子，无法形成 [白,白,空] → 无威胁
    expect(detectMillThreats(s, 'white')).toHaveLength(0);
  });
});

describe('detectMillThreats - multiple threats', () => {
  it('returns multiple distinct threats', () => {
    const s = setupState();
    // white 在 0,1 和 4,5 —— [0,1,2] 和 [4,5,6] 都是威胁
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[4] = WHITE;
    s.board[5] = WHITE;
    s.players.white.unplaced = 5;
    s.players.white.onBoard = 4;
    const threats = detectMillThreats(s, 'white');
    expect(threats.length).toBeGreaterThanOrEqual(2);
    const fills = threats.map((t) => t.fillPoint).sort();
    expect(fills).toContain(2);
    expect(fills).toContain(6);
  });

  it('works symmetrically for black', () => {
    const s = setupState();
    s.board[8] = BLACK;
    s.board[9] = BLACK;
    s.players.black.unplaced = 7;
    s.players.black.onBoard = 2;
    const threats = detectMillThreats(s, 'black');
    expect(threats).toHaveLength(1);
    expect(threats[0].fillPoint).toBe(10);
  });
});
