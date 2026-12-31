import express from 'express'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { attachUser, ApiError } from './helpers.js'
import { UPLOAD_DIR, ROOT_DIR } from './db.js'
import { exec } from 'node:child_process'
import { HOTSPOT_HOST, PORT } from './network.js'
import authRouter from './routes/auth.js'
import booksRouter from './routes/books.js'
import tradeRouter from './routes/trade.js'
import chatRouter from './routes/chat.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const app = express()
const DIST_DIR = path.join(ROOT_DIR, 'dist')

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(express.json({ limit: '32mb' }))

// 静态上传文件
app.use('/uploads', express.static(UPLOAD_DIR, {
  fallthrough: true,
  index: false,
  setHeaders(res) {
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Cache-Control', 'public, max-age=604800')
  },
}))
app.use('/uploads', (_req, res) => res.status(404).json({ error: '图片不存在' }))

// API 统一鉴权上下文
app.use('/api', attachUser)
app.use('/api', authRouter)
app.use('/api', booksRouter)
app.use('/api', tradeRouter)
app.use('/api', chatRouter)
app.use('/api', (_req, res) => res.status(404).json({ error: '接口不存在' }))

// 生产环境前端静态资源
if (fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR, { index: false, maxAge: '1h' }))
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    res.set('Cache-Control', 'no-cache')
    res.sendFile(path.join(DIST_DIR, 'index.html'))
  })
} else {
  app.get('/', (_req, res) => {
    res.status(200).send('拾卷后端已启动。请先运行 npm run build 构建前端，或使用 npm run dev 启动开发服务器。')
  })
}

// 统一错误处理
app.use((err, req, res, _next) => {
  if (res.headersSent) return
  if (err instanceof ApiError) {
    return res.status(err.status).json({ error: err.message, code: err.code })
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: '上传内容过大，请压缩图片后重试' })
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: '请求内容格式不正确' })
  }
  console.error('[server error]', err)
  res.status(500).json({ error: '服务器开小差了，请稍后重试' })
})

function start(port, attempt = 0) {
  const srv = app.listen(port, HOTSPOT_HOST, () => {
    const url = `http://localhost:${port}`
    console.log(`拾卷二手书已启动：${url}（监听 ${HOTSPOT_HOST}:${port}）`)
    console.log('演示账号：buyer@shijuan.cn / seller@shijuan.cn，密码均为 123456')
    console.log('按 Ctrl+C 可随时停止服务。')
    if (process.env.SJ_OPEN === '1') {
      const cmd = process.platform === 'win32' ? `start "" "${url}"` : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`
      exec(cmd, () => {})
    }
  })
  srv.on('error', (err) => {
    if (err.code === 'EADDRINUSE' && attempt < 20) {
      console.log(`端口 ${port} 已被占用，自动改用 ${port + 1}…`)
      start(port + 1, attempt + 1)
    } else {
      console.error('启动失败：', err.message)
      process.exit(1)
    }
  })
}
start(PORT)
