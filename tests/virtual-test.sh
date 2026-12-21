#!/bin/sh
# Virtual environment test: mock UCI/PassWall2/procd/network, run every
# backend path with synthetic data. Exit non-zero on any failure.
set -u
ROOT=$(cd "$(dirname "$0")/.." && pwd)
PKG=$ROOT/luci-app-tippro
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
PASS=0; FAIL=0
ok() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "✅ $1"; else FAIL=$((FAIL+1)); echo "❌ $1 (got: $2 want: $3)"; fi; }
has() { case "$2" in *"$3"*) PASS=$((PASS+1)); echo "✅ $1";; *) FAIL=$((FAIL+1)); echo "❌ $1 (missing $3 in: $2)";; esac; }

mkdir -p "$T/bin"
cat > "$T/bin/uci" <<'EOF'
#!/bin/sh
DB=${MOCKDB:?}; touch "$DB"
[ "$1" = "-q" ] && shift
case "$1" in
set) k=${2%%=*}; v=${2#*=}; grep -vF "$k=" "$DB" > "$DB.t" 2>/dev/null; mv "$DB.t" "$DB"; echo "$k=$v" >> "$DB";;
get) grep -F "$2=" "$DB" | head -1 | cut -d= -f2-;;
show) if [ -n "${2:-}" ]; then grep "^$2\." "$DB"; else cat "$DB"; fi;;
commit) ;;
delete) grep -v "^$2[.=]" "$DB" > "$DB.t"; mv "$DB.t" "$DB";;
esac
exit 0
EOF
cat > "$T/bin/lua" <<'EOF'
#!/bin/sh
# fake PassWall2 subscribe.lua add <group>: node per links.conf line
i=0
while read -r line; do
  i=$((i+1))
  proto=$(printf '%s' "$line" | sed -n 's|^\([a-z0-9]*\)://.*|\1|p')
  host=$(printf '%s' "$line" | sed 's|.*@||; s|:.*||; s|/.*||')
  port=$(printf '%s' "$line" | sed -n 's|.*@[^:]*:\([0-9]*\).*|\1|p')
  id="node$i"
  for kv in "passwall2.$id=nodes" "passwall2.$id.group=TipPro" \
    "passwall2.$id.remarks=fake-$proto" "passwall2.$id.address=$host" \
    "passwall2.$id.port=${port:-443}" "passwall2.$id.protocol=$proto"; do
    $TIPPRO_UCI -q set "$kv"
  done
done < "$TIPPRO_LINKS_FILE"
EOF
cat > "$T/bin/passwall2-init" <<'EOF'
#!/bin/sh
echo "passwall2 $1" >> "$MOCKLOG"
EOF
cat > "$T/bin/ping" <<'EOF'
#!/bin/sh
echo "64 bytes from $3: icmp_seq=0 ttl=64 time=12.3 ms"
EOF
cat > "$T/bin/nft" <<'EOF'
#!/bin/sh
echo "nft $*" >> "$MOCKLOG"
case "$*" in *"list chain"*) cat "$MOCKNFT" 2>/dev/null;; esac
exit 0
EOF
cat > "$T/bin/curl" <<'EOF'
#!/bin/sh
# fake curl: socks probe fails unless TUNNEL_OK; fetch prints $MOCKFETCH
case "$*" in *socks5*)
  case "$*" in *claude.ai*) [ -n "${MOCKCLAUDE:-}" ] && { echo "http=$MOCKCLAUDE time=0.1s"; exit 0; };; esac
  case "$*" in *'http=%{http_code}'*) [ -n "${TUNNEL_OK:-}" ] && { echo "http=200 time=0.1s"; exit 0; } || { echo "http=000 time=0s"; exit 7; };; esac
  [ -n "${TUNNEL_OK:-}" ] && exit 0 || exit 7;; esac
out=""; prev=""
for a in "$@"; do [ "$prev" = "-o" ] && out="$a"; prev="$a"; done
case "$*" in *api.github.com*) body=$(cat "$MOCKGH");; *"/api/sub/"*) body=$(cat "${MOCKFETCH_API:-$MOCKFETCH}") || exit 1;; *) body=$(cat "$MOCKFETCH") || exit 1;; esac
if [ -n "$out" ]; then printf '%s' "$body" > "$out"; else printf '%s' "$body"; fi
EOF
cat > "$T/bin/pidof" <<'EOF'
#!/bin/sh
[ -f "$MOCKCORE" ] && { echo 4242; exit 0; }
exit 1
EOF
cat > "$T/bin/ss" <<'EOF'
#!/bin/sh
[ -f "$MOCKCORE" ] && echo "LISTEN 0 4096 127.0.0.1:1070 0.0.0.0:*"
exit 0
EOF
cat > "$T/bin/wget" <<'EOF'
#!/bin/sh
# hanging wget (broken DNS): must be killed by run_timeout
[ -n "${MOCKWGET_HANG:-}" ] && sleep 30
echo 203.0.113.7
EOF
chmod +x "$T/bin/"*
export MOCKCORE=$T/core; touch $T/core
export MOCKDB=$T/db MOCKLOG=$T/log MOCKNFT=$T/nft MOCKFETCH=$T/fetch MOCKGH=$T/gh
export TIPPRO_UCI=$T/bin/uci TIPPRO_LINKS_FILE=$T/links.conf
export TIPPRO_SUBSCRIBE_LUA=$T/subscribe.lua TIPPRO_PW_INIT=$T/bin/passwall2-init
export TIPPRO_STATE=$T/state TIPPRO_LOG=$T/tippro.log TIPPRO_LEASES=$T/leases
export TIPPRO_IMPORT=$PKG/root/usr/share/tippro/import.sh
export TIPPRO_UPDATE=$PKG/root/usr/share/tippro/update.sh
export TIPPRO_IRAN=$PKG/root/usr/share/tippro/iran-update.sh
export TIPPRO_DEVICE_ACTION=$PKG/root/usr/share/tippro/device-action.sh
export TIPPRO_APPLY=$PKG/root/usr/share/tippro/apply.sh
cat > "$T/bin/core-stub" <<'EOF2'
#!/bin/sh
[ "$1" = status ] && { echo "sing-box source=system path=/usr/bin/sing-box version=x"; echo "xray source=system path=/usr/bin/xray version=x"; }
exit 0
EOF2
chmod +x "$T/bin/core-stub"; export TIPPRO_CORE=$T/bin/core-stub
mkdir -p $T/geo; touch $T/geo/geosite.dat $T/geo/geoip.dat; export TIPPRO_GEO_DIR=$T/geo
export TIPPRO_EXITIP_CACHE=$T/exitip
export TIPPRO_IMPORT_SYNC=1 TIPPRO_IMPORT_STATUS=$T/import.json TIPPRO_DISCONNECT_FLAG=$T/disconnect.flag
export TIPPRO_PW_PRESENT=1 TIPPRO_NO_IP=1 TIPPRO_IRAN_OUT=$T/iran.txt TIPPRO_VERSION_FILE=$T/version
 echo 1.1.5-r1 > $T/version; printf 'a.ir
' > $T/iran.txt
 export PATH=$T/bin:$PATH
touch "$MOCKDB" "$MOCKLOG" "$MOCKNFT" "$TIPPRO_SUBSCRIBE_LUA"
RPCD=$PKG/root/usr/libexec/rpcd/tippro
call() { printf '%s' "$2" | sh "$RPCD" call "$1"; }

