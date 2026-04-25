# 龙旗 (Longqi) Constitution

## Core Principles

### I. 规则即真理 (Rules as Source of Truth)
龙旗的棋规是本项目的唯一真理。所有实现必须忠实于 `specs/001-longqi-game/spec.md` 中定义的规则。任何 UI、AI、动画都不得篡改规则表现。规则若有歧义，先修 spec 再改代码，不得反向。

### II. 引擎与表现分离 (Engine/Presentation Separation)
游戏引擎（棋盘、走法、胜负）必须是纯 JavaScript 模块，不依赖 Vue、three.js、DOM 或任何渲染层。Vue 组件只负责展示与交互，three.js 只负责点缀特效。原则：
- `src/game/` 只写纯函数与纯状态
- 引擎可在 Node 中单独跑单元测试
- 换 UI 框架不需改引擎

### III. 小而美 (Small & Polished)
MVP 范围：本地双人 + 人机三档 + 核心规则正确 + 基本菜单（重开/悔棋）+ 成龙特效。不做：联机、账号、PWA、复杂设置、多皮肤。宁可砍功能也不半成品。

### IV. 核心规则必须有测试 (Tested Core)
引擎的规则函数（成龙检测、走法合法性、吃子、夹子、胜负）必须有 vitest 单元测试。UI 组件可以不测。AI 可以不测。但规则函数错一个都不能发。

### V. 纯前端 (Frontend-Only)
无服务端、无数据库、无第三方 API。全部状态在内存中，可选用 localStorage 存少量偏好。任何"为未来联机预留"的抽象都不要加。

## 技术约束

**技术栈**（固化，不得变更）：
- Vue 3 (组合式 API)
- Vite 8
- three.js（仅用于成龙/吃子特效）
- vitest（单元测试）
- 不用 Pinia / Vuex —— 用 `reactive()` 的小型 store 足够
- 不用 TypeScript —— 保持简单
- 不用 CSS 框架 —— 手写 CSS，控制在 500 行内

**性能目标**：
- 60fps 交互
- 首屏 JS bundle < 500KB (gzip)
- hard 难度 AI 决策 < 1.5s

**浏览器目标**：现代 Chromium / Firefox / Safari。不支持 IE 与旧移动浏览器。

## 开发工作流

**文件组织**：
```
src/
├── game/           # 纯引擎（零依赖于 Vue/three）
│   ├── board.js    # 棋盘几何、24点、邻接、成龙线
│   ├── engine.js   # 状态机、走法、胜负
│   └── ai.js       # 三档 AI
├── components/     # Vue 组件
├── stores/         # reactive store
├── effects/        # three.js 特效
├── App.vue
└── main.js
tests/
└── *.test.js       # vitest 测试
specs/              # spec-kit 产物
```

**测试门槛**：引擎相关改动必须先跑 `npm test` 通过。UI 改动靠手动验证。

**提交风格**：commit 时带作用域前缀（`engine:`、`ui:`、`ai:`、`spec:`、`chore:`）。

## Governance

本 constitution 是项目的顶层约束。遇到 spec 与 constitution 冲突，以 constitution 为准。遇到实现困难想绕过原则时：先改 constitution，再改代码，不得偷偷越界。

**Version**: 1.0.0
**Ratified**: 2026-04-24
**Last Amended**: 2026-04-24
