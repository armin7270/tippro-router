#!/bin/sh
# Keep tunnel alive: only when user connected (state connecting/connected
# or PassWall2 enabled with a node). Probe goes THROUGH the PassWall2
# SOCKS port when curl exists, so direct internet cannot fake "connected".
LOG=${TIPPRO_LOG:-/usr/share/tippro/tippro.log}
STATE=${TIPPRO_STATE:-/tmp/tippro.state}
UCI=${TIPPRO_UCI:-uci}
PW_INIT=${TIPPRO_PW_INIT:-/etc/init.d/passwall2}
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') [watchdog] $*" >> "$LOG"; }
probe() {
	if command -v curl >/dev/null 2>&1; then
		# Several independent targets through the tunnel; any one
		# success = tunnel alive. One flaky endpoint must not flap
		# the state or trigger restarts (real log: probe
		# failed/recovered every few minutes while connected).
		for url in http://connectivitycheck.gstatic.com/generate_204 \
			http://cp.cloudflare.com/generate_204 \
			http://www.msftconnecttest.com/connecttest.txt; do
			curl -fsS --max-time 6 --socks5-hostname 127.0.0.1:1070 \
				-o /dev/null "$url" 2>/dev/null && return 0
		done
		return 1
	else
		# No curl: process presence only, never claim traffic proof.
		pidof xray >/dev/null 2>&1 || pidof sing-box >/dev/null 2>&1
	fi
}
want_connected() {
	st=$(cat "$STATE" 2>/dev/null)
	# Explicit user disconnect always wins: PassWall2 enabled+node
	# leftovers must never resurrect a disconnected panel (1.1.14).
	[ "$st" = disconnected ] && return 1
	[ "$st" = connected ] || [ "$st" = connecting ] && return 0
	[ "$($UCI -q get 'passwall2.@global[0].enabled')" = 1 ] && \
	[ -n "$($UCI -q get 'passwall2.@global[0].node')" ]
}
fails=0; backoff=5
while :; do
	if [ "$($UCI -q get tippro.main.watchdog)" = 0 ] || ! want_connected; then
		[ -n "$TIPPRO_WATCHDOG_ONCE" ] && exit 0
		sleep 30; continue
	fi
	if probe && { pidof xray >/dev/null 2>&1 || pidof sing-box >/dev/null 2>&1 || [ -n "$TIPPRO_NO_CORE_CHECK" ]; }; then
		# Re-check after the probe: user may have pressed disconnect
		# while probing; never resurrect a disconnected state.
		if want_connected; then
			[ "$fails" -gt 0 ] && log "tunnel recovered after $fails failed probes"
			fails=0; backoff=5; echo connected > "$STATE"
		fi
	else
		want_connected || { [ -n "$TIPPRO_WATCHDOG_ONCE" ] && exit 0; sleep 30; continue; }
		fails=$((fails+1))
		# One failed probe is noise: keep showing connected.
		[ "$fails" -ge 2 ] && echo connecting > "$STATE"
		log "probe failed ($fails), backoff ${backoff}s"
		if [ "$fails" -ge 3 ] && [ -x "$PW_INIT" ]; then
			log "reconnecting via PassWall2"; "$PW_INIT" restart >/dev/null 2>&1; sleep 5
		fi
		[ -n "$TIPPRO_WATCHDOG_ONCE" ] && exit 1
		sleep "$backoff"; backoff=$((backoff*2)); [ "$backoff" -gt 120 ] && backoff=120
		continue
	fi
	[ -n "$TIPPRO_WATCHDOG_ONCE" ] && exit 0
	sleep 30
done
