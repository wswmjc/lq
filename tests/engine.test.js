import { describe, it, expect } from 'vitest';
import {
  createGame,
  legalMoves,
  applyMove,
  undo,
  capturableTargets,
  phaseOf,
  inAnyMill,
  EMPTY,
  WHITE,
  BLACK,
} from '../src/game/engine.js';

// 工具：连续下若干步，返回最终状态和所有事件
function play(state, moves) {
  const events = [];
  for (const m of moves) {
    const r = applyMove(state, m);
    state = r.state;
    events.push(...r.events);
  }
  return { state, events };
}

describe('initial state', () => {
  it('creates fresh game', () => {
    const s = createGame();
    expect(s.turn).toBe('white');
    expect(s.players.white.unplaced).toBe(9);
    expect(s.players.black.unplaced).toBe(9);
    expect(s.board.every((v) => v === EMPTY)).toBe(true);
    expect(s.winner).toBeNull();
  });

  it('legal moves at start = all 24 empty points', () => {
    const s = createGame();
    const moves = legalMoves(s);
    expect(moves).toHaveLength(24);
    expect(moves.every((m) => m.type === 'place')).toBe(true);
  });
});

describe('placing phase', () => {
  it('placing alternates turn', () => {
    let s = createGame();
    s = applyMove(s, { type: 'place', to: 0 }).state;
    expect(s.board[0]).toBe(WHITE);
    expect(s.turn).toBe('black');
    s = applyMove(s, { type: 'place', to: 2 }).state;
    expect(s.board[2]).toBe(BLACK);
    expect(s.turn).toBe('white');
  });

  it('cannot place on occupied', () => {
    let s = createGame();
    s = applyMove(s, { type: 'place', to: 0 }).state;
    expect(() => applyMove(s, { type: 'place', to: 0 })).toThrow();
  });

  it('counts unplaced down to 0', () => {
    let s = createGame();
    const seq = [0, 2, 4, 6, 12, 14, 16, 18, 8, 10, 20, 22, 1, 3, 5, 7, 9, 11];
    for (const p of seq) s = applyMove(s, { type: 'place', to: p }).state;
    // 18 步后每方下了 9 子
    expect(s.players.white.unplaced).toBe(0);
    expect(s.players.black.unplaced).toBe(0);
    expect(s.players.white.onBoard).toBe(9);
    expect(s.players.black.onBoard).toBe(9);
  });
});

describe('mill detection and capture', () => {
  it('placing 3 whites on [0,1,2] triggers mill + pendingCapture', () => {
    let s = createGame();
    // white 落 0, 1, 2；black 落随机非 mill 点
    const r1 = applyMove(s, { type: 'place', to: 0 }); s = r1.state;
    const r2 = applyMove(s, { type: 'place', to: 10 }); s = r2.state;
    const r3 = applyMove(s, { type: 'place', to: 1 }); s = r3.state;
    const r4 = applyMove(s, { type: 'place', to: 12 }); s = r4.state;
    const r5 = applyMove(s, { type: 'place', to: 2 }); s = r5.state;

    expect(r5.events.some((e) => e.type === 'mill')).toBe(true);
    expect(s.pendingCapture).toBe(true);
    expect(s.pendingCaptureBy).toBe('white');
    // turn 未切换，仍是 white 待吃
    expect(s.turn).toBe('white');

    // 可吃的黑子应该包括 10 和 12（都不在龙里）
    const targets = capturableTargets(s, 'white');
    expect(targets).toContain(10);
    expect(targets).toContain(12);
  });

  it('cannot capture a piece in a mill when other non-mill pieces exist', () => {
    let s = createGame();
    // 让 black 先有一条龙 [8,9,10] 且另有一个非龙子；white 成龙后只能吃非龙子
    // 顺序：w0 b8 w1 b9 w4 (非mill) b10 (黑成龙 → 吃白4) ...
    // 这里换种更简单的构造：
    s = applyMove(s, { type: 'place', to: 0 }).state; // w
    s = applyMove(s, { type: 'place', to: 8 }).state; // b
    s = applyMove(s, { type: 'place', to: 5 }).state; // w (非要害)
    s = applyMove(s, { type: 'place', to: 9 }).state; // b
    s = applyMove(s, { type: 'place', to: 4 }).state; // w
    let r = applyMove(s, { type: 'place', to: 10 }); // b 成龙 [8,9,10]
    s = r.state;
    expect(s.pendingCapture).toBe(true);
    expect(s.pendingCaptureBy).toBe('black');
    const targets = capturableTargets(s, 'black');
    // 白子 {0,5,4} 都不在龙里，应全可吃
    expect(targets.sort()).toEqual([0, 4, 5]);
  });

  it('capture removes piece, decrements onBoard, switches turn', () => {
    let s = createGame();
    s = applyMove(s, { type: 'place', to: 0 }).state; // w
    s = applyMove(s, { type: 'place', to: 10 }).state; // b
    s = applyMove(s, { type: 'place', to: 1 }).state; // w
    s = applyMove(s, { type: 'place', to: 12 }).state; // b
    s = applyMove(s, { type: 'place', to: 2 }).state; // w mill
    expect(s.pendingCapture).toBe(true);
    const r = applyMove(s, { type: 'capture', target: 10 });
    expect(r.state.board[10]).toBe(EMPTY);
    expect(r.state.players.black.onBoard).toBe(1);
    expect(r.state.pendingCapture).toBe(false);
    expect(r.state.turn).toBe('black');
  });
});

