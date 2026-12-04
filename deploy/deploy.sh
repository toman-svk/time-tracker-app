#!/bin/sh
# Nasadenie time trackera na serveri: stiahne main, zbuildí image `timetracker`
# a reštartne len tento kontajner. Tabuľky v NocoDB si appka pri štarte doplní sama.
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
  BEFORE=$(git rev-parse HEAD)
  git fetch -q origin "$BRANCH"
  git reset -q --hard "origin/$BRANCH"

  # Ak nová verzia mení tento skript, shell by dokončil ešte starý (načítal ho celý pred resetom).
  # Spusti preto rovno nový skript. Zámok sa uvoľní a nový skript si ho hneď vezme znova.
  if [ "${DEPLOY_REEXEC:-}" != 1 ] && ! git diff --quiet "$BEFORE" HEAD -- deploy/deploy.sh; then
    echo "deploy.sh sa zmenil, pokračujem novou verziou."
    exec 9>&-
    DEPLOY_REEXEC=1 exec "$APP_DIR/deploy/deploy.sh" "$@"
  fi
  echo "Verzia: $(git log -1 --format='%h %s')"

  cd "$COMPOSE_DIR"
  if ! docker compose build --progress plain "$SERVICE" >"$LOG" 2>&1; then
    echo "Build zlyhal, beží ďalej predošlá verzia. Koniec logu:"
    tail -n 40 "$LOG"
    exit 1
  fi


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
