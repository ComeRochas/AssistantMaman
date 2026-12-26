#!/bin/bash
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null; then
  echo "Installez Python 3 depuis https://www.python.org/downloads/ puis rouvrez Plume."
  read -r -p "Entrée pour fermer."
  exit 1
fi
python3 app.py --cle