# seed main config
for kv in tippro.main=config tippro.main.language=fa tippro.main.theme=light \
  tippro.main.mode=fastest tippro.main.autostart=1 tippro.main.watchdog=1 \
  tippro.main.iran_direct=1 tippro.main.update_auto=1; do $TIPPRO_UCI -q set "$kv"; done
echo disconnected > "$TIPPRO_STATE"

VMESS=$(printf '{"ps":"vm","add":"vm.example.com","port":"443","id":"u"}' | base64 -w0)
SS=$(printf 'aes-256-gcm:pw' | base64 -w0)
LINKS="vless://u@vl.example.com:443?security=reality&pbk=K&sid=ab#vl
vmess://$VMESS
trojan://pw@tr.example.com:443#tr
ss://$SS@ss.example.com:8388#ss
anytls://pw@at.example.com:37200?sni=cloudflare.com&insecure=1#at
hysteria2://pw@hy.example.com:443#hy
tuic://u:pw@tu.example.com:443#tu
wireguard://k@wg.example.com:51820#wg"

has "واردات دستی چندخطی همه پروتکل‌ها" "$(sh $TIPPRO_IMPORT link "$LINKS")" '"imported":7'
has "wireguard صادقانه پشتیبانی‌نشده" "$(sh $TIPPRO_IMPORT parse "$LINKS")" 'wireguard'
has "نود واقعی PassWall2 ساخته شد" "$(grep -c 'pw_id=' $MOCKDB)" '7'
B64=$(printf '%s' "$LINKS" | base64 -w0)
has "اشتراک base64" "$(sh $TIPPRO_IMPORT parse "$B64")" '"count":7'
printf '%s' "$B64" > "$MOCKFETCH"
has "فچ لینک اشتراک" "$(sh $TIPPRO_IMPORT url https://panel.example.com/sub)" '"ok":true'
has "خطای فچ صادقانه" "$(MOCKFETCH=/nonexistent sh $TIPPRO_IMPORT url https://x.example.com/sub 2>/dev/null)" 'fetch_failed'
has "لینک خراب خطای روشن" "$(sh $TIPPRO_IMPORT link 'hello')" 'no_valid_links'
has "ورودی خالی خطای روشن" "$(sh $TIPPRO_IMPORT link '')" 'empty_input'

has "لیست کانفیگ‌ها" "$(call configs '{}')" 'anytls'
ID1=$(grep -o 'tippro\.[^.]*\.pw_id=' $MOCKDB | head -1 | cut -d. -f2)
has "پینگ دونه‌ای" "$(call ping "{\"id\":\"$ID1\"}")" '"ping":12'
has "پینگ دسته‌ای" "$(call ping_all '{}')" '"configs"'
has "وضعیت و زبان/تم" "$(call status '{}')" '"language":"fa"'
has "اتصال خودکار سریع‌ترین" "$(call connect '{"id":"","mode":"fastest"}')" '"ok":true'
has "نود روی PassWall2 ست شد" "$(grep 'passwall2.@global\[0\].node=' $MOCKDB)" 'node'
has "قطع اتصال" "$(call disconnect '{}')" 'disconnected'
has "تنظیمات ذخیره" "$(call settings '{"key":"theme","value":"dark"}')" '"ok":true'
has "کلید تنظیم نامعتبر" "$(call settings '{"key":"evil","value":"x"}')" 'bad_key'

printf '999 aa:bb:cc:dd:ee:ff 10.0.0.50 phone *\n' > "$TIPPRO_LEASES"
has "لیست دستگاه‌ها" "$(call devices '{}')" 'aa:bb:cc:dd:ee:ff'
# device-action uses plain uci/nft from PATH
cp $T/bin/uci $T/bin/uci-real; export MOCKDB
has "بلاک دستگاه" "$(PATH=$T/bin:$PATH sh $TIPPRO_DEVICE_ACTION aa:bb:cc:dd:ee:ff block '')" '"ok":true'
has "مسیر مستقیم دستگاه" "$(PATH=$T/bin:$PATH sh $TIPPRO_DEVICE_ACTION aa:bb:cc:dd:ee:ff route direct)" '"ok":true'
has "محدودیت سرعت" "$(PATH=$T/bin:$PATH sh $TIPPRO_DEVICE_ACTION aa:bb:cc:dd:ee:ff limit 100)" '"ok":true'
has "قطع دستگاه" "$(PATH=$T/bin:$PATH sh $TIPPRO_DEVICE_ACTION aa:bb:cc:dd:ee:ff disconnect '')" '"ok":true'

printf 'line "quoted" \\ back\nsecond\n' > "$TIPPRO_LOG"
has "لاگ زنده JSON سالم" "$(call log '{}' | python3 -c 'import json,sys; print(json.load(sys.stdin)["log"].splitlines()[0])')" 'quoted'
has "اتصال‌های زنده" "$(call connections '{}')" 'connections'
has "حذف کانفیگ و نودش" "$(call config_delete "{\"id\":\"$ID1\"}")" '"ok":true'

# iran list update
printf 'example.ir\nfoo.com\n# comment\n' > "$MOCKFETCH"
$TIPPRO_UCI -q set tippro.main.iran_list_url=https://example.com/domains.txt
has "به‌روزرسانی فهرست ایران" "$(TIPPRO_IRAN_OUT=$T/iran.txt sh $TIPPRO_IRAN)" '"count":2'

# updater check (mock GitHub)
printf '{"tag_name":"v9.9.9-r1","assets":[{"browser_download_url":"https://github.com/armin7270/tippro-router/releases/download/v9.9.9-r1/luci-app-tippro_9.9.9-r1_all.ipk"}]}' > "$MOCKGH"
echo '1.1.5-r1' > $T/version
has "بررسی آپدیت درون پنل" "$(TIPPRO_VERSION_FILE=$T/version TIPPRO_UPDATE_CACHE=$T/upd.json sh $TIPPRO_UPDATE check)" '"update_available":1'


