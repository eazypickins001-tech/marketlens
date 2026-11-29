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
| `/opt/marketlens/app/web` | the app |
| `/opt/marketlens/app/web/.env.local` | secrets and config (Next reads this itself) |

## Required configuration

```bash
cat > /opt/marketlens/app/web/.env.local <<EOF
DATABASE_URL=postgres://marketlens:<password>@127.0.0.1:5433/marketlens
TENANT_KEY=ajira
AUTH_SECRET=$(openssl rand -base64 48)
ALLOWED_EMAILS=you@example.com
COOKIE_SECURE=false
RESEND_API_KEY=
BRIEF_MAIL_FROM=MarketLens <brief@ajira.online>
EOF
chmod 600 /opt/marketlens/app/web/.env.local
```

- `ALLOWED_EMAILS` is a comma-separated allowlist. **Empty locks everyone out** - deliberately, so a missing value cannot expose the portal.
- Without `RESEND_API_KEY`, the sign-in link is printed to the journal instead of emailed. Log in with:

  ```bash
  journalctl -u marketlens-web -n 30 --no-pager | grep 'magic link'
  ```

## Build and run

```bash
cd /opt/marketlens/app/web
npm ci && npm run build
install -m 644 ../deploy/web/marketlens-web.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now marketlens-web.service
systemctl status marketlens-web --no-pager -n 5
```

## Live address

**https://marketlens.getajira.online**

Real certificate (Let's Encrypt, HTTP-01) covering both
`marketlens.getajira.online` and `marketlens.178.18.246.145.sslip.io`, HTTP
redirects to HTTPS, and port 3100 is not reachable from outside. Router:
`deploy/traefik/marketlens.yaml`.

DNS is a single **A record in Cloudflare** (`marketlens` → 178.18.246.145,
**proxy off**). Namecheap is only the registrar - do **not** add the domain to
Namecheap shared hosting, or nameservers move off Cloudflare and the Resend
SPF/MX records stop working.

## Email

Without `RESEND_API_KEY` the sign-in link is written to the journal:

```bash
journalctl -u marketlens-web -n 40 --no-pager | grep 'magic link'
```

To enable real mail:

1. Create a Resend account and an API key.
2. Either verify a sending domain, **or** use the test sender
   `onboarding@resend.dev`, which only delivers to the address that owns the key.
3. Set `RESEND_API_KEY` and `BRIEF_MAIL_FROM` in `.env.local`, restart the service.
4. Prove it:

```bash
cd /opt/marketlens/app/web
npm run mail:test -- geraldnoria@gmail.com
```

Resend's free tier covers 3,000 emails/month, which is more than this needs.

## Why the app binds to 10.0.0.1

Inside the Traefik container, `host.docker.internal` resolves to **10.0.0.1**
(docker0), not loopback. Binding `127.0.0.1` produced a 502. The unit sets
`BIND_HOST=10.0.0.1`; port 3100 is still closed to the internet.

## View it without exposing it

From your machine:

```bash
ssh -L 3100:127.0.0.1:3100 root@178.18.246.145
```

Then open <http://localhost:3100>.

## Later: a real hostname

Add a Traefik router for `marketlens.ajira.online` pointing at
`host.docker.internal:3100`, set `COOKIE_SECURE=true`, and restart the service.
Do that only once DNS and a certificate are in place - otherwise logins fail
silently because the cookie is refused.
