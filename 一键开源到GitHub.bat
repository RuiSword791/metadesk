@echo off
chcp 65001 >nul
cd /d "%~dp0"
title MetaDesk 开源到 GitHub

echo.
echo   ============================================
echo    把 MetaDesk 推送到你的 GitHub 仓库
echo     targets: github.com/RuiSword791/metadesk
echo   ============================================
echo.
echo   说明：本脚本不依赖 gh CLI、不需要浏览器登录。
echo         只需一个勾了 repo 权限的 token，且用完请撤销。
echo.

set /p TOKEN=请粘贴新的 GitHub token（ghp_ 开头，输入后回车）: 
echo.

echo [1/4] 验证 token ...
curl --max-time 20 -s -H "Authorization: Bearer %TOKEN%" -H "Accept: application/vnd.github+json" https://api.github.com/user > "%TEMP%\md_gh_user.json"
findstr /C:"\"login\"" "%TEMP%\md_gh_user.json" >nul
if errorlevel 1 (
  echo   [失败] token 无效，或 api.github.com 连不上。
  echo   服务器返回：
  type "%TEMP%\md_gh_user.json"
  echo.
  echo   如果连不上，请改用 Gitee，别在这里耗时间。
  pause
  exit /b 1
)
for /f "tokens=3 delims=:," %%a in ('findstr /C:"\"login\"" "%TEMP%\md_gh_user.json"') do set GHUSER=%%a
echo   OK，当前用户: %GHUSER%

echo [2/4] 创建公开仓库（已存在会跳过）...
curl --max-time 30 -s -X POST -H "Authorization: Bearer %TOKEN%" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" https://api.github.com/user/repos -d "{\"name\":\"metadesk\",\"description\":\"A self-hosted, metadata-driven admin platform. Install and configure via browser wizard.\",\"private\":false,\"auto_init\":false}" > "%TEMP%\md_gh_repo.json"
findstr /C:"\"full_name\"" "%TEMP%\md_gh_repo.json" >nul
if errorlevel 1 (
  findstr /C:"already exists" "%TEMP%\md_gh_repo.json" >nul
  if errorlevel 1 (
    echo   [失败] 创建仓库失败，返回：
    type "%TEMP%\md_gh_repo.json"
    echo.
    pause
    exit /b 1
  )
  echo   仓库已存在，继续推送。
) else (
  echo   仓库创建成功。
)

echo [3/4] 推送代码（token 只在本次命令里用，不写入配置）...
git remote remove origin 2>nul
git remote add origin "https://%TOKEN%@github.com/RuiSword791/metadesk.git"
git branch -M main
git push -u origin main
if errorlevel 1 (
  echo   [失败] 推送失败。多半是 github.com 主站连不上（api 通、主站不通的情况很常见）。
  echo   建议改用 Gitee，或换网络后重试。
  git remote remove origin 2>nul
  pause
  exit /b 1
)

echo [4/4] 清理 token 痕迹...
git remote set-url origin https://github.com/RuiSword791/metadesk.git
del "%TEMP%\md_gh_user.json" 2>nul
del "%TEMP%\md_gh_repo.json" 2>nul
set TOKEN=

echo.
echo   完成！仓库地址：
echo   https://github.com/RuiSword791/metadesk
echo.
echo   再提醒一次：请去 GitHub 撤销刚才那个 token。
start https://github.com/RuiSword791/metadesk
pause
