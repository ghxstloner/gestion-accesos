#!/usr/bin/env bash
# Despliegue de producción del SGA (sga.amaxoniaerp.com).
#
# Uso en el servidor:  bash /var/www/html/sga/gestion-accesos/deploy/deploy-prod.sh [rama]
#
# 1. Clona la rama publicada en GitHub (por defecto main) en un directorio nuevo.
# 2. Copia la configuración (.env) del despliegue actual y compila API y web.
# 3. Respalda la base de datos y aplica las migraciones pendientes.
# 4. Mueve los archivos subidos (storage) y cambia el directorio activo.
# 5. Reinicia PM2 y verifica que el sitio responda.
# Si algo falla antes del paso 4, producción sigue intacta.
set -euo pipefail

BRANCH="${1:-main}"
REPO="git@github.com:ghxstloner/gestion-accesos.git"
BASE=/var/www/html/sga
CUR="$BASE/gestion-accesos"
TS=$(date +%Y%m%d-%H%M%S)
REL="$BASE/release-$TS"
BACKUPS=/root/backups

log() { printf '\n\033[1;34m▶ %s\033[0m\n' "$*"; }

log "Clonando $BRANCH en $REL"
git clone --depth 1 --branch "$BRANCH" --filter=blob:none --sparse "$REPO" "$REL"
cd "$REL"
git sparse-checkout set apps deploy
echo "Commit: $(git log -1 --oneline)"

log "Copiando configuración"
cp -a "$CUR/apps/api/.env" "$REL/apps/api/.env"
cp -a "$CUR/apps/web/.env.production" "$REL/apps/web/.env.production"

log "Compilando API"
(cd "$REL/apps/api" && npm ci --no-audit --no-fund && npm run build)

log "Compilando web"
(cd "$REL/apps/web" && npm ci --no-audit --no-fund && npm run build)

log "Respaldando base de datos"
mkdir -p "$BACKUPS"
DBURL=$(grep '^DATABASE_URL=' "$REL/apps/api/.env" | cut -d= -f2- | tr -d '"')
DBUSER=$(echo "$DBURL" | sed -E 's#mysql://([^:]+):.*#\1#')
DBPASS=$(echo "$DBURL" | sed -E 's#mysql://[^:]+:([^@]+)@.*#\1#')
DBHOST=$(echo "$DBURL" | sed -E 's#.*@([^:/]+).*#\1#')
DBNAME=$(echo "$DBURL" | sed -E 's#.*/([^?]+).*#\1#')
DBPASS=$(printf '%b' "${DBPASS//%/\\x}")
MYSQL_PWD="$DBPASS" mysqldump --single-transaction --no-tablespaces --routines \
  -h "$DBHOST" -u "$DBUSER" "$DBNAME" | gzip > "$BACKUPS/sga_prod-$TS.sql.gz"
ls -la "$BACKUPS/sga_prod-$TS.sql.gz"

log "Aplicando migraciones"
(cd "$REL/apps/api" && npx prisma migrate deploy)

log "Activando la nueva versión"
rm -rf "$REL/apps/api/storage"
mv "$CUR/apps/api/storage" "$REL/apps/api/storage"
mv "$CUR" "$BASE/gestion-accesos-prev-$TS"
mv "$REL" "$CUR"
pm2 restart sga-api sga-web --update-env >/dev/null

log "Verificando"
sleep 8
for url in https://sga.amaxoniaerp.com/login https://sga.amaxoniaerp.com/api/v1/health; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "$url")
  echo "$url → $code"
  [ "$code" = "200" ] || { echo "Falla la verificación. Revertir: mv $CUR $BASE/failed-$TS && mv $BASE/gestion-accesos-prev-$TS $CUR (y devolver storage) + pm2 restart sga-api sga-web"; exit 1; }
done

log "Limpiando versiones anteriores (se conservan 3)"
ls -1d "$BASE"/gestion-accesos-prev-* 2>/dev/null | sort | head -n -3 | xargs -r rm -rf

log "Listo: $(cd "$CUR" && git log -1 --oneline)"
