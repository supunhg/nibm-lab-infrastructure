#!/bin/sh
# Build /etc/squid/lab-hosts from AdGuard's *.lab rewrites so proxy users can open home.lab, mesh.lab, ...
# (squid's own DNS goes to Proton, which knows nothing about .lab).
set -eu
SRC=/opt/homelab/adguard/conf/AdGuardHome.yaml
OUT=/etc/squid/lab-hosts
TMP=$(mktemp)
printf '127.0.0.1 localhost\n::1 localhost\n' > "$TMP"
awk '/- domain:/{d=$3} /answer:/{if (d ~ /\.lab$/ && d !~ /\*/) print $2, d}' "$SRC" | sort -u >> "$TMP"
install -m 644 "$TMP" "$OUT"; rm -f "$TMP"
