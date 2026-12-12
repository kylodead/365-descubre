#!/bin/bash
# Doble clic para subir a GitHub todos los cambios de esta carpeta.
cd "$(dirname "$0")"
git add -A
git commit -m "Actualización $(date '+%Y-%m-%d %H:%M')" || echo "No hay cambios nuevos."
git push
echo ""
echo "Listo. GitHub Pages se actualiza en uno o dos minutos."
read -n 1 -s -r -p "Pulsa una tecla para cerrar…"
