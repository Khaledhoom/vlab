#!/usr/bin/env bash
# Puts the full site (accounts, owners' dashboard, tickets, lessons) on an Ubuntu server, e.g. Oracle Cloud's free
# tier: Node.js 22 runs the same code as on Cloudflare (worker/node/server.mjs), Caddy serves it over HTTPS with a
# certificate it renews itself, systemd keeps it running, and a backup of the database is made every day.
# Run from the unpacked project folder:   sudo ./tools/oracle/install.sh
# Running it again installs a new version of the files, after a backup, and keeps the data and settings.
# Guide: docs/ORACLE_AR.md
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC=$PWD APP=/opt/vlab ETC=/etc/vlab
# shellcheck source=tools/owner_passwords.sh
. tools/owner_passwords.sh
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = 0 ] || die "شغّله بـ sudo — run it with sudo"
. /etc/os-release; [ "$ID" = ubuntu ] || die "هذا السكربت لـ Ubuntu — this script is for Ubuntu (found: $ID)"
[ -f worker/node/server.mjs ] && [ -f build.py ] || die "شغّله من مجلد المشروع — run it from the project folder"

say "1/7 Node.js 22 وCaddy وPython — Node.js 22, Caddy, Python"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq curl ca-certificates gnupg python3 rsync iptables-persistent >/dev/null
node_ok() { command -v node >/dev/null && node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; }
if ! node_ok; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash - >/dev/null
  apt-get install -y -qq nodejs >/dev/null
fi
node_ok || die "تعذّر تثبيت Node.js 22.13 أو أحدث — could not install Node.js 22.13+"
if ! command -v caddy >/dev/null; then
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy >/dev/null
fi
echo "node $(node -v), $(caddy version | cut -d' ' -f1)"

say "2/7 العنوان — Address"
CURRENT=$(sed -n 's#^SITE_URL=https://##p' "$ETC/vlab.env" 2>/dev/null || true)
IP=$(curl -fsS --max-time 10 https://api.ipify.org || true)
DEFAULT=${CURRENT:-${IP:+${IP//./-}.sslip.io}}
echo "نطاقكم إن وُجد (مثل vlab.example.com)، أو Enter لـ: ${DEFAULT:-?}"
read -r -p "Address [$DEFAULT]: " HOST
HOST=$(printf '%s' "${HOST:-$DEFAULT}" | tr 'A-Z' 'a-z' | sed 's#^https\?://##; s#/.*##')
printf '%s' "$HOST" | grep -Eq '^([a-z0-9-]+\.)+[a-z]{2,}$' || die "عنوان غير صالح — invalid address: $HOST"

say "3/7 الملفات والبناء — Files and build"
id vlab >/dev/null 2>&1 || useradd --system --home "$APP" --shell /usr/sbin/nologin vlab
if systemctl is-active --quiet vlab; then systemctl kill -s USR2 vlab; sleep 3; echo "نسخة احتياطية قبل التحديث — backup taken"; fi
mkdir -p "$APP"
rsync -a --delete --exclude .git --exclude dist "$SRC/" "$APP/"
(cd "$APP" && VLAB_API=self python3 build.py >/dev/null)
chown -R root:root "$APP" && chmod -R a+rX "$APP"

say "4/7 الإعدادات وكلمتا مرور المالكَين — Settings and the owners' passwords"
mkdir -p "$ETC"
if [ -f "$ETC/vlab.env" ]; then
  sed -i "s#^SITE_URL=.*#SITE_URL=https://$HOST#" "$ETC/vlab.env"
  echo "الإعدادات موجودة وحُدّث العنوان فقط — settings kept, address updated ($ETC/vlab.env)"
else
  SEED=$(owner_seed "$APP")
  { echo "SITE_URL=https://$HOST"
    echo "AI_MODEL=claude-sonnet-5-5"
    echo "ADMIN_SEED_B64=$(printf '%s' "$SEED" | base64 -w0)"
    echo "# Optional: e-mail (Resend) and the AI assistant. Restart after editing: sudo systemctl restart vlab"
    echo "# MAIL_FROM=المعمل <no-reply@$HOST>"
    echo "# RESEND_API_KEY="
    echo "# ANTHROPIC_API_KEY="
  } > "$ETC/vlab.env"
fi
chown root:vlab "$ETC/vlab.env" && chmod 640 "$ETC/vlab.env"

say "5/7 الخدمة — Service"
cat > /etc/systemd/system/vlab.service <<UNIT
[Unit]
Description=Virtual Engineering Lab
After=network-online.target
Wants=network-online.target

[Service]
User=vlab
Group=vlab
WorkingDirectory=$APP
EnvironmentFile=$ETC/vlab.env
Environment=VLAB_DATA=/var/lib/vlab
StateDirectory=vlab
StateDirectoryMode=0750
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning worker/node/server.mjs
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
PrivateDevices=true
ProtectKernelTunables=true
ProtectControlGroups=true
RestrictSUIDSGID=true

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable --quiet vlab
systemctl restart vlab

say "6/7 HTTPS والجدار الناري — HTTPS and firewall"
cat > /etc/caddy/Caddyfile <<CADDY
$HOST {
	@pages not path /api/ai
	encode @pages zstd gzip          # the assistant's answer streams word by word: never held back for compression
	reverse_proxy 127.0.0.1:8787
}
CADDY
for port in 80 443; do
  iptables -C INPUT -p tcp --dport $port -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport $port -j ACCEPT
done
netfilter-persistent save >/dev/null 2>&1 || true
systemctl enable --quiet caddy
systemctl reload caddy 2>/dev/null || systemctl restart caddy

say "7/7 الفحص — Check"
for _ in $(seq 1 20); do curl -fsS -o /dev/null --max-time 3 http://127.0.0.1:8787/login && break; sleep 1; done
curl -fsS -o /dev/null --max-time 3 http://127.0.0.1:8787/login || die "الخدمة لا تعمل — the service is not running: journalctl -u vlab -n 50"
echo "الخدمة تعمل — the service is running"
CODE=""
for _ in $(seq 1 30); do CODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "https://$HOST/login" || true); [ "$CODE" = 200 ] && break; sleep 3; done
if [ "$CODE" = 200 ]; then
  say "تم — Done:  https://$HOST"
  echo "بعد أول دخول للمالكَين احذف سطر ADMIN_SEED_B64 من $ETC/vlab.env ثم: sudo systemctl restart vlab"
else
  say "الخدمة تعمل، لكن https://$HOST لا يُفتح من الإنترنت بعد"
  echo "افتح المنفذين 80 و443 في Oracle Cloud: Networking ← Virtual Cloud Networks ← (شبكة السيرفر) ← Security Lists ← Add Ingress Rules"
  echo "  Source CIDR 0.0.0.0/0 ، TCP ، Destination Port 80 ثم 443. بعدها تصدر الشهادة تلقائيًا خلال دقيقة: sudo journalctl -u caddy -f"
fi
