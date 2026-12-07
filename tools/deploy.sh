#!/usr/bin/env bash
# Puts the lab online on Cloudflare in one run: database, tables, pages + backend, owners' first passwords,
# optional e-mail and optional own domain. Safe to run again (it reuses the database and skips what is done).
# Needs: Node 20+, Python 3, a Cloudflare account on the Workers Paid plan (password hashing needs more CPU
# than the free plan's 10 ms). Guide: docs/DEPLOY_AR.md
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
# shellcheck source=tools/owner_passwords.sh
. tools/owner_passwords.sh
W="npx --yes wrangler@4"
say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

command -v node >/dev/null || die "Node.js غير مثبت — Node.js is missing (https://nodejs.org)"
command -v python3 >/dev/null || die "Python 3 غير مثبت — Python 3 is missing"

say "1/7 الدخول إلى Cloudflare — Signing in to Cloudflare"
if [ -z "${CLOUDFLARE_API_TOKEN:-}" ]; then $W whoami >/dev/null 2>&1 || $W login; fi
$W whoami >/dev/null 2>&1 || die "لم يكتمل الدخول — sign-in did not complete"

say "2/7 النطاق — Domain"
echo "اكتب نطاقكم (مثل vlab.example.com)، أو اتركه فارغًا لاستخدام العنوان المجاني على workers.dev."
read -r -p "Domain (empty = workers.dev): " DOMAIN
DOMAIN=$(printf '%s' "$DOMAIN" | tr 'A-Z' 'a-z' | sed 's#^https\?://##; s#/.*##')
if [ -n "$DOMAIN" ] && ! printf '%s' "$DOMAIN" | grep -Eq '^([a-z0-9-]+\.)+[a-z]{2,}$'; then die "نطاق غير صالح — invalid domain: $DOMAIN"; fi

MAIL=""
if [ -n "$DOMAIN" ]; then
  read -r -p "تفعيل البريد عبر Resend (استعادة كلمة المرور)؟ Enable e-mail via Resend? [y/N] " yn
  case "$yn" in y*|Y*|نعم*|ن*) MAIL="المعمل <no-reply@$DOMAIN>";; esac   # Resend verifies this same domain
fi

say "3/7 قاعدة البيانات — Database"
DBID=$($W d1 list --json 2>/dev/null | python3 -c 'import json,sys; print(next((d["uuid"] for d in json.load(sys.stdin) if d["name"]=="vlab"), ""))' || true)
if [ -z "$DBID" ]; then
  $W d1 create vlab >/dev/null
  DBID=$($W d1 list --json | python3 -c 'import json,sys; print(next(d["uuid"] for d in json.load(sys.stdin) if d["name"]=="vlab"))')
fi
echo "D1: $DBID"

say "4/7 ضبط worker/wrangler.toml — Writing the configuration"
DBID="$DBID" DOMAIN="$DOMAIN" MAIL="$MAIL" python3 - <<'PY'
import os, re
p = 'worker/wrangler.toml'; s = open(p, encoding='utf-8').read()
dom, mail = os.environ['DOMAIN'], os.environ['MAIL']
s = re.sub(r'^database_id = ".*"$', f'database_id = "{os.environ["DBID"]}"', s, flags=re.M)
s = re.sub(r'^SITE_URL = ".*"$', f'SITE_URL = "{"https://" + dom if dom else ""}"', s, flags=re.M)      # empty = the address in use
s = re.sub(r'^MAIL_FROM = ".*"$', f'MAIL_FROM = "{mail}"', s, flags=re.M)                                 # empty = no e-mail
s = re.sub(r'\n# own domain\n\[\[routes\]\]\n[^\n]*\n[^\n]*\n', '\n', s)                                  # replaced on every run
if dom: s = s.rstrip('\n') + f'\n\n# own domain\n[[routes]]\npattern = "{dom}"\ncustom_domain = true\n'
open(p, 'w', encoding='utf-8').write(s)
PY
grep -q REPLACE_WITH worker/wrangler.toml && die "بقيت قيمة REPLACE_WITH في wrangler.toml — a REPLACE_WITH value is left"

say "5/7 البناء والجداول والنشر — Build, tables, deploy"
VLAB_API=self python3 build.py >/dev/null
(cd worker && $W d1 migrations apply vlab --remote && $W deploy)

say "6/7 كلمتا مرور المالكَين الأوليتان — Owners' first passwords"
SEED=$(owner_seed "$ROOT")
if [ -n "$SEED" ]; then
  printf '%s' "$SEED" | (cd worker && $W secret put ADMIN_SEED >/dev/null)
  echo "  ضُبطت. بعد أول دخول احذف السر: npx wrangler secret delete ADMIN_SEED (من مجلد worker)"
fi

say "7/7 الأسرار الاختيارية — Optional keys"
if [ -n "$MAIL" ]; then
  read -r -s -p "  RESEND_API_KEY (فارغ للتخطي — empty to skip): " K; echo
  [ -n "$K" ] && printf '%s' "$K" | (cd worker && $W secret put RESEND_API_KEY >/dev/null)
fi
read -r -s -p "  ANTHROPIC_API_KEY للمتدرب الآلي (فارغ للتخطي — empty to skip): " K; echo
[ -n "$K" ] && printf '%s' "$K" | (cd worker && $W secret put ANTHROPIC_API_KEY >/dev/null)

say "تم — Done"
if [ -n "$DOMAIN" ]; then echo "الموقع: https://$DOMAIN"; else echo "الموقع: الرابط *.workers.dev الظاهر أعلاه في نتيجة deploy"; fi
echo "ارفع worker/wrangler.toml إلى GitHub لتنشر الأتمتة كل تحديث لاحق تلقائيًا (docs/DEPLOY_AR.md)."
