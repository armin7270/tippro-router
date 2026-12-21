#!/bin/sh
url=$(uci -q get tippro.main.subscription_url)
[ -n "$url" ] || { printf '{"ok":false,"error":"no_url"}\n'; exit 0; }
exec /usr/share/tippro/import.sh url "$url"
