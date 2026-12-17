@echo off
setlocal
title Controle Financeiro - Iniciando...
cd /d "%~dp0"

echo ============================================
echo  Controle Financeiro Pessoal - Iniciando
echo ============================================
echo.

:: 1. Configurar Backend
if not exist "backend\venv" (
    echo [1/5] Criando ambiente virtual Python...
    cd backend
    python -m venv venv
    cd ..
)

echo [2/5] Atualizando dependencias Python...
call backend\venv\Scripts\activate.bat
pip install -q -r backend\requirements.txt

:: 2. Configurar Banco de Dados
echo [3/5] Aplicando migracoes do banco de dados...
cd backend
alembic upgrade head
cd ..

:: 3. Configurar Frontend
if not exist "frontend\node_modules" (
    echo [4/5] Instalando dependencias do React...
    cd frontend
    call npm install
    cd ..
)

:: 4. Iniciar os Servidores
echo [5/5] Iniciando os servidores...
start "CF-Backend" cmd /k "cd backend && call venv\Scripts\activate.bat && uvicorn app.main:app --reload"
start "CF-Frontend" cmd /k "cd frontend && npm run dev"

:: 5. Abrir o Navegador
echo.
echo Abrindo o sistema no navegador em 5 segundos...
timeout /t 5 >nul
start http://localhost:5173

echo Sistema iniciado!
echo Para fechar, basta rodar o arquivo PARAR.bat ou fechar as janelas pretas.
endlocal