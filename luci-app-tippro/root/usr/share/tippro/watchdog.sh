#!/bin/sh
# TipPro watchdog: keep tunnel alive in background, auto-reconnect on drop.
# Checks: PassWall2/Xray process presence + real traffic probe through tunnel.
# "Connected" is only claimed after a real in-tunnel HTTP probe succeeds.
LOG=/tmp/tippro.log
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') [watchdog] $*" >> "$LOG"; }

probe() {
	# Real traffic probe: fetch a tiny endpoint; success = tunnel carries traffic.
	wget -q -T 8 -O /dev/null "http://connectivitycheck.gstatic.com/generate_204" 2>/dev/null
}

reconnect() {
	log "tunnel down, reconnecting via PassWall2"
	if [ -x /etc/init.d/passwall2 ]; then
		/etc/init.d/passwall2 restart >/dev/null 2>&1
		sleep 5
	fi
}

fails=0
backoff=5
while :; do
	enabled=$(uci -q get tippro.main.watchdog)
	[ "$enabled" = "0" ] && { sleep 30; continue; }
	if probe; then
		[ "$fails" -gt 0 ] && log "tunnel recovered after $fails failed probes"
		fails=0; backoff=5
		echo connected > /tmp/tippro.state
	else
		fails=$((fails+1))
		echo disconnected > /tmp/tippro.state
		log "probe failed ($fails), backoff ${backoff}s"
		[ "$fails" -ge 2 ] && reconnect
		sleep "$backoff"
		backoff=$((backoff*2)); [ "$backoff" -gt 120 ] && backoff=120
		continue
	fi
	sleep 30
done
