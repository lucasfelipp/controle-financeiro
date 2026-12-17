@echo off
title Controle Financeiro - Parando...
echo Encerrando os servidores do sistema...
echo.

taskkill /FI "WINDOWTITLE eq CF-Backend*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq CF-Frontend*" /T /F >nul 2>&1

echo Servidores encerrados com sucesso.
echo Pode fechar esta janela.
timeout /t 3 >nul