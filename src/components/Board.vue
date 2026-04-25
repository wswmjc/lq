<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { POINTS, MILL_LINES, ADJACENCY } from '../game/board.js';
import { gameStore, click, currentPhase } from '../stores/game.js';
import { capturableTargets, detectMillThreats, WHITE, BLACK, EMPTY } from '../game/engine.js';
import { ensureMounted, burstLine, burstAt } from '../effects/threeFx.js';

const boardWrap = ref(null);

const VIEW = 400;
const MARGIN = 30;
// 棋盘坐标 [-3, 3] → SVG [MARGIN, VIEW-MARGIN]
function toSvg(val) {
  const span = VIEW - MARGIN * 2;
  return MARGIN + ((val + 3) / 6) * span;
}

const points = computed(() =>
  POINTS.map((p) => ({
    id: p.id,
    cx: toSvg(p.x),
    cy: toSvg(p.y),
  }))
);

// 画线：三个正方形 + 四条跨层轴
const rings = computed(() =>
  [0, 1, 2].map((ring) => {
    const s = [3, 2, 1][ring];
    const x1 = toSvg(-s), y1 = toSvg(-s);
    const x2 = toSvg(s),  y2 = toSvg(s);
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  })
);

const crossLines = computed(() => {
  // 上中轴 1-9-17, 右中 3-11-19, 下中 5-13-21, 左中 7-15-23
  return [
    [1, 17], [3, 19], [5, 21], [7, 23],
  ].map(([a, b]) => {
    const pa = points.value[a];
    const pb = points.value[b];
    return { x1: pa.cx, y1: pa.cy, x2: pb.cx, y2: pb.cy };
  });
});

// 四条角点斜线（feature 002）：0-8-16, 2-10-18, 4-12-20, 6-14-22
const diagLines = computed(() => {
  return [
    [0, 16], [2, 18], [4, 20], [6, 22],
  ].map(([a, b]) => {
    const pa = points.value[a];
    const pb = points.value[b];
    return { x1: pa.cx, y1: pa.cy, x2: pb.cx, y2: pb.cy };
  });
});

const forbiddenSet = computed(() => new Set(gameStore.state.forbiddenPoints));

// feature 003：开龙威胁（pendingCapture 期间不显示，避免视觉干扰）
const whiteThreats = computed(() =>
  gameStore.state.pendingCapture ? [] : detectMillThreats(gameStore.state, 'white')
);
const blackThreats = computed(() =>
  gameStore.state.pendingCapture ? [] : detectMillThreats(gameStore.state, 'black')
);

const captureTargets = computed(() => {
  const s = gameStore.state;
  if (!s.pendingCapture) return [];
  return capturableTargets(s, s.pendingCaptureBy);
});

const currentMillSet = computed(() => {
  // 高亮"当前在龙里"的子
  const inMill = new Set();
  const board = gameStore.state.board;
  for (const line of MILL_LINES) {
    const v = board[line[0]];
    if (v !== 0 && board[line[1]] === v && board[line[2]] === v) {
      for (const p of line) inMill.add(p);
    }
  }
  return inMill;
});

const lastMillLines = computed(() => gameStore.state.lastMill || []);

function getPointClass(id) {
  const s = gameStore.state;
  const v = s.board[id];
  const cls = [];
  if (v === WHITE) cls.push('piece-white');
  else if (v === BLACK) cls.push('piece-black');
  else cls.push('piece-empty');

  if (gameStore.selected === id) cls.push('selected');
  if (gameStore.targets.includes(id)) cls.push('target');
  if (captureTargets.value.includes(id)) cls.push('capturable');
  if (currentMillSet.value.has(id)) cls.push('in-mill');
  if (forbiddenSet.value.has(id)) cls.push('forbidden');
  return cls.join(' ');
}

function onClickPoint(id) {
  click(id);
}

