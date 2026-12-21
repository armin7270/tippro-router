#!/bin/sh
# Refresh Iran domain list. Fetch with curl/uclient-fetch (TLS), fall back wget.
UCI=${TIPPRO_UCI:-uci}
URL=$($UCI -q get tippro.main.iran_list_url)
OUT=${TIPPRO_IRAN_OUT:-/usr/share/tippro/iran-domains.txt}
TMP=/tmp/iran-domains.new
[ -n "$URL" ] || { printf '{"ok":false,"error":"no_url"}\n'; exit 0; }
fetch() {
	if command -v curl >/dev/null 2>&1; then curl -fsSL --max-time 25 -o "$TMP" "$URL" 2>/dev/null && return 0; fi
	if command -v uclient-fetch >/dev/null 2>&1; then uclient-fetch -q -T 25 -O "$TMP" "$URL" 2>/dev/null && return 0; fi
	wget -q -T 25 -O "$TMP" "$URL" 2>/dev/null
}
if fetch && [ -s "$TMP" ]; then
	grep -E '^[A-Za-z0-9._-]+\.[A-Za-z]{2,}$' "$TMP" | sort -u > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
	date +%s > "$(dirname "$OUT")/iran-updated.at"
	echo "$(date '+%Y-%m-%d %H:%M:%S') [iran] list updated: $(wc -l < "$OUT") domains" >> /tmp/tippro.log
	printf '{"ok":true,"count":%s}\n' "$(wc -l < "$OUT")"
else
	printf '{"ok":false,"error":"fetch_failed"}\n'
fi
rm -f "$TMP"
