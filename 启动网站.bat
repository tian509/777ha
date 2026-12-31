@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 拾卷二手书平台
set "NODE=%~dp0runtime\node.exe"
if not exist "%NODE%" set "NODE=node"
set "SJ_OPEN=1"
"%NODE%" --disable-warning=ExperimentalWarning server\index.js
echo.
echo 服务已停止，按任意键关闭窗口。
pause >nul