// 映射 SVG 坐标到 canvas (两者重叠)
const pointsById = computed(() => {
  const map = {};
  for (const p of points.value) map[p.id] = p;
  return map;
});

onMounted(() => {
  if (!boardWrap.value) return;
  ensureMounted(boardWrap.value);
});

watch(
  () => gameStore.lastEvents,
  (events) => {
    if (!events || events.length === 0) return;
    if (!boardWrap.value) return;
    // 转换 SVG 坐标到 canvas 像素
    const rect = boardWrap.value.getBoundingClientRect();
    const scale = rect.width / VIEW;
    const toCanvas = (p) => ({ cx: p.cx * scale, cy: p.cy * scale });
    for (const e of events) {
      if (e.type === 'mill' && e.lines) {
        for (const line of e.lines) {
          const mapped = {};
          for (const id of line) mapped[id] = toCanvas(pointsById.value[id]);
          burstLine(line, mapped, 0xffd54a);
        }
      } else if (e.type === 'capture') {
        const p = pointsById.value[e.pointId];
        if (p) {
          const cc = toCanvas(p);
          burstAt(cc.cx, cc.cy, 0xff5a4a);
        }
      } else if ((e.type === 'squeeze-kill' || e.type === 'pick-kill') && e.pointIds) {
        const color = e.type === 'pick-kill' ? 0xff44aa : 0xff8844;
        for (const id of e.pointIds) {
          const p = pointsById.value[id];
          if (p) {
            const cc = toCanvas(p);
            burstAt(cc.cx, cc.cy, color);
          }
        }
      }
    }
  },
  { deep: true }
);
</script>

