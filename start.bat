@echo off
chcp 65001 >nul
setlocal EnableExtensions
cd /d "%~dp0"
title 多帮 DuoBang 本地服务器

set "DB_NO_BROWSER=0"
if /i "%~1"=="--no-browser" set "DB_NO_BROWSER=1"

echo ============================================
echo   多帮 DuoBang 本地服务器
echo ============================================
echo.
echo 正在启动本地服务器，请勿关闭此窗口...
echo.

set "PYTHON_CMD="
python -c "import sys" >nul 2>nul
if not errorlevel 1 set "PYTHON_CMD=python"
if not defined PYTHON_CMD (
  py -3 -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PYTHON_CMD=py -3"
)
if defined PYTHON_CMD goto :run_python
goto :try_node

:run_python
echo [OK] 已检测到 Python，正在启动 Web 服务
echo [INFO] 服务地址：http://localhost:8080
echo [INFO] 关闭服务器：按 Ctrl+C，然后按任意键关闭本窗口
echo.
if "%DB_NO_BROWSER%"=="0" call :open_browser
%PYTHON_CMD% -m http.server 8080
goto :done

:try_node
where node >nul 2>nul
if errorlevel 1 goto :no_runtime
where npx >nul 2>nul
if errorlevel 1 goto :no_npx
echo [WARN] 未检测到 Python，改用 Node.js 的 npx http-server
echo [INFO] 服务地址：http://localhost:8080
echo [INFO] 关闭服务器：按 Ctrl+C，然后按任意键关闭本窗口
echo.
if "%DB_NO_BROWSER%"=="0" call :open_browser
npx --yes http-server . -p 8080 -c-1
goto :done

:no_runtime
echo.
echo [ERROR] 未检测到 Python 或 Node.js。
echo 请安装 Python 3（安装时勾选 Add Python to PATH）：
echo     https://www.python.org/downloads/
echo 或安装 Node.js：
echo     https://nodejs.org/
echo 安装完成后，重新双击 start.bat 即可。
echo.
pause
exit /b 1

:no_npx
echo.
echo [ERROR] 已检测到 Node.js，但没有找到 npx。
echo 请重新安装 Node.js（含 npm/npx），或安装 Python 3 后重试。
echo.
pause
exit /b 1

:open_browser
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "$u='http://localhost:8080'; for($i=0;$i -lt 120;$i++){ try { $r=Invoke-WebRequest -UseBasicParsing -Uri $u -TimeoutSec 1; if($r.StatusCode -ge 200){ break } } catch {}; Start-Sleep -Milliseconds 500 }; Start-Process $u"
exit /b 0

:done
echo.
echo 本地服务器已停止。
pause
endlocal
