#!/bin/sh
UCI=${TIPPRO_UCI:-uci}; PW_INIT=${TIPPRO_PW_INIT:-/etc/init.d/passwall2}
APPLY=${TIPPRO_APPLY:-/usr/share/tippro/apply.sh}
STATE=${TIPPRO_STATE:-/tmp/tippro.state}; LOG=${TIPPRO_LOG:-/tmp/tippro.log}
autostart=$($UCI -q get tippro.main.autostart)
sel=$($UCI -q get tippro.main.selected)
pw_id=""; [ -n "$sel" ] && pw_id=$($UCI -q get "tippro.$sel.pw_id")
# Fall back to whatever node PassWall2 currently points at.
if [ -z "$pw_id" ]; then
	node=$($UCI -q get 'passwall2.@global[0].node')
	[ -n "$node" ] && [ "$node" != rulenode ] && pw_id=$node
	[ "$node" = rulenode ] && pw_id=$($UCI -q get 'passwall2.rulenode.default_node')
fi
if [ "$autostart" != 0 ] && [ -n "$pw_id" ] && [ -x "$PW_INIT" ]; then
	[ -n "$TIPPRO_BOOT_NOSLEEP" ] || sleep 10
	echo connecting > "$STATE"
	if "$APPLY" "$pw_id"; then
		echo "$(date '+%Y-%m-%d %H:%M:%S') [tippro] autostart on boot, core verified" >> "$LOG"
	else
		echo "$(date '+%Y-%m-%d %H:%M:%S') [tippro] autostart on boot, CORE NOT RUNNING" >> "$LOG"
	fi
fi
"${TIPPRO_IRAN:-/usr/share/tippro/iran-update.sh}" >/dev/null 2>&1
exit 0
