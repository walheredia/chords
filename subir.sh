#!/usr/bin/env bash
# Sube los cambios a GitHub: trae lo nuevo, guarda todo y publica.
# Uso: ./subir.sh "mensaje del cambio"
set -e
cd "$(dirname "$0")"

msg="${1:-Actualización}"

git pull --no-rebase --no-edit
git add .
if git diff --cached --quiet; then
  echo "No hay cambios para subir."
else
  git commit -m "$msg"
fi
git push
echo "Listo: en 1 o 2 minutos se publica la nueva versión."
