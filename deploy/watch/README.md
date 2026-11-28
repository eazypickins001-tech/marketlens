# Watch engine — deployment target 84.247.129.45

Runs `changedetection.io` + its Chrome driver on the existing Contabo VPS.
No Postgres here: changedetection keeps its own JSON datastore. Our facts DB
lives with the app, not with the Watch engine.

## Why this host

- It already runs Docker (SocialFlow, cloudflared containers).
- It is **not** 178.18.246.145, which serves FleetOps for a live customer.

## Security rule

`changedetection.io` ships with **no authentication**. It must never be
reachable from the internet directly.

This compose file binds to `127.0.0.1:5000`. Reach it by either:

1. **SSH tunnel** — `ssh -L 5000:127.0.0.1:5000 root@84.247.129.45`, then
   browse `http://localhost:5000`.
2. **Cloudflare Tunnel + Access** — add a hostname to the existing cloudflared
   container, then put Cloudflare Access (email OTP) in front of it.

Do not add a `ports: - "5000:5000"` mapping.

## Deploy

```bash
ssh root@<host>                       # port TBC — 22/2222/2022 are closed
mkdir -p /opt/marketlens/watch
scp docker-compose.yml root@<host>:/opt/marketlens/watch/
ssh root@<host> 'cd /opt/marketlens/watch && docker compose up -d'
ssh root@<host> 'docker compose -f /opt/marketlens/watch/docker-compose.yml ps'
```

## Verify

1. Toggle a watch with the `Re-stock & Price detection` option.
2. Set the fetcher to **Playwright/Chrome** on that watch.
3. Confirm the extracted text contains a price, not an empty shell.
4. Confirm the other containers on the host are untouched:
   `docker ps --format '{{.Names}}\t{{.Status}}'`

## Updating

```bash
docker compose pull && docker compose up -d
```

## Rollback

```bash
docker compose down          # keeps the cdata volume
```

The datastore volume is the only state. Back it up before any major upgrade:
`docker run --rm -v marketlens_cdata:/data -v $PWD:/backup alpine tar czf /backup/cdata.tgz -C /data .`
