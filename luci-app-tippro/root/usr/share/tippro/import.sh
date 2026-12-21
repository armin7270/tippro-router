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
		curl -fsSL --connect-timeout 5 --max-time 15 -A 'v2rayNG/1.8.5' -H 'Accept: */*' "$1" 2>/dev/null && return 0
		# panel may use a self-signed cert on a custom port: retry once
		curl -fsSLk --connect-timeout 5 --max-time 15 -A 'v2rayNG/1.8.5' -H 'Accept: */*' "$1" 2>/dev/null && return 0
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
# Percent-encode every byte outside RFC3986 unreserved (od = busybox-safe).
urlencode() {
	printf '%s' "$1" | od -An -tx1 | tr -d ' \n' | awk '
		BEGIN { for (i = 0; i < 256; i++) ch[sprintf("%02x", i)] = sprintf("%c", i) }
		{ s = $0; out = ""
		  while (length(s) >= 2) { h = substr(s, 1, 2); c = ch[h]
		    if (c ~ /[A-Za-z0-9._~-]/) out = out c; else out = out "%" toupper(h)
		    s = substr(s, 3) }
		  printf "%s", out }'
}
# sing-box JSON -> share links. Real recursive-descent JSON parse (awk):
# TipUI full config (log/dns/inbounds/outbounds/route, selector+urltest
# groups, nested tls/reality/transport/obfs/domain_resolver) pretty-printed
# or compact, {"outbounds":[...]}, a bare outbounds array, or one outbound
# object. The old split on "},{"type" + greedy field regex broke on pretty
# JSON (0 configs), took server=dns-bootstrap from domain_resolver, and
# dropped hysteria2 (obfs.type) / vless-ws (transport.type).
# awk emits US-separated fields (tab is IFS whitespace and would collapse empties): type tag server port password uuid method username flow
# tls sni insecure alpn pbk sid fp tr_type tr_path tr_host svc obfs_pw
# congestion udp_relay   (values \-escaped for tab/newline/backslash)
singbox_tsv() {
	printf '%s' "$1" | LC_ALL=C awk '
	function ws() { while (i <= n && substr(s,i,1) ~ /[ \t\r\n]/) i++ }
	function hexval(h,   v,c,j) { v = 0; for (j = 1; j <= length(h); j++) { c = substr(h,j,1)
		v = v * 16 + (index("0123456789abcdef", tolower(c)) - 1) } return v }
	function utf8(cp) {
		if (cp < 128) return sprintf("%c", cp)
		if (cp < 2048) return sprintf("%c%c", 192 + int(cp/64), 128 + cp%64)
		if (cp < 65536) return sprintf("%c%c%c", 224 + int(cp/4096), 128 + int(cp/64)%64, 128 + cp%64)
		return sprintf("%c%c%c%c", 240 + int(cp/262144), 128 + int(cp/4096)%64, 128 + int(cp/64)%64, 128 + cp%64) }
	function pstring(   out,c,e,cp,lo) { i++; out = ""
		while (i <= n) { c = substr(s,i,1); i++
			if (c == "\"") return out
			if (c == "\\") { e = substr(s,i,1); i++
				if (e == "n") out = out "\n"; else if (e == "t") out = out "\t"
				else if (e == "r") out = out "\r"; else if (e == "b") out = out "\010"
				else if (e == "f") out = out "\014"
				else if (e == "u") { cp = hexval(substr(s,i,4)); i += 4
					if (cp >= 55296 && cp <= 56319 && substr(s,i,2) == "\\u") {
						lo = hexval(substr(s,i+2,4))
						if (lo >= 56320 && lo <= 57343) { i += 6; cp = 65536 + (cp-55296)*1024 + (lo-56320) } }
					out = out utf8(cp) }
				else out = out e }
			else out = out c }
		return out }
	function esc(v) { gsub(/\\/, "\\\\", v); gsub(/\t/, "\\t", v); gsub(/\n/, "\\n", v); gsub(/\r/, "\\r", v); return v }
	function store(path, v) {
		if (path == "type") F["type"] = v; else if (path == "tag") F["tag"] = v
		else if (path == "server") F["server"] = v
		else if (path == "server_port") F["port"] = v
		else if (path == "server_ports[]") { if (!("port" in F)) { split(v, a, ":"); F["port"] = a[1] } }
		else if (path == "password") F["password"] = v
		else if (path == "uuid") F["uuid"] = v
		else if (path == "method") F["method"] = v
		else if (path == "username") F["username"] = v
		else if (path == "flow") F["flow"] = v
		else if (path == "congestion_control") F["congestion"] = v
		else if (path == "udp_relay_mode") F["udp_relay"] = v
		else if (path == "tls/enabled") F["tls"] = v
		else if (path == "tls/server_name") F["sni"] = v
		else if (path == "tls/insecure") F["insecure"] = v
		else if (path == "tls/alpn[]") F["alpn"] = (F["alpn"] ? F["alpn"] "," v : v)
		else if (path == "tls/reality/public_key") F["pbk"] = v
		else if (path == "tls/reality/short_id") F["sid"] = v
		else if (path == "tls/utls/fingerprint") F["fp"] = v
		else if (path == "transport/type") F["tr_type"] = v
		else if (path == "transport/path") F["tr_path"] = v
		else if (path == "transport/host") F["tr_host"] = v
		else if (path == "transport/service_name") F["svc"] = v
		else if (path == "transport/headers/Host") F["tr_host"] = v
		else if (path == "obfs/password") F["obfs_pw"] = v }
	function emit(   k,line,keys,j) {
		if (!("type" in F)) return
		emitted++
		keys = "type tag server port password uuid method username flow tls sni insecure alpn pbk sid fp tr_type tr_path tr_host svc obfs_pw congestion udp_relay"
		split(keys, ka, " "); line = ""
		for (j = 1; j <= length(ka); j++) line = line (j > 1 ? "\037" : "") esc(F[ka[j]])
		print line }
	function pvalue(path,   c,start,v) { ws(); c = substr(s,i,1)
		if (c == "{") pobject(path)
		else if (c == "[") parray(path)
		else if (c == "\"") { v = pstring(); if (path != "") store(path, v) }
		else { start = i; while (i <= n && substr(s,i,1) !~ /[,}\]]/) i++
			v = substr(s, start, i - start); gsub(/[ \t\r\n]/, "", v)
			if (path != "" && v != "" && v != "null") store(path, v) } }
	function pobject(path,   k) { i++; ws()
		if (substr(s,i,1) == "}") { i++; return }
		while (i <= n) { ws(); k = pstring(); ws(); i++
			pvalue(path == "" ? k : path "/" k); ws()
			if (substr(s,i,1) == ",") { i++; continue }
			if (substr(s,i,1) == "}") i++; return } }
	function parray(path,   idx) { i++; ws(); idx = 0
		if (substr(s,i,1) == "]") { i++; return }
		while (i <= n) { idx++
			if (path == "outbounds" || path == "endpoints") {
				delete F; pvalue(""); emit()
			} else pvalue(path == "" ? "[]" : path "[]")
			ws(); if (substr(s,i,1) == ",") { i++; continue }
			if (substr(s,i,1) == "]") i++; return } }
	{ buf = buf $0 "\n" }
	END { s = buf; n = length(s); i = 1; ws(); c = substr(s,i,1)
		if (c == "[") parray("outbounds")
		else if (c == "{") {
			# top-level scan: outbounds/endpoints arrays, or one outbound
			delete F; pvalue(""); if (!emitted) emit() }
	}'
}
singbox_links() {
	singbox_tsv "$1" | while IFS="$(printf '\037')" read -r typ tag srv port pw uuid method user flow tls sni insecure alpn pbk sid fp tr_type tr_path tr_host svc obfs_pw congestion udp_relay; do
		case "$typ" in selector|urltest|direct|block|dns|"") continue;; esac
		etag=$(urlencode "${tag:-$typ}")
		case "$srv" in *:*) host="[$srv]";; *) host=$srv;; esac
		[ -n "$srv" ] || { printf '%s://unsupported#%s\n' "$typ" "$etag"; continue; }
		q=""
		addq() { q="${q}${q:+&}$1"; }
		[ -n "$sni" ] && addq "sni=$(urlencode "$sni")"
		[ "$insecure" = "true" ] && addq "insecure=1"
		case "$typ" in
		anytls|hysteria2|trojan)
			[ "$typ" = hysteria2 ] && [ -n "$obfs_pw" ] && { addq "obfs=salamander"; addq "obfs-password=$(urlencode "$obfs_pw")"; }
			[ "$typ" = trojan ] && { addq "security=tls"; }
			case "$tr_type" in ws|httpupgrade|grpc)
				addq "type=$tr_type"
				[ -n "$tr_path" ] && addq "path=$(urlencode "$tr_path")"
				[ -n "$tr_host" ] && addq "host=$(urlencode "$tr_host")"
				[ -n "$svc" ] && addq "serviceName=$(urlencode "$svc")";; esac
			printf '%s://%s@%s:%s%s#%s\n' "$typ" "$(urlencode "$pw")" "$host" "${port:-443}" "${q:+?$q}" "$etag";;
		vless)
			q="encryption=none"
			if [ -n "$pbk" ]; then addq "security=reality"; addq "pbk=$(urlencode "$pbk")"
				[ -n "$sid" ] && addq "sid=$(urlencode "$sid")"
			elif [ "$tls" = "true" ]; then addq "security=tls"; else addq "security=none"; fi
			[ -n "$sni" ] && addq "sni=$(urlencode "$sni")"
			[ -n "$fp" ] && addq "fp=$(urlencode "$fp")"
			[ -n "$flow" ] && addq "flow=$(urlencode "$flow")"
			case "$tr_type" in ws|httpupgrade|grpc)
				addq "type=$tr_type"
				[ -n "$tr_path" ] && addq "path=$(urlencode "$tr_path")"
				[ -n "$tr_host" ] && addq "host=$(urlencode "$tr_host")"
				[ -n "$svc" ] && addq "serviceName=$(urlencode "$svc")";; esac
			printf 'vless://%s@%s:%s?%s#%s\n' "$uuid" "$host" "${port:-443}" "$q" "$etag";;
		vmess)
			vjson=$(printf '{"v":"2","ps":"%s","add":"%s","port":"%s","id":"%s","aid":"0","scy":"auto","net":"%s","type":"none","host":"%s","path":"%s","tls":"%s","sni":"%s"}' \
				"$(json_escape "$tag")" "$srv" "${port:-443}" "$uuid" "${tr_type:-tcp}" \
				"$(json_escape "$tr_host")" "$(json_escape "$tr_path")" \
				"$([ "$tls" = true ] && echo tls)" "$(json_escape "$sni")")
			printf 'vmess://%s#%s\n' "$(printf '%s' "$vjson" | base64 | tr -d '\n')" "$etag";;
		tuic)
			[ -n "$alpn" ] && addq "alpn=$(urlencode "$alpn")"
			[ -n "$congestion" ] && addq "congestion_control=$(urlencode "$congestion")"
			[ -n "$udp_relay" ] && addq "udp_relay_mode=$(urlencode "$udp_relay")"
			[ "$insecure" = "true" ] && addq "allow_insecure=1"
			printf 'tuic://%s:%s@%s:%s%s#%s\n' "$uuid" "$(urlencode "$pw")" "$host" "${port:-443}" "${q:+?$q}" "$etag";;
		shadowsocks)
			printf 'ss://%s@%s:%s#%s\n' "$(printf '%s:%s' "$method" "$pw" | base64 | tr -d '\n=' | tr '+/' '-_')" "$host" "${port:-8388}" "$etag";;
		socks|http)
			printf '%s://%s:%s@%s:%s#%s\n' "$typ" "$(urlencode "$user")" "$(urlencode "$pw")" "$host" "${port:-1080}" "$etag";;
		*) printf '%s://unsupported#%s\n' "$typ" "$etag";;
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
	trimmed=$(printf '%s' "$raw" | sed 's/^[[:space:]]*//')
	# JSON (full sing-box config / outbounds / single outbound): parse as
	# JSON only; never let extract_links invent a config from the urltest
	# probe URL (https://www.gstatic.com/generate_204) inside it.
	case "$trimmed" in
	'{'*|'['*)
		out=$(singbox_links "$raw")
		[ -n "$out" ] && { printf '%s\n' "$out"; return; }
		out=$(extract_links "$raw" | grep -av 'generate_204')
		[ -n "$out" ] && { printf '%s\n' "$out"; return; }
		printf '%s\n' "$raw"; return;;
	esac
	case "$raw" in *'"outbounds"'*) out=$(singbox_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; };; esac
	case "$raw" in *'proxies:'*) out=$(clash_links "$raw"); [ -n "$out" ] && { printf '%s\n' "$out"; return; };; esac
	out=$(extract_links "$raw" | grep -av 'generate_204')
	[ -n "$out" ] && { printf '%s\n' "$out"; return; }
	decoded=$(printf '%s' "$raw" | grep -avE '^(#|//|subscription|profile|Content|<!|<)' | b64decode)
	dtrim=$(printf '%s' "$decoded" | sed 's/^[[:space:]]*//')
	case "$dtrim" in '{'*|'['*)
		out=$(singbox_links "$decoded"); [ -n "$out" ] && { printf '%s\n' "$out"; return; };; esac
	out=$(extract_links "$decoded" | grep -av 'generate_204')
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

