import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(__dirname, '..', 'data')
fs.mkdirSync(dataDir, { recursive: true })
const dbFile = path.join(dataDir, 'shijuan.db')

// 通过 SQL 清空全部表，而不是删除数据库文件：
// 这样在 Windows 下不会因文件被运行中的服务占用而失败，服务运行期间也可以直接重置。
if (fs.existsSync(dbFile)) {
  const db = new DatabaseSync(dbFile)
  db.exec('PRAGMA foreign_keys = OFF;')
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all()
  for (const t of tables) db.exec(`DROP TABLE IF EXISTS "${t.name}"`)
  try { db.exec('DELETE FROM sqlite_sequence') } catch { /* 表为空时 sqlite_sequence 可能不存在 */ }
  db.close()
}

console.log('已清空旧数据库，正在重新写入种子数据…')
await import(`./db.js?reset=${Date.now()}`)
console.log('数据库已重置完成。体验账号：buyer@shijuan.cn / seller@shijuan.cn，密码均为 123456')
process.exit(0)
