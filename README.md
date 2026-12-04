# Time Tracker

Vlastný time tracker namiesto Toggl. Beží na **https://tt.finbotics.eu** (za prihlásením cez Authelia).

Klienti → projekty → tagy a tasky. Mesačný report pre projekt s hodinami po dňoch, hodinovou sadzbou
a exportom do PDF.

## Ako to beží

| Časť | Technológia |
|---|---|
| Frontend | React + Vite (`frontend/`), v produkcii zbuildený do image a servírovaný backendom |
| Backend | Node.js + Express 5 + Prisma 5 (`backend/`) |
| Databáza | PostgreSQL v kontajneri `postgres` na serveri, databáza `timetracker` |
| Server | Hetzner `n8n-prod`, služba `timetracker` v `/opt/n8n/docker-compose.yml` |
| Prístup | Caddy → `forward_auth` Authelia → `timetracker:3000` |

Repo je na serveri naklonované v `/opt/finbotics-time-tracker`. Jeden Docker image (`Dockerfile`)
obsahuje backend aj zbuildený frontend. API je na `/api/*`, všetko ostatné je React appka.

## Postup pri zmene

1. Zmena v kóde → push do vetvy → pull request (GitHub spustí kontrolu **Build**).
2. Merge do `main` → **Nasadenie** (`.github/workflows/deploy.yml`) sa cez SSH pripojí na server
   a spustí `deploy/deploy.sh`:
   - `git reset --hard origin/main` v `/opt/finbotics-time-tracker`
   - `docker compose build timetracker`
   - `prisma db push` (schéma DB podľa `backend/prisma/schema.prisma`; zmenu, ktorá by mazala dáta, odmietne)
   - reštart kontajnera a kontrola `/api/health`
3. Ak build, zmena schémy alebo štart zlyhá, v logu akcie je dôvod. Pri chybe buildu alebo schémy beží ďalej predošlá verzia.

Ručne: *Actions → Nasadenie → Run workflow*, alebo na serveri `/opt/finbotics-time-tracker/deploy/deploy.sh`.

## Lokálny vývoj

```bash
# backend (potrebuje DATABASE_URL v backend/.env, pozri backend/.env.example)
cd backend && npm install && npx prisma generate && npm run dev     # http://localhost:3000

# frontend (VITE_API_URL vo frontend/.env ukazuje na lokálny backend)
cd frontend && npm install && npm run dev                           # http://localhost:5173
```

Pri zmene schémy uprav `backend/prisma/schema.prisma`. Do databázy na serveri ju pri nasadení dostane `deploy.sh`.

## Automatické nasadenie

Rovnaké ako pri dochádzke a Firmane. Kľúč GitHubu je v `authorized_keys` obmedzený: nech pošle
akýkoľvek príkaz, server spustí len `deploy/deploy.sh` a nedá shell.

### Jednorazové nastavenie na serveri (prechod zo starého `tt-api` + `/opt/n8n/tt`)

Až po zlúčení PR, ktorý pridal `deploy/`. Prvé spustenie akcie Nasadenie dovtedy zlyhá, lebo chýbajú secrets.

```bash
# 0) záloha databázy pre istotu
docker exec n8n-postgres-1 pg_dump -U tt_app -Fc timetracker > /opt/n8n/backups/timetracker-pred-migraciou.dump

# 1) repo na server
git clone https://github.com/toman-svk/time-tracker-app /opt/finbotics-time-tracker

# 2) .env s DATABASE_URL (prevezme sa zo súčasnej služby tt-api v docker-compose.yml)
cd /opt/n8n
grep -A15 '^  tt-api:' docker-compose.yml | grep -o 'DATABASE_URL=.*' > /opt/finbotics-time-tracker/.env
chmod 600 /opt/finbotics-time-tracker/.env && cut -c1-30 /opt/finbotics-time-tracker/.env   # kontrola

# 3) docker-compose.yml: službu tt-api nahraď obsahom deploy/compose-service.yml
cp docker-compose.yml docker-compose.yml.bak-$(date +%F) && nano docker-compose.yml

# 4) prvé nasadenie ručne (stará appka zatiaľ beží ďalej)
/opt/finbotics-time-tracker/deploy/deploy.sh

# 5) Caddyfile: blok tt.finbotics.eu nahraď obsahom deploy/Caddyfile.snippet a načítaj ho
cp Caddyfile Caddyfile.bak-$(date +%F) && nano Caddyfile
docker compose exec caddy caddy reload --config /etc/caddy/Caddyfile

# 6) skontroluj https://tt.finbotics.eu, potom zmaž starý kontajner
docker rm -f n8n-tt-api-1
```

Kľúč pre GitHub Actions:

```bash
ssh-keygen -t ed25519 -f /root/.ssh/gh_timetracker -N "" -C "github actions -> deploy timetracker"
echo "command=\"/opt/finbotics-time-tracker/deploy/deploy.sh\",no-port-forwarding,no-X11-forwarding,no-agent-forwarding,no-pty $(cat /root/.ssh/gh_timetracker.pub)" >> /root/.ssh/authorized_keys

cat /root/.ssh/gh_timetracker                      # → secret DEPLOY_SSH_KEY (celé, vrátane BEGIN/END riadkov)
ssh-keyscan -t ed25519 159.69.192.72 2>/dev/null   # → secret DEPLOY_KNOWN_HOSTS
```

V GitHube: *repo → Settings → Secrets and variables → Actions → New repository secret*:

| Secret | Hodnota |
|---|---|
| `DEPLOY_HOST` | `159.69.192.72` |
| `DEPLOY_SSH_KEY` | súkromný kľúč z `/root/.ssh/gh_timetracker` |
| `DEPLOY_KNOWN_HOSTS` | výstup `ssh-keyscan` |

Potom *Actions → Nasadenie → Run workflow*. V logu má byť „Nasadené.“
Súkromný kľúč môžeš po vložení do GitHubu zo servera zmazať, v `authorized_keys` ostáva verejný.

Upratanie po prechode (voliteľné): `/opt/n8n/tt` a `/opt/n8n/tt-api` už nič nepoužíva. Riadok
`./tt:/srv/tt:ro` pri službe caddy sa dá odstrániť (prejaví sa pri ďalšom `docker compose up -d caddy`).

## Zálohy

Databázu `timetracker` zálohuje každú noc o 3:00 `/opt/n8n/backup-db.sh` (lokálne 14 dní, šifrovane na Google Drive 30 dní).
