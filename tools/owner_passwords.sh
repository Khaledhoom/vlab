# shellcheck shell=bash
# Shared by tools/deploy.sh and tools/oracle/install.sh: asks for the owners' first passwords, checks each with the
# site's own rules (worker/src/core.js pwProblem), and prints the ADMIN_SEED JSON, or nothing if both were skipped.
# usage: SEED=$(owner_seed "<repo root>")
owner_seed() {
  local root=$1 p1 p2
  echo "لا تستخدم كلمات المرور المكتوبة في وثيقة المتطلبات، فقد أصبحت مكشوفة." >&2
  echo "10 أحرف على الأقل، حروف وأرقام، ولا تحتوي اسم المستخدم. اتركها فارغة للتخطي." >&2
  ask() {   # $1 = user name → a checked password, or nothing to skip
    local a b
    while true; do
      read -r -s -p "  $1: " a; echo >&2
      [ -z "$a" ] && return 0
      read -r -s -p "  $1 (مرة أخرى — again): " b; echo >&2
      [ "$a" != "$b" ] && { echo "  غير متطابقتين — they differ" >&2; continue; }
      node --input-type=module -e "import('$root/worker/src/core.js').then(m => { const r = m.pwProblem(process.argv[1], process.argv[2]); if (r) { console.error('  ' + r); process.exit(1); } })" "$a" "$1" \
        && { printf '%s' "$a"; return 0; }
    done
  }
  p1=$(ask rakan); p2=$(ask ali)
  [ -z "$p1$p2" ] && return 0
  P1="$p1" P2="$p2" python3 -c 'import json,os; print(json.dumps([{"username":u,"password":os.environ[k]} for u,k in (("rakan","P1"),("ali","P2")) if os.environ[k]], ensure_ascii=False))'
}
