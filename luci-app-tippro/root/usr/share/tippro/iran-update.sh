#!/bin/sh
# Refresh Iran domain list and feed it to PassWall2 shunt/direct rules when present.
URL=$(uci -q get tippro.main.iran_list_url)
OUT=/usr/share/tippro/iran-domains.txt
TMP=/tmp/iran-domains.new
[ -n "$URL" ] || exit 0
if wget -q -T 20 -O "$TMP" "$URL" && [ -s "$TMP" ]; then
	# normalize: strip comments/blank lines, keep domain-like lines
	grep -E '^[A-Za-z0-9._-]+\.[A-Za-z]{2,}$' "$TMP" | sort -u > "$OUT.tmp" && mv "$OUT.tmp" "$OUT"
	date +%s > /usr/share/tippro/iran-updated.at
	echo "$(date '+%Y-%m-%d %H:%M:%S') [iran] list updated: $(wc -l < "$OUT") domains" >> /tmp/tippro.log
	# If PassWall2 shunt rules exist, its own rule update picks the file up on restart.
	[ -x /etc/init.d/passwall2 ] && /etc/init.d/passwall2 restart >/dev/null 2>&1
fi
rm -f "$TMP"