describe('moving phase', () => {
  // 构造两边都落满 9 子的状态
  function fullPlacedState() {
    let s = createGame();
    // 无龙对局的 18 步序列
    const seq = [
      0, 2, // w0 b2
      4, 6, // w4 b6
      16, 18, // w16 b18
      20, 22, // w20 b22
      8, 10, // w8 b10
      12, 14, // w12 b14
      17, 3, // w17 b3
      19, 5, // w19 b5
      21, 7, // w21 b7
    ];
    for (const p of seq) s = applyMove(s, { type: 'place', to: p }).state;
    return s;
  }

  it('enters moving phase after 9+9 placements', () => {
    const s = fullPlacedState();
    expect(phaseOf(s.players.white)).toBe('moving');
    expect(phaseOf(s.players.black)).toBe('moving');
  });

  it('cannot move to non-adjacent in moving phase', () => {
    // feature 002: onBoard=4 才算 moving；<=3 是 flying
    let s = createGame();
    s.board[0] = WHITE;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 4;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 4;
    s.board[2] = WHITE;  // 非邻居
    s.board[8] = WHITE;
    s.board[16] = WHITE;
    s.board[3] = BLACK;
    s.board[9] = BLACK;
    s.board[17] = BLACK;
    s.board[11] = BLACK;
    expect(() => applyMove(s, { type: 'move', from: 0, to: 19 })).toThrow();
  });
});

describe('flying phase (feature 002: onBoard <= 3)', () => {
  it('activates when player has 3 pieces', () => {
    const p = { color: 'white', unplaced: 0, onBoard: 3 };
    expect(phaseOf(p)).toBe('flying');
  });
  it('activates when player has 2 pieces', () => {
    const p = { color: 'white', unplaced: 0, onBoard: 2 };
    expect(phaseOf(p)).toBe('flying');
  });
  it('still flying with 1 piece (for pick-kill)', () => {
    const p = { color: 'white', unplaced: 0, onBoard: 1 };
    expect(phaseOf(p)).toBe('flying');
  });
  it('out when pieces == 0', () => {
    const p = { color: 'white', unplaced: 0, onBoard: 0 };
    expect(phaseOf(p)).toBe('out');
  });
  it('moving when pieces >= 4', () => {
    const p = { color: 'white', unplaced: 0, onBoard: 4 };
    expect(phaseOf(p)).toBe('moving');
  });
  it('allows any-to-any movement when flying', () => {
    let s = createGame();
    s.board[0] = WHITE;
    s.board[12] = WHITE;
    s.board[8] = BLACK;
    s.board[10] = BLACK;
    s.board[16] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 2;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 3;
    s.turn = 'white';
    const moves = legalMoves(s);
    expect(moves.every((m) => m.type === 'move')).toBe(true);
    expect(moves.length).toBe(2 * 19);
  });
});

describe('win condition', () => {
  it('opponent captured down to 0 → win (feature 002: 1 piece can still fight)', () => {
    // 新规则下 onBoard=1 不判负，只有 0 判负
    let s = createGame();
    s.board[0] = WHITE;
    s.board[1] = WHITE;
    s.board[2] = WHITE;
    s.board[10] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 3;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 1;
    s.turn = 'white';
    s.pendingCapture = true;
    s.pendingCaptureBy = 'white';
    const r = applyMove(s, { type: 'capture', target: 10 });
    expect(r.state.winner).toBe('white');
    expect(r.state.players.black.onBoard).toBe(0);
  });
});