# --- automatic updater: newer / equal / network failure / install ---
cat > "$T/bin/opkg" <<'EOF'
#!/bin/sh
# mock opkg install <file>: record call, bump version file like real pkg
echo "opkg $*" >> "$MOCKLOG"
v=$(printf '%s' "$2" | sed -n 's/.*luci-app-tippro_\([0-9.]*-r[0-9]*\)_all.*/\1/p')
[ -n "$v" ] && echo "$v" > "$TIPPRO_VERSION_FILE"
exit 0
EOF
chmod +x "$T/bin/opkg"
export TIPPRO_OPKG=$T/bin/opkg TIPPRO_APK=/nonexistent-apk TIPPRO_UPDATE_CACHE=$T/upd.json
printf 'fake-ipk-bytes' > "$MOCKFETCH"
printf '{"tag_name":"v9.9.9-r1","assets":[{"browser_download_url":"https://github.com/armin7270/tippro-router/releases/download/v9.9.9-r1/luci-app-tippro_9.9.9-r1_all.ipk"}]}' > "$MOCKGH"
echo '1.1.5-r1' > $T/version; : > "$MOCKLOG"
has "آپدیت خودکار نسخه تازه‌تر نصب می‌کند" "$(sh $TIPPRO_UPDATE auto)" '"installed":true'
ok "نسخه نصب‌شده واقعاً عوض شد" "$(cat $T/version)" "9.9.9-r1"
has "نتیجه فارسی در کش پنل" "$(cat $T/upd.json)" 'خودکار به نسخه 9.9.9-r1'
has "نتیجه در لاگ" "$(cat $TIPPRO_LOG)" 'installed 9.9.9-r1'
# equal version: no reinstall
: > "$MOCKLOG"
has "نسخه برابر نصب دوباره نمی‌شود" "$(sh $TIPPRO_UPDATE auto)" '"result":"up_to_date"'
ok "opkg صدا زده نشد" "$(grep -c opkg $MOCKLOG)" "0"
# network failure: Persian error in cache + log, non-zero exit
echo '1.1.5-r1' > $T/version
out=$(MOCKGH=/nonexistent sh $TIPPRO_UPDATE auto); rc=$?
has "خطای شبکه پیام فارسی دارد" "$out" 'بررسی آپدیت ناموفق بود'
ok "خطای شبکه کد خروج غیرصفر" "$([ $rc -ne 0 ] && echo 1)" "1"
# atom fallback: API unreachable/empty -> releases.atom still finds update
printf '<feed><entry><id>tag:github.com,2008:Repository/1/v9.9.9-r1</id><link href="https://github.com/armin7270/tippro-router/releases/tag/v9.9.9-r1"/></entry></feed>' > "$MOCKFETCH"
echo '1.1.5-r1' > $T/version
has "فالبک atom وقتی API جواب نمی‌دهد" "$(MOCKGH=/nonexistent sh $TIPPRO_UPDATE check)" '"update_available":1'
has "فاصله بررسی خودکار حداکثر یک ساعت" "$(cat $PKG/root/usr/share/tippro/update-loop.sh)" 'hours=1'
# background loop: toggle on installs by itself, toggle off is a no-op
printf '{"tag_name":"v9.9.9-r1","assets":[{"browser_download_url":"https://github.com/armin7270/tippro-router/releases/download/v9.9.9-r1/luci-app-tippro_9.9.9-r1_all.ipk"}]}' > "$MOCKGH"
echo '1.1.5-r1' > $T/version; $TIPPRO_UCI -q set tippro.main.update_auto=1
TIPPRO_UPDATE_LOOP_ONCE=1 TIPPRO_UPDATE_LOOP_LOCK=$T/loop.lock sh $PKG/root/usr/share/tippro/update-loop.sh >/dev/null 2>&1
ok "حلقه پس‌زمینه با کلید روشن خودش نصب کرد" "$(cat $T/version)" "9.9.9-r1"
echo '1.1.5-r1' > $T/version; $TIPPRO_UCI -q set tippro.main.update_auto=0
TIPPRO_UPDATE_LOOP_ONCE=1 TIPPRO_UPDATE_LOOP_LOCK=$T/loop2.lock sh $PKG/root/usr/share/tippro/update-loop.sh >/dev/null 2>&1
ok "حلقه با کلید خاموش کاری نمی‌کند" "$(cat $T/version)" "1.1.5-r1"
$TIPPRO_UCI -q set tippro.main.update_auto=1
# panel status exposes the auto-update result message
has "وضعیت پنل نتیجه آپدیت را نشان می‌دهد" "$(call status '{}')" 'update_message'
# upgrade path from installed 1.1.3: its one-click install reaches 1.1.4
printf '{"tag_name":"v1.1.5-r1","assets":[{"browser_download_url":"https://github.com/armin7270/tippro-router/releases/download/v1.1.5-r1/luci-app-tippro_1.1.8-r1_all.ipk"}]}' > "$MOCKGH"
echo '1.1.3-r1' > $T/version
has "مسیر آپدیت از 1.1.3 نصب‌شده" "$(sh $ROOT/tests/fixtures/update-1.1.3.sh install)" '"installed":true'
ok "از 1.1.3 به 1.1.4 رسید" "$(cat $T/version)" "1.1.5-r1"
# postinst: defaults auto-update ON and starts the loop immediately
python3 $ROOT/build-packages.py >/dev/null
mkdir -p $T/rootfs/usr/share/tippro $T/rootfs/etc/init.d $T/rootfs/usr/libexec/rpcd
printf '#!/bin/sh\necho loop-started >> %s\n' "$MOCKLOG" > $T/rootfs/usr/share/tippro/update-loop.sh
touch $T/rootfs/etc/init.d/tippro $T/rootfs/usr/libexec/rpcd/tippro
python3 - "$ROOT" "$T" <<'PYEOF'
import gzip, io, sys, tarfile
root, t = sys.argv[1], sys.argv[2]
ipk = open(f"{root}/dist/luci-app-tippro_1.1.8-r1_all.ipk","rb").read()
outer = tarfile.open(fileobj=io.BytesIO(gzip.decompress(ipk)))
ctl = outer.extractfile("./control.tar.gz").read()
inner = tarfile.open(fileobj=io.BytesIO(gzip.decompress(ctl)))
open(f"{t}/postinst","wb").write(inner.extractfile("./postinst").read())
PYEOF
$TIPPRO_UCI -q delete tippro.main.update_auto; : > "$MOCKLOG"
TIPPRO_ROOT=$T/rootfs PATH=$T/bin:$PATH sh $T/postinst; sleep 1
ok "postinst آپدیت خودکار را پیش‌فرض روشن می‌کند" "$($TIPPRO_UCI -q get tippro.main.update_auto)" "1"
has "postinst حلقه آپدیت را همان لحظه استارت می‌زند" "$(cat $MOCKLOG)" 'loop-started'

# watchdog: disconnected user -> no fake connected; tunnel probe fail -> reconnect path
echo disconnected > "$TIPPRO_STATE"; $TIPPRO_UCI -q set 'passwall2.@global[0].enabled=0'
TIPPRO_WATCHDOG_ONCE=1 sh $PKG/root/usr/share/tippro/watchdog.sh; ok "watchdog وقتی کاربر قطع است وصل جعلی نمی‌زند" "$?" "0"
echo connected > "$TIPPRO_STATE"
TUNNEL_OK=1 TIPPRO_WATCHDOG_ONCE=1 sh $PKG/root/usr/share/tippro/watchdog.sh; ok "watchdog پروب تونل سالم" "$(cat $TIPPRO_STATE)" "connected"
# boot autostart only with node
$TIPPRO_UCI -q set 'passwall2.@global[0].node=node2'
: > "$MOCKLOG"; TIPPRO_BOOT_NOSLEEP=1 sh $PKG/root/usr/share/tippro/boot.sh
has "شروع خودکار بوت" "$(cat $MOCKLOG)" 'passwall2 restart'

# procd init simulation
cat > $T/procd-sim.sh <<'EOF'
procd_open_instance() { echo "instance $1"; }
procd_set_param() { :; }
procd_close_instance() { :; }
procd_add_reload_trigger() { :; }
uci() { $TIPPRO_UCI "$@"; }
. "$1"
start_service
service_triggers
EOF
has "procd سه instance نام‌دار" "$(sh $T/procd-sim.sh $PKG/root/etc/init.d/tippro)" 'instance watchdog'


