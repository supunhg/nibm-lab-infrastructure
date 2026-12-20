#!/bin/sh
# Tunnel watchdog: if Proton DNS is unreachable through the tunnel, rotate the endpoint port
# (campus NAT sometimes keeps a dead mapping; a new port forces a fresh one).
WG=proton
# Policy rules missing (e.g. wiped by a networkd restart)? Put them back first.
ip rule | grep -q "lookup 51820" || { /opt/homelab/vpn-gateway/policy.sh up; logger -t vpn-watchdog "policy rules were missing, restored"; }
PEER=$(wg show $WG peers | head -1); [ -z "$PEER" ] && exit 0
ok() { ping -c2 -W2 -I $WG 10.2.0.1 >/dev/null 2>&1; }
ok && exit 0
HOST=$(wg show $WG endpoints | awk '{print $2}' | sed 's/:[0-9]*$//')
for p in 4500 1224 88 500 51820; do
  wg set $WG peer "$PEER" endpoint "$HOST:$p"; sleep 3
  if ok; then logger -t vpn-watchdog "tunnel recovered on port $p"; exit 0; fi
done
logger -t vpn-watchdog "tunnel still down after port rotation (kill-switch holding)"
