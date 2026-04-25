// 龙旗棋盘几何定义：24 个落子点、邻接表、16 条成龙线
// 纯数据 + 纯函数，不依赖任何运行时框架

// ---- 点位坐标 ----
// 索引规则：外层 0-7、中层 8-15、内层 16-23
// 每层 8 点从左上顺时针：TL, TM, TR, RM, BR, BM, BL, LM
// 坐标以棋盘中心 (0,0) 为原点；外层 ±3，中层 ±2，内层 ±1
const POS_OFFSETS = [
  [-1, -1], [0, -1], [1, -1], // TL, TM, TR
  [1, 0],                      // RM
  [1, 1], [0, 1], [-1, 1],     // BR, BM, BL
  [-1, 0],                     // LM
];

const RING_SCALE = [3, 2, 1];

function buildPoints() {
  const points = [];
  for (let ring = 0; ring < 3; ring++) {
    const s = RING_SCALE[ring];
    for (let i = 0; i < 8; i++) {
      const [ox, oy] = POS_OFFSETS[i];
      points.push({
        id: ring * 8 + i,
        ring,
        slot: i, // 0..7 对应 TL, TM, TR, RM, BR, BM, BL, LM
        x: ox * s,
        y: oy * s,
      });
    }
  }
  return points;
}

export const POINTS = buildPoints();

// ---- 邻接表 ----
// 每层内 8 点围成正方形，相邻两点相连（环）
// 跨层仅 4 条：边中点（slot=1,3,5,7）串联外中内
function buildAdjacency() {
  const adj = Array.from({ length: 24 }, () => []);

  for (let ring = 0; ring < 3; ring++) {
    const base = ring * 8;
    for (let i = 0; i < 8; i++) {
      const a = base + i;
      const b = base + ((i + 1) % 8);
      adj[a].push(b);
      adj[b].push(a);
    }
  }

  // 跨层：边中点（slot 1=TM, 3=RM, 5=BM, 7=LM）
  for (const slot of [1, 3, 5, 7]) {
    const outer = slot;
    const mid = 8 + slot;
    const inner = 16 + slot;
    adj[outer].push(mid);
    adj[mid].push(outer);
    adj[mid].push(inner);
    adj[inner].push(mid);
  }

  // 跨层斜向：角点（slot 0=TL, 2=TR, 4=BR, 6=BL）—— 仅用于邻接（走子），不参与成龙
  for (const slot of [0, 2, 4, 6]) {
    const outer = slot;
    const mid = 8 + slot;
    const inner = 16 + slot;
    adj[outer].push(mid);
    adj[mid].push(outer);
    adj[mid].push(inner);
    adj[inner].push(mid);
  }

  return adj.map((arr) => [...new Set(arr)].sort((a, b) => a - b));
}

export const ADJACENCY = buildAdjacency();

export function getAdjacents(pointId) {
  return ADJACENCY[pointId];
}

// ---- 成龙线 ----
// 每层 4 条：沿每条边的 3 个连续点
//   上边 TL-TM-TR = [0,1,2], 右边 TR-RM-BR = [2,3,4],
//   下边 BR-BM-BL = [4,5,6], 左边 BL-LM-TL = [6,7,0]
// 跨层 4 条：上中轴 [1,9,17], 右中轴 [3,11,19], 下中轴 [5,13,21], 左中轴 [7,15,23]
function buildMillLines() {
  const lines = [];
  for (let ring = 0; ring < 3; ring++) {
    const base = ring * 8;
    lines.push([base + 0, base + 1, base + 2]);
    lines.push([base + 2, base + 3, base + 4]);
    lines.push([base + 4, base + 5, base + 6]);
    lines.push([base + 6, base + 7, base + 0]);
  }
  for (const slot of [1, 3, 5, 7]) {
    lines.push([slot, 8 + slot, 16 + slot]);
  }
  return lines;
}

export const MILL_LINES = buildMillLines();

// 反向索引：point -> 所在的成龙线数组
function buildMillsByPoint() {
  const idx = Array.from({ length: 24 }, () => []);
  for (const line of MILL_LINES) {
    for (const p of line) idx[p].push(line);
  }
  return idx;
}

export const MILLS_BY_POINT = buildMillsByPoint();

export function getMillsContaining(pointId) {
  return MILLS_BY_POINT[pointId];
}
