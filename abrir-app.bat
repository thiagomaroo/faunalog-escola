@echo off
title FaunaLog - Servidor Local
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar-servidor.ps1" -Port 8080 -OpenBrowser
