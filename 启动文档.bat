@echo off
chcp 65001 >nul
title momo论坛服务器
echo.
echo  ==================================
echo  =                                =
echo  =      momo论坛 正在启动...      =
echo  =                                =
echo  ==================================
echo.
echo  请勿关闭此窗口！
echo.
timeout /t 2 /nobreak >nul
start http://localhost:3000
node server.js