# TipUI public page link https://host/sub/<token> serves the SPA HTML
# page (200 text/html for every UA), never configs; the real data lives
# at /api/sub/<token>/direct (raw links) and /api/sub/<token>/singbox.
# Armin's real link proved it: /sub/ -> HTML, /api/sub/.../direct ->
# 54 raw links. Derive API candidates from any .../sub/<token> URL.
tipui_api_candidates() {
	u=${1%%\?*}; u=${u%%#*}; u=${u%/}
	case "$u" in */api/sub/*)
		rest=${u##*/api/sub/}
		case "$rest" in */*) ;; *) printf '%s/direct\n%s/singbox\n' "$u" "$u";; esac
		return;;
	*/sub/*)
		prefix=${u%%/sub/*}; rest=${u##*/sub/}; token=${rest%%/*}
		[ -n "$token" ] && printf '%s/api/sub/%s/direct\n%s/api/sub/%s/singbox\n' "$prefix" "$token" "$prefix" "$token";;
	esac
}
has_supported_links() {
	normalise "$1" | grep -aqE '^(vless|vmess|trojan|ss|anytls|hysteria2|hy2|tuic|socks|https?)://'
}

mode=$1; input=$2
case "$mode" in
url)
	[ -n "$input" ] || fail no_url "لینک اشتراک خالی است"
	case "$input" in http://*|https://*) ;; *) fail bad_url "لینک اشتراک باید با http یا https شروع شود" ;; esac
	body=$(fetch_url "$input") || fail fetch_failed "دانلود اشتراک از روی روتر ناموفق بود؛ اینترنت روتر و درستی لینک را چک کن"
	[ -n "$body" ] || fail empty_subscription "اشتراک خالی برگشت"
	if ! has_supported_links "$body"; then
		for cand in $(tipui_api_candidates "$input"); do
			body2=$(fetch_url "$cand") || continue
			if [ -n "$body2" ] && has_supported_links "$body2"; then body=$body2; break; fi
		done
	fi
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
# Persistent backup (1.1.14): configs must survive every update even
# if conffile handling fails; postinst/rpcd restore from this copy.
cp "${TIPPRO_CONFIG_FILE:-/etc/config/tippro}" "${TIPPRO_CONFIG_BACKUP:-/etc/tippro-config-backup}" 2>/dev/null
tlog "ok imported=$imported passwall2_nodes=${pw_count:-0} total=$total unsupported=$unsupported warning=$pw_error"
printf '{"ok":true,"imported":%s,"duplicates":%s,"passwall2_nodes":%s,"total":%s,"unsupported":"%s","warning":"%s"}\n' \
	"$imported" "$dup" "${pw_count:-0}" "$total" "$(json_escape "$unsupported")" "$pw_error"
