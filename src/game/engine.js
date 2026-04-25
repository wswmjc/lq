// 龙旗游戏引擎：状态机、走法、成龙、吃子、二子夹杀、一子挑杀、胜负
// 纯函数 + 不可变风格（state 总是被替换，不就地修改可观察结构）

import { ADJACENCY, MILL_LINES, MILLS_BY_POINT } from './board.js';

export const EMPTY = 0;
export const WHITE = 1;
export const BLACK = 2;

const SIDES = { white: WHITE, black: BLACK };
const SIDE_NAME = { [WHITE]: 'white', [BLACK]: 'black' };
const OPP = { [WHITE]: BLACK, [BLACK]: WHITE };

// ============================================================
// 创建新局
// ============================================================
export function createGame({
  vsAI = false,
  aiSide = 'black',
  difficulty = 'medium',
} = {}) {
  return {
    board: new Int8Array(24),
    turn: 'white',
    players: {
      white: { color: 'white', unplaced: 9, onBoard: 0 },
      black: { color: 'black', unplaced: 9, onBoard: 0 },
    },
    pendingCapture: false,
    pendingCaptureBy: null,
    lastMill: null,
    history: [],
    moveCount: 0,
    forbiddenPoints: [],    // 落子阶段被吃过的点（两方均不可再下），落子阶段结束时清空
    vsAI,
    aiSide: vsAI ? aiSide : null,
    difficulty,
    winner: null,
    terminalReason: null,
  };
}

// ============================================================
// 派生 (规则 2：flying 条件改为 onBoard <= 3)
// ============================================================
export function phaseOf(player) {
  if (player.unplaced > 0) return 'placing';
  if (player.onBoard >= 4) return 'moving';
  if (player.onBoard >= 1) return 'flying';   // 1, 2, 3 都是飞子
  return 'out';
}

function sideVal(color) {
  return SIDES[color];
}

function isMill(board, side, line) {
  return board[line[0]] === side && board[line[1]] === side && board[line[2]] === side;
}

export function inAnyMill(board, side, pointId) {
  for (const line of MILLS_BY_POINT[pointId]) {
    if (isMill(board, side, line)) return true;
  }
  return false;
}

function newMillsAfterMove(board, side, toPoint) {
  const mills = [];
  for (const line of MILLS_BY_POINT[toPoint]) {
    if (isMill(board, side, line)) mills.push(line);
  }
  return mills;
}

// 辅助：是否整个落子阶段已结束（双方 unplaced 均为 0）
function placingPhaseOver(state) {
  return state.players.white.unplaced === 0 && state.players.black.unplaced === 0;
}

// ============================================================
// 合法吃子目标
// ============================================================
export function capturableTargets(state, byColor) {
  const byVal = sideVal(byColor);
  const oppVal = OPP[byVal];
  const candidates = [];
  const allOpp = [];
  for (let i = 0; i < 24; i++) {
    if (state.board[i] !== oppVal) continue;
    allOpp.push(i);
    if (!inAnyMill(state.board, oppVal, i)) candidates.push(i);
  }
  return candidates.length > 0 ? candidates : allOpp;
}

// ============================================================
// 合法走法
// ============================================================
export function legalMoves(state) {
  if (state.winner) return [];
  if (state.pendingCapture) {
    return capturableTargets(state, state.pendingCaptureBy).map((target) => ({
      type: 'capture',
      target,
    }));
  }
  const player = state.players[state.turn];
  const side = sideVal(state.turn);
  const phase = phaseOf(player);
  const moves = [];

  if (phase === 'placing') {
    const forbidden = new Set(state.forbiddenPoints);
    for (let i = 0; i < 24; i++) {
      if (state.board[i] === EMPTY && !forbidden.has(i)) {
        moves.push({ type: 'place', to: i });
      }
    }
    return moves;
  }

  if (phase === 'moving') {
    for (let i = 0; i < 24; i++) {
      if (state.board[i] !== side) continue;
      for (const n of ADJACENCY[i]) {
        if (state.board[n] === EMPTY) moves.push({ type: 'move', from: i, to: n });
      }
    }
    return moves;
  }

  if (phase === 'flying') {
    for (let i = 0; i < 24; i++) {
      if (state.board[i] !== side) continue;
      for (let j = 0; j < 24; j++) {
        if (state.board[j] === EMPTY) moves.push({ type: 'move', from: i, to: j, fly: true });
      }
    }
    return moves;
  }

  return moves; // out
}

