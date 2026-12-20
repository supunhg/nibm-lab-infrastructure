# VPN gateway: owner-only Proton exit

The server keeps a WireGuard tunnel to Proton VPN (`proton`). **Only selected machines** may use it, either through the Squid proxy (`:3128`) or by routing through the server. Everyone else on the campus network is refused, and the server's own traffic is unaffected.

| File | Installed at | Purpose |
|---|---|---|
| `policy.sh` | `/opt/homelab/vpn-gateway/policy.sh` | Routing rules, kill-switch and the allowlist firewall (`up` / `down`) |
| `allowed-clients.example.txt` | `/opt/homelab/vpn-gateway/allowed-clients.txt` | **The allowlist**: one IP or CIDR per line |
| `squid.conf` | `/etc/squid/squid.conf` | Proxy that sends traffic out through Proton. Accepts only the allowlist. |
| `lab-hosts.sh` | `/opt/homelab/vpn-gateway/lab-hosts.sh` | Lets proxy users open `*.lab` names (Squid's DNS goes to Proton) |
| `watchdog.sh` + `vpn-watchdog.*` | `/opt/homelab/vpn-gateway/`, `/etc/systemd/system/` | Every minute: restore missing rules, and rotate the endpoint port if the tunnel stalls |
| `vpn-policy.service` | `/etc/systemd/system/` | Runs `policy.sh up` at boot |

## Who can use Proton

1. **WireGuard "lan" peers (`10.99.0.0/24`)**: always. A key per device; this is the strong option.
2. **IPs listed in `allowed-clients.txt`**: convenient for fixed desktops. Anyone who can take that IP on the network gets in, so use WireGuard for laptops.

## Add or remove a machine

```sh
sudo nano /opt/homelab/vpn-gateway/allowed-clients.txt     # add or remove a line
sudo /opt/homelab/vpn-gateway/policy.sh up                 # apply (safe to re-run)
```

`policy.sh up` rebuilds every rule tagged `vpn-allow` (proxy port and forwarding into Proton) and `/etc/squid/vpn-allowed.txt`, then reloads Squid.

## Check

```sh
sudo iptables -S | grep vpn-allow              # one ACCEPT/RETURN per allowed IP, plus one DROP
cat /etc/squid/vpn-allowed.txt
sudo tail -f /var/log/squid/access.log         # who used the proxy, and for what
curl -x http://<server>:3128 https://ipinfo.io/country    # from an allowed machine: the Proton exit country
```

## Add a WireGuard device

Generate a key pair on the device. Add a `[Peer]` with its public key and a free `10.99.0.x/32` to `/etc/wireguard/lan.conf`, then run `sudo systemctl restart wg-quick@lan`. On the device, set `Endpoint = <server>:51821`, use the server's public key, and set `AllowedIPs = 0.0.0.0/0` (everything through Proton) or `10.99.0.1/32` (proxy only).
