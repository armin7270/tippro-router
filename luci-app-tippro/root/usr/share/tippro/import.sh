#!/bin/sh
# TipPro import engine: subscription URL / pasted links / file text.
# Real node creation is delegated to PassWall2's own subscribe.lua
# (`add <group>` reads /tmp/links.conf) so every protocol PassWall2
# supports (vless/reality, vmess, trojan, ss, anytls, hysteria2, tuic…)
# becomes a real PassWall2 node. We then mirror those nodes into the
# tippro UCI list for the panel. Without PassWall2 we still parse and
# store the configs and say so honestly (passwall2_missing).
#
# Usage: import.sh link <text> | import.sh url <url> | import.sh parse <text>
# Output: one JSON line. Errors are explicit, never silent.

UCI=${TIPPRO_UCI:-uci}
LINKS_FILE=${TIPPRO_LINKS_FILE:-/tmp/links.conf}
SUB_LUA=${TIPPRO_SUBSCRIBE_LUA:-/usr/share/passwall2/subscribe.lua}
GROUP=${TIPPRO_GROUP:-TipPro}

json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
tlog() { echo "$(date '+%F %T') tippro import $*" >> "${TIPPRO_LOG:-/usr/share/tippro/tippro.log}" 2>/dev/null; }
fail() { tlog "FAILED $1 $2"; printf '{"ok":false,"error":"%s","detail":"%s"}\n' "$1" "$(json_escape "$2")"; exit 0; }

urldecode() {
	# %XX -> byte, + -> space (POSIX sh, no printf \x dependency)
	printf '%s' "$1" | awk '
		BEGIN { for (i = 0; i < 256; i++) hex[sprintf("%02x", i)] = sprintf("%c", i) }
		{ s = $0; out = ""
		  while (length(s)) {
		    c = substr(s, 1, 1)
		    if (c == "%" && length(s) >= 3) {
		      h = tolower(substr(s, 2, 2))
		      if (h in hex) { out = out hex[h]; s = substr(s, 4); continue }
		    }
		    if (c == "+") c = " "
		    out = out c; s = substr(s, 2)
		  }
		  printf "%s", out }'
}

b64decode() {
	# stdin -> stdout; urlsafe + missing padding tolerant
	tr -d ' \t\r\n' | tr '_-' '/+' | awk '{ s = $0; r = length(s) % 4;
		if (r == 2) s = s "=="; else if (r == 3) s = s "="; print s }' | base64 -d 2>/dev/null
}

fetch_url() {
	# $1 url -> stdout body; busybox wget has no TLS, so prefer curl /
	# uclient-fetch (both ship with Kwrt/PassWall2 deps).
	if command -v curl >/dev/null 2>&1; then
		curl -fsSL --max-time 25 -A 'v2rayNG/1.8.5' -H 'Accept: */*' "$1" 2>/dev/null && return 0
		# panel may use a self-signed cert on a custom port: retry once
		curl -fsSLk --max-time 25 -A 'v2rayNG/1.8.5' -H 'Accept: */*' "$1" 2>/dev/null && return 0
		return 1
	fi
	if command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -T 25 -U 'v2rayNG/1.8.5' -O - "$1" 2>/dev/null && return 0
		uclient-fetch -q -T 25 --no-check-certificate -U 'v2rayNG/1.8.5' -O - "$1" 2>/dev/null && return 0
		return 1
	fi
	wget -q -T 25 -O - "$1" 2>/dev/null
}