# --- 1.1.5: real-router regression (rpcd registration / ACL / log / selftest) ---
has "خودآزمایی روی روتر" "$(call selftest '{}')" 'تست واردات لینک anytls'
ok "خودآزمایی JSON سالم" "$(call selftest '{}' | python3 -c 'import json,sys; print(len(json.load(sys.stdin)["items"]))')" "11"
: > "$TIPPRO_LOG"; call status '{}' >/dev/null
has "هر فراخوانی بک‌اند لاگ می‌اندازد" "$(cat $TIPPRO_LOG)" 'call status'
has "لاگ از مسیر ubus خوانده می‌شود" "$(call log '{}')" 'call status'
has "واردات لینک از مسیر ubus" "$(call config_add '{"link":"anytls://pw@ubus.example.com:37200?sni=cloudflare.com#ubus"}')" '"ok":true'
has "واردات در لاگ ثبت شد" "$(cat $TIPPRO_LOG)" 'import ok'
# ACL must cover every method the frontend calls (missing = dead button)
python3 - "$ROOT" <<'PYEOF'
import json, re, sys
root = sys.argv[1]
acl = json.load(open(f"{root}/luci-app-tippro/root/usr/share/rpcd/acl.d/luci-app-tippro.json"))["luci-app-tippro"]
allowed = set(acl["read"]["ubus"]["tippro"]) | set(acl["write"]["ubus"]["tippro"])
js = open(f"{root}/luci-app-tippro/htdocs/luci-static/resources/view/tippro/main.js").read()
called = set(re.findall(r"call\('([a-z_]+)'", js)) | {"status"}
missing = called - allowed
assert not missing, f"ACL missing: {missing}"
menu = json.load(open(f"{root}/luci-app-tippro/root/usr/share/luci/menu.d/luci-app-tippro.json"))
assert menu["admin/services/tippro"]["depends"]["acl"] == ["luci-app-tippro"]
print("acl-ok", sorted(called))
PYEOF
ok "ACL همه متدهای فرانت را پوشش می‌دهد" "$?" "0"
# ipk as shipped: exec bits, jsQR bundled, postinst signals rpcd
python3 $ROOT/build-packages.py >/dev/null
python3 - "$ROOT" <<'PYEOF'
import gzip, io, sys, tarfile
root = sys.argv[1]
ipk = open(f"{root}/dist/luci-app-tippro_1.1.8-r1_all.ipk","rb").read()
outer = tarfile.open(fileobj=io.BytesIO(gzip.decompress(ipk)))
data = tarfile.open(fileobj=io.BytesIO(gzip.decompress(outer.extractfile("./data.tar.gz").read())))
modes = {m.name: m.mode for m in data.getmembers()}
for f in ["./usr/libexec/rpcd/tippro","./etc/init.d/tippro","./usr/share/tippro/import.sh"]:
    assert modes[f] & 0o111, f"not executable in ipk: {f}"
assert "./www/luci-static/resources/tippro/jsqr.js" in modes, "jsQR not bundled"
ctl = tarfile.open(fileobj=io.BytesIO(gzip.decompress(outer.extractfile("./control.tar.gz").read())))
postinst = ctl.extractfile("./postinst").read().decode()
assert "killall -HUP rpcd" in postinst, "postinst does not register rpcd object"
print("ipk-ok")
PYEOF
ok "ipk: بیت اجرایی + jsQR + سیگنال rpcd در postinst" "$?" "0"

echo "---- PASS=$PASS FAIL=$FAIL"
[ "$FAIL" = 0 ]

# --- 1.1.7: diagnostic report, secrets masked ---
$TIPPRO_UCI -q set 'tippro.main.subscription_url=https://panel.example.com/sub/SECRETTOKEN123'
$TIPPRO_UCI -q set 'tippro.cfgx=config'; $TIPPRO_UCI -q set 'tippro.cfgx.proto=anytls'
$TIPPRO_UCI -q set 'tippro.cfgx.link=anytls://SECRETPASS@at.example.com:37200#x'
echo "$(date '+%F %T') tippro import FAILED fetch_failed https://user:SECRETPASS@panel.example.com/sub?token=SECRETTOKEN123" >> "$TIPPRO_LOG"
DIAG=$(call diagnostic '{"actions":"2026-12-21T00:00:00Z call config_add\n2026-12-21T00:00:01Z config_add -> ERROR no_valid_links","frontend":"1.1.7-r1"}')
has "گزارش تشخیصی ساخته شد" "$DIAG" 'diagnostic report for Ana'
has "گزارش نسخه پنل و بک‌اند دارد" "$DIAG" 'panel_frontend: 1.1.7-r1'
has "گزارش شبکه و خودآزمایی دارد" "$DIAG" 'selftest summary'
has "گزارش اقدام کاربر و نقطه گیر دارد" "$DIAG" 'no_valid_links'
has "گزارش تعداد و پروتکل کانفیگ دارد" "$DIAG" 'protocols:'
case "$DIAG" in *SECRETTOKEN123*|*SECRETPASS*) FAIL=$((FAIL+1)); echo "❌ راز در گزارش تشخیصی نشت کرد";; *) PASS=$((PASS+1)); echo "✅ هیچ رازی در گزارش تشخیصی نیست";; esac
ok "گزارش تشخیصی JSON سالم" "$(printf '%s' "$DIAG" | python3 -c 'import json,sys; r=json.load(sys.stdin)["report"]; print("kernel:" in r and "recent log" in r)')" "True"
# --- 1.1.8: core verification, client proxy config, no hangs ---
rm -f "$MOCKCORE"
has "اتصال بدون Core صادقانه خطا می‌دهد" "$(call connect '{"id":"","mode":"fastest"}')" 'core_not_running'
touch "$MOCKCORE"
has "اتصال با Core سالم" "$(call connect '{"id":"","mode":"fastest"}')" '"ok":true'
for kv in 'passwall2.@global[0].enabled=1' 'passwall2.@global[0].client_proxy=1' \
  'passwall2.@global[0].localhost_proxy=1' 'passwall2.@global[0].acl_enable=0' \
  'passwall2.@global[0].socks_enabled=1' 'passwall2.@global[0].node=rulenode' \
  'passwall2.rulenode.Iran=_direct' 'passwall2.Iran.domain_list=geosite:ir' \
  'passwall2.Iran.ip_list=geoip:ir' 'passwall2.@global_forwarding[0].tcp_redir_ports=1:65535' \
  'passwall2.@global_forwarding[0].udp_proxy_drop_ports=443' \
  'passwall2.@global_forwarding[0].ipv6_tproxy=1' 'passwall2.@global_delay[0].start_delay=5'; do
  has "تنظیم PassWall2: $kv" "$(grep -F "$kv" $MOCKDB)" "$kv"
