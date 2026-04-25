// 龙旗 AI：三档难度
// - easy: 随机合法走
// - medium: 启发式评分
// - hard: minimax + alpha-beta 剪枝 + 迭代加深

import {
  legalMoves,
  applyMove,
  phaseOf,
  inAnyMill,
  capturableTargets,
  WHITE,
  BLACK,
  EMPTY,
} from './engine.js';
import { MILL_LINES, MILLS_BY_POINT, ADJACENCY } from './board.js';

const SIDE_VAL = { white: 1, black: 2 };

export function chooseMove(state, difficulty = 'medium') {
  const moves = legalMoves(state);
  if (moves.length === 0) return null;

  if (difficulty === 'easy') return pickEasy(moves);
  if (difficulty === 'medium') return pickMedium(state, moves);
  if (difficulty === 'hard') return pickHard(state, moves);
  return pickMedium(state, moves);
}

// ========== Easy ==========
function pickEasy(moves) {
  return moves[Math.floor(Math.random() * moves.length)];
}

// ========== Medium: 启发式评分 ==========
function pickMedium(state, moves) {
  // 对 pending capture，优先吃对方棋力最高的子
  if (state.pendingCapture) {
    return pickBestCapture(state, moves);
  }
  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    const score = scoreMove(state, m);
    if (score > bestScore) {
      bestScore = score;
      best = m;
    } else if (score === bestScore && Math.random() < 0.3) {
      best = m; // 同分随机打破
    }
  }
  return best;
}

function scoreMove(state, m) {
  const me = state.turn;
  const myVal = SIDE_VAL[me];
  const { state: next } = applyMove(state, m);
  let score = 0;

  // 本步形成成龙 → 高分
  if (next.pendingCapture && next.pendingCaptureBy === me) score += 100;

  // 阻止对方成龙：若对方下一步能在这个点成龙，则占掉它
  if (m.type === 'place' && canOppMillAt(state, m.to)) score += 80;
  if (m.type === 'move' && canOppMillAt(state, m.to)) score += 60;

  // 中枢奖励（跨层轴的边中点，连通度高）
  const centralBonus = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23];
  if (centralBonus.includes(m.to)) score += 5;

  // 可动性差（简化：移动步数 - 对手移动步数）
  score += mobilityDiff(next, me) * 1;

  // 轻微随机扰动，避免定式
  score += Math.random() * 0.5;
  return score;
}

function canOppMillAt(state, pointId) {
  // 对方是否在这个空点放子后成龙
  const opp = state.turn === 'white' ? 'black' : 'white';
  const oppVal = SIDE_VAL[opp];
  if (state.board[pointId] !== EMPTY) return false;
  for (const line of MILLS_BY_POINT[pointId]) {
    let count = 0;
    let empties = 0;
    for (const p of line) {
      if (p === pointId) { empties++; continue; }
      if (state.board[p] === oppVal) count++;
      else if (state.board[p] === EMPTY) empties++;
    }
    if (count === 2) return true;
  }
  return false;
}

function mobilityDiff(state, me) {
  // 轻量估计：我方相邻空点总数 - 对方相邻空点总数
  const meVal = SIDE_VAL[me];
  let mine = 0, opp = 0;
  for (let i = 0; i < 24; i++) {
    if (state.board[i] === EMPTY) continue;
    const isMine = state.board[i] === meVal;
    const freeAdj = ADJACENCY[i].reduce((n, a) => n + (state.board[a] === EMPTY ? 1 : 0), 0);
    if (isMine) mine += freeAdj; else opp += freeAdj;
  }
  return mine - opp;
}

