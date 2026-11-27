#!/usr/bin/env bash
set -e

# 在已授权的机器上一条命令创建仓库并推送代码
# 用法：bash deploy/scripts/push-to-github.sh

REPO_NAME="metadesk"
OWNER="RuiSword791"

echo "== 推送 MetaDesk 到 GitHub =="

if ! command -v gh >/dev/null 2>&1; then
  echo "需要先安装 GitHub CLI: https://cli.github.com"
  exit 1
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "请先登录 GitHub CLI:"
  echo "  gh auth login"
  exit 1
fi

cd "$(dirname "$0")/../.."

# 确认本地提交存在
if [ -z "$(git rev-parse HEAD 2>/dev/null)" ]; then
  echo "本地没有提交，请先 git commit"
  exit 1
fi

# 创建远端仓库（公开），已存在会提示失败但不影响后续
echo "创建远端仓库 $OWNER/$REPO_NAME ..."
gh repo create "$REPO_NAME" \
  --public \
  --description "A self-hosted, metadata-driven admin platform. Install and configure via browser wizard, define entities and fields to get CRUD APIs and UIs automatically." \
  --source=. \
  --remote=origin \
  --push 2>/dev/null || {
    echo "仓库可能已存在，改为直接推送..."
    git remote add origin "https://github.com/$OWNER/$REPO_NAME.git" 2>/dev/null || true
    git branch -M main
    git push -u origin main
  }

echo ""
echo "完成。仓库地址：https://github.com/$OWNER/$REPO_NAME"