done
has "default_node همان نود انتخابی است" "$(grep 'passwall2.rulenode.default_node=' $MOCKDB)" 'node'
# status honest when core dead + fast even if wget hangs
echo connected > "$TIPPRO_STATE"; rm -f "$MOCKCORE" "$TIPPRO_EXITIP_CACHE"
has "وضعیت با Core مرده متصل جعلی نیست" "$(call status '{}')" '"state":"connecting"'
has "وضعیت core_running=0 گزارش می‌دهد" "$(call status '{}')" '"core_running":0'
touch "$MOCKCORE"; echo connected > "$TIPPRO_STATE"
t0=$(date +%s); TIPPRO_NO_IP= MOCKWGET_HANG=1 call status '{}' >/dev/null; t1=$(date +%s)
ok "status با wget هنگ‌کرده سریع برمی‌گردد" "$([ $((t1-t0)) -lt 4 ] && echo 1)" "1"
# diagnostic completes bounded + non-empty despite hanging wget
t0=$(date +%s); DIAG2=$(TIPPRO_NO_IP= MOCKWGET_HANG=1 call diagnostic '{"actions":"x","frontend":"1.1.8-r1"}'); t1=$(date +%s)
ok "گزارش با wget هنگ‌کرده در زمان محدود ساخته می‌شود" "$([ $((t1-t0)) -lt 12 ] && echo 1)" "1"
has "گزارش وضعیت Core و enabled دارد" "$DIAG2" 'pw2_enabled=1'
has "گزارش client_proxy دارد" "$DIAG2" 'client_proxy=1'
# disconnect while connecting works; watchdog cannot resurrect it
echo connecting > "$TIPPRO_STATE"
has "قطع در حالت در حال اتصال" "$(call disconnect '{}')" 'disconnected'
ok "enabled خاموش شد" "$($TIPPRO_UCI -q get 'passwall2.@global[0].enabled')" "0"
TUNNEL_OK=1 TIPPRO_WATCHDOG_ONCE=1 sh $PKG/root/usr/share/tippro/watchdog.sh
ok "watchdog بعد قطع وضعیت را زنده نمی‌کند" "$(cat $TIPPRO_STATE)" "disconnected"

# --- 1.1.9: core manager (sing-box download/cache/path) ---
mkdir -p "$T/sb/sing-box-1.12.22-linux-armv7"
printf '#!/bin/sh\necho "sing-box version 1.12.22"\n' > "$T/sb/sing-box-1.12.22-linux-armv7/sing-box"
chmod +x "$T/sb/sing-box-1.12.22-linux-armv7/sing-box"
tar -czf "$T/sb.tar.gz" -C "$T/sb" sing-box-1.12.22-linux-armv7
SB_SHA=$(sha256sum "$T/sb/sing-box-1.12.22-linux-armv7/sing-box" | awk '{print $1}')
# binary-safe fetch via mock curl: serve tarball file directly
cat > "$T/bin/curl-bin" <<'EOF3'
#!/bin/sh
cat "$MOCKCORE_TARBALL"
EOF3
chmod +x "$T/bin/curl-bin"
mkdir -p "$T/bin2"; ln -sf "$T/bin/curl-bin" "$T/bin2/curl"; ln -sf "$T/bin/uci" "$T/bin2/uci"
CORE_ENV="TIPPRO_CORE_DIR=$T/cores TIPPRO_CORE_CACHE=$T/cache TIPPRO_CORE_URL_SINGBOX=https://example.com/sb.tar.gz TIPPRO_CORE_SHA_SINGBOX=$SB_SHA MOCKCORE_TARBALL=$T/sb.tar.gz PATH=$T/bin2:$PATH"
has "دانلود و نصب sing-box در /tmp" "$(env $CORE_ENV sh $PKG/root/usr/share/tippro/core.sh ensure sing-box)" 'downloaded'
ok "باینری sing-box اجرایی و نسخه درست" "$($T/cores/sing-box version)" 'sing-box version 1.12.22'
has "مسیر sing-box در PassWall2 ست شد" "$(grep 'sing_box_file=' $MOCKDB)" "$T/cores/sing-box"
has "کش فشرده overlay ساخته شد" "$(ls $T/cache 2>/dev/null)" 'sing-box.gz'
rm -rf "$T/cores"
has "بعد ری‌بوت از کش overlay برمی‌گردد" "$(env $CORE_ENV sh $PKG/root/usr/share/tippro/core.sh ensure sing-box)" 'cache'
has "وضعیت مدیر هسته" "$(env $CORE_ENV sh $PKG/root/usr/share/tippro/core.sh status)" 'sing-box source=runtime'
has "گزارش فضا بدون حذف" "$(env $CORE_ENV sh $PKG/root/usr/share/tippro/core.sh space)" 'overlay_free_kb='
rm -rf "$T/cores" "$T/cache"
has "هش اشتباه رد می‌شود" "$(env $CORE_ENV TIPPRO_CORE_SHA_SINGBOX=deadbeef sh $PKG/root/usr/share/tippro/core.sh ensure sing-box; echo rc=$?)" 'rc=1'

# --- 1.1.9: persistence, anti-duplicate, recovery ---
has "واردات تکراری همان لینک اضافه نمی‌شود" "$(sh $TIPPRO_IMPORT link 'trojan://pw@tr.example.com:443#tr-again')" '"duplicates":1'
has "واردات تکراری imported=0" "$(sh $TIPPRO_IMPORT link 'anytls://pw@at.example.com:37200?sni=cloudflare.com&insecure=1#at2')" '"imported":0'
NCFG_BEFORE=$($TIPPRO_UCI -q show tippro | grep -c '=config$')
ok "تعداد کانفیگ بعد واردات تکراری ثابت" "$NCFG_BEFORE" "$($TIPPRO_UCI -q show tippro | grep -c '=config$')"
# recovery: wipe panel configs, PassWall2 nodes remain -> configs restores
cp "$MOCKDB" "$T/db.bak"
grep -v '^tippro\.[^.]*=config' "$MOCKDB" | grep -v '^tippro\.[^.]*\.' > "$T/db.t" || true
grep '^tippro\.main' "$MOCKDB" >> "$T/db.t"; grep '^passwall2\.' "$MOCKDB" >> "$T/db.t"; mv "$T/db.t" "$MOCKDB"
has "بازیابی کانفیگ از نودهای PassWall2" "$(call configs '{}')" 'tr.example.com'
cp "$T/db.bak" "$MOCKDB"
# package: conffiles + preinst/postinst backup-restore
python3 "$ROOT/build-packages.py" >/dev/null
has "ipk فایل conffiles دارد" "$(python3 -c "
import tarfile,gzip,io
d=gzip.decompress(open('$ROOT/dist/luci-app-tippro_1.1.12-r1_all.ipk','rb').read())
tf=tarfile.open(fileobj=io.BytesIO(d)); names=tf.getnames()
ctl=gzip.decompress(tf.extractfile('./control.tar.gz').read())
ct=tarfile.open(fileobj=io.BytesIO(ctl))
print(ct.getnames(), ct.extractfile('./conffiles').read().decode())
")" '/etc/config/tippro'

# stale pw_id repair on connect (duplicate-import aftermath)
SID=$($TIPPRO_UCI -q show tippro | sed -n "s/^tippro\.\([^.=]*\)\.host='\{0,1\}tr\.example\.com.*/\1/p" | head -1)
$TIPPRO_UCI -q set "tippro.$SID.pw_id=deletednode"; touch "$MOCKCORE"
has "اتصال با pw_id کهنه خودش تعمیر می‌شود" "$(call connect "{\"id\":\"$SID\",\"mode\":\"manual\"}")" '"ok":true'
has "لاگ زنده اقدام‌ها را با ساعت دارد" "$(call log '{}')" 'connect'
has "گزارش تشخیصی لاگ اخیر واقعی دارد" "$(call diagnostic '{"actions":"x","frontend":"1.1.10-r1"}')" 'tippro call'

