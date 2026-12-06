@echo off
title Meridian WA Web OTP Gateway (Port 3001)
cd /d "%~dp0wa-gateway"
echo Memulai Meridian WhatsApp Web OTP Gateway di http://127.0.0.1:3001 ...
node server.js
pause
