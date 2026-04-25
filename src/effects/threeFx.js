// three.js 特效：成龙粒子爆发
// 懒加载：首次触发时创建 renderer/scene，之后复用
// 棋盘上叠加一层 absolute canvas，非活跃时不渲染

import * as THREE from 'three';

let renderer = null;
let scene = null;
let camera = null;
let canvas = null;
let running = false;
let bursts = []; // 活跃的粒子束

const SIZE = 400; // 与 SVG viewBox 对齐

export function ensureMounted(container) {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.style.cssText = `
    position: absolute;
    left: 0; top: 0;
    width: 100%; height: 100%;
    pointer-events: none;
    z-index: 2;
  `;
  container.appendChild(canvas);

  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight, false);

  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(0, SIZE, 0, SIZE, -100, 100);
  camera.position.z = 10;
  camera.lookAt(0, 0, 0);

  const ro = new ResizeObserver(() => {
    renderer.setSize(container.clientWidth, container.clientHeight, false);
  });
  ro.observe(container);
}

// 在给定 SVG 坐标 (x,y) 处喷发粒子
export function burstAt(svgX, svgY, color = 0xffd54a) {
  if (!canvas) return;
  const group = createBurst(svgX, svgY, color);
  scene.add(group);
  bursts.push(group);
  if (!running) {
    running = true;
    tick();
  }
}

export function burstLine(line, pointsSvg, color = 0xffd54a) {
  // line: [a,b,c]，pointsSvg: { id: {cx,cy} }
  for (const id of line) {
    const p = pointsSvg[id];
    if (p) burstAt(p.cx, p.cy, color);
  }
}

function createBurst(x, y, color) {
  const N = 36;
  const positions = new Float32Array(N * 3);
  const velocities = [];
  for (let i = 0; i < N; i++) {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = 0;
    const ang = (Math.PI * 2 * i) / N + Math.random() * 0.3;
    const spd = 1.5 + Math.random() * 2.5;
    velocities.push(Math.cos(ang) * spd, Math.sin(ang) * spd, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size: 6,
    transparent: true,
    opacity: 1,
    sizeAttenuation: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.userData = { velocities, life: 1.0, mat, geo };
  return pts;
}

function tick() {
  if (bursts.length === 0) {
    running = false;
    // 清一次画面
    renderer && renderer.clear();
    return;
  }

  for (const b of bursts) {
    const pos = b.geometry.attributes.position.array;
    const vel = b.userData.velocities;
    b.userData.life -= 0.03;
    const life = b.userData.life;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i]     += vel[i]     * 0.9;
      pos[i + 1] += vel[i + 1] * 0.9;
    }
    b.geometry.attributes.position.needsUpdate = true;
    b.userData.mat.opacity = Math.max(0, life);
    b.userData.mat.size = 6 * (0.4 + life);
  }

  // 移除已消亡的
  bursts = bursts.filter((b) => {
    if (b.userData.life <= 0) {
      scene.remove(b);
      b.userData.geo.dispose();
      b.userData.mat.dispose();
      return false;
    }
    return true;
  });

  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