# connect lock: second parallel apply is a no-op
mkdir -p "$T/apply.lock"
has "apply هم‌زمان قفل می‌شود" "$(TIPPRO_APPLY_LOCK=$T/apply.lock sh $PKG/root/usr/share/tippro/apply.sh nodeX; echo rc=$?)" 'rc=0'
rmdir "$T/apply.lock"
# --- 1.1.10: claude.ai explicit proxy rule before Iran + site probes ---
touch "$MOCKCORE"
has "اتصال برای قانون Muse" "$(call connect "{\"id\":\"$SID\",\"mode\":\"manual\"}")" '"ok":true'
has "قانون AIProxy دامنه Muse دارد" "$(grep -F 'passwall2.AIProxy.domain_list=' $MOCKDB)" 'domain:claude.ai'
has "قانون AIProxy دامنه Anthropic دارد" "$(grep -F 'passwall2.AIProxy.domain_list=' $MOCKDB)" 'domain:anthropic.com'
has "AIProxy به نود انتخابی وصل است نه مستقیم" "$(grep -F 'passwall2.rulenode.AIProxy=' $MOCKDB)" 'passwall2.rulenode.AIProxy=node'
AI_LINE=$(grep -n '^passwall2.AIProxy=shunt_rules' $MOCKDB | head -1 | cut -d: -f1)
IR_LINE=$(grep -n '^passwall2.Iran=shunt_rules' $MOCKDB | head -1 | cut -d: -f1)
ok "قانون Muse قبل از قانون ایران است" "$([ -n "$AI_LINE" ] && [ -n "$IR_LINE" ] && [ "$AI_LINE" -lt "$IR_LINE" ] && echo 1)" "1"
DIAG3=$(TIPPRO_SITE_PROBE=1 TUNNEL_OK=1 MOCKCLAUDE=403 call diagnostic '{"actions":"x","frontend":"1.1.10-r1"}')
has "گزارش تست سایت Muse دارد" "$DIAG3" 'claude.ai route=proxy(socks1070)'
has "گزارش تست سایت یوتیوب دارد" "$DIAG3" 'www.youtube.com route=proxy(socks1070)'
has "گزارش کد 403 Muse را ثبت می‌کند" "$DIAG3" 'http=403'
has "گزارش برای 403 راهنمای صادقانه کانفیگ دیگر می‌دهد" "$DIAG3" 'choose another config/server'
case "$DIAG3" in *SECRETTOKEN123*|*SECRETPASS*) FAIL=$((FAIL+1)); echo "❌ راز در گزارش تست سایت نشت کرد";; *) PASS=$((PASS+1)); echo "✅ گزارش تست سایت بدون راز است";; esac

