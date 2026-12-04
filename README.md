# Time Tracker

Vlastný time tracker namiesto Toggl. Beží na **https://tt.finbotics.eu** (za prihlásením cez Authelia).

Klienti → projekty → tagy a tasky. Mesačný report pre projekt s hodinami po dňoch, hodinovou sadzbou
a exportom do PDF.

## Ako to beží

| Časť | Technológia |
|---|---|
| Frontend | React + Vite (`frontend/`), v produkcii zbuildený do image a servírovaný backendom |
| Backend | Node.js + Express 5 (`backend/`), dáta cez NocoDB REST API v2 (`backend/src/nocodb.js`) |
| Dáta | NocoDB https://data.finbotics.eu, base **Time Tracker** (rovnako ako dochádzka a Firmana) |
| Server | Hetzner `n8n-prod`, služba `timetracker` v `/opt/n8n/docker-compose.yml` |
| Prístup | Caddy → `forward_auth` Authelia → `timetracker:3000` |

Repo je na serveri naklonované v `/opt/finbotics-time-tracker`. Jeden Docker image (`Dockerfile`)
obsahuje backend aj zbuildený frontend. API je na `/api/*`, všetko ostatné je React appka.
K NocoDB sa backend pripája interne cez `http://nocodb:8080`, token zostáva len na serveri.

### Tabuľky v NocoDB

Backend ich pri štarte nájde v base podľa názvu a chýbajúce tabuľky alebo stĺpce vytvorí sám
(`ensureSchema` v `backend/src/nocodb.js`). Väzby sú obyčajné číselné stĺpce `*_id` s `Id` riadku.

| Tabuľka | Stĺpce |
|---|---|
| `clients` | `name` |
| `projects` | `name`, `client_id` |
| `tags` | `name`, `project_id` |
| `tasks` | `title`, `description`, `project_id`, `tag_ids` (Id tagov oddelené čiarkou, napr. `3,7`) |
| `rates` | `project_id`, `hourly_rate`, `valid_from`, `valid_until` |
| `reports` | `project_id`, `month`, `year`, `rate` (hodinová sadzba) |
| `report_entries` | `report_id`, `task_id`, `day_of_month`, `hours` |

Každá tabuľka má aj `created_at`. Záznamy sa dajú upravovať priamo v NocoDB, appka ich hneď uvidí.

## Postup pri zmene

1. Zmena v kóde → push do vetvy → pull request (GitHub spustí **Build**: testy API + Docker image).
2. Merge do `main` → **Nasadenie** (`.github/workflows/deploy.yml`) sa cez SSH pripojí na server
   a spustí `deploy/deploy.sh`:
   - `git reset --hard origin/main` v `/opt/finbotics-time-tracker`
   - `docker compose build timetracker`
   - reštart kontajnera a kontrola `/api/health` (overí aj spojenie s NocoDB)
3. Ak build zlyhá, beží ďalej predošlá verzia. Dôvod je v logu akcie.

Ručne: *Actions → Nasadenie → Run workflow*, alebo na serveri `/opt/finbotics-time-tracker/deploy/deploy.sh`.

## Lokálny vývoj

```bash
# backend: backend/.env podľa backend/.env.example (NOCODB_URL=https://data.finbotics.eu, token, base)
cd backend && npm install && npm run dev     # http://localhost:3000
npm test                                     # API nad napodobeninou NocoDB (bez siete)

# frontend (VITE_API_URL vo frontend/.env ukazuje na lokálny backend)
cd frontend && npm install && npm run dev    # http://localhost:5173
```

Na skúšanie odporúčam vlastnú testovaciu base v NocoDB, nech sa nemiešajú s ostrými dátami.

## Nastavenie na serveri

`/opt/finbotics-time-tracker/.env` (podľa `.env.example`, `chmod 600`):

```
NOCODB_URL=http://nocodb:8080
NOCODB_TOKEN=…           # NocoDB → Account → Tokens
NOCODB_BASE_ID=p…        # ID base Time Tracker (z URL v NocoDB)
```

Služba v `/opt/n8n/docker-compose.yml` je v `deploy/compose-service.yml`, blok pre Caddy v `deploy/Caddyfile.snippet`.

### Automatické nasadenie (SSH kľúč pre GitHub)

Rovnaké ako pri dochádzke a Firmane. Kľúč GitHubu je v `authorized_keys` obmedzený: nech pošle
akýkoľvek príkaz, server spustí len `deploy/deploy.sh` a nedá shell.

```bash
ssh-keygen -t ed25519 -f /root/.ssh/gh_timetracker -N "" -C "github actions -> deploy timetracker"
echo "command=\"/opt/finbotics-time-tracker/deploy/deploy.sh\",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $(cat /root/.ssh/gh_timetracker.pub)" >> /root/.ssh/authorized_keys

cat /root/.ssh/gh_timetracker                      # → secret DEPLOY_SSH_KEY (celé, vrátane BEGIN/END riadkov)
ssh-keyscan -t ed25519 159.69.192.72 2>/dev/null   # → secret DEPLOY_KNOWN_HOSTS
```

V GitHube: *repo → Settings → Secrets and variables → Actions*:

| Secret | Hodnota |
|---|---|
| `DEPLOY_HOST` | `159.69.192.72` |
| `DEPLOY_SSH_KEY` | súkromný kľúč z `/root/.ssh/gh_timetracker` |
| `DEPLOY_KNOWN_HOSTS` | výstup `ssh-keyscan` |

### Prenos dát zo starej Postgres DB (jednorazovo, december 2026)

Pôvodne appka používala Prismu a Postgres databázu `timetracker` v kontajneri `postgres`.
Dáta do NocoDB prenesie `backend/scripts/migrate-from-postgres.js` (Postgres len číta; ak už sú
v NocoDB klienti, nespustí sa). Kontroluje počty riadkov aj súčet hodín.

```bash
docker compose -f /opt/n8n/docker-compose.yml run --rm --no-deps \
  -e OLD_DATABASE_URL='postgresql://tt_app:…@postgres:5432/timetracker' \
  timetracker node scripts/migrate-from-postgres.js
```

## Zálohy

Dáta sú v NocoDB, ktorej databázu (`nocodb`) zálohuje každú noc o 3:00 `/opt/n8n/backup-db.sh`
(lokálne 14 dní, šifrovane na Google Drive 30 dní).
