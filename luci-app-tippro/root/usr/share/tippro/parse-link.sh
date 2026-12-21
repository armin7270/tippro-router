#!/bin/sh
# Parse one vless/vmess/trojan/ss link, store as UCI config section, print JSON.
link="$1"
proto=$(printf '%s' "$link" | sed -n 's|^\([a-z]*\)://.*|\1|p')
name=$(printf '%s' "$link" | sed -n 's/.*#//p' | sed 's/%20/ /g')
rest=$(printf '%s' "$link" | sed 's|^[a-z]*://||; s|#.*||; s|?.*||')
hostport=$(printf '%s' "$rest" | sed 's|.*@||; s|/.*||')
host=$(printf '%s' "$hostport" | sed 's|:.*||')
port=$(printf '%s' "$hostport" | sed -n 's|.*:\([0-9]*\)$|\1|p')
[ -n "$name" ] || name="$proto-$host"
if [ -z "$proto" ] || [ -z "$host" ]; then
	printf '{"ok":false,"error":"bad_link"}\n'; exit 0
fi
id="cfg$(date +%s)$$"
uci -q set "tippro.$id=config"
uci -q set "tippro.$id.name=$name"
uci -q set "tippro.$id.proto=$proto"
uci -q set "tippro.$id.host=$host"
uci -q set "tippro.$id.port=${port:-443}"
uci -q set "tippro.$id.link=$link"
uci -q commit tippro
printf '{"ok":true,"id":"%s"}\n' "$id"
