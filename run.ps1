# Запуск: .\run.ps1  → откроется http://localhost:8000
# Телефоны в той же Wi-Fi сети открывают http://<IP ноутбука>:8000 (адрес покажет QR в «Битве классов»)
Set-Location $PSScriptRoot
$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Ollama — офлайн-резерв ИИ; запускаем, если установлен
if ((Get-Command ollama -ErrorAction SilentlyContinue) -and -not (Get-Process ollama -ErrorAction SilentlyContinue)) {
    Start-Process ollama -ArgumentList serve -WindowStyle Hidden
}
uv sync
Start-Process "http://localhost:8000"
uv run uvicorn app.main:app --host 0.0.0.0 --port 8000
