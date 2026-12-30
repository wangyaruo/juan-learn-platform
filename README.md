# 卷学 · 个人学习平台（财务 / 会计 / 外贸）

仅供本人使用的单账号学习网站：Vue 3 + Vite 前端，Node.js + Express 后端，PostgreSQL 存储，界面采用 Hallmark 的 Dusk 主题。

## 目录

```
content/seed/*.md      学习内容（frontmatter + Markdown）
content/questions.json 题库
web/                   前端（Vue 3 + Vite + TS）
server/                后端（Express + pg）
docs/学习平台设计方案.md 完整设计文档
```

## 本地开发

前置：Node ≥ 20、PostgreSQL ≥ 14。

```bash
# 1. 建库与账号（一次）
createdb juan_learn
psql -c "CREATE USER juanlearn WITH PASSWORD '你的密码';"
psql -c "GRANT ALL PRIVILEGES ON DATABASE juan_learn TO juanlearn;"

# 2. 后端
cd server
cp .env.example .env      # 填 PGPASSWORD
npm install
npm run migrate           # 建表
npm run seed              # 导入内容与题目
npm start                 # http://127.0.0.1:8300

# 3. 前端（开发模式，proxy 到 8300）
cd ../web
npm install
npm run dev               # http://127.0.0.1:5173
```

首次访问 `/login` 会显示「创建账号」，创建后该入口永久关闭。

## 生产构建

```bash
cd web && npm run build   # 产物在 web/dist，由后端同源托管
```

## 部署到服务器

服务器：`106.74.26.75`（Ubuntu 24.04，Node 20，pm2，Nginx，PostgreSQL 16），端口 **8206**。

```bash
# 服务器上一次性准备
psql -c "CREATE DATABASE juan_learn;"
psql -c "CREATE USER juanlearn WITH PASSWORD '<随机密码>';"
psql -c "GRANT ALL PRIVILEGES ON DATABASE juan_learn TO juanlearn;"

# 部署目录 /opt/juan-learn：server/ 与 web/dist/
cd /opt/juan-learn/server && cp .env.example .env   # 填密码，PORT=8300
npm ci --omit=dev && node scripts/migrate.mjs && node scripts/import-content.mjs
pm2 start src/index.js --name juan-learn && pm2 save

# Nginx：8206 反代到 127.0.0.1:8300
```

## 账号与权限

单账号，所有账号权限相同：只有账号密码登录、会话维持、账号信息展示。不设角色、权限、管理员后台。密码以 scrypt 加盐派生存储，会话 token 仅存 SHA-256 哈希，Cookie httpOnly。