function pickBestCapture(state, moves) {
  // 优先吃参与"双活威胁"的子：去掉它后能减少对方未来成龙机会
  const byColor = state.pendingCaptureBy;
  const oppColor = byColor === 'white' ? 'black' : 'white';
  const oppVal = SIDE_VAL[oppColor];

  let best = moves[0];
  let bestScore = -Infinity;
  for (const m of moves) {
    let score = 0;
    // 吃处于 "差一子成龙" 线上的子
    for (const line of MILLS_BY_POINT[m.target]) {
      let oppCount = 0, empty = 0;
      for (const p of line) {
        if (state.board[p] === oppVal) oppCount++;
        else if (state.board[p] === EMPTY) empty++;
      }
      if (oppCount === 2 && empty === 1) score += 50;
      if (oppCount === 3) score += 10; // 这个不太可能出现，因为不能吃龙内子（除非全在龙）
    }
    score += Math.random() * 0.1;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// ========== Hard: Minimax + α-β ==========
function pickHard(state, moves) {
  // pending capture 也走评分
  if (state.pendingCapture) return pickBestCapture(state, moves);

  const me = state.turn;
  const deadline = Date.now() + 1200;
  let bestMove = moves[0];

  // 迭代加深
  const maxDepth = moves.length > 20 ? 3 : moves.length > 10 ? 4 : 5;
  for (let depth = 2; depth <= maxDepth; depth++) {
    if (Date.now() > deadline) break;
    let localBest = null;
    let localScore = -Infinity;
    // 排序候选：先评分排序以提升剪枝
    const sorted = [...moves].sort((a, b) => scoreMove(state, b) - scoreMove(state, a));
    for (const m of sorted) {
      if (Date.now() > deadline) break;
      const { state: next } = applyMove(state, m);
      const score = minimax(next, depth - 1, -Infinity, Infinity, me, deadline);
      if (score > localScore) {
        localScore = score;
        localBest = m;
      }
    }
    if (localBest) bestMove = localBest;
    // 必胜立即返回
    if (localScore > 90000) break;
  }
  return bestMove;
}

function minimax(state, depth, alpha, beta, me, deadline) {
  if (state.winner) return state.winner === me ? 100000 + depth : -100000 - depth;
  if (depth === 0 || Date.now() > deadline) return evaluate(state, me);

  const moves = legalMoves(state);
  if (moves.length === 0) {
    // 无合法走 = 当前行动方输
    return state.turn === me ? -100000 : 100000;
  }

  const maximizing = state.turn === me || state.pendingCaptureBy === me;
  if (maximizing) {
    let value = -Infinity;
    for (const m of moves) {
      const { state: next } = applyMove(state, m);
      const v = minimax(next, depth - 1, alpha, beta, me, deadline);
      if (v > value) value = v;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
      if (Date.now() > deadline) break;
    }
    return value;
  } else {
    let value = Infinity;
    for (const m of moves) {
      const { state: next } = applyMove(state, m);
      const v = minimax(next, depth - 1, alpha, beta, me, deadline);
      if (v < value) value = v;
      if (value < beta) beta = value;
      if (alpha >= beta) break;
      if (Date.now() > deadline) break;
    }
    return value;
  }
}

function evaluate(state, me) {
  const opp = me === 'white' ? 'black' : 'white';
  const meVal = SIDE_VAL[me];
  const oppVal = SIDE_VAL[opp];

  // 材料差
  const material = (state.players[me].onBoard - state.players[opp].onBoard) * 100;

  // 成龙数差
  let myMills = 0, oppMills = 0;
  for (const line of MILL_LINES) {
    let mc = 0, oc = 0;
    for (const p of line) {
      if (state.board[p] === meVal) mc++;
      else if (state.board[p] === oppVal) oc++;
    }
    if (mc === 3) myMills++;
    if (oc === 3) oppMills++;
  }
  const millScore = (myMills - oppMills) * 80;

  // 潜在成龙（"两子一空"的威胁线）
  let myPotential = 0, oppPotential = 0;
  for (const line of MILL_LINES) {
    let mc = 0, oc = 0, emp = 0;
    for (const p of line) {
      if (state.board[p] === meVal) mc++;
      else if (state.board[p] === oppVal) oc++;
      else emp++;
    }
    if (mc === 2 && emp === 1) myPotential++;
    if (oc === 2 && emp === 1) oppPotential++;
  }
  const potentialScore = (myPotential - oppPotential) * 15;

  // 可动性
  const mobility = mobilityDiff(state, me) * 3;

  return material + millScore + potentialScore + mobility;
}
