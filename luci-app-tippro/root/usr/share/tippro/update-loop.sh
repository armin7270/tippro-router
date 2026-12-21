#!/bin/sh
# Periodic automatic update: runs in the background from boot (procd
# instance) and is also started by postinst right after install, so it
# never waits for a reboot or for the panel to be opened. When the
# toggle is on (default) it checks GitHub and installs a newer release
# by itself; failures retry in 5 minutes instead of waiting a full
# interval. Each cycle exec-reloads this script so an auto-installed
# newer loop takes over cleanly.
UCI=${TIPPRO_UCI:-uci}
UPDATE=${TIPPRO_UPDATE:-/usr/share/tippro/update.sh}
SELF=${TIPPRO_UPDATE_LOOP:-/usr/share/tippro/update-loop.sh}
LOCK=${TIPPRO_UPDATE_LOOP_LOCK:-/tmp/tippro-update-loop.lock}
LOG=${TIPPRO_LOG:-/usr/share/tippro/tippro.log}

# Single instance: postinst, procd and a manual start must not stack.
if [ -z "${TIPPRO_LOOP_LOCKED:-}" ]; then
	if ! mkdir "$LOCK" 2>/dev/null; then
		pid=$(cat "$LOCK/pid" 2>/dev/null)
		if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then exit 0; fi
		rm -rf "$LOCK"; mkdir "$LOCK" 2>/dev/null || exit 0
	fi
	echo $$ > "$LOCK/pid"
	export TIPPRO_LOOP_LOCKED=1
fi

auto=$("$UCI" -q get tippro.main.update_auto)
hours=$("$UCI" -q get tippro.main.update_check_hours)
[ -n "$hours" ] && [ "$hours" -gt 0 ] 2>/dev/null || hours=1
# Cap at 1h: a 6h sleep meant 1.2.0 (released mid-interval) never arrived.
[ "$hours" -gt 1 ] && hours=1

wait_s=$((hours * 3600))
if [ "$auto" != "0" ]; then
	echo "$(date '+%Y-%m-%d %H:%M:%S') [update] auto update check (every ${hours}h)" >> "$LOG" 2>/dev/null
	if ! /bin/sh "$UPDATE" auto >> "$LOG" 2>&1; then
		wait_s=300
	fi
fi

[ -n "${TIPPRO_UPDATE_LOOP_ONCE:-}" ] && exit 0
sleep "$wait_s"
# Reload fresh code after an auto-install replaced this file.
exec /bin/sh "$SELF"
