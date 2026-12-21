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
		curl -fsSL --max-time 25 -A 'TipPro-Router' "$1" 2>/dev/null && return 0
		# panel may use a self-signed cert on a custom port: retry once
		curl -fsSLk --max-time 25 -A 'TipPro-Router' "$1" 2>/dev/null && return 0
		return 1
	fi
	if command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -T 25 -O - "$1" 2>/dev/null && return 0
		uclient-fetch -q -T 25 --no-check-certificate -O - "$1" 2>/dev/null && return 0
		return 1
	fi
	wget -q -T 25 -O - "$1" 2>/dev/null
}

# Echo normalised share links, one per line, from raw subscription text.
normalise() {
	raw=$(printf '%s' "$1" | tr '\r' '\n')
	case "$raw" in
	*://*) printf '%s\n' "$raw" ;;
	*)
		decoded=$(printf '%s' "$raw" | b64decode)
		case "$decoded" in
		*://*) printf '%s\n' "$decoded" ;;
		*) printf '%s\n' "$raw" ;;
		esac
		;;
	esac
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
		[ -n "$k" ] || k="$($UCI -q get "tippro.$id.proto")|$($UCI -q get "tippro.$id.host")|$($UCI -q get "tippro.$id.port")|"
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
	case "
$existing_keys" in *"
${k%|*}|
"*) dup=$((dup+1)); continue;; esac
	seen="${seen}${k}
"
	deduped="${deduped}${line}
"
done
IFS=$oldIFS
valid=$deduped
count=$(printf '%s' "$valid" | grep -c '://')
imported=$count
if [ "$count" = 0 ] && [ "$dup" -gt 0 ]; then
	total=$($UCI -q show tippro 2>/dev/null | grep -c '=config$')
	tlog "ok imported=0 duplicates=$dup total=$total"
	printf '{"ok":true,"imported":0,"duplicates":%s,"passwall2_nodes":0,"total":%s,"unsupported":"%s","warning":""}\n' "$dup" "$total" "$(json_escape "$unsupported")"
	exit 0
fi
[ "$count" -gt 0 ] || fail no_valid_links "هیچ کانفیگ معتبری در متن پیدا نشد${unsupported:+ (پشتیبانی‌نشده: $unsupported)}"

# 1) Real PassWall2 nodes via its own importer.
pw_count=0; pw_error=''
if [ -f "$SUB_LUA" ]; then
	printf '%s' "$valid" > "$LINKS_FILE"
	if [ -x "$SUB_LUA" ]; then "$SUB_LUA" add "$GROUP"; else lua "$SUB_LUA" add "$GROUP"; fi >/tmp/tippro-import.log 2>&1 || pw_error='passwall2_import_failed'
	# Mirror PassWall2 nodes of our group into tippro list.
	$UCI -q show passwall2 2>/dev/null | sed -n "s/^passwall2\.\([^.=]*\)=nodes$/\1/p" | while read -r nid; do
		grp=$($UCI -q get "passwall2.$nid.group")
		[ "$grp" = "$GROUP" ] || continue
		remarks=$($UCI -q get "passwall2.$nid.remarks")
		addr=$($UCI -q get "passwall2.$nid.address")
		nport=$($UCI -q get "passwall2.$nid.port")
		nproto=$($UCI -q get "passwall2.$nid.protocol")
		[ -n "$nproto" ] || nproto=$($UCI -q get "passwall2.$nid.singbox_protocol")
		[ -n "$nproto" ] || nproto=$($UCI -q get "passwall2.$nid.xray_protocol")
		id="pw$nid"
		$UCI -q set "tippro.$id=config"
		$UCI -q set "tippro.$id.name=${remarks:-$addr}"
		$UCI -q set "tippro.$id.proto=${nproto:-node}"
		$UCI -q set "tippro.$id.host=$addr"
		$UCI -q set "tippro.$id.port=${nport:-443}"
		$UCI -q set "tippro.$id.pw_id=$nid"
	done
	$UCI -q commit tippro
	pw_count=$($UCI -q show tippro 2>/dev/null | grep -c '\.pw_id=')
else
	pw_error='passwall2_missing'
fi

# 2) Always keep our own parsed copy (panel list + ping), dedup by link.
oldIFS=$IFS; IFS='
'
for line in $valid; do
	[ -n "$line" ] || continue
	parsed=$(parse_one "$line") || continue
	proto=$(printf '%s' "$parsed" | cut -f1)
	name=$(printf '%s' "$parsed" | cut -f2)
	host=$(printf '%s' "$parsed" | cut -f3)
	port=$(printf '%s' "$parsed" | cut -f4)
	# skip if a mirrored PassWall2 node already covers host:port+proto
	if [ "${pw_count:-0}" -gt 0 ]; then
		found=0
		for id in $($UCI -q show tippro 2>/dev/null | sed -n "s/^tippro\.\([^.=]*\)=config$/\1/p"); do
			[ "$($UCI -q get "tippro.$id.host")" = "$host" ] && \
			[ "$($UCI -q get "tippro.$id.port")" = "$port" ] && found=1 && break
		done
		[ "$found" = 1 ] && continue
	fi
	id="cfg$(date +%s)$$$count"; count=$((count + 1))
	$UCI -q set "tippro.$id=config"
	$UCI -q set "tippro.$id.name=$name"
	$UCI -q set "tippro.$id.proto=$proto"
	$UCI -q set "tippro.$id.host=$host"
	$UCI -q set "tippro.$id.port=$port"
	$UCI -q set "tippro.$id.link=$line"
	$UCI -q set "tippro.$id.key=$(link_key "$line")"
done
IFS=$oldIFS
$UCI -q commit tippro

total=$($UCI -q show tippro 2>/dev/null | grep -c '=config$')
tlog "ok imported=$imported passwall2_nodes=${pw_count:-0} total=$total unsupported=$unsupported warning=$pw_error"
printf '{"ok":true,"imported":%s,"duplicates":%s,"passwall2_nodes":%s,"total":%s,"unsupported":"%s","warning":"%s"}\n' \
	"$imported" "$dup" "${pw_count:-0}" "$total" "$(json_escape "$unsupported")" "$pw_error"
