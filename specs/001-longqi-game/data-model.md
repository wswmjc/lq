# Data Model: 龙旗

## 棋盘常量

### POINTS (24 个落子点)

索引约定：
- `0-7`：外层正方形 8 点
- `8-15`：中层正方形 8 点
- `16-23`：内层正方形 8 点

每层的 8 个点，**从"左上角"开始顺时针**：
```
  0 -- 1 -- 2          外层  (L=0..7)
  |         |
  7         3
  |         |
  6 -- 5 -- 4
```
中层、内层同样的 8 点布局，分别 `8..15` / `16..23`。

坐标（以棋盘中心 (0, 0) 为原点，SVG 中再做缩放平移）：

| id | ring | pos | x   | y   |
|----|------|-----|-----|-----|
| 0  | 0    | TL  | -3  | -3  |
| 1  | 0    | TM  |  0  | -3  |
| 2  | 0    | TR  |  3  | -3  |
| 3  | 0    | RM  |  3  |  0  |
| 4  | 0    | BR  |  3  |  3  |
| 5  | 0    | BM  |  0  |  3  |
| 6  | 0    | BL  | -3  |  3  |
| 7  | 0    | LM  | -3  |  0  |
| 8  | 1    | TL  | -2  | -2  |
| 9  | 1    | TM  |  0  | -2  |
| 10 | 1    | TR  |  2  | -2  |
| 11 | 1    | RM  |  2  |  0  |
| 12 | 1    | BR  |  2  |  2  |
| 13 | 1    | BM  |  0  |  2  |
| 14 | 1    | BL  | -2  |  2  |
| 15 | 1    | LM  | -2  |  0  |
| 16 | 2    | TL  | -1  | -1  |
| 17 | 2    | TM  |  0  | -1  |
| 18 | 2    | TR  |  1  | -1  |
| 19 | 2    | RM  |  1  |  0  |
| 20 | 2    | BR  |  1  |  1  |
| 21 | 2    | BM  |  0  |  1  |
| 22 | 2    | BL  | -1  |  1  |
| 23 | 2    | LM  | -1  |  0  |

### 邻接表 ADJACENCY

**同一层内**，相邻两点相连（每层 8 点围成方框，8 条边）：
```
外层: 0-1, 1-2, 2-3, 3-4, 4-5, 5-6, 6-7, 7-0
中层: 8-9, 9-10, 10-11, 11-12, 12-13, 13-14, 14-15, 15-8
内层: 16-17, 17-18, 18-19, 19-20, 20-21, 21-22, 22-23, 23-16
```

**跨层**（4 条十字轴，仅在"边中"连接）：
```
上中轴: 1 - 9  - 17
右中轴: 3 - 11 - 19
下中轴: 5 - 13 - 21
左中轴: 7 - 15 - 23
```
注意：**角点**（TL/TR/BL/BR）不跨层相连；跨层仅限"边中"四点。

### MILL_LINES (16 条成龙线)

每层 4 条（沿每条边的 3 个连续点）：
```
外层: [0,1,2], [2,3,4], [4,5,6], [6,7,0]
中层: [8,9,10], [10,11,12], [12,13,14], [14,15,8]
内层: [16,17,18], [18,19,20], [20,21,22], [22,23,16]
```

跨层 4 条：
```
上: [1, 9, 17]
右: [3, 11, 19]
下: [5, 13, 21]
左: [7, 15, 23]
```

**注意角点成龙**：`[0,1,2]` 是一条龙（包含角点 0、角点 2 和边中 1）。这符合九子棋/龙旗的标准规则。

## 运行时实体

### Piece / Board 占用

不单独建 Piece 对象，用长度 24 的 `Int8Array` 表示占用：
```
0 = 空, 1 = 白, 2 = 黑
```

### PlayerState

```js
{
  color: 'white' | 'black',
  unplaced: number,      // 落子阶段剩余可下的子数 (9 → 0)
  onBoard: number,       // 场上子数
  // phase 动态推导，不存储：
  //   onBoard + unplaced 表示总子数
  //   unplaced > 0 → placing
  //   onBoard < 3     → out (败)
  //   onBoard == 3 && unplaced==0 → flying? 需 < 3 才 flying, 按 spec 第6条 "小于3"
  //   否则 moving
}
```

**修正**：按 spec 第 6 条，"剩子小于 3" 时才进入飞子。所以规则是：
- `unplaced > 0` → `placing`
- `unplaced == 0 && onBoard >= 3` → `moving`
- `unplaced == 0 && onBoard == 2` → `flying`（剩 2 时仍可行动，尝试逃脱夹杀）
- `unplaced == 0 && onBoard < 2` → `out`（败）

### GameState

```js
{
  board: Int8Array(24),              // 占用
  turn: 'white' | 'black',           // 当前行动方
  players: { white: PlayerState, black: PlayerState },
  pendingCapture: boolean,           // 刚成龙，等待当前玩家选吃子
  lastMill: number[][] | null,       // 最近成的龙（用于特效）
  history: Move[],                   // 悔棋栈
  moveCount: number,                 // 总步数
  vsAI: boolean,
  aiSide: 'white' | 'black' | null,
  difficulty: 'easy' | 'medium' | 'hard',
  winner: 'white' | 'black' | null,
  // "无子可动"的提前终止
  terminalReason: 'captured' | 'immobilized' | 'squeezed' | null,
}
```

### Move

```js
// 落子
{ type: 'place', to: number }

// 移动（含邻移与飞）
{ type: 'move', from: number, to: number }

// 成龙后的吃子（作为独立 Move 存入 history）
{ type: 'capture', target: number }
```

悔棋时按顺序出栈，回滚 board / players / turn / pendingCapture / winner。

### Events（applyMove 返回）

```js
{
  type: 'mill',     line: [a,b,c],   // 成龙
  type: 'capture',  pointId: n,      // 吃子
  type: 'squeeze',  pointIds: [n],   // 夹子触发的被动吃子
  type: 'phaseChange', side, phase,  // 阶段切换
  type: 'win',      winner: 'white'|'black'
}
```

UI / 特效订阅 events 做渲染与动画。

## 派生函数（纯）

- `phaseOf(player)`：依据上面规则返回阶段
- `legalMoves(state, side?)`：若 `pendingCapture`，返回 capture 型走法；否则按阶段返回 place/move/fly
- `isMill(board, side, line)`：该线三点全是 side
- `millsOnPoint(board, side, pointId)`：该点所在的成龙线
- `inAnyMill(board, side, pointId)`：pointId 是否在任意成龙线中
- `isSqueezed(board, side, pointId)`：该点是否被两端夹住（仅当 player onBoard ∈ {1,2})
- `winnerOf(state)`：胜负判定

## 悔棋策略

- 每次 `applyMove` 向 `history` 推入一个 Move；吃子也是独立 Move。
- `undo()` 每次弹一个 Move 回滚。
- UI 的"悔棋"按钮在人机模式会连弹两次（若最后一步是 AI）。
- 人人模式只弹一次。
