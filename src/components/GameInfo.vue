<script setup>
import { computed } from 'vue';
import {
  gameStore,
  whiteCount,
  blackCount,
  whiteUnplaced,
  blackUnplaced,
  currentPhase,
} from '../stores/game.js';
import { detectMillThreats } from '../game/engine.js';

const phaseName = computed(() => {
  const map = { placing: '落子', moving: '移子', flying: '飞子', out: '出局' };
  return map[currentPhase.value] || '-';
});

const turnLabel = computed(() => (gameStore.state.turn === 'white' ? '白方' : '黑方'));

// feature 003：开龙威胁提示
const whiteThreatCount = computed(() =>
  gameStore.state.pendingCapture ? 0 : detectMillThreats(gameStore.state, 'white').length
);
const blackThreatCount = computed(() =>
  gameStore.state.pendingCapture ? 0 : detectMillThreats(gameStore.state, 'black').length
);
</script>

<template>
  <aside class="info-panel">
    <div class="player-box" :class="{ active: gameStore.state.turn === 'white' }">
      <div class="badge white" />
      <div class="meta">
        <div class="title">白方</div>
        <div class="nums">
          场上 <b>{{ whiteCount }}</b> · 未落 <b>{{ whiteUnplaced }}</b>
        </div>
      </div>
    </div>

    <div class="player-box" :class="{ active: gameStore.state.turn === 'black' }">
      <div class="badge black" />
      <div class="meta">
        <div class="title">黑方</div>
        <div class="nums">
          场上 <b>{{ blackCount }}</b> · 未落 <b>{{ blackUnplaced }}</b>
        </div>
      </div>
    </div>

    <div class="status">
      <div class="msg">{{ gameStore.message }}</div>
      <div class="sub">当前：{{ turnLabel }} · {{ phaseName }}</div>
      <div v-if="gameStore.aiThinking" class="thinking">电脑思考中…</div>
    </div>

    <div v-if="whiteThreatCount > 0 || blackThreatCount > 0" class="threat-alerts">
      <div v-if="whiteThreatCount > 0" class="threat-alert white">
        ⚠️ 白方开龙 <small>（{{ whiteThreatCount }} 条威胁线）</small>
      </div>
      <div v-if="blackThreatCount > 0" class="threat-alert black">
        ⚠️ 黑方开龙 <small>（{{ blackThreatCount }} 条威胁线）</small>
      </div>
    </div>

    <div v-if="gameStore.state.vsAI" class="mode-tag">
      人机 · {{ { easy: '简单', medium: '中等', hard: '困难' }[gameStore.state.difficulty] }}
      <br />
      你执 {{ gameStore.state.aiSide === 'white' ? '黑' : '白' }}
    </div>
    <div v-else class="mode-tag">本地双人</div>
  </aside>
</template>

<style scoped>
.info-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
  min-width: 220px;
}
.player-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  background: #f6f6f6;
  border-radius: 8px;
  border: 2px solid transparent;
  transition: all 0.2s;
}
.player-box.active {
  background: #fff7e0;
  border-color: #d4a434;
  box-shadow: 0 0 0 3px rgba(212, 164, 52, 0.15);
}
.badge {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid #333;
  flex-shrink: 0;
}
.badge.white { background: #fafafa; }
.badge.black { background: #202020; }
.meta .title {
  font-weight: 600;
  font-size: 14px;
}
.meta .nums {
  font-size: 12px;
  color: #666;
  margin-top: 2px;
}
.meta b { color: #333; font-size: 14px; }
.status {
  padding: 12px;
  background: #f0f4f8;
  border-radius: 8px;
  text-align: center;
}
.msg {
  font-weight: 600;
  color: #333;
}
.sub {
  font-size: 12px;
  color: #888;
  margin-top: 6px;
}
.thinking {
  margin-top: 8px;
  color: #e67e22;
  font-size: 12px;
  animation: blink 1.2s ease-in-out infinite;
}
.threat-alerts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.threat-alert {
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  text-align: center;
  animation: threat-blink 1.4s ease-in-out infinite alternate;
}
.threat-alert.white {
  background: #fff2e0;
  color: #c66600;
  border: 1.5px solid #e67e22;
}
.threat-alert.black {
  background: #ffeaea;
  color: #a02020;
  border: 1.5px solid #c0392b;
}
.threat-alert small {
  font-weight: 400;
  opacity: 0.8;
  margin-left: 4px;
}
@keyframes threat-blink {
  0%   { transform: scale(1); }
  100% { transform: scale(1.03); }
}
.mode-tag {
  font-size: 11px;
  color: #999;
  text-align: center;
  padding-top: 6px;
  border-top: 1px dashed #eee;
  line-height: 1.5;
}
@keyframes blink {
  50% { opacity: 0.4; }
}
</style>
