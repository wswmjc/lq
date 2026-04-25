# Plan: 规则细化与勘误

**Branch**: `002-rules-refinement` | **Date**: 2026-04-25 | **Spec**: `./spec.md`

## Summary

在 001 基础上做增量修正。不动架构，不动 UI 总体结构；仅改 `board.js` 邻接、`engine.js` 状态转移与吃子逻辑，新增 `forbiddenPoints`。UI 侧补上斜线绘制和禁下点标记。

## 实施顺序

1. **先测试后实现** — 对每条新规则先写测试（或改旧测试），再动 engine
2. 规则 1（斜线邻接）→ 规则 2（flying 边界）→ 规则 3（禁下点）→ 规则 4/5（二子/一子吃）
3. 移除 001 中的 squeeze 错误逻辑
4. UI 同步
5. 全量回归

## 风险点

- **规则 3** 的边界：如果被禁下点过多导致玩家落子阶段无法完成 9 子，按 spec 边界约定（双方都无合法落点则跳入移子阶段）
- **规则 4/5** 与成龙同时发生：优先成龙（进 pendingCapture）
- 旧测试中依赖 `onBoard == 2 → flying` 的地方已经对，但依赖 `onBoard == 3 → moving` 的要改成 flying

## 受影响文件

```
src/game/board.js        # +8 条邻接
src/game/engine.js       # phaseOf、applyMove、legalMoves、createGame、undo
src/components/Board.vue # 画 4 条斜线、禁下点标记
specs/002-rules-refinement/
tests/engine.test.js     # 修正 + 新增
tests/scenarios.test.js  # 新增
tests/board.test.js      # 邻接断言更新
```
