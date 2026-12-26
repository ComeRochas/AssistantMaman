@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 (python app.py --cle) else (py -3 app.py --cle)
if errorlevel 1 pause
