#!/bin/sh
# Periodic update check (check only; install stays one-click in the panel).
while :; do
	auto=$(uci -q get tippro.main.update_auto)
	hours=$(uci -q get tippro.main.update_check_hours)
	[ -n "$hours" ] && [ "$hours" -gt 0 ] 2>/dev/null || hours=24
	if [ "$auto" != "0" ]; then
		/usr/share/tippro/update.sh check >/dev/null 2>&1
	fi
	sleep $((hours * 3600))
done
