// 导入学习内容：读取 content/seed/*.md（带 frontmatter），按 id 做 upsert
// 用法：node scripts/import-content.mjs
import pg from 'pg'
import dotenv from 'dotenv'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

const ROOT = join(__dirname, '..', '..')
const SEED_DIR = join(ROOT, 'content', 'seed')

const client = new pg.Client({
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'juan_learn',
  user: process.env.PGUSER || 'juanlearn',
  password: process.env.PGPASSWORD || '',
})

function parseFrontmatter(raw) {
  const text = raw.replace(/\r\n/g, '\n')
  if (!text.startsWith('---')) throw new Error('缺少 frontmatter')
  const end = text.indexOf('\n---', 3)
  if (end === -1) throw new Error('frontmatter 未闭合')
  const head = text.slice(3, end).trim()
  const body = text.slice(end + 4).replace(/^\n+/, '')
  const meta = {}
  for (const line of head.split('\n')) {
    const m = line.match(/^([a-zA-Z_]+):\s*(.*)$/)
    if (!m) continue
    let v = m[2].trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1)
    }
    if (m[1] === 'tags' || m[1] === 'options') {
      try { v = JSON.parse(v.replace(/'/g, '"')) } catch { v = String(v).replace(/^\[|\]$/g, '').split(',').map(s => s.trim()).filter(Boolean) }
    }
    meta[m[1]] = v
  }
  return { meta, body }
}

async function main() {
  await client.connect()
  // 跳过 macOS 的 ._* 元数据文件与隐藏文件，避免被当作内容解析
  const files = readdirSync(SEED_DIR)
    .filter(f => f.endsWith('.md') && !f.startsWith('.') && !f.startsWith('._'))
    .sort()
  if (files.length === 0) {
    console.log('seed 目录为空，跳过导入')
    return
  }
  let count = 0
  await client.query('BEGIN')
  for (const file of files) {
    const raw = readFileSync(join(SEED_DIR, file), 'utf8')
    const { meta, body } = parseFrontmatter(raw)
    const tags = Array.isArray(meta.tags) ? meta.tags : []
    await client.query(
      `INSERT INTO contents (id, subject, category, title, type, difficulty, minutes, summary, tags, source, body, sort_order)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET
         subject = EXCLUDED.subject, category = EXCLUDED.category, title = EXCLUDED.title,
         type = EXCLUDED.type, difficulty = EXCLUDED.difficulty, minutes = EXCLUDED.minutes,
         summary = EXCLUDED.summary, tags = EXCLUDED.tags, source = EXCLUDED.source,
         body = EXCLUDED.body, sort_order = EXCLUDED.sort_order`,
      [
        meta.id, meta.subject, meta.category, meta.title, meta.type || 'concept',
        Number(meta.difficulty || 1), Number(meta.minutes || 5), meta.summary || '',
        JSON.stringify(tags), meta.source || '', body, count,
      ]
    )
    count += 1
  }
  await client.query('COMMIT')
  console.log(`导入完成：${count} 条内容`)

  // 题目（若 content/questions.json 存在）
  const qPath = join(ROOT, 'content', 'questions.json')
  try {
    const qs = JSON.parse(readFileSync(qPath, 'utf8'))
    if (Array.isArray(qs) && qs.length) {
      await client.query('BEGIN')
      for (const q of qs) {
        await client.query(
          `INSERT INTO questions (id, content_id, subject, category, difficulty, stem, options, answer, explanation)
           VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)
           ON CONFLICT (id) DO UPDATE SET
             content_id = EXCLUDED.content_id, subject = EXCLUDED.subject, category = EXCLUDED.category,
             difficulty = EXCLUDED.difficulty, stem = EXCLUDED.stem, options = EXCLUDED.options,
             answer = EXCLUDED.answer, explanation = EXCLUDED.explanation`,
          [q.id, q.contentId || null, q.subject, q.category, q.difficulty || 1,
           q.stem, JSON.stringify(q.options || []), q.answer, q.explanation || '']
        )
      }
      await client.query('COMMIT')
      console.log(`导入完成：${qs.length} 道题目`)
    }
  } catch (err) {
    if (err.code !== 'ENOENT') { console.error('题目导入失败:', err.message); process.exitCode = 1 }
  }
}

try {
  await main()
} catch (err) {
  await client.query('ROLLBACK').catch(() => {})
  console.error('import failed:', err.message)
  process.exitCode = 1
} finally {
  await client.end().catch(() => {})
}
