#!/bin/sh
# Fetch subscription URL from UCI, decode base64 if needed, import each link.
url=$(uci -q get tippro.main.subscription_url)
[ -n "$url" ] || { printf '{"ok":false,"error":"no_url"}\n'; exit 0; }
raw=$(wget -q -T 20 -O - "$url") || { printf '{"ok":false,"error":"fetch_failed"}\n'; exit 0; }
case "$raw" in *://*) links="$raw" ;;
	*) links=$(printf '%s' "$raw" | base64 -d 2>/dev/null) ;;
esac
count=0
printf '%s\n' "$links" | while read -r line; do
	case "$line" in vless://*|vmess://*|trojan://*|ss://*)
		/usr/share/tippro/parse-link.sh "$line" >/dev/null ;;
	esac
done
count=$(uci -q show tippro 2>/dev/null | grep -c '=config$')
printf '{"ok":true,"count":%s}\n' "$count"
