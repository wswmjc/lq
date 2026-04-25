import { describe, it, expect } from 'vitest';
import {
  createGame,
  applyMove,
  legalMoves,
  capturableTargets,
  WHITE,
  BLACK,
  EMPTY,
} from '../src/game/engine.js';

// 手动走一局能成龙并吃子的场景
describe('scripted scenarios', () => {
  it('white mills in placing phase, captures black, then black continues', () => {
    let s = createGame();
    // w0 b4 w1 b5 w2(white mill) cap(b4) b6 w8 b7 ...
    s = applyMove(s, { type: 'place', to: 0 }).state;
    s = applyMove(s, { type: 'place', to: 4 }).state;
    s = applyMove(s, { type: 'place', to: 1 }).state;
    s = applyMove(s, { type: 'place', to: 5 }).state;
    const r = applyMove(s, { type: 'place', to: 2 });
    expect(r.state.pendingCapture).toBe(true);
    expect(r.state.pendingCaptureBy).toBe('white');

    // 吃 b4
    s = applyMove(r.state, { type: 'capture', target: 4 }).state;
    expect(s.board[4]).toBe(EMPTY);
    expect(s.players.black.onBoard).toBe(1);
    expect(s.turn).toBe('black');

    // black 继续落子
    s = applyMove(s, { type: 'place', to: 6 }).state;
    expect(s.board[6]).toBe(BLACK);
    expect(s.turn).toBe('white');
  });

  it('cannot capture a stone that is inside a mill when other non-mill stones exist', () => {
    let s = createGame();
    // 构造：black 的 [8,9,10] 先成龙，另有一个孤立黑子在 4
    // 然后 white 下出一个龙，应只能吃 4，不能吃 8/9/10
    // 序列：w0 b8 w1 b9 w3 b10(mill, cap one white -> choose 3) w2(forms [0,1,2]) ...
    s = applyMove(s, { type: 'place', to: 0 }).state;
    s = applyMove(s, { type: 'place', to: 8 }).state;
    s = applyMove(s, { type: 'place', to: 16 }).state; // white 非成龙
    s = applyMove(s, { type: 'place', to: 9 }).state;
    s = applyMove(s, { type: 'place', to: 5 }).state; // white 非成龙
    let r = applyMove(s, { type: 'place', to: 10 }); // black mill
    s = r.state;
    expect(s.pendingCapture).toBe(true);
    expect(s.pendingCaptureBy).toBe('black');
    // black 吃 white 的非龙子 16
    s = applyMove(s, { type: 'capture', target: 16 }).state;
    // 现在 black 有龙 [8,9,10]，另有 0 个非龙黑子（只有 8/9/10）
    // white 再下 1 和 2 形成新龙 [0,1,2]
    s = applyMove(s, { type: 'place', to: 1 }).state; // w
    s = applyMove(s, { type: 'place', to: 4 }).state; // b 非龙
    r = applyMove(s, { type: 'place', to: 2 });       // w 成龙
    s = r.state;
    expect(s.pendingCapture).toBe(true);
    // white 只能吃 b 的非龙子：即 4（因为 8/9/10 都在龙里）
    const targets = capturableTargets(s, 'white');
    expect(targets).toEqual([4]);
  });

  it('game ends when a side reaches 0 pieces (feature 002)', () => {
    // 新规则：剩 0 子才败（剩 1 子可挑），所以测试要构造黑只剩 1 子被吃到 0
    let s = createGame();
    s.board.fill(0);
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[2] = WHITE;
    s.board[3] = WHITE;
    s.board[14] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 4;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 1;
    s.turn = 'white';
    s.pendingCapture = true;
    s.pendingCaptureBy = 'white';
    const r = applyMove(s, { type: 'capture', target: 14 });
    expect(r.state.winner).toBe('white');
    expect(r.events.some((e) => e.type === 'win')).toBe(true);
  });
});
