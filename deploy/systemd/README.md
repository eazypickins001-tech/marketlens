# Systemd schedule

Runs the brief every Monday at **08:00 Africa/Kigali**, independent of the
host's own timezone (this box runs CET).

## Install

```bash
install -m 644 /opt/marketlens/app/deploy/systemd/marketlens-brief.service /etc/systemd/system/
install -m 644 /opt/marketlens/app/deploy/systemd/marketlens-brief.timer   /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now marketlens-brief.timer
```

## Check

```bash
systemctl list-timers marketlens-brief.timer
systemctl status marketlens-brief.timer
```

## Run now (do not wait for Monday)

```bash
systemctl start marketlens-brief.service
journalctl -u marketlens-brief.service -n 40 --no-pager
```

## Failure signal

The brief exits non-zero when **every** configured source fails, so the unit
shows as `failed`:

```bash
systemctl --failed
```

A partial failure stays `succeeded` and is listed in the brief under
*Sources unavailable* — one dead competitor page must not stop the whole run.

## Deploying a change

The timer runs compiled code, so:

```bash
cd /opt/marketlens/app
npm ci --include=dev && npm run build
systemctl start marketlens-brief.service    # prove it still runs
```

## Uninstall

```bash
systemctl disable --now marketlens-brief.timer
rm /etc/systemd/system/marketlens-brief.{service,timer}
systemctl daemon-reload
```
