# Implementation Plan: 龙旗 (Longqi)

**Branch**: `001-longqi-game` | **Date**: 2026-04-24 | **Spec**: `./spec.md`

## Summary

用 Vue 3 + Vite + three.js 构建纯前端龙旗游戏。核心是一个与 UI 解耦的规则引擎（纯 JS），Vue 负责棋盘渲染与交互，three.js 只做成龙/吃子的小范围特效。支持本地双人与人机对战（三档难度）。

## Technical Context

**Language/Version**: JavaScript (ES2022), Node 20+ for tooling
**Primary Dependencies**: Vue 3.5, Vite 8, three.js 0.184
**Storage**: 浏览器内存，可选 localStorage 存偏好（难度、先手色）
**Testing**: vitest（仅覆盖 `src/game/` 引擎）
**Target Platform**: 现代桌面浏览器（Chromium / Firefox / Safari 最新两个大版本）
**Project Type**: 单页前端应用
**Performance Goals**: 交互 60fps；hard AI 单步 < 1.5s；首屏 < 2s (localhost)
**Constraints**: 无后端；bundle < 500KB gzip；代码总量 < 3500 行
**Scale/Scope**: 1 局游戏、24 点棋盘、单用户

## Constitution Check

- ✅ **规则即真理**：所有规则来自 spec.md，引擎按规则实现。
- ✅ **引擎与表现分离**：`src/game/` 纯 JS，不导入 Vue / three。
- ✅ **小而美**：P1+P2+P3 即 MVP，不做联机/PWA/皮肤。
- ✅ **核心规则必须有测试**：`tests/engine.test.js` 覆盖关键函数。
- ✅ **纯前端**：无服务端依赖。

**Gate**: PASS。

## Project Structure

### Documentation (this feature)

```
specs/001-longqi-game/
├── spec.md          # ← 已创建
├── plan.md          # ← 当前文件
├── data-model.md    # ← 同批创建
└── tasks.md         # ← 下一步
```

### Source Code

```
lq/
├── index.html
├── package.json
├── vite.config.js
├── vitest.config.js              # 新增，vitest 专用配置
├── src/
│   ├── main.js                   # Vue 入口
│   ├── App.vue                   # 根组件：菜单 / 游戏界面切换
│   ├── game/                     # ==== 纯引擎，无 Vue/three 依赖 ====
│   │   ├── board.js              # 24 点坐标、邻接表、16 条成龙线
│   │   ├── engine.js             # 状态机 + 走法 + 胜负
│   │   └── ai.js                 # 三档 AI
│   ├── stores/
│   │   └── game.js               # reactive() store，包装 engine
│   ├── components/
│   │   ├── Board.vue             # SVG 棋盘 + 交互
│   │   ├── GameInfo.vue          # 右侧信息面板
│   │   └── GameMenu.vue          # 开局菜单
│   ├── effects/
│   │   └── threeFx.js            # three.js 成龙光效
│   └── styles/
│       └── main.css
├── tests/
│   └── engine.test.js            # 引擎单元测试
└── public/
    └── favicon.svg
```

## Phase 0: Research

**棋盘几何（已确定，无需研究）**：
- 24 个点：三层正方形，每层 8 点。
- 索引规则：外层 0-7，中层 8-15，内层 16-23。每层顺时针从"上中"开始 → `TM, TR, RM, BR, BM, BL, LM, TL`（或从左上开始，选一种并固定）。
- 4 条跨层连线：上中轴 1-9-17、右中轴 3-11-19、下中轴 5-13-21、左中轴 7-15-23。
- 16 条成龙线：
  - 每层 4 条"边中三连线"（上边 / 右边 / 下边 / 左边）：外 4、中 4、内 4 = 12 条。
  - 4 条跨层：上 / 右 / 下 / 左。
  - 共 16。
- 无对角线（龙旗不允许斜线）。spec 里 "斜线也可" 的说法按"十字轴线"理解（即跨层的四条连线），**不**含正方形对角。

**AI 研究**：
- Easy：`moves[Math.floor(random * moves.length)]`。
- Medium：规则评分：`+100` 自己成龙、`+80` 阻止对方成龙、`+10` 吃非成龙子、`+5` 占领高连通度点（12 号等中枢）、`+1` 其他合法走。
- Hard：Minimax + α-β，深度：落子阶段 3，移子阶段 4，飞子阶段 5。评估函数 = `材料差*100 + 成龙数差*80 + 可动性差*3`。使用迭代加深，每次检查 `Date.now()` 控制 1.2s 硬上限。

**three.js 特效方案**：
- 在 `Board.vue` 上叠加一个 absolute-positioned `<canvas>` 覆盖棋盘 SVG。
- 仅在"成龙"瞬间启用一次：沿成龙线喷发粒子，800ms 后自动销毁。
- 默认 renderer 惰性初始化（首次成龙时才创建）；无成龙事件时 canvas 不渲染任何帧，节约性能。

## Phase 1: Design Artifacts

### 1.1 data-model.md

见 `./data-model.md`（同批创建）。

### 1.2 Contract（模块接口）

**game/board.js**：
```js
export const POINTS       // Array<{id, x, y, adjacents: number[]}>, length 24
export const MILL_LINES   // Array<[number, number, number]>, length 16
export function getAdjacents(pointId) : number[]
export function getMillsContaining(pointId) : number[][]  // 过该点的所有龙线
```

**game/engine.js**：
```js
export function createGame({ vsAI, aiSide, difficulty }) : GameState
export function legalMoves(state) : Move[]
export function applyMove(state, move) : { state, events }
  // events: [{type:'mill', line:number[]}, {type:'capture', pointId}, {type:'win', winner}, ...]
export function undo(state) : GameState
export function getPhase(state, side) : 'placing'|'moving'|'flying'|'out'
export function checkSqueeze(state, side) : number[]  // 返回被夹子可吃的 point ids
export function winner(state) : 'white'|'black'|null
```

**game/ai.js**：
```js
export function chooseMove(state, difficulty) : Move
```

**stores/game.js**：
```js
export const gameStore = reactive({ state, selected, pendingCapture, lastEvents, ... })
export function newGame(opts)
export function click(pointId)    // 统一入口：落子 / 选子 / 目标点 / 吃子
export function undoLast()
```

### 1.3 quickstart.md

见 `./quickstart.md`（同批创建）。

## Phase 2: Tasks

见 `./tasks.md`（由 tasks 步骤生成）。

## 开发顺序（风险优先）

1. **引擎 + 测试**（最高风险：规则错会让整个项目白干）
2. **UI 骨架** + store 连接（验证"能下一盘")
3. **AI 三档**
4. **three.js 特效**（纯锦上添花）
5. **菜单 / 悔棋 / 重开**
6. **端到端手动验证**