// ============================================================
// 状态克隆
// ============================================================
function cloneState(s) {
  return {
    ...s,
    board: new Int8Array(s.board),
    players: {
      white: { ...s.players.white },
      black: { ...s.players.black },
    },
    history: s.history.slice(),
    forbiddenPoints: s.forbiddenPoints.slice(),
  };
}

// ============================================================
// 规则 4：二子夹杀
// 当行动方 onBoard==2 完成一次 move/fly 到 M 点后，沿所有经过 M 的成龙线检查
// 若 [己, 敌, 己] 结构存在，中间敌子被吃。可能多条线同时成立 → 多子被吃。
// ============================================================
function squeezeKillsByTwo(board, mySide, justMovedTo) {
  const myVal = sideVal(mySide);
  const oppVal = OPP[myVal];
  const victims = new Set();
  for (const line of MILLS_BY_POINT[justMovedTo]) {
    const [a, b, c] = line;
    const vals = [board[a], board[b], board[c]];
    // 找到 justMovedTo 在线中的位置
    // 只有当 justMovedTo 是端点(a或c)且另一端也是 mySide、中间是 oppVal 时才算
    // 如果 justMovedTo 是中间点 b，则即便 a=c=mySide 也没意义（这是"己-己-己"成龙）
    if (a === justMovedTo) {
      if (vals[0] === myVal && vals[1] === oppVal && vals[2] === myVal) victims.add(b);
    } else if (c === justMovedTo) {
      if (vals[0] === myVal && vals[1] === oppVal && vals[2] === myVal) victims.add(b);
    }
    // justMovedTo 是中点 b 的情况不构成夹（中点是自己，两端也是自己？那是成龙，不是夹）
  }
  return [...victims];
}

// ============================================================
// 规则 5：一子挑杀
// 当行动方 onBoard==1 完成 fly 到 M 点后，对所有经过 M 的成龙线检查
// 若 M 是线的中点，且两端都是敌子 → 两端敌子被吃
// ============================================================
function pickKillsByOne(board, mySide, justMovedTo) {
  const myVal = sideVal(mySide);
  const oppVal = OPP[myVal];
  const victims = new Set();
  for (const line of MILLS_BY_POINT[justMovedTo]) {
    const [a, b, c] = line;
    if (b !== justMovedTo) continue;  // 仅当刚落点是线的中点
    if (board[a] === oppVal && board[c] === oppVal) {
      victims.add(a);
      victims.add(c);
    }
  }
  return [...victims];
}

