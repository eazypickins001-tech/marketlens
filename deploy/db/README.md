# Postgres for MarketLens

Dedicated, hard-capped, loopback-only. Not Coolify's database.

## Deploy

```bash
mkdir -p /opt/marketlens/db && cd /opt/marketlens/db
cat > .env <<'EOF'
POSTGRES_PASSWORD=<pick-a-strong-one>
EOF
chmod 600 .env

# copy docker-compose.yml from deploy/db/ in the repo
docker compose up -d
docker compose ps
docker compose exec postgres pg_isready -U marketlens
```

## Point the app at it

In `/opt/marketlens/app/.env`:

```
STORE=postgres
DATABASE_URL=postgres://marketlens:<password>@127.0.0.1:5433/marketlens
TENANT_KEY=ajira
```

The app creates `price_observation`, `match_decision` and `match_pending` on
first run (idempotent). Verify:

```bash
docker compose exec postgres psql -U marketlens -d marketlens -c '\dt'
```

## Backup

```bash
docker compose exec -T postgres pg_dump -U marketlens marketlens | gzip > /opt/marketlens/backup-$(date +%F).sql.gz
```

Put that in cron, and copy the output off the box. A backup that lives only on
the machine it protects is not a backup.

## Memory

384 MB cap. The host also runs Traccar and the Watch stack — check `free -h`
after the first day.
