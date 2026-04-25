# 龙旗 (Longqi)

纯前端 web 龙旗棋（Nine Men's Morris 中文变体），本地双人或人机对战（三档 AI 难度）。

技术栈：**Vue 3 · Vite · three.js** · 无服务端 · 无账号

## 快速启动

### 环境要求
- Node.js **≥ 20**（Vite 8 要求）
- npm（随 Node 安装）

> **本机特别注意**：本机默认 Node 是 14，跑不动。切到 22：
> ```bash
> sudo n 22.13.1              # 切全局
> # 或临时：
> export PATH="/usr/local/n/versions/node/22.13.1/bin:$PATH"
> ```

### 安装与运行

```bash
npm install          # 装依赖（首次）
npm run dev          # 启动开发服务器，浏览器打开 http://localhost:5173
npm test             # 跑单元测试
npm run build        # 生产构建，产物在 dist/
npm run preview      # 预览生产构建
```

## 规则

1. 棋盘由 **三个嵌套正方形** 组成，每层 8 个交点，外中内共 24 点。四条十字轴把三层的"边中点"串起来，四条角点斜轴把三层的"角点"串起来。
2. 双方各执 **9 子**（白先手）。
3. **第一阶段：落子** — 轮流往空点上放 1 子，直至各下完 9 子。若某点在本阶段被吃掉，该点在落子阶段结束前**两方都不能再下**。
4. **第二阶段：移子** — 把自己的 1 子移到相邻空点（含斜向邻接）。
5. **第三阶段：飞子** — 当本方剩子 **≤ 3** 时，可把自己的子飞到任意空点。
6. **成龙** — 任意 3 子沿一条**成龙线**（每层 4 条横竖 + 4 条跨层十字轴，共 **16 条**；**斜线不成龙**）连成直线即为成龙，可吃掉对方 1 子。
7. **吃子限制** — 不能吃对方正处于"成龙"中的子，除非对方全部在龙中。
8. **二子夹杀** — 一方剩 2 子时，若沿成龙线刚好形成「己-敌-己」结构，中间敌子被吃。
9. **一子挑杀** — 一方剩 1 子时，将该子移到两颗敌子的成龙线中点位置，两端敌子同时被吃。
10. **胜负** — 一方剩子为 0 或无合法走，判负。

## 项目结构

```
lq/
├── index.html
├── package.json
├── vite.config.js
├── specs/001-longqi-game/           # spec-kit 产物
│   ├── spec.md                      # 规格（含 23 条 FR + 3 个用户故事）
│   ├── plan.md                      # 技术方案
│   ├── data-model.md                # 数据模型
│   └── tasks.md                     # 任务拆解
├── .specify/memory/constitution.md  # 项目宪法
├── src/
│   ├── game/                        # 纯 JS 引擎（可独立单测）
│   │   ├── board.js                 # 24 点、邻接、16 条成龙线
│   │   ├── engine.js                # 状态机 + 走法 + 成龙/吃子/夹子/胜负
│   │   └── ai.js                    # 三档 AI（随机 / 启发式 / minimax+α-β）
│   ├── components/
│   │   ├── Board.vue                # SVG 棋盘 + 交互
│   │   ├── GameInfo.vue             # 侧栏信息面板
│   │   └── GameMenu.vue             # 开局菜单
│   ├── stores/game.js               # reactive store
│   ├── effects/threeFx.js           # three.js 粒子特效
│   ├── App.vue                      # 根组件
│   ├── main.js
│   └── style.css
└── tests/
    ├── board.test.js                # 棋盘几何 13 测
    ├── engine.test.js               # 引擎 14 测
    ├── ai.test.js                   # AI 烟测 4 测
    ├── integration.test.js          # 端到端对局 3 测
    └── scenarios.test.js            # 规则场景 3 测（共 41 测）
```

## 架构原则

详见 `.specify/memory/constitution.md`：

1. **规则即真理** — 所有实现忠实于 spec.md
2. **引擎与表现分离** — `src/game/` 是纯 JS，不依赖 Vue/three
3. **小而美** — MVP 聚焦本地双人 + 人机三档 + 基本菜单
4. **核心规则必须有测试** — 规则函数覆盖关键路径
5. **纯前端** — 无后端、无数据库

## 开发

- 修改引擎前先跑 `npm test`
- 引擎改动必须配套测试
- UI 改动靠本地手动验证

## License

MIT