# Extract share links embedded anywhere (plain list, JSON, YAML, HTML).
extract_links() {
	printf '%s' "$1" | tr '\r' '\n' | grep -aoE '[a-zA-Z][a-zA-Z0-9+.-]*://[^"'\''<>[:space:]\\]+' | sed 's/&amp;/\&/g; s/[]),.;]*$//'
}
json_field() { printf '%s' "$1" | sed -n "s/.*\"$2\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -1; }
# sing-box JSON outbounds -> share links (TipUI flag=sing-box output).
singbox_links() {
	printf '%s' "$1" | tr -d '\n' | sed 's/},{"type"/}\n{"type"/g' | while IFS= read -r o || [ -n "$o" ]; do
		typ=$(json_field "$o" type); srv=$(json_field "$o" server)
		[ -n "$typ" ] && [ -n "$srv" ] || continue
		port=$(printf '%s' "$o" | sed -n 's/.*"server_port"[[:space:]]*:[[:space:]]*\([0-9]*\).*/\1/p')
		tag=$(json_field "$o" tag); pw=$(json_field "$o" password); uuid=$(json_field "$o" uuid)
		sni=$(json_field "$o" server_name)
		case "$typ" in
		anytls|hysteria2|trojan) printf '%s://%s@%s:%s?sni=%s&insecure=1#%s\n' "$typ" "$pw" "$srv" "${port:-443}" "$sni" "$tag";;
		vless) printf 'vless://%s@%s:%s?security=tls&sni=%s#%s\n' "$uuid" "$srv" "${port:-443}" "$sni" "$tag";;
		tuic) printf 'tuic://%s:%s@%s:%s?sni=%s#%s\n' "$uuid" "$pw" "$srv" "${port:-443}" "$sni" "$tag";;
		shadowsocks) printf 'ss://%s@%s:%s#%s\n' "$(printf '%s:%s' "$(json_field "$o" method)" "$pw" | base64 | tr -d '\n=')" "$srv" "${port:-8388}" "$tag";;
		esac
	done
}
# Clash YAML proxies -> share links (TipUI flag=clash output).
clash_links() {
	printf '%s\n' "$1" | awk '
		function emit() { if (type!="" && server!="") {
			if (type=="anytls"||type=="hysteria2"||type=="trojan") printf "%s://%s@%s:%s?sni=%s&insecure=1#%s\n",type,pw,server,port,sni,name;
			else if (type=="vless") printf "vless://%s@%s:%s?security=tls&sni=%s#%s\n",uuid,server,port,sni,name;
			else if (type=="tuic") printf "tuic://%s:%s@%s:%s?sni=%s#%s\n",uuid,pw,server,port,sni,name;
			else if (type=="ss") printf "ss://%s@%s:%s#%s\n",pw,server,port,name; } }
		/^[[:space:]]*-[[:space:]]*name:/ { emit(); name=$0; sub(/^[^:]*:[[:space:]]*/,"",name); gsub(/["\x27]/,"",name); type=server=port=pw=uuid=sni=""; next }
		/^[[:space:]]*(type|server|port|password|uuid|sni|servername):/ {
			k=$0; sub(/^[[:space:]]*/,"",k); sub(/:.*/,"",k); v=$0; sub(/^[^:]*:[[:space:]]*/,"",v); gsub(/["\x27,]/,"",v);
			if(k=="type")type=v; else if(k=="server")server=v; else if(k=="port")port=v;
			else if(k=="password")pw=v; else if(k=="uuid")uuid=v; else sni=v }
		END { emit() }'
}
# Echo normalised share links, one per line, from raw subscription text:
# plain links / whole-body base64 / base64 with header lines / JSON / YAML.
normalise() {
	raw=$(printf '%s' "$1" | tr '\r' '\n')
	case "$raw" in *'"outbounds"'*) out=$(singbox_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; };; esac
	case "$raw" in *'proxies:'*) out=$(clash_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; };; esac
	out=$(extract_links "$raw")
	[ -n "$out" ] && { printf '%s\n' "$out"; return; }
	decoded=$(printf '%s' "$raw" | grep -avE '^(#|//|subscription|profile|Content|<!|<)' | b64decode)
	out=$(extract_links "$decoded")
	[ -n "$out" ] && { printf '%s\n' "$out"; return; }
	out=$(singbox_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; }
	out=$(clash_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; }
	printf '%s\n' "$raw"
}

# Country flag+name from config name (flag emoji, code token, fa/en name).
country_of() {
	oldIFS2=$IFS; IFS=' '
	n=$(printf '%s' "$1" | tr 'A-Z' 'a-z')
	flag=$(printf '%s' "$1" | grep -ao "$(printf '\360\237\207[\246-\277]\360\237\207[\246-\277]')" | head -1)
	[ -n "$flag" ] && { IFS=$oldIFS2; printf '%s\t%s' "$flag" "$1"; return; }
	for row in "de 🇩🇪 آلمان germany" "nl 🇳🇱 هلند netherlands" "us 🇺🇸 آمریکا united-states america" \
		"gb 🇬🇧 انگلیس britain england" "fr 🇫🇷 فرانسه france" "ca 🇨🇦 کانادا canada" \
		"jp 🇯🇵 ژاپن japan" "sg 🇸🇬 سنگاپور singapore" "ae 🇦🇪 امارات emirates dubai" \
		"tr 🇹🇷 ترکیه turkey" "ir 🇮🇷 ایران iran" "fi 🇫🇮 فنلاند finland" "se 🇸🇪 سوئد sweden" \
		"ch 🇨🇭 سوئیس switzerland" "at 🇦🇹 اتریش austria" "pl 🇵🇱 لهستان poland" \
		"hk 🇭🇰 هنگ‌کنگ hong-kong" "kr 🇰🇷 کره korea" "in 🇮🇳 هند india" "ru 🇷🇺 روسیه russia"; do
		set -- $row; code=$1; fl=$2; fa=$3; shift 3
		case " $n " in *" $code "*|*"-$code-"*|*"[$code]"*|*"($code)"*) IFS=$oldIFS2; printf '%s\t%s' "$fl" "$fa"; return;; esac
		case "$n" in *"$fa"*) IFS=$oldIFS2; printf '%s\t%s' "$fl" "$fa"; return;; esac
		for w in "$@"; do case "$n" in *"$w"*) IFS=$oldIFS2; printf '%s\t%s' "$fl" "$fa"; return;; esac; done
	done
	IFS=$oldIFS2; printf '🌐\t'
}

