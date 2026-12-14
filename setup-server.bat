@echo off
setlocal enabledelayedexpansion
cd /d "%~dp0"

echo ==================================================
echo   JEFADANE Production Tracking - Windows Setup
echo ==================================================
echo.

:: 1. Cek Node.js
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js belum terinstall!
    echo Silakan install Node.js LTS terlebih dahulu dari https://nodejs.org/
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
echo [OK] Node.js ditemukan: %NODE_VER%

:: 2. Install dependencies
echo.
echo [1/5] Menjalankan npm install...
call npm install
if %errorlevel% neq 0 (
    echo [ERROR] npm install gagal.
    pause
    exit /b 1
)

:: 3. Siapkan server/.env
echo.
echo [2/5] Memeriksa file server\.env...
if not exist "server\.env" (
    if exist "server\.env.example" (
        copy "server\.env.example" "server\.env" >nul
        echo [OK] server\.env dibuat dari server\.env.example.
        echo [PENTING] Pastikan isi server\.env sudah sesuai dengan PostgreSQL dan AX_SQLSERVER_ENCRYPTION_KEY Anda.
    ) else (
        echo [WARNING] server\.env dan server\.env.example tidak ditemukan.
    )
) else (
    echo [OK] server\.env sudah ada.
)

:: 4. Buka port Windows Firewall (4000 & 5173)
echo.
echo [3/5] Membuka port Windows Firewall (4000 dan 5173)...
net session >nul 2>&1
if %errorlevel% equ 0 (
    netsh advfirewall firewall add rule name="JEFADANE API 4000" dir=in action=allow protocol=TCP localport=4000 >nul
    netsh advfirewall firewall add rule name="JEFADANE Client 5173" dir=in action=allow protocol=TCP localport=5173 >nul
    echo [OK] Port 4000 dan 5173 berhasil dibuka di Firewall.
) else (
    echo [WARNING] Tidak dijalankan sebagai Administrator. Lewati pengaturan Firewall.
    echo           Jalankan ulang dengan "Run as administrator" jika port perlu dibuka otomatis.
)

:: 5. Setup Database PostgreSQL (jika psql tersedia)
echo.
echo [4/5] Memeriksa PostgreSQL (psql)...
where psql >nul 2>nul
if %errorlevel% equ 0 (
    set /p RUN_DB="Jalankan migrasi SQL (schema, migration, seed) sekarang? (y/n): "
    if /i "!RUN_DB!"=="y" (
        set /p PG_HOST="PostgreSQL Host [localhost]: "
        if "!PG_HOST!"=="" set PG_HOST=localhost
        set /p PG_PORT="PostgreSQL Port [5432]: "
        if "!PG_PORT!"=="" set PG_PORT=5432
        set /p PG_USER="PostgreSQL User [postgres]: "
        if "!PG_USER!"=="" set PG_USER=postgres
        set /p PG_DB="Nama Database [production_tracking]: "
        if "!PG_DB!"=="" set PG_DB=production_tracking

        psql -h !PG_HOST! -p !PG_PORT! -U !PG_USER! -d !PG_DB! -f "server\database\schema.sql"
        psql -h !PG_HOST! -p !PG_PORT! -U !PG_USER! -d !PG_DB! -f "server\database\migrations\001-ax-sqlserver-config.sql"
        psql -h !PG_HOST! -p !PG_PORT! -U !PG_USER! -d !PG_DB! -f "server\database\seed.sql"
        echo [OK] Migrasi database selesai.
    )
) else (
    echo [INFO] psql tidak ditemukan di PATH. Lewati migrasi database otomatis.
)

:: 6. Build client
echo.
echo [5/5] Menjalankan build frontend (npm run build)...
call npm run build
if %errorlevel% neq 0 (
    echo [ERROR] Build gagal.
    pause
    exit /b 1
)

echo.
echo ==================================================
echo   Setup selesai!
echo ==================================================
set /p START_NOW="Jalankan aplikasi sekarang (npm run start)? (y/n): "
if /i "%START_NOW%"=="y" (
    call npm run start
)

pause