describe('undo', () => {
  it('undoes a placement', () => {
    let s = createGame();
    const m = { type: 'place', to: 5 };
    const after = applyMove(s, m).state;
    const back = undo(after);
    expect(back.board[5]).toBe(EMPTY);
    expect(back.turn).toBe('white');
    expect(back.players.white.unplaced).toBe(9);
    expect(back.players.white.onBoard).toBe(0);
  });

  it('undoes a capture (restores piece and re-enters pendingCapture)', () => {
    let s = createGame();
    s = applyMove(s, { type: 'place', to: 0 }).state;
    s = applyMove(s, { type: 'place', to: 10 }).state;
    s = applyMove(s, { type: 'place', to: 1 }).state;
    s = applyMove(s, { type: 'place', to: 12 }).state;
    s = applyMove(s, { type: 'place', to: 2 }).state; // white mill
    const afterCap = applyMove(s, { type: 'capture', target: 10 }).state;
    expect(afterCap.board[10]).toBe(EMPTY);
    const back = undo(afterCap);
    expect(back.board[10]).toBe(BLACK);
    expect(back.pendingCapture).toBe(true);
    expect(back.pendingCaptureBy).toBe('white');
  });
});

describe('squeeze-kill (feature 002: 二子夹杀)', () => {
  it('two-piece attacker moves to close a squeeze on opponent', () => {
    // white onBoard=2（飞子阶段），white 在 23 和 2；black 的子在 1（成龙线 [0,1,2] 中点）
    // white 飞到 0，形成 [white(0) - black(1) - white(2)]，黑子 1 被吃
    let s = createGame();
    s.board[23] = WHITE;
    s.board[2] = WHITE;
    s.board[1] = BLACK;
    s.board[12] = BLACK;
    s.board[8] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 2;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 3;
    s.turn = 'white';
    const r = applyMove(s, { type: 'move', from: 23, to: 0 });
    expect(r.events.some((e) => e.type === 'squeeze-kill')).toBe(true);
    expect(r.state.board[1]).toBe(EMPTY);
    expect(r.state.players.black.onBoard).toBe(2);
  });

  it('does NOT trigger squeeze-kill when attacker has 3 pieces', () => {
    let s = createGame();
    s.board[23] = WHITE;
    s.board[2] = WHITE;
    s.board[15] = WHITE;
    s.board[1] = BLACK;
    s.board[12] = BLACK;
    s.board[8] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 3;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 3;
    s.turn = 'white';
    const r = applyMove(s, { type: 'move', from: 23, to: 0 });
    // onBoard=3 不是二子方，不触发
    expect(r.events.some((e) => e.type === 'squeeze-kill')).toBe(false);
    expect(r.state.board[1]).toBe(BLACK);
  });
});

describe('pick-kill (feature 002: 一子挑杀)', () => {
  it('one-piece flies to middle of opponent-enemy-enemy line and takes both ends', () => {
    // white onBoard=1 在 23；black 在 0, 2；white 飞到 1（成龙线 [0,1,2] 的中点）
    let s = createGame();
    s.board[23] = WHITE;
    s.board[0] = BLACK;
    s.board[2] = BLACK;
    s.board[12] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 1;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 3;
    s.turn = 'white';
    const r = applyMove(s, { type: 'move', from: 23, to: 1 });
    expect(r.events.some((e) => e.type === 'pick-kill')).toBe(true);
    expect(r.state.board[0]).toBe(EMPTY);
    expect(r.state.board[2]).toBe(EMPTY);
    expect(r.state.board[1]).toBe(WHITE);
    expect(r.state.players.black.onBoard).toBe(1);
    expect(r.state.players.white.onBoard).toBe(1);
  });

  it('pick-kill only sweeps along mill lines, not diagonal adjacency', () => {
    // white 飞到 8（中层角），black 在 0 和 16（0-8-16 斜线两端，非成龙线）
    let s = createGame();
    s.board[23] = WHITE;
    s.board[0] = BLACK;
    s.board[16] = BLACK;
    s.board[12] = BLACK;
    s.players.white.unplaced = 0;
    s.players.white.onBoard = 1;
    s.players.black.unplaced = 0;
    s.players.black.onBoard = 3;
    s.turn = 'white';
    const r = applyMove(s, { type: 'move', from: 23, to: 8 });
    // 0-8-16 不在 MILL_LINES 中 → 不触发挑
    expect(r.events.some((e) => e.type === 'pick-kill')).toBe(false);
    expect(r.state.board[0]).toBe(BLACK);
    expect(r.state.board[16]).toBe(BLACK);
  });
});

