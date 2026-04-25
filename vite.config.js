import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// 部署到 GitHub Pages 子路径：https://<user>.github.io/lq/
// 本地 dev 时用根路径 '/'，生产构建用 '/lq/'
export default defineConfig(({ command }) => ({
  plugins: [vue()],
  base: command === 'build' ? '/lq/' : '/',
}))
