@echo off
setlocal
cd /d "%~dp0src"
dotnet build "AqwCharPageDesktop.csproj" --configuration Release
if errorlevel 1 (
  echo.
  echo Build failed. Install the .NET 8 SDK and try again.
  pause
  exit /b 1
)
echo.
echo Built: src\bin\Release\net8.0-windows\AqwCharPageDesktop.exe
pause
