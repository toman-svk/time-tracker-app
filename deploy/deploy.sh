#!/bin/sh
# Nasadenie time trackera na serveri: stiahne main, zbuildí image `timetracker`,
# zosúladí schému databázy a reštartne len tento kontajner.
#
#   /opt/finbotics-time-tracker/deploy/deploy.sh
#
# Spúšťa ho GitHub Actions cez SSH pri každom pushi do main (kľúč v authorized_keys je obmedzený
# len na tento príkaz, pozri README → Automatické nasadenie) alebo ručne na serveri.
# Cesty sa dajú zmeniť premennými APP_DIR a COMPOSE_DIR.
#
# Celé telo je vo funkcii, aby `git reset` počas behu nezmenil skript, ktorý shell práve číta.

main() {
  set -eu
  APP_DIR=${APP_DIR:-/opt/finbotics-time-tracker}
  COMPOSE_DIR=${COMPOSE_DIR:-/opt/n8n}
  BRANCH=${BRANCH:-main}
  SERVICE=timetracker
  LOG=/tmp/timetracker-build.log

  # Dve nasadenia naraz nie. Druhé počká, kým prvé skončí (najviac 15 minút), a nasadí aktuálny main.
  exec 9>/tmp/timetracker-deploy.lock
  if ! flock -w 900 9; then
    echo "Predošlé nasadenie beží príliš dlho, skús neskôr."
    exit 75
  fi

  cd "$APP_DIR"
  git fetch -q origin "$BRANCH"
  git reset -q --hard "origin/$BRANCH"
  echo "Verzia: $(git log -1 --format='%h %s')"

  cd "$COMPOSE_DIR"
  if ! docker compose build --progress plain "$SERVICE" >"$LOG" 2>&1; then
    echo "Build zlyhal, beží ďalej predošlá verzia. Koniec logu:"
    tail -n 40 "$LOG"
    exit 1
  fi

  # Schéma DB podľa backend/prisma/schema.prisma, ešte pred výmenou kontajnera.
  # Bez --accept-data-loss: zmenu, ktorá by zmazala dáta, Prisma odmietne a nasadenie sa zastaví.
  if ! docker compose run --rm --no-deps -T "$SERVICE" npx prisma db push --skip-generate >/tmp/timetracker-db.log 2>&1; then
    echo "Zmena schémy databázy zlyhala, beží ďalej predošlá verzia. Koniec logu:"
    tail -n 20 /tmp/timetracker-db.log
    exit 1
  fi
  grep -E "in sync|Your database" /tmp/timetracker-db.log | tail -n 1 || true

  docker compose up -d --no-deps "$SERVICE" >/dev/null 2>&1

  # Počkaj, kým nová verzia odpovedá (najviac 60 s).
  i=0
  until docker compose exec -T "$SERVICE" wget -qO- http://127.0.0.1:3000/api/health >/dev/null 2>&1; do
    i=$((i + 1))
    if [ "$i" -ge 30 ]; then
      echo "Appka po štarte neodpovedá. Koniec logu kontajnera:"
      docker compose logs --tail 40 "$SERVICE"
      exit 1
    fi
    sleep 2
  done

  docker image prune -f >/dev/null 2>&1 || true
  echo "Nasadené."
}

main "$@"
exit $?