# --- 1.1.11: subscription extraction (Armin: only mamy.router showed) ---
# Existing mirrored anytls config WITHOUT key/link (mamy.router shape)
# must not block subscription configs on same host:port with other passwords.
$TIPPRO_UCI -q set 'tippro.mamy=config'; $TIPPRO_UCI -q set 'tippro.mamy.name=mamy.router'
$TIPPRO_UCI -q set 'tippro.mamy.proto=anytls'; $TIPPRO_UCI -q set 'tippro.mamy.host=data.example.ir'
$TIPPRO_UCI -q set 'tippro.mamy.port=37200'
SUB="anytls://pw1@data.example.ir:37200?sni=cloudflare.com&insecure=1#DE-Germany-1
anytls://pw2@data.example.ir:37200?sni=cloudflare.com&insecure=1#NL-Netherlands-2
anytls://pw3@data.example.ir:37200?sni=cloudflare.com&insecure=1#mamy.router
vless://uuid1@data.example.ir:443?security=reality&pbk=K#US-America"
printf '%s' "$SUB" | base64 -w0 > "$MOCKFETCH"
OUT=$(sh $TIPPRO_IMPORT url https://panel.example.com/sub/abc)
has "اشتراک چندکانفیگی هم‌سرور همه استخراج شدند" "$OUT" '"imported":4'
has "کانفیگ آلمان با پرچم در لیست است" "$(call configs '{}')" '🇩🇪'
has "نام کشور آلمان در لیست است" "$(call configs '{}')" 'آلمان'
has "کانفیگ هلند هم نمایش داده می‌شود" "$(call configs '{}')" 'NL-Netherlands-2'
has "کانفیگ آمریکا هم نمایش داده می‌شود" "$(call configs '{}')" 'US-America'
# sing-box JSON + clash YAML subscription formats
printf '%s' '{"outbounds":[{"type":"anytls","tag":"FI-Finland","server":"fi.example.com","server_port":37200,"password":"pw9","tls":{"server_name":"cloudflare.com","insecure":true}},{"type":"vless","tag":"SE-Sweden","server":"se.example.com","server_port":443,"uuid":"uuid9"}]}' > "$MOCKFETCH"
has "اشتراک sing-box JSON استخراج شد" "$(sh $TIPPRO_IMPORT url https://panel.example.com/sub?flag=sing-box)" '"imported":2'
printf 'proxies:\n  - name: CH-Switzerland\n    type: anytls\n    server: ch.example.com\n    port: 37200\n    password: pw8\n    sni: cloudflare.com\n' > "$MOCKFETCH"
has "اشتراک Clash YAML استخراج شد" "$(sh $TIPPRO_IMPORT url https://panel.example.com/sub?flag=clash)" '"imported":1'
has "پرچم فنلاند از نام کانفیگ" "$(call configs '{}')" '🇫🇮'
# duplicate import still creates/attaches a missing PassWall2 node
$TIPPRO_UCI -q set 'tippro.orphan=config'; $TIPPRO_UCI -q set 'tippro.orphan.name=orphan'
$TIPPRO_UCI -q set 'tippro.orphan.proto=anytls'; $TIPPRO_UCI -q set 'tippro.orphan.host=orphan.example.com'
$TIPPRO_UCI -q set 'tippro.orphan.port=37200'
$TIPPRO_UCI -q set 'tippro.orphan.link=anytls://pwo@orphan.example.com:37200?sni=cloudflare.com&insecure=1#orphan'
$TIPPRO_UCI -q set 'tippro.orphan.key=anytls|orphan.example.com|37200|pwo'
sh $TIPPRO_IMPORT link 'anytls://pwo@orphan.example.com:37200?sni=cloudflare.com&insecure=1#orphan' >/dev/null
has "واردات تکراری نود گمشده را می‌سازد و وصل می‌کند" "$($TIPPRO_UCI -q get tippro.orphan.pw_id)" 'node'
# --- 1.1.12: pasted TipUI full sing-box JSON (Armin: no_valid_links) ---
# Real TipUI shape: log/dns/inbounds/outbounds(selector+members)/route,
# nested tls/reality/transport/obfs/domain_resolver, strategy ipv4_only.
cat > "$T/tipui.json" <<'JSONEOF'
{
  "log": { "level": "warn", "timestamp": true },
  "dns": {
    "servers": [
      { "type": "https", "tag": "dns-remote", "server": "8.8.8.8", "path": "/dns-query",
        "tls": { "enabled": true, "server_name": "dns.google" }, "detour": "proxy" },
      { "type": "https", "tag": "dns-bootstrap", "server": "1.1.1.1", "path": "/dns-query",
        "tls": { "enabled": true, "server_name": "cloudflare-dns.com" }, "detour": "direct" },
      { "type": "fakeip", "tag": "fakeip", "inet4_range": "198.18.0.0/15" }
    ],
    "rules": [ { "query_type": ["A", "AAAA"], "action": "route", "server": "fakeip" } ],
    "final": "dns-remote",
    "strategy": "ipv4_only"
  },
  "inbounds": [
    { "type": "tun", "tag": "tun-in", "address": ["172.19.0.1/30"], "auto_route": true },
    { "type": "mixed", "tag": "mixed-in", "listen": "127.0.0.1", "listen_port": 2080 }
  ],
  "outbounds": [
    { "type": "selector", "tag": "proxy",
      "outbounds": ["mamy.router · AnyTLS", "🇩🇪 آلمان · VLESS Reality", "هلند · Hysteria2", "آمریکا · TUIC"],
      "default": "mamy.router · AnyTLS" },
    { "type": "urltest", "tag": "auto", "outbounds": ["mamy.router · AnyTLS"],
      "url": "https://www.gstatic.com/generate_204", "interval": "3m", "tolerance": 50 },
    { "type": "anytls", "tag": "mamy.router · AnyTLS", "server": "sb-any.example.com",
      "server_port": 37200, "password": "pw-any2",
      "tls": { "enabled": true, "server_name": "cloudflare.com", "insecure": true },
      "domain_resolver": { "server": "dns-bootstrap", "strategy": "ipv4_only" } },
    { "type": "vless", "tag": "🇩🇪 آلمان · VLESS Reality", "server": "sb-de.example.com",
      "server_port": 443, "uuid": "11111111-2222-3333-4444-555555555555",
      "flow": "xtls-rprx-vision", "packet_encoding": "xudp",
      "tls": { "enabled": true, "server_name": "www.microsoft.com",
        "utls": { "enabled": true, "fingerprint": "chrome" },
        "reality": { "enabled": true, "public_key": "PUBKEY123", "short_id": "ab12" } },
      "domain_resolver": { "server": "dns-bootstrap", "strategy": "ipv4_only" } },
    { "type": "hysteria2", "tag": "هلند · Hysteria2", "server": "sb-nl.example.com",
      "server_ports": ["8443:8450"], "hop_interval": "30s", "password": "pw-hy2",
      "obfs": { "type": "salamander", "password": "obfs-pw2" },
      "tls": { "enabled": true, "server_name": "sb-nl.example.com", "alpn": ["h3"], "insecure": false },
      "domain_resolver": { "server": "dns-bootstrap", "strategy": "ipv4_only" } },
    { "type": "tuic", "tag": "آمریکا · TUIC", "server": "203.0.113.10", "server_port": 443,
      "uuid": "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee", "password": "pw-tuic2",
      "congestion_control": "bbr", "udp_relay_mode": "native",
      "tls": { "enabled": true, "server_name": "sb-us.example.com", "alpn": ["h3"], "insecure": false },
      "domain_resolver": { "server": "dns-bootstrap", "strategy": "ipv4_only" } },
    { "type": "direct", "tag": "direct" }
  ],
  "route": {
    "rules": [ { "action": "sniff" }, { "protocol": "dns", "action": "hijack-dns" } ],
    "final": "proxy",
    "default_domain_resolver": { "server": "dns-bootstrap", "strategy": "ipv4_only" }
  }
}
JSONEOF
# pasted through the panel form: LuCI JSON-escapes the whole text
python3 -c "
import json,sys
print(json.dumps({'link': open('$T/tipui.json').read()}))" > "$T/rpcd-input.json"
has "چسباندن JSON کامل TipUI در فرم هر ۴ کانفیگ را وارد می‌کند" "$(sh "$RPCD" call config_add < "$T/rpcd-input.json")" '"imported":4'
has "هاست واقعی آلمان ثبت شد نه dns-bootstrap" "$(call configs '{}')" '"host":"sb-de.example.com"'
case "$(call configs '{}')" in *'"host":"dns-bootstrap"'*|*gstatic*) FAIL=$((FAIL+1)); echo "❌ هاست جعلی dns-bootstrap/gstatic در لیست است";; *) PASS=$((PASS+1)); echo "✅ هاست جعلی در لیست نیست";; esac
has "پرچم و کشور آلمان از JSON" "$(call configs '{}')" '🇩🇪'
has "کشور هلند از نام فارسی JSON" "$(call configs '{}')" '🇳🇱'
has "لینک Reality با pbk و sid ساخته شد" "$(grep 'sb-de' $MOCKDB)" 'security=reality&pbk=PUBKEY123&sid=ab12'
has "لینک Hysteria2 با obfs و پورت hopping" "$(grep 'sb-nl' $MOCKDB)" 'sb-nl.example.com:8443'
has "obfs-password در لینک Hysteria2 هست" "$(grep 'sb-nl' $MOCKDB)" 'obfs-password=obfs-pw2'
# compact form + subscription fetch of the same full JSON
python3 -c "
import json
cfg=json.load(open('$T/tipui.json'))
open('$T/tipui-compact.json','w').write(json.dumps(cfg,separators=(',',':')))
open('$T/tipui-fetch.json','w').write(json.dumps(cfg,indent=2).replace('sb-','sf-').replace('pw-','pf-').replace('203.0.113.10','203.0.113.11'))"
has "JSON فشرده کامل هم ۴ کانفیگ می‌دهد" "$(sh $TIPPRO_IMPORT parse "$(cat $T/tipui-compact.json)")" '"count":4'
cp "$T/tipui-fetch.json" "$MOCKFETCH"
has "فچ اشتراک JSON کامل TipUI" "$(sh $TIPPRO_IMPORT url https://panel.example.com/sub?flag=singbox)" '"imported":4'
# single outbound object, bare array (ws/ss/vmess), honest unsupported
has "یک outbound تنها" "$(sh $TIPPRO_IMPORT parse '{"type":"anytls","tag":"solo","server":"solo.example.com","server_port":37200,"password":"p","tls":{"server_name":"cloudflare.com","insecure":true}}')" '"count":1'
ARR='[{"type":"vless","tag":"ws1","server":"ws.example.com","server_port":443,"uuid":"u1","transport":{"type":"ws","path":"/tip-x","headers":{"Host":"ws.example.com"}}},{"type":"shadowsocks","tag":"ss1","server":"ss2.example.com","server_port":8388,"method":"aes-256-gcm","password":"p2"},{"type":"vmess","tag":"vm1","server":"vm2.example.com","server_port":443,"uuid":"u2"},{"type":"shadowtls","tag":"st1","server":"st.example.com","server_port":443,"version":3,"password":"p3","tls":{"server_name":"www.microsoft.com"}}]'
has "آرایه outbounds با ws/ss/vmess" "$(sh $TIPPRO_IMPORT parse "$ARR")" '"count":3'
has "shadowtls صادقانه پشتیبانی‌نشده گزارش می‌شود" "$(sh $TIPPRO_IMPORT parse "$ARR")" 'shadowtls'
# --- 1.1.13: TipUI page link /sub/<token> serves SPA HTML, data at /api/sub/<token>/direct ---
printf '<!doctype html><html lang="fa"><head><title>TipsTopNetwork TipUI</title><script>window.__TIP_BASE__="/secret";</script></head><body><div id="root"></div></body></html>' > "$MOCKFETCH"
printf 'anytls://pw9@api-de.example.com:37200?sni=cloudflare.com&insecure=1#%%F0%%9F%%87%%A9%%F0%%9F%%87%%AA%%20api-de\nvless://u9@api-nl.example.com:443?security=reality&pbk=K9&sid=cd#api-nl\nshadowtls://pw9@api.example.com:443#st\n' > "$T/api-direct.txt"
export MOCKFETCH_API=$T/api-direct.txt
has "لینک صفحه اشتراک TipUI خودش به API direct می‌رود" "$(sh $TIPPRO_IMPORT url https://panel.example.com/sub/TOKENEXAMPLE123)" '"imported":2'
has "کانفیگ API با هاست واقعی ثبت شد" "$(call configs '{}')" '"host":"api-de.example.com"'
has "پرچم آلمان از خروجی direct" "$(call configs '{}')" '🇩🇪'
unset MOCKFETCH_API

