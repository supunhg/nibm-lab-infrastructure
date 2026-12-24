#!/bin/sh
# dashboard-stats: writes status-admin.json (host telemetry + all services), status-student.json
# and status-instructor.json (their services only) every $INTERVAL seconds.
# Needs: host /proc mounted read-only at /host/proc, and the homelab_default network
# for container-name resolution. No Docker socket.
set -u
OUT=${OUT:-/out}
INTERVAL=${INTERVAL:-15}
P=/host/proc

# id host port scope(a=admin only, i=admin+instructor, s=admin+instructor+student)
SERVICES='
authentik   authentik-server    9000  a
npm         nginx-proxy-manager 81    a
adguard     adguardhome         80    a
mesh        meshcentral         4430  a
portainer   portainer           9000  a
kuma        uptime-kuma         3001  a
beszel      beszel              8090  a
esxi        192.168.1.5       443   a
nas         192.168.1.20       5000  a
stirling    stirling-pdf        8080  s
forgejo     forgejo             3000  s
n8n         n8n                 5678  s
qdrant      qdrant              6333  s
qdranttoken qdrant              6333  s
forum       flarum              8000  s
minecraft   crafty_controller   25565 a
crafty      crafty_controller   8443  a
vault       vaultwarden         80    i
wiki        nginx-proxy-manager 443   a
speed       speedtest-tracker   80    s
tools       it-tools            80    s
dozzle      dozzle              8080  a
ntfy        ntfy                80    a
'

cpu_sample() { awk '/^cpu /{print $2+$3+$4+$5+$6+$7+$8+$9, $5+$6}' "$P/stat"; }
prev=$(cpu_sample)

mkdir -p "$OUT"
while :; do
  sleep "$INTERVAL"

  cur=$(cpu_sample)
  cpu=$(echo "$prev $cur" | awk '{dt=$3-$1; di=$4-$2; if (dt>0) printf "%d", (100*(dt-di)/dt)+0.5; else print 0}')
  prev=$cur
  mem=$(awk '/^MemTotal:/{t=$2} /^MemAvailable:/{a=$2} END{printf "%d", (100*(t-a)/t)+0.5}' "$P/meminfo")
  disk=$(df -P / | awk 'NR==2{sub("%","",$5); print $5}')
  up=$(awk '{printf "%d", $1}' "$P/uptime")
  load=$(awk '{printf "\"%s\",\"%s\",\"%s\"", $1, $2, $3}' "$P/loadavg")
  zt=$(awk 'NR>1 && $1 ~ /^zt/ {print $1; exit}' "$P/1/net/route")

  svc_a=""; svc_s=""; svc_i=""
  echo "$SERVICES" | while read -r id host port scope; do
    [ -n "$id" ] || continue
    if nc -z -w 3 "$host" "$port" 2>/dev/null; then v=1; else v=0; fi
    echo "$id $v $scope"
  done > "$OUT/.probe"

  svc_a=$(awk '{printf "%s\"%s\":%s", (NR>1?",":""), $1, $2}' "$OUT/.probe")
  svc_s=$(awk '$3=="s"{printf "%s\"%s\":%s", (n++?",":""), $1, $2}' "$OUT/.probe")
  svc_i=$(awk '$3!="a"{printf "%s\"%s\":%s", (n++?",":""), $1, $2}' "$OUT/.probe")
  now=$(date +%s)

  printf '{"t":%s,"host":{"cpu":%s,"mem":%s,"disk":%s,"uptime":%s,"load":[%s],"zt":"%s"},"svc":{%s}}\n' \
    "$now" "$cpu" "$mem" "$disk" "$up" "$load" "$zt" "$svc_a" > "$OUT/.status-admin.json"
  printf '{"t":%s,"svc":{%s}}\n' "$now" "$svc_s" > "$OUT/.status-student.json"
  printf '{"t":%s,"svc":{%s}}\n' "$now" "$svc_i" > "$OUT/.status-instructor.json"
  mv -f "$OUT/.status-admin.json" "$OUT/status-admin.json"
  mv -f "$OUT/.status-student.json" "$OUT/status-student.json"
  mv -f "$OUT/.status-instructor.json" "$OUT/status-instructor.json"
done
