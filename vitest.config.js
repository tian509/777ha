// 第 12 组 · 验收测试运行配置（只影响测试，不改原版 vite.config.js）
// 原版只有一个 data/shijuan.db，多个测试文件必须串行：每个文件先 reset 种子库再起原版进程。
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 40000,
    // 只跑本轮围绕原版的验收测试（旧裁剪版材料已全部删除）
    exclude: ['**/node_modules/**', '**/dist/**'],
  },
})