<template>
  <div class="board-wrap" ref="boardWrap">
    <svg :viewBox="`0 0 ${VIEW} ${VIEW}`" class="board-svg">
      <!-- 三个正方形 -->
      <rect
        v-for="(r, i) in rings"
        :key="'r' + i"
        :x="r.x" :y="r.y" :width="r.w" :height="r.h"
        class="ring"
      />
      <!-- 四条跨层轴 -->
      <line
        v-for="(l, i) in crossLines"
        :key="'c' + i"
        :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2"
        class="axis"
      />
      <!-- 四条角点斜线（feature 002） -->
      <line
        v-for="(l, i) in diagLines"
        :key="'d' + i"
        :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2"
        class="axis diag"
      />
      <!-- 开龙威胁线（feature 003） -->
      <line
        v-for="(t, i) in whiteThreats"
        :key="'tw' + i"
        :x1="points[t.line[0]].cx" :y1="points[t.line[0]].cy"
        :x2="points[t.line[2]].cx" :y2="points[t.line[2]].cy"
        class="threat-line threat-white"
      />
      <line
        v-for="(t, i) in blackThreats"
        :key="'tb' + i"
        :x1="points[t.line[0]].cx" :y1="points[t.line[0]].cy"
        :x2="points[t.line[2]].cx" :y2="points[t.line[2]].cy"
        class="threat-line threat-black"
      />
      <!-- 威胁空位标记：脉动圆环 -->
      <circle
        v-for="(t, i) in [...whiteThreats, ...blackThreats]"
        :key="'tp' + i"
        :cx="points[t.fillPoint].cx" :cy="points[t.fillPoint].cy"
        r="13"
        class="threat-ring"
      />
      <!-- 高亮当前成龙线 -->
      <line
        v-for="(line, i) in lastMillLines"
        :key="'m' + i"
        :x1="points[line[0]].cx" :y1="points[line[0]].cy"
        :x2="points[line[2]].cx" :y2="points[line[2]].cy"
        class="mill-glow"
      />
      <!-- 24 个点 -->
      <g
        v-for="p in points"
        :key="p.id"
        class="point-group"
        @click="onClickPoint(p.id)"
      >
        <circle :cx="p.cx" :cy="p.cy" r="14" class="point-hit" />
        <circle :cx="p.cx" :cy="p.cy" r="8" :class="getPointClass(p.id)" />
        <!-- 禁下点叉号 -->
        <g v-if="forbiddenSet.has(p.id) && gameStore.state.board[p.id] === 0" class="forbidden-x">
          <line :x1="p.cx - 6" :y1="p.cy - 6" :x2="p.cx + 6" :y2="p.cy + 6" />
          <line :x1="p.cx - 6" :y1="p.cy + 6" :x2="p.cx + 6" :y2="p.cy - 6" />
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.board-wrap {
  position: relative;
  aspect-ratio: 1;
  width: 100%;
  max-width: 540px;
  background: radial-gradient(circle at center, #f5e6c8 0%, #e3c88a 100%);
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.12);
  padding: 8px;
}
.board-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.ring {
  fill: none;
  stroke: #5a3a1a;
  stroke-width: 2.5;
}
.axis {
  stroke: #5a3a1a;
  stroke-width: 2.5;
}
.axis.diag {
  stroke: #8b5e2f;
  stroke-width: 1.8;
  stroke-dasharray: 4 3;
  opacity: 0.7;
}
.forbidden-x line {
  stroke: #b03030;
  stroke-width: 2;
  stroke-linecap: round;
  opacity: 0.8;
}
.forbidden {
  fill: #c0392b !important;
  opacity: 0.4;
}
/* feature 003: 开龙威胁 */
.threat-line {
  stroke-width: 4;
  stroke-linecap: round;
  opacity: 0.7;
  animation: threat-pulse 1.2s ease-in-out infinite alternate;
}
.threat-white {
  stroke: #e67e22;  /* 橙 —— 白方开龙 */
}
.threat-black {
  stroke: #c0392b;  /* 红 —— 黑方开龙 */
}
.threat-ring {
  fill: none;
  stroke: #e67e22;
  stroke-width: 2;
  opacity: 0.55;
  stroke-dasharray: 3 3;
  animation: threat-rotate 2s linear infinite;
  pointer-events: none;
}
@keyframes threat-pulse {
  0%   { opacity: 0.35; stroke-width: 3; }
  100% { opacity: 0.85; stroke-width: 5; }
}
@keyframes threat-rotate {
  from { stroke-dashoffset: 0; }
  to   { stroke-dashoffset: 30; }
}
.point-group {
  cursor: pointer;
}
.point-hit {
  fill: transparent;
}
.piece-empty {
  fill: #5a3a1a;
  r: 3;
}
.piece-white {
  fill: #fafafa;
  stroke: #2a2a2a;
  stroke-width: 1.5;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,0.35));
  r: 12;
  transition: all 0.2s;
}
.piece-black {
  fill: #202020;
  stroke: #000;
  stroke-width: 1.2;
  filter: drop-shadow(0 2px 3px rgba(0,0,0,0.45));
  r: 12;
  transition: all 0.2s;
}
.piece-empty {
  fill: #8b5e2f;
  r: 4;
  opacity: 0.6;
}
.selected {
  stroke: #e67e22 !important;
  stroke-width: 3.5;
}
.target {
  fill: #a8d8a8 !important;
  opacity: 1;
  r: 10;
  stroke: #4a8c4a;
  stroke-width: 2;
}
.capturable {
  stroke: #e53e3e !important;
  stroke-width: 3.5;
  animation: pulse 0.9s ease-in-out infinite alternate;
}
.in-mill {
  stroke: #d4af37;
  stroke-width: 2;
}
.mill-glow {
  stroke: #ffd54a;
  stroke-width: 4;
  opacity: 0.85;
  stroke-linecap: round;
  animation: glow-fade 0.8s ease-out forwards;
}

@keyframes pulse {
  0%   { stroke-width: 3; }
  100% { stroke-width: 5; }
}
@keyframes glow-fade {
  0%   { opacity: 0; stroke-width: 2; }
  40%  { opacity: 0.9; stroke-width: 6; }
  100% { opacity: 0; stroke-width: 10; }
}
</style>