SUPPORTED='vless vmess trojan ss anytls hysteria2 hy2 tuic socks http https'
is_supported() { case " $SUPPORTED " in *" $1 "*) return 0 ;; *) return 1 ;; esac; }

# Parse one link -> "proto<TAB>name<TAB>host<TAB>port" or empty.
parse_one() {
	link=$1
	proto=$(printf '%s' "$link" | sed -n 's|^\([a-zA-Z][a-zA-Z0-9+.-]*\)://.*|\1|p' | tr 'A-Z' 'a-z')
	[ -n "$proto" ] || return 1
	name=$(urldecode "$(printf '%s' "$link" | sed -n 's/.*#//p')")
	if [ "$proto" = vmess ]; then
		json=$(printf '%s' "$link" | sed 's|^vmess://||; s|#.*||' | b64decode)
		host=$(printf '%s' "$json" | sed -n 's/.*"add"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
		port=$(printf '%s' "$json" | sed -n 's/.*"port"[[:space:]]*:[[:space:]]*"\?\([0-9]*\)"\?.*/\1/p')
		[ -n "$name" ] || name=$(printf '%s' "$json" | sed -n 's/.*"ps"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
	else
		rest=$(printf '%s' "$link" | sed 's|^[a-zA-Z][a-zA-Z0-9+.-]*://||; s|#.*||; s|?.*||; s|/$||')
		hostport=$(printf '%s' "$rest" | sed 's|.*@||; s|/.*||')
		case "$hostport" in
		\[*\]:*) host=$(printf '%s' "$hostport" | sed 's|^\[\([^]]*\)\].*|\1|')
		         port=$(printf '%s' "$hostport" | sed -n 's|.*:\([0-9]*\)$|\1|p') ;;
		*) host=$(printf '%s' "$hostport" | sed 's|:.*||')
		   port=$(printf '%s' "$hostport" | sed -n 's|.*:\([0-9]*\)$|\1|p') ;;
		esac
		# ss legacy: ss://base64(method:pass@host:port)
		if [ "$proto" = ss ] && [ -z "$port" ]; then
			dec=$(printf '%s' "$rest" | b64decode)
			host=$(printf '%s' "$dec" | sed 's|.*@||; s|:.*||')
			port=$(printf '%s' "$dec" | sed -n 's|.*:\([0-9]*\)$|\1|p')
		fi
	fi
	[ -n "$host" ] || return 1
	[ -n "$name" ] || name="$proto-$host"
	printf '%s\t%s\t%s\t%s\n' "$proto" "$name" "$host" "${port:-443}"
}

