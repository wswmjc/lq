# Tasks: 龙旗 (Longqi)

**Input**: Design documents from `/specs/001-longqi-game/`
**Prerequisites**: spec.md, plan.md, data-model.md

**Tests**: 仅引擎模块做单元测试（符合 constitution IV）。

**Organization**: 按用户故事分组，各故事独立可测。

## Format: `[ID] [P?] [Story] Description`

- **[P]**: 可并行（不同文件、无依赖）
- **[Story]**: US1=本地双人 / US2=人机对战 / US3=三档AI / FN=基础设施 / PO=Polish

---

## Phase 1: Setup

- **T001** [FN] 安装 vitest 与 @vitest/ui 到 devDependencies，创建 `vitest.config.js`
- **T002** [FN] 在 `package.json` 添加 `"test": "vitest run"` 与 `"test:watch": "vitest"`
- **T003** [P] [FN] 创建目录结构：`src/game/`, `src/components/`, `src/stores/`, `src/effects/`, `src/styles/`, `tests/`
- **T004** [P] [FN] 精简 Vite 默认脚手架：删除 `src/components/HelloWorld.vue`、`src/assets/`，清空 `App.vue` 等

## Phase 2: Foundational (引擎底座)

**⚠️ 必须先于所有 US 阶段完成**

- **T010** [FN] 实现 `src/game/board.js`：24 点坐标、邻接表、16 条 MILL_LINES；导出 `POINTS`, `MILL_LINES`, `ADJACENCY`, `getAdjacents`, `getMillsContaining`
- **T011** [FN] `tests/board.test.js`：验证 24 点、邻接对称性、16 龙线唯一且每行 3 点合法、跨层仅 4 条
- **T012** [FN] 实现 `src/game/engine.js`：
  - `createGame(opts)` 初始状态
  - `phaseOf(playerState)` 派生阶段
  - `legalMoves(state)` 依当前状态返回走法（含 pendingCapture 时的吃子候选）
  - `applyMove(state, move)` 纯函数返回新 state + events
  - `undo(state)` 回滚
  - 成龙检测、吃子约束（不能吃成龙中的子，除非对方全成龙）
  - 夹子规则（子数 ≤ 2 时检测）
  - 胜负判定（剩 < 2 子 或 无合法走）
- **T013** [FN] `tests/engine.test.js`：
  - 初始状态正确（9/9，turn=white）
  - 落子阶段：轮流、占用、计数
  - 落子形成成龙 → pendingCapture → 合法吃子
  - 成龙后不能吃对方成龙中的子（除非全在龙中）
  - 移子阶段仅能移到邻接空点
  - 飞子阶段可飞到任意空点
  - 夹子：剩 2 子时被夹 → 被吃；剩 1 子被夹 → 被吃 → 游戏结束
  - 胜负：对方剩 1 子 → winner；无合法走 → 判负
  - undo 回滚一步正确
- **T014** [FN] 跑 `npm test`，所有引擎测试 PASS

## Phase 3: User Story 1 — 本地双人对战 (P1) 🎯 MVP

- **T020** [US1] 实现 `src/stores/game.js`：
  - `reactive()` 包装 `state`, `selected`, `targets`, `lastEvents`, `pendingCapture`
  - `newGame(opts)`, `undoLast()`, `click(pointId)` 统一入口
- **T021** [US1] 实现 `src/components/Board.vue`：
  - SVG 画三层正方形 + 4 条跨层轴 + 24 点
  - 响应 click，高亮选中/候选
  - 根据 store 渲染黑白子
- **T022** [US1] 实现 `src/components/GameInfo.vue`：双方剩余/已下子数、当前玩家、阶段、操作提示
- **T023** [US1] 实现 `src/components/GameMenu.vue`：开局界面（模式选择、先手色、难度）
- **T024** [US1] 实现 `src/App.vue`：菜单↔游戏切换、重开、悔棋按钮
- **T025** [US1] 实现 `src/styles/main.css`：棋盘、棋子、信息面板、按钮样式
- **T026** [US1] 在 `src/main.js` 挂载，在 `index.html` 设 title
- **T027** [US1] 手动端到端验证：本地双人玩一局到结束

**✅ Checkpoint**：P1 完成后，项目已"可玩"。

## Phase 4: User Story 2 — 人机对战 (P2)

- **T030** [US2] 实现 `src/game/ai.js` 骨架：`chooseMove(state, difficulty)`
- **T031** [US2] AI "简单" 档：随机合法走
- **T032** [US2] 在 store 中接入 AI：玩家落子后若轮到 AI，setTimeout 300ms 后触发 AI 走子（含 capture 流）
- **T033** [US2] 菜单里"对战模式"选人机 + 选择己方颜色
- **T034** [US2] 手动验证：能与简单 AI 下完一局

**✅ Checkpoint**：P2 完成后，单人也能玩。

## Phase 5: User Story 3 — 三档 AI 难度 (P3)

- **T040** [US3] AI "中等" 档：启发式评分（+100 自己成龙 / +80 阻止对方成龙 / +10 吃非龙子 / +5 中枢点）
- **T041** [US3] AI "困难" 档：minimax + α-β 剪枝，含迭代加深与 1.2s 软上限；评估函数含材料差、成龙数差、可动性差
- **T042** [US3] 难度切换的 UI 展示与提示（思考中）
- **T043** [US3] 验证三档难度差异（同开局各 5 局）

**✅ Checkpoint**：P3 完成后，游戏完整。

## Phase 6: Polish

- **T050** [PO] 实现 `src/effects/threeFx.js`：成龙粒子光效（懒加载，按需创建 renderer）
- **T051** [PO] Board.vue 在成龙事件时触发特效；吃子时子淡出动画（CSS 即可）
- **T052** [PO] 加载态、胜负弹窗、"再来一局"动效
- **T053** [PO] 响应式布局：窄屏自适应（棋盘 + 信息面板上下排列）
- **T054** [PO] `README.md`：规则简介、启动方式、Node 版本要求
- **T055** [PO] 最终手动全链路验证：三档 AI × 本地双人 × 悔棋 × 重开 × 特效
- **T056** [PO] 构建 `npm run build` 检查 bundle 大小 < 500KB gzip

---

## Parallel Opportunities

- T003 / T004 可并行
- T021 / T022 / T023 可并行（不同组件文件）
- T040 / T041 可并行（不同难度函数）

## Dependency Graph

```
Setup (T001-T004)
   ↓
Foundational (T010-T014)   ← 强阻塞所有 US
   ↓
US1 (T020-T027)  ──────────→ MVP 可交付
   ↓
US2 (T030-T034)
   ↓
US3 (T040-T043)
   ↓
Polish (T050-T056)
```

## Done 标准

- 所有引擎测试 PASS
- MVP 能跑完一整局（三种模式任一）
- 无 console error
- `npm run build` 成功且 bundle < 500KB gzip
- README 写清启动方式
