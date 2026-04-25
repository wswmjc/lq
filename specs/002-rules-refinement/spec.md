# Feature Specification: 规则细化与勘误 (Rules Refinement)

**Feature Branch**: `002-rules-refinement`
**Created**: 2026-04-25
**Status**: Draft
**Input**: 玩家体验后的 5 条规则修正

## 背景

001 初版上线后，玩家反馈 5 条规则与预期不符或未实现。本 feature 基于 001 做增量修订，不推倒重来。

修订项汇总：

1. **斜线邻接** — 棋盘角点跨层有斜线连接，移动时可走斜线；但**成龙线保持不变**（仅 16 条横竖）
2. **飞子条件** — 从"剩 < 3"改为"剩 ≤ 3"（3 子起即可飞）
3. **禁下点** — 落子阶段被吃的点，两方在剩余落子阶段内都不能再下；落子阶段结束后解禁
4. **二子夹杀** — 剩 2 子时若对方任一子被本方两子沿成龙线夹住，该对方子被吃（原 001 实现方向反了）
5. **一子挑杀** — 剩 1 子时可"挑"：移动到两颗敌子中间的空点（沿成龙线横或竖），两端两子被吃，己子留下

## User Scenarios & Testing

### User Story A — 斜线走子 (Priority: P1)

**场景**：移子阶段，我的子在外层角 0 (TL)。按新规则应能走到中层角 8。

**Why**：规则1的核心，不支持等于玩法错误。

**Acceptance**:
- Given 外层角 0 有白子、中层角 8 为空，When 白方选中 0 并移动到 8，Then 移动合法
- Given 只有 4 条新斜线：0-8-16、2-10-18、4-12-20、6-14-22，When 白方尝试从 0 走到 10（非直连），Then 非法
- Given 白方三子占 0、8、16（斜线上），When 计算成龙，Then **不成龙**（斜线不算成龙线）

---

### User Story B — 飞子提前一步 (Priority: P1)

**场景**：玩家剩 3 子时即进入飞子阶段。

**Acceptance**:
- Given 白方 onBoard=3、unplaced=0，When 检查 phase，Then 返回 `'flying'`
- Given 白方 onBoard=3，When 轮到白方，Then 白方可把任意己方子飞到任意空点（非邻接也行）
- Given 白方 onBoard=4，When 检查 phase，Then 返回 `'moving'`
- Given 白方 onBoard=1，When 检查 phase，Then 仍然 `'flying'`（挑子前提）

---

### User Story C — 落子阶段禁下点 (Priority: P1)

**场景**：落子阶段中，白方成龙吃掉黑方 3 号点上的子。3 号点此后直到落子阶段结束都不可被任一方落子。

**Acceptance**:
- Given 落子阶段，白方刚吃掉黑方在 3 号点的子，When 轮到黑方落子，Then 3 号点不在合法落点中
- Given 同上，When 轮到白方落子，Then 3 号点同样不在合法落点中（两方都不能下）
- Given 两方都完成 9 次落子尝试（双方 unplaced 均 ≥0 且任一不为 0），**注意**：若禁下点占用太多导致一方落不满 9 子，那么该方剩余未落子也算作已放弃（直接跳过进入移子阶段时，以实际 onBoard 为准）
- Given 落子阶段结束（双方 unplaced 均为 0 或按规则跳过），When 进入移子阶段，Then 禁下点集合清空、该点成普通空点

**边界**：若某方 unplaced > 0 但所有可落点均为禁下点，本步视为空过（但为实现简化，暂定：落子阶段按实际可落点进行；若轮到的方无合法落点，切换给对方；双方都无合法落点，则强制进入移子阶段，未落完的子作废）。

---

### User Story D — 二子夹杀 (Priority: P1)

**场景**：白方 onBoard=2，飞子移动一颗白子到某位置后，沿一条成龙线，白-敌-白 的组合出现，敌子被吃。

