#!/bin/sh
UCI=${TIPPRO_UCI:-uci}; PW_INIT=${TIPPRO_PW_INIT:-/etc/init.d/passwall2}
autostart=$($UCI -q get tippro.main.autostart)
node=$($UCI -q get 'passwall2.@global[0].node')
if [ "$autostart" != 0 ] && [ -n "$node" ] && [ -x "$PW_INIT" ]; then
	[ -n "$TIPPRO_BOOT_NOSLEEP" ] || sleep 10
	$UCI -q set 'passwall2.@global[0].enabled=1'; $UCI -q commit passwall2
	"$PW_INIT" restart >/dev/null 2>&1
	echo connecting > /tmp/tippro.state
	echo "$(date '+%Y-%m-%d %H:%M:%S') [tippro] autostart on boot" >> /tmp/tippro.log
fi
"${TIPPRO_IRAN:-/usr/share/tippro/iran-update.sh}" >/dev/null 2>&1
exit 0
