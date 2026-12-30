// 建表脚本：在目标库中创建全部表与索引（幂等，可重复执行）
// 用法：node scripts/migrate.mjs
import pg from 'pg'
import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: join(__dirname, '..', '.env') })

const client = new pg.Client({
  host: process.env.PGHOST || '127.0.0.1',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'juan_learn',
  user: process.env.PGUSER || 'juanlearn',
  password: process.env.PGPASSWORD || '',
})

const DDL = `
CREATE TABLE IF NOT EXISTS accounts (
  id            serial PRIMARY KEY,
  username      varchar(100) NOT NULL UNIQUE,
  nickname      varchar(40)  NOT NULL,
  password_hash text         NOT NULL,
  created_at    timestamptz  NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  char(64) PRIMARY KEY,
  account_id  integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  expires_at  timestamptz NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);

CREATE TABLE IF NOT EXISTS contents (
  id         varchar(40) PRIMARY KEY,
  subject    varchar(16)  NOT NULL,
  category   varchar(40)  NOT NULL,
  title      varchar(200) NOT NULL,
  type       varchar(16)  NOT NULL CHECK (type IN ('concept','formula','case','term')),
  difficulty smallint     NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  minutes    smallint     NOT NULL DEFAULT 5,
  summary    text         NOT NULL DEFAULT '',
  tags       jsonb        NOT NULL DEFAULT '[]'::jsonb,
  source     varchar(200) NOT NULL DEFAULT '',
  body       text         NOT NULL DEFAULT '',
  sort_order integer      NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_contents_subject_category ON contents(subject, category);

CREATE TABLE IF NOT EXISTS questions (
  id          varchar(40) PRIMARY KEY,
  content_id  varchar(40) REFERENCES contents(id) ON DELETE SET NULL,
  subject     varchar(16)  NOT NULL,
  category    varchar(40)  NOT NULL,
  difficulty  smallint     NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  stem        text         NOT NULL,
  options     jsonb        NOT NULL DEFAULT '[]'::jsonb,
  answer      varchar(8)   NOT NULL,
  explanation text         NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_questions_subject_category ON questions(subject, category);
CREATE INDEX IF NOT EXISTS idx_questions_content ON questions(content_id);

CREATE TABLE IF NOT EXISTS progress (
  account_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  content_id varchar(40) NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  status     varchar(10) NOT NULL DEFAULT 'reading' CHECK (status IN ('reading','done')),
  seconds    integer NOT NULL DEFAULT 0,
  last_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, content_id)
);
CREATE INDEX IF NOT EXISTS idx_progress_status ON progress(account_id, status);

CREATE TABLE IF NOT EXISTS favorites (
  account_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  content_id varchar(40) NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, content_id)
);

CREATE TABLE IF NOT EXISTS wrong_book (
  account_id      integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  question_id     varchar(40) NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  wrong_count     integer NOT NULL DEFAULT 1,
  correct_streak  integer NOT NULL DEFAULT 0,
  last_wrong_at   timestamptz NOT NULL DEFAULT now(),
  removed_at      timestamptz,
  PRIMARY KEY (account_id, question_id)
);
CREATE INDEX IF NOT EXISTS idx_wrong_active ON wrong_book(account_id) WHERE removed_at IS NULL;

CREATE TABLE IF NOT EXISTS attempts (
  id          serial PRIMARY KEY,
  account_id  integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  question_id varchar(40) NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  chosen      varchar(8) NOT NULL,
  is_correct  boolean NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_attempts_account_time ON attempts(account_id, created_at);

CREATE TABLE IF NOT EXISTS notes (
  account_id integer NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  content_id varchar(40) NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  text       text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, content_id)
);
`

try {
  await client.connect()
  await client.query('BEGIN')
  await client.query(DDL)
  await client.query('COMMIT')
  const r = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
  )
  console.log('migrate ok, tables:', r.rows.map(x => x.tablename).join(', '))
} catch (err) {
  await client.query('ROLLBACK').catch(() => {})
  console.error('migrate failed:', err.message)
  process.exitCode = 1
} finally {
  await client.end().catch(() => {})
}