// ============================================================
// 应用一步
// ============================================================
export function applyMove(state, move) {
  if (state.winner) return { state, events: [] };
  const events = [];
  const s = cloneState(state);

  // ---------- capture (成龙后吃子) ----------
  if (move.type === 'capture') {
    if (!state.pendingCapture) throw new Error('capture but no pendingCapture');
    const byVal = sideVal(state.pendingCaptureBy);
    const oppVal = OPP[byVal];
    if (s.board[move.target] !== oppVal) throw new Error('capture invalid target');
    const valids = capturableTargets(s, state.pendingCaptureBy);
    if (!valids.includes(move.target)) throw new Error('capture target not allowed');

    const capturedInPlacing = !placingPhaseOver(s);

    s.board[move.target] = EMPTY;
    s.players[SIDE_NAME[oppVal]].onBoard--;
    s.pendingCapture = false;
    s.pendingCaptureBy = null;

    // 规则 3：落子阶段内吃子 → 该点禁下
    if (capturedInPlacing) {
      if (!s.forbiddenPoints.includes(move.target)) {
        s.forbiddenPoints.push(move.target);
      }
    }

    s.history.push({
      ...move,
      victim: oppVal,
      forbidden: capturedInPlacing,
    });
    s.moveCount++;
    events.push({ type: 'capture', pointId: move.target });

    // 切换回合
    s.turn = SIDE_NAME[oppVal];
    // 落子阶段结束判断 —— 双方 unplaced 都为 0 时清空禁下点
    maybeClearForbidden(s, events);
    postStepChecks(s, events);
    return { state: s, events };
  }

  const side = sideVal(state.turn);
  const player = s.players[state.turn];
  const phase = phaseOf(player);

  // ---------- place ----------
  if (move.type === 'place') {
    if (phase !== 'placing') throw new Error('not in placing');
    if (s.board[move.to] !== EMPTY) throw new Error('not empty');
    if (s.forbiddenPoints.includes(move.to)) throw new Error('forbidden point in placing phase');
    s.board[move.to] = side;
    player.unplaced--;
    player.onBoard++;
    s.history.push({ ...move });
    s.moveCount++;
  }
  // ---------- move/fly ----------
  else if (move.type === 'move') {
    if (phase === 'placing' || phase === 'out') throw new Error('cannot move now');
    if (s.board[move.from] !== side) throw new Error('from not own');
    if (s.board[move.to] !== EMPTY) throw new Error('to not empty');
    if (phase === 'moving' && !ADJACENCY[move.from].includes(move.to)) {
      throw new Error('move not adjacent');
    }
    // flying 阶段允许任意空点，无邻接限制
    s.board[move.from] = EMPTY;
    s.board[move.to] = side;
    s.history.push({ ...move });
    s.moveCount++;
  } else {
    throw new Error(`unknown move type: ${move.type}`);
  }

  // ---- 成龙检测（优先级最高）----
  const newMills = newMillsAfterMove(s.board, side, move.to);
  if (newMills.length > 0) {
    s.lastMill = newMills;
    events.push({ type: 'mill', lines: newMills });
    const targets = capturableTargets(s, state.turn);
    if (targets.length > 0) {
      s.pendingCapture = true;
      s.pendingCaptureBy = state.turn;
      // 不切换回合，等吃子
      postStepChecks(s, events);
      return { state: s, events };
    }
  }

  // ---- 规则 4 / 5：仅限非成龙情况下触发 ----
  //   行动方 onBoard == 2 → 二子夹杀（检查 move 型；place 不触发，因为 place 时 onBoard 已 ≥1 但新下了子后才 ==2 时，能力还是属于移子/飞子阶段才对；保守处理：仅 move 型才触发）
  //   行动方 onBoard == 1 → 一子挑杀
  if (move.type === 'move') {
    const myBoard = s.players[state.turn].onBoard;
    if (myBoard === 2) {
      const victims = squeezeKillsByTwo(s.board, state.turn, move.to);
      if (victims.length > 0) {
        for (const p of victims) {
          const vv = s.board[p];
          s.board[p] = EMPTY;
          s.players[SIDE_NAME[vv]].onBoard--;
        }
        s.history.push({
          type: 'squeeze-kill',
          victims,
          victimSide: OPP[side],
        });
        events.push({ type: 'squeeze-kill', pointIds: victims });
      }
    } else if (myBoard === 1) {
      const victims = pickKillsByOne(s.board, state.turn, move.to);
      if (victims.length > 0) {
        for (const p of victims) {
          const vv = s.board[p];
          s.board[p] = EMPTY;
          s.players[SIDE_NAME[vv]].onBoard--;
        }
        s.history.push({
          type: 'pick-kill',
          victims,
          victimSide: OPP[side],
        });
        events.push({ type: 'pick-kill', pointIds: victims });
      }
    }
  }

  // ---- 切换回合 ----
  s.turn = state.turn === 'white' ? 'black' : 'white';

  // ---- 落子阶段结束则清禁下点 ----
  maybeClearForbidden(s, events);

  // ---- 胜负与免疫判负 ----
  postStepChecks(s, events);
  return { state: s, events };
}

function maybeClearForbidden(s, events) {
  if (s.forbiddenPoints.length === 0) return;
  if (placingPhaseOver(s)) {
    s.forbiddenPoints = [];
    events.push({ type: 'forbidden-cleared' });
  }
}

function postStepChecks(s, events) {
  const w = winnerOf(s);
  if (w) {
    s.winner = w.winner;
    s.terminalReason = w.reason;
    events.push({ type: 'win', winner: w.winner, reason: w.reason });
    return;
  }
  if (!s.pendingCapture) {
    const moves = legalMoves(s);
    if (moves.length === 0) {
      // 在落子阶段中，如果轮到的人没有合法点位但对方还有，把"轮"切给对方
      // （未落完的子作废 —— 简化处理）
      const curPlayer = s.players[s.turn];
      if (curPlayer.unplaced > 0 && !placingPhaseOver(s)) {
        // 尝试把轮切给对方
        const other = s.turn === 'white' ? 'black' : 'white';
        if (s.players[other].unplaced > 0) {
          // 作废当前方剩余 unplaced（让对方在落子阶段结束前继续）
          // 简化：直接放弃当前方所有未落子，进入移子阶段
          s.players[s.turn].unplaced = 0;
          s.turn = other;
          // 禁下点清空
          maybeClearForbidden(s, events);
          // 递归检查
          postStepChecks(s, events);
          return;
        }
      }
      const loser = s.turn;
      const winner = loser === 'white' ? 'black' : 'white';
      s.winner = winner;
      s.terminalReason = 'immobilized';
      events.push({ type: 'win', winner, reason: 'immobilized' });
    }
  }
}

