@echo off
setlocal
cd /d "%~dp0"
dotnet build "src\AqwCharPageDesktop.csproj" --configuration Release -o "dist"
if errorlevel 1 (
  echo.
  echo Build failed. Close any running AQW CharPage Desktop window and try again.
  pause
  exit /b 1
)
echo.
echo Built: %~dp0dist\AqwCharPageDesktop.exe
start "AQW CharPage Desktop" "%~dp0dist\AqwCharPageDesktop.exe"
