import { describe, it, expect } from 'vitest';
import {
  POINTS,
  ADJACENCY,
  MILL_LINES,
  getAdjacents,
  getMillsContaining,
} from '../src/game/board.js';

describe('board geometry', () => {
  it('has 24 points', () => {
    expect(POINTS).toHaveLength(24);
    expect(POINTS.map((p) => p.id)).toEqual([...Array(24).keys()]);
  });

  it('rings are correctly indexed', () => {
    for (let ring = 0; ring < 3; ring++) {
      for (let i = 0; i < 8; i++) {
        const p = POINTS[ring * 8 + i];
        expect(p.ring).toBe(ring);
        expect(p.slot).toBe(i);
      }
    }
  });

  it('outer ring sits at ±3, middle at ±2, inner at ±1', () => {
    expect(Math.max(...POINTS.slice(0, 8).map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBe(3);
    expect(Math.max(...POINTS.slice(8, 16).map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBe(2);
    expect(Math.max(...POINTS.slice(16, 24).map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))))).toBe(1);
  });
});

describe('adjacency', () => {
  it('is symmetric (if a~b then b~a)', () => {
    for (let a = 0; a < 24; a++) {
      for (const b of ADJACENCY[a]) {
        expect(ADJACENCY[b]).toContain(a);
      }
    }
  });

  it('corners have 3 neighbors (2 same-ring + 1 diagonal cross-ring), edge-middles have 3 or 4', () => {
    // 规则更新（feature 002）：
    // 角点 (slot 0,2,4,6)：外/内层 = 同层 2 邻 + 跨层斜 1 邻 = 3；中层 = 同层 2 邻 + 跨层斜 2 邻（外+内）= 4
    // 边中 (slot 1,3,5,7)：外/内层 = 同层 2 邻 + 跨层 1 邻 = 3；中层 = 同层 2 邻 + 跨层 2 邻 = 4
    for (const p of POINTS) {
      const n = ADJACENCY[p.id].length;
      const isCorner = [0, 2, 4, 6].includes(p.slot);
      const isEdgeMiddle = [1, 3, 5, 7].includes(p.slot);
      if (isCorner) {
        if (p.ring === 1) expect(n).toBe(4);
        else expect(n).toBe(3);
      } else if (isEdgeMiddle) {
        if (p.ring === 1) expect(n).toBe(4);
        else expect(n).toBe(3);
      }
    }
  });

  it('cross-ring links exist at both edge-middle and corner slots (feature 002)', () => {
    for (const slot of [1, 3, 5, 7]) {
      expect(ADJACENCY[slot]).toContain(8 + slot);
      expect(ADJACENCY[8 + slot]).toContain(slot);
      expect(ADJACENCY[8 + slot]).toContain(16 + slot);
      expect(ADJACENCY[16 + slot]).toContain(8 + slot);
    }
    // 角点跨层斜线（新增）
    for (const slot of [0, 2, 4, 6]) {
      expect(ADJACENCY[slot]).toContain(8 + slot);
      expect(ADJACENCY[16 + slot]).toContain(8 + slot);
      expect(ADJACENCY[8 + slot]).toContain(slot);
      expect(ADJACENCY[8 + slot]).toContain(16 + slot);
    }
  });

  it('getAdjacents returns same as ADJACENCY[id]', () => {
    expect(getAdjacents(12)).toEqual(ADJACENCY[12]);
  });
});

describe('mill lines', () => {
  it('has 16 mill lines', () => {
    expect(MILL_LINES).toHaveLength(16);
  });

  it('each line has 3 distinct valid points', () => {
    for (const line of MILL_LINES) {
      expect(line).toHaveLength(3);
      expect(new Set(line).size).toBe(3);
      for (const p of line) expect(p).toBeGreaterThanOrEqual(0);
      for (const p of line) expect(p).toBeLessThan(24);
    }
  });

  it('has exactly 4 cross-ring mills', () => {
    const crossLines = MILL_LINES.filter(
      (line) => new Set(line.map((id) => Math.floor(id / 8))).size === 3
    );
    expect(crossLines).toHaveLength(4);
  });

  it('has 12 same-ring mills (4 per ring)', () => {
    const sameRing = MILL_LINES.filter(
      (line) => new Set(line.map((id) => Math.floor(id / 8))).size === 1
    );
    expect(sameRing).toHaveLength(12);
  });

  it('no duplicate mill lines', () => {
    const set = new Set(MILL_LINES.map((l) => [...l].sort((a, b) => a - b).join(',')));
    expect(set.size).toBe(16);
  });

  it('getMillsContaining returns lines including that point', () => {
    const mills = getMillsContaining(1); // 外层 TM
    // 应该属于: [0,1,2] (外上) 和 [1,9,17] (上中轴) = 2 条
    expect(mills).toHaveLength(2);
    expect(mills.flat()).toContain(1);
  });
});
