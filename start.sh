#!/usr/bin/env bash
# Startet JD's RockRift Roller über einen einfachen lokalen HTTP-Server.
# Voraussetzung: Python 3 (oder Node.js als Alternative, siehe Kommentar).
cd "$(dirname "$0")"
PORT="${1:-8000}"

echo "JD's RockRift Roller läuft auf:  http://localhost:${PORT}/"
echo "Mit Strg+C beenden."

if command -v python3 >/dev/null 2>&1; then
  # No-Cache-Server: verhindert, dass der Browser alte ES-Module cacheet
  exec python3 tools/dev_server.py "$PORT"
elif command -v python >/dev/null 2>&1; then
  exec python tools/dev_server.py "$PORT"
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes http-server -p "$PORT" -c-1
else
  echo "Weder Python noch Node.js gefunden. Bitte einen lokalen Webserver starten."
  exit 1
fi