mode=$1; input=$2
case "$mode" in
url)
	[ -n "$input" ] || fail no_url "لینک اشتراک خالی است"
	case "$input" in http://*|https://*) ;; *) fail bad_url "لینک اشتراک باید با http یا https شروع شود" ;; esac
	body=$(fetch_url "$input") || fail fetch_failed "دانلود اشتراک از روی روتر ناموفق بود؛ اینترنت روتر و درستی لینک را چک کن"
	[ -n "$body" ] || fail empty_subscription "اشتراک خالی برگشت"
	$UCI -q set "tippro.main.subscription_url=$input"; $UCI -q commit tippro
	links=$(normalise "$body")
	;;
link|parse)
	[ -n "$input" ] || fail empty_input "چیزی وارد نشده است"
	# A single http(s) URL that is not a proxy link = subscription URL.
	trimmed=$(printf '%s' "$input" | tr -d ' \t\r\n')
	case "$trimmed" in
	http://*|https://*)
		if [ "$mode" = link ]; then exec "$0" url "$trimmed"; fi ;;
	esac
	links=$(normalise "$input")
	;;
*) fail bad_mode "حالت واردات نامعتبر است" ;;
esac

# Collect valid + unsupported lines.
valid=''; unsupported=''; count=0
oldIFS=$IFS; IFS='
'
for line in $links; do
	line=$(printf '%s' "$line" | sed 's/^[[:space:]]*//; s/[[:space:]]*$//')
	[ -n "$line" ] || continue
	proto=$(printf '%s' "$line" | sed -n 's|^\([a-zA-Z][a-zA-Z0-9+.-]*\)://.*|\1|p' | tr 'A-Z' 'a-z')
	[ -n "$proto" ] || continue
	if is_supported "$proto"; then
		if parse_one "$line" >/dev/null; then
			valid="${valid}${line}
"; count=$((count + 1))
		else
			unsupported="${unsupported}${proto}:bad_link "
		fi
	else
		unsupported="${unsupported}${proto} "
	fi
done
IFS=$oldIFS

if [ "$mode" = parse ]; then
	printf '{"ok":true,"count":%s,"unsupported":"%s"}\n' "$count" "$(json_escape "$unsupported")"
	exit 0
