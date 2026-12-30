import pg from 'pg'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

dotenv.config({ path: join(dirname(fileURLToPath(import.meta.url)), '..', '.env') })

// 仅用于读取连接参数；连接池在第一次使用时才真正建立连接
export const pool = new pg.Pool({
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'juan_learn',
  user: process.env.PGUSER || 'juanlearn',
  password: process.env.PGPASSWORD || '',
  max: 8,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 5_000,
})

pool.on('error', err => {
  console.error('[db] idle client error:', err.message)
})

export function query(text, params) {
  return pool.query(text, params)
}

export async function ping() {
  const r = await pool.query('SELECT 1 AS ok')
  return r.rows[0]?.ok === 1
}
