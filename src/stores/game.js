// reactive store：封装 engine + UI 交互状态
// 负责：统一 click 入口、AI 触发、选中/目标点高亮、事件历史

import { reactive, computed } from 'vue';
import {
  createGame,
  applyMove,
  undo,
  phaseOf,
  capturableTargets,
  EMPTY,
  WHITE,
  BLACK,
} from '../game/engine.js';
import { ADJACENCY } from '../game/board.js';
import { chooseMove } from '../game/ai.js';

const SIDE_VAL = { white: WHITE, black: BLACK };

function initStore() {
  return {
    state: createGame(),
    selected: null,        // 已选中的己方子 pointId
    targets: [],           // 该子可达目标
    lastEvents: [],        // 最近一步的事件（供特效订阅）
    aiThinking: false,
    started: false,        // 是否已从菜单进入游戏
    message: '白方先手',
  };
}

export const gameStore = reactive(initStore());

// ---- 派生 ----
export const currentPhase = computed(() =>
  phaseOf(gameStore.state.players[gameStore.state.turn])
);

export const whiteCount = computed(() => gameStore.state.players.white.onBoard);
export const blackCount = computed(() => gameStore.state.players.black.onBoard);
export const whiteUnplaced = computed(() => gameStore.state.players.white.unplaced);
export const blackUnplaced = computed(() => gameStore.state.players.black.unplaced);

// ---- 对外 API ----
export function newGame(opts = {}) {
  Object.assign(gameStore, initStore());
  gameStore.state = createGame(opts);
  gameStore.started = true;
  gameStore.message = '白方先手';
  maybeAiTurn();
}

export function returnToMenu() {
  gameStore.started = false;
  gameStore.selected = null;
  gameStore.targets = [];
}

export function undoLast() {
  const s = gameStore.state;
  if (s.history.length === 0) return;
  let back = undo(s);
  // 人机模式：若回退后仍轮到 AI 行动（说明刚才 undo 的是玩家回应），则不再回
  // 规则：连续 undo 直到轮到玩家（或历史为空）
  if (s.vsAI && s.aiSide) {
    while (back.history.length > 0 && back.turn === s.aiSide && !back.pendingCapture) {
      back = undo(back);
    }
  }
  gameStore.state = back;
  gameStore.selected = null;
  gameStore.targets = [];
  gameStore.lastEvents = [];
  updateMessage();
}

export function click(pointId) {
  if (gameStore.aiThinking) return;
  const s = gameStore.state;
  if (s.winner) return;

  // 若人机模式且当前轮到 AI，忽略玩家点击（保底）
  if (s.vsAI && s.turn === s.aiSide) return;

  // pendingCapture：当前玩家点击对方子吃之
  if (s.pendingCapture && s.pendingCaptureBy === s.turn) {
    const targets = capturableTargets(s, s.turn);
    if (targets.includes(pointId)) {
      doMove({ type: 'capture', target: pointId });
    }
    return;
  }

  const phase = phaseOf(s.players[s.turn]);
  const mySide = SIDE_VAL[s.turn];

  if (phase === 'placing') {
    if (s.board[pointId] === EMPTY && !s.forbiddenPoints.includes(pointId)) {
      doMove({ type: 'place', to: pointId });
    }
    return;
  }

  // moving / flying：两步式 — 先选子，再选目标
  if (s.board[pointId] === mySide) {
    // 选中
    gameStore.selected = pointId;
    gameStore.targets = computeTargets(s, pointId, phase);
    return;
  }

  if (gameStore.selected !== null && s.board[pointId] === EMPTY) {
    if (gameStore.targets.includes(pointId)) {
      doMove({ type: 'move', from: gameStore.selected, to: pointId });
    }
    return;
  }
}

function computeTargets(s, from, phase) {
  const forbidden = new Set(s.forbiddenPoints);
  if (phase === 'moving') {
    return ADJACENCY[from].filter((n) => s.board[n] === EMPTY && !forbidden.has(n));
  }
  if (phase === 'flying') {
    const arr = [];
    for (let i = 0; i < 24; i++) {
      if (s.board[i] === EMPTY && !forbidden.has(i)) arr.push(i);
    }
    return arr;
  }
  return [];
}

function doMove(move) {
  const { state, events } = applyMove(gameStore.state, move);
  gameStore.state = state;
  gameStore.lastEvents = events;
  gameStore.selected = null;
  gameStore.targets = [];
  updateMessage();
  maybeAiTurn();
}

function updateMessage() {
  const s = gameStore.state;
  if (s.winner) {
    gameStore.message = `${s.winner === 'white' ? '白方' : '黑方'} 胜利！`;
    return;
  }
  if (s.pendingCapture) {
    const who = s.pendingCaptureBy === 'white' ? '白方' : '黑方';
    gameStore.message = `${who} 成龙，请选择要吃的对方子`;
    return;
  }
  const turnName = s.turn === 'white' ? '白方' : '黑方';
  const phase = phaseOf(s.players[s.turn]);
  const phaseName = { placing: '落子', moving: '移子', flying: '飞子', out: '出局' }[phase];
  gameStore.message = `${turnName} · ${phaseName}阶段`;
}

function maybeAiTurn() {
  const s = gameStore.state;
  if (!s.vsAI || s.winner) return;

  // 若当前方是 AI（包括 pendingCapture 归属为 AI 的情况）
  const actingSide = s.pendingCapture ? s.pendingCaptureBy : s.turn;
  if (actingSide !== s.aiSide) return;

  gameStore.aiThinking = true;
  // 用 setTimeout 给 UI 一个帧去渲染玩家刚下的子
  setTimeout(() => {
    try {
      const move = chooseMove(s, s.difficulty);
      if (!move) {
        gameStore.aiThinking = false;
        return;
      }
      const { state, events } = applyMove(s, move);
      gameStore.state = state;
      gameStore.lastEvents = events;
      updateMessage();
      gameStore.aiThinking = false;
      // 递归：成龙吃子后可能仍是 AI 回合
      maybeAiTurn();
    } catch (e) {
      console.error('AI error:', e);
      gameStore.aiThinking = false;
    }
  }, 320);
}
