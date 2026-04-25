<script setup>
import { ref } from 'vue';
import { newGame } from '../stores/game.js';

const mode = ref('local'); // 'local' | 'ai'
const side = ref('white'); // 玩家执的颜色（仅 ai 模式）
const difficulty = ref('medium');

function start() {
  if (mode.value === 'local') {
    newGame({ vsAI: false });
  } else {
    const aiSide = side.value === 'white' ? 'black' : 'white';
    newGame({ vsAI: true, aiSide, difficulty: difficulty.value });
  }
}
</script>

<template>
  <div class="menu-overlay">
    <div class="menu">
      <h1>龙旗 <small>Longqi</small></h1>
      <p class="intro">
        经典三层棋盘战棋。先在 24 个交点上下完 9 子，再移动、飞子，三子成龙即可吃对方一子。
      </p>

      <div class="section">
        <div class="label">对战模式</div>
        <div class="choices">
          <label class="choice" :class="{ active: mode === 'local' }">
            <input type="radio" v-model="mode" value="local" /> 本地双人
          </label>
          <label class="choice" :class="{ active: mode === 'ai' }">
            <input type="radio" v-model="mode" value="ai" /> 人机对战
          </label>
        </div>
      </div>

      <div v-if="mode === 'ai'" class="section">
        <div class="label">你执</div>
        <div class="choices">
          <label class="choice" :class="{ active: side === 'white' }">
            <input type="radio" v-model="side" value="white" />
            <span class="piece-dot white" /> 白方 (先手)
          </label>
          <label class="choice" :class="{ active: side === 'black' }">
            <input type="radio" v-model="side" value="black" />
            <span class="piece-dot black" /> 黑方 (后手)
          </label>
        </div>

        <div class="label" style="margin-top: 16px;">AI 难度</div>
        <div class="choices">
          <label class="choice" :class="{ active: difficulty === 'easy' }">
            <input type="radio" v-model="difficulty" value="easy" /> 简单
          </label>
          <label class="choice" :class="{ active: difficulty === 'medium' }">
            <input type="radio" v-model="difficulty" value="medium" /> 中等
          </label>
          <label class="choice" :class="{ active: difficulty === 'hard' }">
            <input type="radio" v-model="difficulty" value="hard" /> 困难
          </label>
        </div>
      </div>

      <button class="start-btn" @click="start">开始对局</button>

      <details class="rules">
        <summary>查看完整规则</summary>
        <ol>
          <li>棋盘由三个正方形嵌套组成，共 24 个落子点。相邻点可沿边走，也可沿跨层的"十字轴"与"角点斜线"走。</li>
          <li>双方各执 9 子，白先下。</li>
          <li><b>落子阶段</b>：轮流下子到空点，直至各下完 9 子。本阶段内被吃过的点，两方都不能再下，直到落子阶段结束。</li>
          <li><b>移子阶段</b>：每次把自己的 1 子移到相邻空点（含斜向邻接）。</li>
          <li><b>飞子阶段</b>：当本方剩子 ≤ 3 时，可把自己的子飞到任意空点。</li>
          <li>任意 3 子沿一条<b>成龙线</b>（每层 4 条横竖边 + 4 条跨层十字轴，共 16 条；斜线不成龙）连成直线即为「成龙」，可吃对方一子。</li>
          <li>成龙时不能吃对方成龙中的子（除非对方全部成龙）。</li>
          <li><b>二子夹杀</b>：剩 2 子时，若沿成龙线形成「己-敌-己」，中间敌子被吃。</li>
          <li><b>一子挑杀</b>：剩 1 子时，飞到两敌子成龙线中点，两端敌子同时被吃。</li>
          <li>一方剩子为 0 或无合法走，判负。</li>
        </ol>
      </details>
    </div>
  </div>
</template>

<style scoped>
.menu-overlay {
  position: fixed;
  inset: 0;
  background: linear-gradient(135deg, #3a2810 0%, #1a1208 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.menu {
  background: #fdfaf3;
  border-radius: 16px;
  padding: 32px 36px;
  max-width: 440px;
  width: 100%;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
  max-height: 90vh;
  overflow-y: auto;
}
h1 {
  font-size: 32px;
  margin: 0 0 4px;
  color: #5a3a1a;
}
h1 small {
  font-size: 14px;
  color: #aa8040;
  font-weight: 400;
  margin-left: 8px;
  letter-spacing: 2px;
}
.intro {
  color: #666;
  font-size: 14px;
  line-height: 1.6;
  margin: 0 0 24px;
}
.section {
  margin-bottom: 20px;
}
.label {
  font-size: 12px;
  color: #888;
  margin-bottom: 8px;
  letter-spacing: 1px;
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.choice {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border: 2px solid #e5dcc6;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  background: #fff;
  transition: all 0.15s;
}
.choice:hover { border-color: #c9b98a; }
.choice.active {
  background: #d4a434;
  color: #fff;
  border-color: #d4a434;
}
.choice input { display: none; }
.piece-dot {
  display: inline-block;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  border: 1.5px solid #333;
}
.piece-dot.white { background: #fafafa; }
.piece-dot.black { background: #202020; }

.start-btn {
  width: 100%;
  padding: 14px;
  font-size: 16px;
  font-weight: 600;
  background: #5a3a1a;
  color: #fff;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  margin-top: 8px;
  transition: all 0.15s;
  letter-spacing: 2px;
}
.start-btn:hover {
  background: #3a2810;
  transform: translateY(-1px);
}
.rules {
  margin-top: 20px;
  font-size: 13px;
  color: #555;
}
.rules summary {
  cursor: pointer;
  color: #aa8040;
  padding: 6px 0;
}
.rules ol {
  padding-left: 20px;
  line-height: 1.8;
}
</style>
