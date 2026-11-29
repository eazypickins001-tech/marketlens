# Watch engine - deployment

## Current target: 178.18.246.145

Changed on 2026-11-28 (ADR-017). The original target, 84.247.129.45, is
**unreachable over SSH from every network we tried** - only ports 80 and 443
answer, both owned by a standalone Traefik. Without provider-console access it
cannot be deployed to.

178.18.246.145 is a **shared production host**: Coolify, FleetOps console and
Traccar (40 trucks) all run there. That is why every container here is
hard-capped:

| Service | Memory limit | Notes |
|---|---|---|
| `changedetection` | 320 MB | |
| `sockpuppetbrowser` | 1024 MB | 1 concurrent Chrome process |

Total worst case ~1.3 GB against ~4.4 GB free. If `docker stats` shows the host
under pressure, run `docker compose down` - the datastore volume survives.

**Port:** the host already publishes something on `0.0.0.0:5000`, so Watch
binds `127.0.0.1:5001` (container port stays 5000). The Chrome driver is
published on `127.0.0.1:3000` so a host process can attach over CDP.

## Security rule

`changedetection.io` ships with **no authentication**. It binds to
`127.0.0.1:5001` only. Do not add a public port mapping and do not add Traefik
labels until basic auth or Cloudflare Access is in front of it.

## Deploy

```bash
mkdir -p /opt/marketlens/watch && cd /opt/marketlens/watch
# write docker-compose.yml (see this directory)
docker compose up -d
docker compose ps
curl -s -o /dev/null -w 'local HTTP %{http_code}\n' http://127.0.0.1:5000/
docker stats --no-stream --format 'table {{.Name}}\t{{.MemUsage}}\t{{.CPUPerc}}'
```

## Verify

1. `docker compose ps` shows both services `running`.
2. `local HTTP 200`.
3. Traccar and the FleetOps containers still report `running` and their memory
   has not moved materially.
4. Toggle a watch with `Re-stock & Price detection`, set the fetcher to
   Playwright/Chrome, and confirm the extracted text contains a price rather
   than an empty shell.

## Updating

```bash
cd /opt/marketlens/watch && docker compose pull && docker compose up -d
```

## Rollback

```bash
cd /opt/marketlens/watch && docker compose down     # keeps cdata
```

## Back up the datastore

```bash
docker run --rm -v marketlens-watch_cdata:/data -v $PWD:/backup alpine \
  tar czf /backup/cdata.tgz -C /data .
```

## Moving to a dedicated host later

When a clean box exists, copy `docker-compose.yml` there, raise the memory
caps, and point `CHANGEDETECTION_URL` at it. Nothing else changes.

## Running the brief from this host

The app lives at `/opt/marketlens/app`; the browser is `ws://127.0.0.1:3000`.

```bash
cd /opt/marketlens/app
node --env-file=.env dist/src/brief.js examples/catalogue.csv examples/competitors.json
```

Run it twice. The first run is a baseline; the second produces findings.
