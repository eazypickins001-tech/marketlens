# Web portal

Next.js app: magic-link login, dashboard, confirm queue.

## Why it binds to loopback

`next start -H 127.0.0.1 -p 3100`. Nothing is published until a hostname and TLS
exist. Coolify's Traefik already reaches the host through
`host.docker.internal:host-gateway`, so a router can be added later without
changing this.

## Files

| Path | Purpose |
|---|---|
| `/opt/marketlens/web` | the app |
| `/opt/marketlens/web/.env.local` | secrets and config (Next reads this itself) |

## Required configuration

```bash
cat > /opt/marketlens/web/.env.local <<EOF
DATABASE_URL=postgres://marketlens:<password>@127.0.0.1:5433/marketlens
TENANT_KEY=ajira
AUTH_SECRET=$(openssl rand -base64 48)
ALLOWED_EMAILS=you@example.com
COOKIE_SECURE=false
RESEND_API_KEY=
BRIEF_MAIL_FROM=MarketLens <brief@ajira.online>
EOF
chmod 600 /opt/marketlens/web/.env.local
```

- `ALLOWED_EMAILS` is a comma-separated allowlist. **Empty locks everyone out** — deliberately, so a missing value cannot expose the portal.
- Without `RESEND_API_KEY`, the sign-in link is printed to the journal instead of emailed. Log in with:

  ```bash
  journalctl -u marketlens-web -n 30 --no-pager | grep 'magic link'
  ```

## Build and run

```bash
cd /opt/marketlens/web
npm ci && npm run build
install -m 644 /opt/marketlens/web/deploy/../../deploy/web/marketlens-web.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now marketlens-web.service
systemctl status marketlens-web --no-pager -n 5
```

## View it without exposing it

From your machine:

```bash
ssh -L 3100:127.0.0.1:3100 root@178.18.246.145
```

Then open <http://localhost:3100>.

## Later: a real hostname

Add a Traefik router for `marketlens.ajira.online` pointing at
`host.docker.internal:3100`, set `COOKIE_SECURE=true`, and restart the service.
Do that only once DNS and a certificate are in place — otherwise logins fail
silently because the cookie is refused.
