#!/bin/sh
# One-shot boot tasks for TipPro Router (run as a procd instance).
autostart=$(uci -q get tippro.main.autostart)
if [ "$autostart" != "0" ] && [ -x /etc/init.d/passwall2 ]; then
	sleep 10
	/etc/init.d/passwall2 restart >/dev/null 2>&1
	echo "$(date '+%Y-%m-%d %H:%M:%S') [tippro] autostart on boot" >> /tmp/tippro.log
fi
/usr/share/tippro/iran-update.sh >/dev/null 2>&1
exit 0