describe('forbidden points (feature 002: 落子阶段禁下点)', () => {
  it('captured point in placing phase becomes forbidden for both players', () => {
    let s = createGame();
    s = applyMove(s, { type: 'place', to: 0 }).state;
    s = applyMove(s, { type: 'place', to: 10 }).state;
    s = applyMove(s, { type: 'place', to: 1 }).state;
    s = applyMove(s, { type: 'place', to: 12 }).state;
    s = applyMove(s, { type: 'place', to: 2 }).state; // white mill
    // 白吃黑的 10
    s = applyMove(s, { type: 'capture', target: 10 }).state;
    expect(s.forbiddenPoints).toContain(10);
    // 黑方不能下到 10
    const moves = s.turn === 'black' ? legalMoves(s) : [];
    expect(moves.every((m) => m.to !== 10)).toBe(true);
    // 白方也不能（稍后）
    s.turn = 'white';
    const moves2 = legalMoves(s);
    expect(moves2.every((m) => m.to !== 10)).toBe(true);
  });

  it('forbiddenPoints are cleared when placing phase ends', () => {
    // 伪造：双方都只剩 1 子未落，白成龙吃黑一子，再双方各落最后一子
    let s = createGame();
    // 让双方下满 8 子无成龙
    const seq = [
      0, 4,   // w0 b4
      2, 6,   // w2 b6
      16, 20, // w16 b20
      18, 22, // w18 b22
      8, 12,  // w8 b12
      10, 14, // w10 b14
      3, 5,   // w3 b5
      11, 13, // w11 b13
    ];
    for (const p of seq) s = applyMove(s, { type: 'place', to: p }).state;
    expect(s.players.white.unplaced).toBe(1);
    expect(s.players.black.unplaced).toBe(1);
    // 随便找个落子序列，检查最后一子落完后 forbiddenPoints 会清空
    // 手动制造一个 capture 场景会复杂；这里验证 "双方 unplaced 都 0 时 forbiddenPoints 清空"
    s.forbiddenPoints = [7];
    s.players.white.unplaced = 0;
    s.players.black.unplaced = 0;
    // 通过再下一步（任意 move）触发 maybeClearForbidden
    // 先给一个合法移子场景：把 s 当做刚进入移子阶段
    // 这里简化：直接调用 applyMove 一个合法 move，观察 forbiddenPoints
    // 找一个 white 子旁的空点
    // 因为棋盘几乎占满，我们直接把某处清空做测试：
    s.board[7] = EMPTY;
    s.board[15] = WHITE;
    // 此时 15 不一定有邻空 —— 更直接：用 engine 的 maybeClearForbidden 需要通过 applyMove 触发
    // 这里干脆断言：进入 legalMoves 前手动模拟 clear 行为
    // —— 由于实现中 maybeClearForbidden 仅在 applyMove 末尾调用，我们用一次 move
    //    但会牵扯复杂的局面。改为对 engine 内部行为的"结果断言"方式：
    // 简化验证：重置一把，用最小可控流程验证
    const s2 = createGame();
    s2.forbiddenPoints = [5];
    s2.players.white.unplaced = 0;
    s2.players.black.unplaced = 0;
    s2.players.white.onBoard = 4;
    s2.players.black.onBoard = 4;
    s2.board[0] = WHITE; s2.board[2] = WHITE; s2.board[4] = WHITE; s2.board[6] = WHITE;
    s2.board[1] = BLACK; s2.board[3] = BLACK; s2.board[5] = EMPTY; // 5 空但被 forbidden
    s2.board[7] = BLACK; s2.board[8] = BLACK;
    s2.turn = 'white';
    // white 从 0 移到某邻空；0 的邻居有 1(白方不能去占) 7(已黑) 8(已黑)，还有跨层 8 已占
    // 改 0→ 8 ? 8 已黑。换：使用 15 作为邻空点。0 的邻居实际包括 1 7 8（因为新加斜线）。均非空。
    // 那改为让白方有一个能移动的子：把 6 改成白，6 邻居 5(空/禁) 7(黑) 14(空?)
    s2.board[14] = EMPTY;
    // 6 可移到 14
    const r = applyMove(s2, { type: 'move', from: 6, to: 14 });
    // maybeClearForbidden 应当清空 forbiddenPoints（因为双方 unplaced 都 0）
    expect(r.state.forbiddenPoints).toEqual([]);
  });
});
