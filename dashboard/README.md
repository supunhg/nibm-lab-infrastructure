# NIBM homelab dashboard (home.lab)

Static square-edged dashboard (`site/`) on `nginx:1.28-alpine`; `dashboard-stats` (alpine, `stats/collect.sh`) writes `run/status-*.json` every 15 s from read-only host `/proc` + TCP probes. No Docker socket.

- Run: `cd /opt/homelab && docker compose up -d dashboard dashboard-stats`
- Views: `:80` admin (telemetry + all services), `:8080` student. NPM `home.lab.conf` maps the `homelab-admins` Authentik group to `:80`, everyone else to `:8080`.
- Edit services: `site/config.admin.json` / `site/config.student.json` (tiles) + `SERVICES` in `stats/collect.sh` (probes, `s` = visible to students).
- Deploy a change: copy files to `/opt/homelab/dashboard/`, bump `?v=N` in `site/index.html`; no restart needed (restart `dashboard-stats` after editing `collect.sh`).
- No build step; no external fonts/CDNs (works offline on campus).
