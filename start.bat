@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo =========================================================
echo   WEB LICH SU VA DIA LI 9 - KET NOI TRI THUC VOI CUOC SONG
echo =========================================================
echo Dang khoi dong may chu cuc bo tai http://localhost:4173 ...
call npm run preview
pause
