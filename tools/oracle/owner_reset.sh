#!/usr/bin/env bash
# New sign-in details for an owner (rakan / ali, or the name it was changed to), typed on the server: a new password,
# and a new user name if wanted. Nothing is written to the repository or to the settings file.
# usage: cd ~/vlab && sudo ./tools/oracle/owner_reset.sh
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "Run with sudo."; exit 1; }
APP=/opt/vlab DATA=/var/lib/vlab
[ -f "$APP/tools/oracle/owner_reset.mjs" ] || { echo "Run ./tools/oracle/install.sh first (after git pull)."; exit 1; }
read -r -p "اسم المستخدم الحالي للمالك (مثل rakan أو ali): " CUR
read -r -p "اسم مستخدم جديد (Enter لإبقائه كما هو): " NEW
echo "كلمة المرور: 10 أحرف على الأقل، حروف وأرقام، ولا تحتوي اسم المستخدم. الكتابة لا تظهر، وهذا طبيعي. Enter وحده يولّد كلمة قوية."
read -r -s -p "كلمة المرور الجديدة: " P1; echo
if [ -z "$P1" ]; then
  P1="Vlab-$(node -e "process.stdout.write(require('crypto').randomBytes(6).toString('hex'))")-7"
  printf '\033[1mكلمة المرور الجديدة: %s\033[0m  ← احفظها الآن\n' "$P1"
else
  read -r -s -p "أعدها مرة أخرى: " P2; echo
  [ "$P1" = "$P2" ] || { echo "غير متطابقتين — لم يتغير شيء."; exit 1; }
fi
CUR="$CUR" NEW="$NEW" P1="$P1" python3 -c 'import json,os; print(json.dumps({"user":os.environ["CUR"],"newUser":os.environ["NEW"],"password":os.environ["P1"]}))' \
  | sudo -u vlab node --no-warnings "$APP/tools/oracle/owner_reset.mjs" "$DATA"
