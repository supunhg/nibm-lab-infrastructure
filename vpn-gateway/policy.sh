#!/bin/sh
# NIBM VPN gateway policy: lab traffic -> Proton tunnel, fail-closed. Server's own traffic untouched.
# usage: policy.sh up|down     (installed by vpn-policy.service, independent of the tunnel = kill-switch)
WG=proton; T=51820; PROXY_UID=13
del() { while ip rule del "$@" 2>/dev/null; do :; done; }
ipt() { iptables -C "$@" 2>/dev/null || iptables -A "$@"; }
ipti() { iptables -C "$@" 2>/dev/null || iptables -I "$@"; }
# Owner-only Proton access (2026-12-20, managed by Claude). Only sources listed in ALLOW (plus the
# WireGuard "lan" tunnel) may use the proxy or route through Proton. Edit the file, then: policy.sh up
ALLOW=/opt/homelab/vpn-gateway/allowed-clients.txt
SQUID_ALLOW=/etc/squid/vpn-allowed.txt
allowed() { [ -f "$ALLOW" ] && sed 's/#.*//' "$ALLOW" | tr -s ' \t' '\n' | grep -E '^[0-9./]+$' || true; }
clear_tagged() {  # remove every rule this script tagged, so "up" can rebuild from the current list
  iptables-save -t filter | grep -- '--comment vpn-allow' | sed 's/^-A /-D /' | while read -r r; do eval iptables $r; done
}
case "$1" in
up)
  # table T: tunnel when up, otherwise unreachable (kill-switch)
  ip route replace unreachable default metric 4096 table $T
  del priority 800; del priority 900; del priority 950; del priority 1000; del priority 1001; del priority 1002
  ip rule add to 10.2.0.1 lookup $T priority 800              # Proton DNS
  for n in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 169.254.0.0/16; do
    ip rule add to $n lookup main priority 900                 # LAN/ZT/docker stay local
  done
  ip rule add fwmark 0xca6c lookup main priority 950   # WG outer packets never loop into the tunnel
  ip rule add uidrange $PROXY_UID-$PROXY_UID lookup $T priority 1000   # squid -> tunnel
  ip rule add iif ens192 lookup $T priority 1001                        # gateway clients -> tunnel
  ip rule add from 172.18.0.41 lookup $T priority 1002                   # sixtyhertz-tunnel container: campus blocks Cloudflare tunnel port 7844
  # NAT + forwarding for gateway clients
  iptables -t nat -C POSTROUTING -o $WG -j MASQUERADE 2>/dev/null || iptables -t nat -A POSTROUTING -o $WG -j MASQUERADE
  # forwarding into Proton: allowlisted sources only, everyone else dropped
  iptables -D DOCKER-USER -i ens192 -o $WG -j ACCEPT 2>/dev/null || true   # old allow-all rule
  clear_tagged
  iptables -I DOCKER-USER -i ens192 -o $WG -m comment --comment vpn-allow -j DROP
  for s in $(allowed); do
    iptables -I DOCKER-USER -i ens192 -o $WG -s "$s" -m comment --comment vpn-allow -j ACCEPT
  done
  ipti DOCKER-USER -i $WG -o ens192 -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT
  iptables -t mangle -C FORWARD -o $WG -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu 2>/dev/null || \
    iptables -t mangle -A FORWARD -o $WG -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu
  # squid egress kill-switch (belt and braces on top of routing)
  iptables -N VPNKS 2>/dev/null || iptables -F VPNKS
  for r in "-o $WG" "-o lo" "-m mark --mark 0xca6c" "-d 10.0.0.0/8" "-d 172.16.0.0/12" "-d 192.168.0.0/16"; do iptables -A VPNKS $r -j RETURN; done
  iptables -A VPNKS -j REJECT
  ipt OUTPUT -m owner --uid-owner $PROXY_UID -j VPNKS
  ip6tables -C OUTPUT -m owner --uid-owner $PROXY_UID ! -o lo -j REJECT 2>/dev/null || ip6tables -A OUTPUT -m owner --uid-owner $PROXY_UID ! -o lo -j REJECT
  # proxy port: allowlisted sources only (WireGuard clients arrive on "lan", which HL-INPUT already lets through)
  for src in 192.168.0.0/16 172.16.0.0/12 10.0.0.0/8; do   # remove the old campus-wide rules
    iptables -D HL-INPUT -p tcp --dport 3128 -s $src -j RETURN 2>/dev/null || true
  done
  for s in $(allowed); do
    iptables -I HL-INPUT 5 -p tcp --dport 3128 -s "$s" -m comment --comment vpn-allow -j RETURN
  done
  # squid's own ACL from the same list
  { echo "10.99.0.0/24"; echo "127.0.0.1"; allowed; } | sort -u > "$SQUID_ALLOW.tmp" && mv "$SQUID_ALLOW.tmp" "$SQUID_ALLOW"
  chmod 644 "$SQUID_ALLOW"
  systemctl is-active --quiet squid && squid -k reconfigure 2>/dev/null || true
  ;;
down)
  del priority 800; del priority 900; del priority 950; del priority 1000; del priority 1001; del priority 1002
  ip route flush table $T 2>/dev/null || true
  iptables -t nat -D POSTROUTING -o $WG -j MASQUERADE 2>/dev/null || true
  iptables -D DOCKER-USER -i ens192 -o $WG -j ACCEPT 2>/dev/null || true
  iptables -D DOCKER-USER -i $WG -o ens192 -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT 2>/dev/null || true
  iptables -t mangle -D FORWARD -o $WG -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu 2>/dev/null || true
  iptables -D OUTPUT -m owner --uid-owner $PROXY_UID -j VPNKS 2>/dev/null || true
  iptables -F VPNKS 2>/dev/null; iptables -X VPNKS 2>/dev/null
  ip6tables -D OUTPUT -m owner --uid-owner $PROXY_UID ! -o lo -j REJECT 2>/dev/null || true
  for src in 192.168.0.0/16 172.16.0.0/12 10.0.0.0/8; do
    iptables -D HL-INPUT -p tcp --dport 3128 -s $src -j RETURN 2>/dev/null || true
  done
  clear_tagged
  ;;
esac
