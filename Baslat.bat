@echo off
title Belge Arsivi - bu pencereyi kapatmayin
cd /d "%~dp0"

rem Zaten aciksa sadece tarayiciyi ac
curl.exe -s -o nul --max-time 3 http://localhost:3000/giris
if not errorlevel 1 (
  start "" http://localhost:3000
  exit /b 0
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden LTS surumunu kurup tekrar deneyin.
  pause
  exit /b 1
)

if not exist "node_modules\next\package.json" (
  echo Ilk kurulum yapiliyor, birkac dakika surebilir...
  rem --ignore-scripts: veritabani kutuphanesi hazir gelir; npm bosuna derlemeye
  rem calisip Python/Visual Studio istemesin
  call npm ci --ignore-scripts
  if errorlevel 1 goto hata
)

rem Derleme yoksa ya da klasorde gelistirme modu kalintisi varsa derle
if exist ".next\static\development" goto derle
if exist ".next\BUILD_ID" goto baslat

:derle
echo Program hazirlaniyor, bir dakika kadar surebilir...
call npm run build
if errorlevel 1 goto hata

:baslat
echo.
echo  Belge Arsivi aciliyor, tarayici birazdan kendiliginden acilacak.
echo  Program kullanildigi surece bu pencereyi KAPATMAYIN (kucultebilirsiniz).
echo.
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for($i=0;$i -lt 60;$i++){curl.exe -s -o nul --max-time 2 http://localhost:3000/giris; if($LASTEXITCODE -eq 0){Start-Process 'http://localhost:3000';break}; Start-Sleep 1}"
call npm start

:hata
echo.
echo Program kapandi ya da bir sorun olustu. Yukaridaki yaziyi kontrol edin.
pause