export function winnerOf(state) {
  // 落子阶段结束后才判子数败
  for (const color of ['white', 'black']) {
    const p = state.players[color];
    if (p.unplaced === 0 && p.onBoard === 0) {
      return { winner: color === 'white' ? 'black' : 'white', reason: 'captured' };
    }
  }
  return null;
}

export function winner(state) {
  return state.winner;
}

// ============================================================
// 悔棋
// ============================================================
export function undo(state) {
  if (state.history.length === 0) return state;
  const s = cloneState(state);
  const last = s.history.pop();
  s.moveCount = Math.max(0, s.moveCount - 1);
  s.winner = null;
  s.terminalReason = null;

  if (last.type === 'place') {
    const prevSide = state.board[last.to];
    const prevName = SIDE_NAME[prevSide];
    s.board[last.to] = EMPTY;
    s.players[prevName].unplaced++;
    s.players[prevName].onBoard--;
    s.turn = prevName;
    s.pendingCapture = false;
    s.pendingCaptureBy = null;
    s.lastMill = null;
  } else if (last.type === 'move') {
    const prevSide = state.board[last.to];
    const prevName = SIDE_NAME[prevSide];
    s.board[last.from] = prevSide;
    s.board[last.to] = EMPTY;
    s.turn = prevName;
    s.pendingCapture = false;
    s.pendingCaptureBy = null;
    s.lastMill = null;
  } else if (last.type === 'capture') {
    s.board[last.target] = last.victim;
    s.players[SIDE_NAME[last.victim]].onBoard++;
    if (last.forbidden) {
      const idx = s.forbiddenPoints.indexOf(last.target);
      if (idx >= 0) s.forbiddenPoints.splice(idx, 1);
    }
    s.pendingCapture = true;
    s.pendingCaptureBy = SIDE_NAME[OPP[last.victim]];
    s.turn = s.pendingCaptureBy;
  } else if (last.type === 'squeeze-kill' || last.type === 'pick-kill') {
    for (const p of last.victims) {
      s.board[p] = last.victimSide;
      s.players[SIDE_NAME[last.victimSide]].onBoard++;
    }
  }
  return s;
}

// ============================================================
// 便利导出
// ============================================================
export function getPhase(state, color) {
  return phaseOf(state.players[color]);
}

export function isPendingCapture(state) {
  return state.pendingCapture;
}

export function isForbidden(state, pointId) {
  return state.forbiddenPoints.includes(pointId);
}

// ============================================================
// 开龙威胁检测（feature 003）
// 返回 side 当前"差一子即成龙"的威胁列表：
//   [{ line: [a,b,c], fillPoint: number }]
// 条件：
//   1) 线上有 side 的 2 子，第 3 位为空
//   2) 空位非禁下点
//   3) 空位在当前阶段对 side 可达（落子=任意；移子=邻居含己方子；飞子=只要还有己方子）
// 不包括已成龙的线（三子一线）。
// pendingCapture 期间也照样可计算 —— 是否展示由 UI 决定。
// ============================================================
export function detectMillThreats(state, color) {
  const sideVal_ = sideVal(color);
  const player = state.players[color];
  const phase = phaseOf(player);
  const forbidden = new Set(state.forbiddenPoints);
  const threats = [];

  // 飞子阶段：只要 onBoard >= 1 即任意空点可达
  const flying = phase === 'flying' && player.onBoard >= 1;
  // 落子阶段：未落子 > 0 → 任意非禁下空点可达
  const placing = phase === 'placing' && player.unplaced > 0;
  // 移子阶段：要求空位的邻居中有 side 己方子

  for (const line of MILL_LINES) {
    let mine = 0;
    let empties = [];
    let other = 0;
    for (const p of line) {
      if (state.board[p] === sideVal_) mine++;
      else if (state.board[p] === EMPTY) empties.push(p);
      else other++;
    }
    if (mine !== 2 || empties.length !== 1 || other !== 0) continue;
    const fill = empties[0];
    if (forbidden.has(fill)) continue;

    // 可达性
    let reachable;
    if (flying || placing) {
      reachable = true;
    } else {
      // moving 阶段
      reachable = ADJACENCY[fill].some((n) => state.board[n] === sideVal_);
    }
    if (!reachable) continue;

    threats.push({ line, fillPoint: fill });
  }
  return threats;
}
