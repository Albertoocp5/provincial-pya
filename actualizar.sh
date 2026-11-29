#!/bin/zsh
# Actualización completa del Senior Provincial de Córdoba desde Afición FAB hacia la web local (http://localhost:8788).
# 1) descarga calendario y partidos nuevos o en juego, 2) regenera la semilla de la temporada,
# 3) arranca la web local si no está, 4) valida y carga actas y jugadas,
# 5) recalcula la estadística avanzada y 6) exporta la web estática a docs/.
set -euo pipefail
RAIZ="${0:A:h}"
WEB="$RAIZ/web-en-progreso"
LOG="$RAIZ/registros/actualizar-$(date +%Y%m%d-%H%M).log"
mkdir -p "$RAIZ/registros" "$RAIZ/salidas"
exec > >(tee -a "$LOG") 2>&1
echo "== Actualización $(date '+%Y-%m-%d %H:%M:%S')"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$RAIZ/captura-app"
python3 recolectar.py "$RAIZ/datos-fab-vivo"
cd "$WEB"
python3 scripts/semilla.py "$RAIZ/datos-fab-vivo"   # grupos, equipos y partidos del calendario FAB
node scripts/build.mjs
if ! curl -s -o /dev/null -m 5 http://localhost:8788/; then
  echo "Arrancando la web local"
  if [ -d .local-bucket ]; then SEED=(); else SEED=(--seed); fi
  nohup node dev/serve.mjs "${SEED[@]}" > "$RAIZ/registros/servidor.log" 2>&1 &
  for i in {1..20}; do curl -s -o /dev/null -m 2 http://localhost:8788/ && break; sleep 1; done
fi
sleep 1   # si la semilla ha cambiado, serve.mjs recompila solo
export N1_SITE=http://localhost:8788 N1_TOKEN_FILE="$WEB/.fab-import-token-local" N1_PAUSA=0
python3 scripts/cargar-fab.py "$RAIZ/datos-fab-vivo" --publicar
python3 scripts/avanzadas.py "$RAIZ/datos-fab-vivo" "$RAIZ/salidas/avanzadas.json" --sitio http://localhost:8788 --publicar
# versión estática para GitHub Pages (carpeta docs/)
node scripts/build.mjs && node dev/exportar.mjs "$RAIZ/docs"
echo "== Terminado $(date '+%H:%M:%S') · registro: $LOG"
