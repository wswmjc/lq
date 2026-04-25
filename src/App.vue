<script setup>
import { computed } from 'vue';
import Board from './components/Board.vue';
import GameInfo from './components/GameInfo.vue';
import GameMenu from './components/GameMenu.vue';
import { gameStore, undoLast, returnToMenu, newGame } from './stores/game.js';

const showMenu = computed(() => !gameStore.started);
const canUndo = computed(() => gameStore.state.history.length > 0 && !gameStore.aiThinking);

function restart() {
  newGame({
    vsAI: gameStore.state.vsAI,
    aiSide: gameStore.state.aiSide,
    difficulty: gameStore.state.difficulty,
  });
}
</script>

<template>
  <div class="app">
    <GameMenu v-if="showMenu" />

    <main v-else class="game-layout">
      <header class="app-header">
        <h1>龙旗</h1>
        <div class="toolbar">
          <button @click="undoLast" :disabled="!canUndo">悔棋</button>
          <button @click="restart">再来一局</button>
          <button @click="returnToMenu">返回菜单</button>
        </div>
      </header>

      <div class="play-area">
        <Board />
        <GameInfo />
      </div>

      <transition name="fade">
        <div v-if="gameStore.state.winner" class="win-overlay" @click="restart">
          <div class="win-card">
            <div class="win-title">
              {{ gameStore.state.winner === 'white' ? '白方' : '黑方' }} 胜利
            </div>
            <div class="win-sub">
              {{ gameStore.state.terminalReason === 'immobilized' ? '对方无子可动' : '对方剩子不足' }}
            </div>
            <button class="again">再来一局</button>
          </div>
        </div>
      </transition>
    </main>
  </div>
</template>

<style>
* { box-sizing: border-box; }
body, html, #app {
  margin: 0;
  padding: 0;
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Noto Sans SC', sans-serif;
  background: #f0ead8;
  color: #2c2115;
}
.app {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}
.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  background: #fff;
  border-bottom: 1px solid #e5dcc6;
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);
}
.app-header h1 {
  margin: 0;
  color: #5a3a1a;
  font-size: 24px;
  letter-spacing: 4px;
}
.toolbar {
  display: flex;
  gap: 8px;
}
.toolbar button {
  padding: 8px 18px;
  border: 1.5px solid #c9b98a;
  background: #fff;
  color: #5a3a1a;
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.15s;
}
.toolbar button:hover:not(:disabled) {
  background: #d4a434;
  color: #fff;
  border-color: #d4a434;
}
.toolbar button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.play-area {
  flex: 1;
  display: flex;
  gap: 32px;
  padding: 32px;
  align-items: flex-start;
  justify-content: center;
  max-width: 1000px;
  width: 100%;
  margin: 0 auto;
}
@media (max-width: 720px) {
  .play-area {
    flex-direction: column;
    align-items: center;
    padding: 16px;
  }
  .app-header { padding: 12px 16px; }
}
.win-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  cursor: pointer;
}
.win-card {
  background: #fff;
  border-radius: 16px;
  padding: 40px 60px;
  text-align: center;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.4);
  animation: pop 0.35s ease-out;
}
.win-title {
  font-size: 36px;
  font-weight: 600;
  color: #5a3a1a;
  letter-spacing: 4px;
  margin-bottom: 8px;
}
.win-sub {
  color: #888;
  margin-bottom: 24px;
}
.again {
  padding: 12px 32px;
  background: #d4a434;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  cursor: pointer;
}
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
@keyframes pop {
  from { transform: scale(0.7); opacity: 0; }
  to   { transform: scale(1); opacity: 1; }
}
</style>