**Acceptance**:
- Given 白方 onBoard=2，刚移动到 A 点，存在成龙线 [A, X, B]，白在 A 和 B，黑在 X，When 移动完成，Then 黑方 X 被吃
- Given 白方 onBoard=2，同上但一步形成了两条夹子线（不太可能实际发生，但保底），Then 全部被夹的敌子一次吃完
- Given 白方 onBoard=3，刚移动，存在白-敌-白 结构，Then **不触发**二子夹杀（只在 onBoard==2 时才启用）
- 若二子夹杀与成龙同时成立（小概率），优先成龙（进 pendingCapture），夹杀本步暂不触发（简化）

---

### User Story E — 一子挑杀 (Priority: P1)

**场景**：白方 onBoard=1，该子飞到某空点 M，存在成龙线 [A, M, B]，A、B 都是黑子，黑方 A、B 被吃。

**Acceptance**:
- Given 白方只剩 1 子、飞到 M，成龙线 [A,M,B] 两端都是黑子，When 移动完成，Then A、B 都被吃，白子留在 M
- Given 白方 1 子、移动到 M，但两端仅一侧是敌子，Then 无挑杀（常规飞子）
- Given 白方 1 子飞到 M，某成龙线两端都是敌子、某跨层斜线两端也都是敌子（斜线不在成龙线中），Then **只挑**横/竖方向那对（按规则，挑沿成龙线）
- Given 白方 1 子飞到 M，多条成龙线两端都是敌子（一横一竖同时成立），Then **全部吃**
- 若挑杀完成后白方 onBoard 仍为 1，黑方 onBoard 可能已不足 2，应立即判白方胜

## Requirements

### Functional Requirements

- **FR-101**: 棋盘邻接表增加 4 条角点斜向跨层连接：0-8, 8-16, 2-10, 10-18, 4-12, 12-20, 6-14, 14-22
- **FR-102**: 成龙线集合保持 16 条不变（斜线不成龙）
- **FR-103**: `phaseOf(player)` 规则更新：unplaced==0 且 onBoard ≤ 3 → `'flying'`；onBoard == 0 → `'out'`
- **FR-104**: 系统 MUST 维护落子阶段禁下点集合 `forbiddenPoints`，在落子阶段 capture 发生时将被吃点加入
- **FR-105**: 落子阶段 `legalMoves` MUST 排除 `forbiddenPoints` 中的点
- **FR-106**: 当双方 unplaced 均为 0 时（进入移子阶段），`forbiddenPoints` MUST 清空
- **FR-107**: 当行动方 onBoard == 2 且完成一次 move/fly 后，系统 MUST 沿 16 条成龙线检查"白-敌-白"或"黑-敌-黑"结构，将被夹敌子吃除（可多子）
- **FR-108**: 当行动方 onBoard == 1 且完成一次 fly 到空点 M 后，系统 MUST 沿 16 条成龙线检查所有经过 M 的线，若两端都是敌子，将两端敌子同时吃除
- **FR-109**: 删除旧的"己方被夹时自己被吃"逻辑（原 001 错误实现）
- **FR-110**: 在 005 特效事件系统中新增 `capture-squeeze`、`capture-pick` 事件类型，Board.vue 相应触发粒子

### Data Model Changes

```js
GameState {
  ...原字段,
  forbiddenPoints: Set<number>,     // 新增：落子阶段禁下点
}
```

MILL_LINES 不变。ADJACENCY 新增 8 条对称边（4 条斜线 × 2 方向）。

## Out of Scope

- UI 禁下点视觉（打叉）仅做基础标记，不做动画
- AI 对新规则的针对性调参：只保证合法走法正确，策略可继续沿用旧评分

## Success Criteria

- 原 41 个测试中与规则变化相关的部分全部更新并通过
- 新增 5 条规则每条至少 2 个测试
- 构建产物大小无显著变化
- 手动验证一局完整对局无 console 错误
