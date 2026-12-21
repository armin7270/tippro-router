#!/bin/sh
# Device actions: block/unblock (nft), route tunnel/direct (UCI marker for
# PassWall2 ACL), limit speed (nft rate limit), disconnect (deauth via hostapd if present).
mac="$1"; action="$2"; val="$3"
key="dev_$(printf '%s' "$mac" | tr -d : | tr 'A-F' 'a-f')"
uci -q get "tippro.$key" >/dev/null || uci -q set "tippro.$key=device"
uci -q set "tippro.$key.mac=$mac"

nft_ensure() {
	nft list table inet tippro >/dev/null 2>&1 || {
		nft add table inet tippro
		nft add chain inet tippro forward '{ type filter hook forward priority -10; }'
	}
}

case "$action" in
block)
	nft_ensure
	nft add rule inet tippro forward ether saddr "$mac" drop 2>/dev/null
	uci -q set "tippro.$key.blocked=1" ;;
unblock)
	nft_ensure
	handle=$(nft -a list chain inet tippro forward 2>/dev/null | grep -i "$mac" | sed -n 's/.*# handle \([0-9]*\).*/\1/p' | head -1)
	[ -n "$handle" ] && nft delete rule inet tippro forward handle "$handle"
	uci -q set "tippro.$key.blocked=0" ;;
route) uci -q set "tippro.$key.route=$val" ;;
limit)
	nft_ensure
	[ -n "$val" ] && [ "$val" != "0" ] && \
		nft add rule inet tippro forward ether saddr "$mac" limit rate over "${val}kbytes/second" drop 2>/dev/null
	uci -q set "tippro.$key.limit_kbps=$val" ;;
disconnect)
	for s in /var/run/hostapd/*; do
		[ -S "$s" ] && hostapd_cli -s /var/run/hostapd -i "$(basename "$s")" deauthenticate "$mac" >/dev/null 2>&1
	done ;;
*) printf '{"ok":false,"error":"bad_action"}\n'; exit 0 ;;
esac
uci -q commit tippro
printf '{"ok":true}\n'