fi
# Anti-duplicate (1.1.9): same link, or same proto+host+port+credential
# (uuid/userinfo), must never be added twice. Re-importing after an
# update used to duplicate every config (VLESS appeared twice).
link_key() {
	parsed=$(parse_one "$1") || return 1
	proto=$(printf '%s' "$parsed" | cut -f1); host=$(printf '%s' "$parsed" | cut -f3); port=$(printf '%s' "$parsed" | cut -f4)
	if [ "$proto" = vmess ]; then
		cred=$(printf '%s' "$1" | sed 's|^vmess://||; s|#.*||' | b64decode | sed -n 's/.*"id"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
	else
		cred=$(printf '%s' "$1" | sed 's|^[a-zA-Z][a-zA-Z0-9+.-]*://||; s|#.*||' | sed -n 's|^\([^@/]*\)@.*|\1|p')
	fi
	printf '%s|%s|%s|%s' "$proto" "$host" "$port" "$cred"
}
existing_keys=''
for id in $($UCI -q show tippro 2>/dev/null | sed -n "s/^tippro\.\([^.=]*\)=config$/\1/p"); do
	k=$($UCI -q get "tippro.$id.key")
	if [ -z "$k" ]; then
		l=$($UCI -q get "tippro.$id.link")
		[ -n "$l" ] && k=$(link_key "$l")
		if [ -z "$k" ]; then
			pwid=$($UCI -q get "tippro.$id.pw_id")
			if [ -n "$pwid" ]; then
				cred=$($UCI -q get "passwall2.$pwid.password"); [ -n "$cred" ] || cred=$($UCI -q get "passwall2.$pwid.uuid")
				[ -n "$cred" ] && k="$($UCI -q get "tippro.$id.proto")|$($UCI -q get "tippro.$id.host")|$($UCI -q get "tippro.$id.port")|$cred"
			fi
		fi
	fi
	existing_keys="${existing_keys}${k}
"
done
deduped=''; dup=0; seen=''
oldIFS=$IFS; IFS='
'
for line in $valid; do
	[ -n "$line" ] || continue
	k=$(link_key "$line")
	# match full key, or legacy key without credential
	case "
$existing_keys$seen" in *"
$k
"*) dup=$((dup+1)); continue;; esac
	seen="${seen}${k}
"
	deduped="${deduped}${line}
"
done
IFS=$oldIFS
valid_all=$valid
valid=$deduped
count=$(printf '%s' "$valid" | grep -c '://')
imported=$count
[ "$count" -gt 0 ] || [ "$dup" -gt 0 ] || fail no_valid_links "هیچ کانفیگ معتبری در اشتراک پیدا نشد؛ لینک اشتراک را چک کن (فرمت‌های پشتیبانی‌شده: لینک خام، base64، sing-box JSON، Clash YAML)${unsupported:+ (پشتیبانی‌نشده: $unsupported)}"

# 1) Our own parsed copy FIRST: every subscription config is listed with
# flag/country even if PassWall2 node creation fails for some of them.
# (Before: mirror-first + host:port skip collapsed all configs sharing
# one server:port into the single pre-existing mamy.router entry.)
oldIFS=$IFS; IFS='
'
for line in $valid; do
	[ -n "$line" ] || continue
	parsed=$(parse_one "$line") || continue
	proto=$(printf '%s' "$parsed" | cut -f1); name=$(printf '%s' "$parsed" | cut -f2)
	host=$(printf '%s' "$parsed" | cut -f3); port=$(printf '%s' "$parsed" | cut -f4)
	ctry=$(country_of "$name")
	id="cfg$(date +%s)$$$count"; count=$((count + 1))
	$UCI -q set "tippro.$id=config"
	$UCI -q set "tippro.$id.name=$name"
	$UCI -q set "tippro.$id.proto=$proto"
	$UCI -q set "tippro.$id.host=$host"
	$UCI -q set "tippro.$id.port=$port"
	$UCI -q set "tippro.$id.country=$(printf '%s' "$ctry" | cut -f1)"
	$UCI -q set "tippro.$id.country_name=$(printf '%s' "$ctry" | cut -f2)"
	$UCI -q set "tippro.$id.link=$line"
	$UCI -q set "tippro.$id.key=$(link_key "$line")"
done
IFS=$oldIFS
$UCI -q commit tippro

# 2) Real PassWall2 nodes via its own importer (all valid links, incl.
# duplicates whose node is missing), then attach/mirror.
pw_count=0; pw_error=''
if [ -f "$SUB_LUA" ]; then
	printf '%s' "$valid_all" > "$LINKS_FILE"
	if [ -x "$SUB_LUA" ]; then "$SUB_LUA" add "$GROUP"; else lua "$SUB_LUA" add "$GROUP"; fi >/tmp/tippro-import.log 2>&1 || pw_error='passwall2_import_failed'
	$UCI -q show passwall2 2>/dev/null | sed -n "s/^passwall2\.\([^.=]*\)=nodes$/\1/p" | while read -r nid; do
		grp=$($UCI -q get "passwall2.$nid.group"); [ "$grp" = "$GROUP" ] || continue
		remarks=$($UCI -q get "passwall2.$nid.remarks")
		addr=$($UCI -q get "passwall2.$nid.address"); nport=$($UCI -q get "passwall2.$nid.port")
		nproto=$($UCI -q get "passwall2.$nid.protocol")
		[ -n "$nproto" ] || nproto=$($UCI -q get "passwall2.$nid.singbox_protocol")
		[ -n "$nproto" ] || nproto=$($UCI -q get "passwall2.$nid.xray_protocol")
		cred=$($UCI -q get "passwall2.$nid.password"); [ -n "$cred" ] || cred=$($UCI -q get "passwall2.$nid.uuid")
		# attach to an existing config: same host/port/proto and
		# (credential match or remarks match or unclaimed exact key)
		target=''
		for cid in $($UCI -q show tippro 2>/dev/null | sed -n "s/^tippro\.\([^.=]*\)=config$/\1/p"); do
			[ "$($UCI -q get "tippro.$cid.host")" = "$addr" ] || continue
			[ "$($UCI -q get "tippro.$cid.port")" = "${nport:-443}" ] || continue
			ckey=$($UCI -q get "tippro.$cid.key")
			if [ -n "$cred" ] && [ -n "$ckey" ]; then
				[ "${ckey##*|}" = "$cred" ] && { target=$cid; break; }
				continue
			fi
			[ "$($UCI -q get "tippro.$cid.name")" = "$remarks" ] && { target=$cid; break; }
			[ -z "$($UCI -q get "tippro.$cid.pw_id")" ] && [ -z "$target" ] && target=$cid
		done
		if [ -n "$target" ]; then
			$UCI -q set "tippro.$target.pw_id=$nid"
			[ -n "$($UCI -q get "tippro.$target.country")" ] || {
				ctry=$(country_of "$remarks")
				$UCI -q set "tippro.$target.country=$(printf '%s' "$ctry" | cut -f1)"
				$UCI -q set "tippro.$target.country_name=$(printf '%s' "$ctry" | cut -f2)"; }
		else
			id="pw$nid"; ctry=$(country_of "$remarks")
			$UCI -q set "tippro.$id=config"
			$UCI -q set "tippro.$id.name=${remarks:-$addr}"
			$UCI -q set "tippro.$id.proto=${nproto:-node}"
			$UCI -q set "tippro.$id.host=$addr"
			$UCI -q set "tippro.$id.port=${nport:-443}"
			$UCI -q set "tippro.$id.country=$(printf '%s' "$ctry" | cut -f1)"
			$UCI -q set "tippro.$id.country_name=$(printf '%s' "$ctry" | cut -f2)"
			$UCI -q set "tippro.$id.pw_id=$nid"
			[ -n "$cred" ] && $UCI -q set "tippro.$id.key=${nproto:-node}|$addr|${nport:-443}|$cred"
		fi
	done
	$UCI -q commit tippro
	pw_count=$($UCI -q show tippro 2>/dev/null | grep -c '\.pw_id=')
else
	pw_error='passwall2_missing'
fi

total=$($UCI -q show tippro 2>/dev/null | grep -c '=config$')
tlog "ok imported=$imported passwall2_nodes=${pw_count:-0} total=$total unsupported=$unsupported warning=$pw_error"
printf '{"ok":true,"imported":%s,"duplicates":%s,"passwall2_nodes":%s,"total":%s,"unsupported":"%s","warning":"%s"}\n' \
	"$imported" "$dup" "${pw_count:-0}" "$total" "$(json_escape "$unsupported")" "$pw_error"
