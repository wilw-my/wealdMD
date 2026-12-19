@echo off
chcp 65001 >nul
cd /d "%~dp0"
rem 清除可能干扰 Electron 运行模式的环境变量
set "ELECTRON_RUN_AS_NODE="
set "ELECTRON_OVERRIDE_DIST_PATH="
echo 正在启动 Markdown 渲染器...
npm start
