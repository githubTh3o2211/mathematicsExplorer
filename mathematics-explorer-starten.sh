#!/bin/sh
# Startet den Mathematics Explorer und öffnet den Browser. Beenden mit Strg+C.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js wurde nicht gefunden. Benötigt wird Version 22 oder neuer."
  exit 1
fi
exec node scripts/start.mjs "$@"
