#!/usr/bin/env bash
set -e

echo "== MetaDesk 一键部署 =="

cd "$(dirname "$0")/.."

if ! command -v docker >/dev/null 2>&1; then
  echo "未检测到 docker，请先安装 Docker 和 Docker Compose"
  exit 1
fi

if [ ! -f .env ]; then
  cp .env.example .env
  SECRET=$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | base64)
  if command -v sed >/dev/null 2>&1; then
    sed -i.bak "s|MD_JWT_SECRET=.*|MD_JWT_SECRET=$SECRET|" .env
    rm -f .env.bak
  fi
  echo "已生成 .env，JWT 密钥已自动设置"
else
  echo "已存在 .env，跳过生成"
fi

mkdir -p data

echo "正在构建并启动..."
docker compose up -d --build

echo ""
echo "完成。打开 http://服务器IP 进入初始化向导。"
echo "数据目录：deploy/data/"
