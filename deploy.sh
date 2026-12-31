#!/usr/bin/env bash
# 一键发版：本地构建 → 上传 → 服务器解压 → 健康检查
# 用法：./deploy.sh            （上传暂存区 + 远端部署，默认）
#      ./deploy.sh --dry-run  （只做本地检查与打包，不上传）
# 依赖环境变量：DEPLOY_HOST（默认 106.74.26.75）与 SSH 免密或交互输入密码。
set -euo pipefail

HOST="${DEPLOY_HOST:-106.74.26.75}"
PORT="${DEPLOY_PORT:-8206}"
DRY="${1:-}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

echo "==> 1/4 本地检查与构建"
(cd web && npm ci --no-audit --no-fund >/dev/null 2>&1 || npm install --no-audit --no-fund >/dev/null)
(cd web && npx vue-tsc --noEmit && npm run build)

TAR="$(mktemp /tmp/jl-web-dist.XXXXXX.tgz)"
tar -czf "$TAR" -C web dist

if [ "$DRY" = "--dry-run" ]; then
  echo "dry-run 完成，产物：$TAR"
  exit 0
fi

echo "==> 2/4 上传前端产物到 $HOST:/tmp"
scp "$TAR" "root@$HOST:/tmp/jl-web-dist.tgz"

echo "==> 3/4 服务器端替换静态资源并校验"
ssh "root@$HOST" "set -e
  cd /opt/juan-learn/web
  rm -rf dist && tar -xzf /tmp/jl-web-dist.tgz 2>/dev/null --warning=no-unknown-keyword || tar -xzf /tmp/jl-web-dist.tgz
  rm -f /tmp/jl-web-dist.tgz
  ls dist/assets | head -3"

echo "==> 4/4 健康检查 http://$HOST:$PORT/api/health"
curl -fsS -m 10 "http://$HOST:$PORT/api/health" || { echo "健康检查失败"; exit 1; }
echo
echo "部署完成。若改动了 server/ 代码，请在服务器执行：pm2 restart juan-learn"
rm -f "$TAR"