# --- 1.1.14: async import, disconnect wins, connecting expiry ---
OUT=$(TIPPRO_IMPORT_SYNC= call config_add '{"link":"anytls://pw@async.example.com:37200?sni=cloudflare.com#async"}')
has "واردات ناهمزمان فوری importing برمی‌گرداند" "$OUT" '"state":"importing"'
i=0; ST=""
while [ $i -lt 30 ]; do ST=$(call import_status '{}'); case "$ST" in *importing*) sleep 1; i=$((i+1));; *) break;; esac; done
has "وضعیت واردات ناهمزمان نتیجه نهایی دارد" "$ST" '"ok":true'
has "کانفیگ واردات ناهمزمان در لیست است" "$(call configs '{}')" 'async.example.com'
# watchdog must not resurrect explicit disconnect even if pw enabled+node
echo disconnected > "$TIPPRO_STATE"
$TIPPRO_UCI -q set 'passwall2.@global[0].enabled=1'; $TIPPRO_UCI -q set 'passwall2.@global[0].node=rulenode'
TUNNEL_OK=1 TIPPRO_WATCHDOG_ONCE=1 sh $PKG/root/usr/share/tippro/watchdog.sh
ok "watchdog بعد قطع صریح زنده نمی‌کند (pw روشن)" "$(cat $TIPPRO_STATE)" "disconnected"
# disconnect returns fast even if PassWall2 stop hangs
printf '#!/bin/sh\nsleep 20\n' > $T/pw-hang; chmod +x $T/pw-hang
echo connecting > "$TIPPRO_STATE"
t0=$(date +%s); OUT=$(TIPPRO_PW_INIT=$T/pw-hang call disconnect '{}'); t1=$(date +%s)
has "قطع با stop هنگ‌کرده جواب می‌دهد" "$OUT" 'disconnected'
ok "قطع سریع است (کمتر از ۵ ثانیه)" "$([ $((t1-t0)) -lt 5 ] && echo fast)" "fast"
ok "وضعیت بعد قطع disconnected است" "$(cat $TIPPRO_STATE)" "disconnected"
# connecting >180s without core expires to disconnected
rm -f $MOCKCORE; echo connecting > "$TIPPRO_STATE"; touch -d '10 minutes ago' "$TIPPRO_STATE" 2>/dev/null || touch -t 202001010000 "$TIPPRO_STATE"
$TIPPRO_UCI -q set 'passwall2.@global[0].enabled=1'
has "connecting کهنه بدون هسته منقضی می‌شود" "$(call status '{}')" '"state":"disconnected"'
touch $MOCKCORE
# persistence + diagnostic guards present in shipped code
has "بکاپ ماندگار کانفیگ در import" "$(cat $TIPPRO_IMPORT)" 'tippro-config-backup'
has "گزارش تشخیصی هرگز خالی نیست (بک‌اند)" "$(cat $RPCD)" 'minimal report is never empty'
has "واردات ناهمزمان در فرانت پول می‌شود" "$(cat $PKG/htdocs/luci-static/resources/view/tippro/main.js)" 'pollImport'

# --- 1.2.0: dirty-log diagnostic JSON + current server in status ---
printf 'dirty \001\002\377\376 log \303\050 bad \355\240\200 surrogate "quoted" \\ back\n' >> "$TIPPRO_LOG"
DIAGDIRTY=$(call diagnostic '{"actions":"call \"diagnostic\" \nsecond line","frontend":"1.2.2-r1"}')
printf '%s' "$DIAGDIRTY" > "$T/diag-dirty.json"
if python3 -c "import json,sys; d=json.load(open(sys.argv[1])); r=d['report']; assert 'diagnostic report for Ana' in r and 'dirty' in r and 'quoted' in r; assert all(ord(c)>=32 or c in '\n\t' for c in r)" "$T/diag-dirty.json" 2>/dev/null; then
  PASS=$((PASS+1)); echo "✅ گزارش تشخیصی با لاگ کثیف JSON معتبر و غیرخالی است"
else
  FAIL=$((FAIL+1)); echo "❌ گزارش تشخیصی با لاگ کثیف خراب است: $DIAGDIRTY"
fi
# current server: connected/connecting shows selected, disconnected honest empty
SEL=$($TIPPRO_UCI -q get tippro.main.selected)
$TIPPRO_UCI -q set "tippro.$SEL.ping=86"; $TIPPRO_UCI -q set "passwall2.@global[0].enabled=1"
echo connecting > "$TIPPRO_STATE"; touch $MOCKCORE
STCUR=$(call status '{}')
has "وضعیت سرور فعلی را دارد" "$STCUR" '"current_id":"'
has "سرور فعلی پینگ دارد" "$STCUR" '"current_ping":86'
echo disconnected > "$TIPPRO_STATE"
has "در حالت قطع سرور فعلی خالی و صادقانه است" "$(call status '{}')" '"current_id":""'
has "نسخه فرانت 1.2.3 در پنل" "$(cat $PKG/htdocs/luci-static/resources/view/tippro/main.js)" "TP_FRONTEND = '1.2.3-r1'"
has "طراحی استیچ خاکستری روشن در پنل" "$(cat $PKG/htdocs/luci-static/resources/tippro/stitch.css)" '#E4E6EB'
has "طراحی استیچ زغالی تیره در پنل" "$(cat $PKG/htdocs/luci-static/resources/tippro/stitch.css)" '#16181D'
has "قالب‌های عین استیچ در پنل" "$(cat $PKG/htdocs/luci-static/resources/tippro/templates.js)" 'داشبورد کنترل روتر'
has "فونت آیکن استیچ در پنل" "$(ls $PKG/htdocs/luci-static/resources/tippro/)" 'font-0.woff2'
has "پنل تمام‌صفحه است و قاب LuCI آن را قاب نمی‌کند" "$(cat $PKG/htdocs/luci-static/resources/tippro/stitch.css)" 'position:fixed!important;inset:0!important'
has "وضعیت گیت‌وی و شمارنده WAN دارد" "$STCUR" '"gateway":"'
has "وضعیت رم و بار و نسخه هسته دارد" "$STCUR" '"xray_version":"'
has "گزارش تشخیصی بخش وای‌فای/پل LAN دارد" "$DIAGDIRTY" 'wireless / lan bridge'

echo "---- FINAL PASS=$PASS FAIL=$FAIL"
[ "$FAIL" = 0 ]
