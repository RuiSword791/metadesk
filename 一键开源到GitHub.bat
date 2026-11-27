@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MetaDesk 开源到 GitHub

echo.
echo   ============================================
echo    把 MetaDesk 推送到你的 GitHub 仓库
echo    仓库地址: https://github.com/RuiSword791/metadesk
echo   ============================================
echo.

where gh >nul 2>nul
if errorlevel 1 (
  echo [1/3] 没检测到 GitHub CLI，正在打开下载页...
  echo       装完后重新双击本脚本。
  start https://cli.github.com/
  echo.
  pause
  exit /b 1
)

gh auth status >nul 2>nul
if errorlevel 1 (
  echo [1/3] 先登录 GitHub，浏览器会自动打开，按提示登录...
  gh auth login
)

echo [2/3] 创建仓库并推送...
git branch -M main
gh repo create metadesk --public ^
  --description "A self-hosted, metadata-driven admin platform. Install and configure via browser wizard, define entities and fields to get CRUD APIs and UIs automatically." ^
  --source=. --remote=origin --push

if errorlevel 1 (
  echo.
  echo   仓库可能已存在，尝试直接推送...
  git remote remove origin 2>nul
  git remote add origin https://github.com/RuiSword791/metadesk.git
  git push -u origin main
)

echo.
echo [3/3] 完成！仓库地址：
echo   https://github.com/RuiSword791/metadesk
echo.
start https://github.com/RuiSword791/metadesk
pause
