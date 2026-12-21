#!/bin/sh
# Apply a complete, known-good PassWall2 configuration for TipPro.
# Usage: apply.sh <passwall2_node_id>
# Why this exists (1.1.8): connect used to set only enabled+node.
# The router itself then showed a foreign exit IP (localhost proxy)
# while LAN clients (the PC) still could not open YouTube: client
# proxy / forwarding / DNS / IPv6 settings were whatever PassWall2
# happened to have. Every connect and every boot now writes the
# full set explicitly:
#   - client_proxy + localhost_proxy ON, ACL off (no per-device
#     whitelist silently excluding the PC)
#   - SOCKS listener on 1070 (watchdog probes through it)
#   - TCP+UDP redir all ports, no no-redir exemptions, QUIC (UDP
#     443) dropped so browsers fall back to TCP through the tunnel
#   - IPv6 tproxy ON + tcp_proxy_way=tproxy (otherwise IPv6 client
#     traffic bypasses the tunnel entirely and filtered sites fail)
#   - remote DNS over TCP via tunnel, IPv4 answers only
#   - sniffing override dest ON (poisoned DNS answers cannot pin
#     the connection to a fake IP; SNI decides)
#   - shunt node: Iran (geosite:ir/geoip:ir) direct when the Iran
#     toggle is on, everything else via the selected node. Only
#     when geo data files exist; without them xray would refuse to
#     start, so fall back to plain global node.
UCI=${TIPPRO_UCI:-uci}
PW_INIT=${TIPPRO_PW_INIT:-/etc/init.d/passwall2}
GEO_DIR=${TIPPRO_GEO_DIR:-/usr/share/v2ray}
LOG=${TIPPRO_LOG:-/usr/share/tippro/tippro.log}
pw_id=$1
[ -n "$pw_id" ] || exit 1
# Connect lock: repeated/parallel connects used to stack apply runs
# and restart PassWall2 over each other. One apply at a time; a
# concurrent call is a no-op success (the running one applies the
# same node), stale locks (>120s) are broken.
LOCK=${TIPPRO_APPLY_LOCK:-/tmp/tippro.apply.lock}
if ! mkdir "$LOCK" 2>/dev/null; then
	age=$(( $(date +%s) - $(date -r "$LOCK" +%s 2>/dev/null || echo 0) ))
	if [ "$age" -lt 120 ]; then
		echo "$(date '+%F %T') tippro apply: already running, skipping duplicate" >> "$LOG" 2>/dev/null
		exit 0
	fi
	rmdir "$LOCK" 2>/dev/null; mkdir "$LOCK" 2>/dev/null || exit 0
fi
trap 'rmdir "$LOCK" 2>/dev/null' EXIT INT TERM
APPLY_START=$(date +%s)
# Disconnect pressed while apply/connect was running wins: never
# re-enable PassWall2 after the user pressed disconnect (1.1.14).
disconnect_wins() {
	d=$(cat "${TIPPRO_DISCONNECT_FLAG:-/tmp/tippro.disconnect}" 2>/dev/null)
	[ -n "$d" ] && [ "$d" -ge "$APPLY_START" ] 2>/dev/null
}

setv() { "$UCI" -q set "$1=$2"; }
disconnect_wins && { echo "$(date '+%F %T') tippro apply: aborted, disconnect wins" >> "$LOG" 2>/dev/null; exit 3; }

# --- global ---
setv 'passwall2.@global[0].enabled' 1
setv 'passwall2.@global[0].localhost_proxy' 1
setv 'passwall2.@global[0].client_proxy' 1
setv 'passwall2.@global[0].acl_enable' 0
setv 'passwall2.@global[0].socks_enabled' 1
setv 'passwall2.@global[0].node_socks_port' 1070
setv 'passwall2.@global[0].remote_dns_protocol' tcp
setv 'passwall2.@global[0].remote_dns' 1.1.1.1
setv 'passwall2.@global[0].remote_dns_query_strategy' UseIPv4
setv 'passwall2.@global[0].direct_dns_query_strategy' UseIPv4
setv 'passwall2.@global[0].loglevel' error
# PassWall2 default start_delay=60 keeps Core NOT RUNNING for a
# minute after boot/restart; panel looked connected, clients dead.
setv 'passwall2.@global_delay[0].start_daemon' 1
setv 'passwall2.@global_delay[0].start_delay' 5

# --- forwarding (transparent proxy for the whole LAN) ---
setv 'passwall2.@global_forwarding[0].tcp_redir_ports' '1:65535'
setv 'passwall2.@global_forwarding[0].udp_redir_ports' '1:65535'
setv 'passwall2.@global_forwarding[0].tcp_no_redir_ports' disable
setv 'passwall2.@global_forwarding[0].udp_no_redir_ports' disable
setv 'passwall2.@global_forwarding[0].tcp_proxy_drop_ports' disable
setv 'passwall2.@global_forwarding[0].udp_proxy_drop_ports' 443
setv 'passwall2.@global_forwarding[0].tcp_proxy_way' tproxy
setv 'passwall2.@global_forwarding[0].ipv6_tproxy' 1
setv 'passwall2.@global_forwarding[0].prefer_nft' 1

# --- xray sniffing ---
setv 'passwall2.@global_xray[0].sniffing_override_dest' 1

# --- node selection: shunt (Iran direct) or plain global ---
iran=$("$UCI" -q get tippro.main.iran_direct)
if [ -f "$GEO_DIR/geosite.dat" ] && [ -f "$GEO_DIR/geoip.dat" ]; then
	setv 'passwall2.rulenode' nodes
	setv 'passwall2.rulenode.remarks' rulenode
	setv 'passwall2.rulenode.type' Xray
	setv 'passwall2.rulenode.protocol' _shunt
	setv 'passwall2.rulenode.PrivateIP' _direct
	setv 'passwall2.rulenode.default_node' "$pw_id"
	setv 'passwall2.rulenode.domainStrategy' IPOnDemand
	setv 'passwall2.rulenode.domainMatcher' hybrid
	# Explicit proxy rule FIRST (1.1.10): claude.ai/anthropic.com sit
	# behind Cloudflare anycast; with domainStrategy=IPOnDemand the
	# Iran ip_list (geoip:ir) can match a resolved anycast IP (or a
	# poisoned DNS answer) and send Muse direct into the filter,
	# while YouTube still works. A domain rule for Muse assigned to
	# the selected node, created BEFORE the Iran rule (UCI section
	# order = shunt rule order), wins before any IP rule is checked.
	# Delete+recreate both sections so order is deterministic even
	# on routers where Iran already exists from older versions.
	"$UCI" -q delete 'passwall2.AIProxy' 2>/dev/null
	"$UCI" -q delete 'passwall2.Iran' 2>/dev/null
	"$UCI" -q delete 'passwall2.rulenode.AIProxy' 2>/dev/null
	"$UCI" -q delete 'passwall2.rulenode.Iran' 2>/dev/null
	setv 'passwall2.AIProxy' shunt_rules
	setv 'passwall2.AIProxy.remarks' AIProxy
	setv 'passwall2.AIProxy.network' 'tcp,udp'
	setv 'passwall2.AIProxy.domain_list' 'domain:claude.ai, domain:anthropic.com, domain:claude.com'
	setv 'passwall2.AIProxy.group' AI
	setv 'passwall2.rulenode.AIProxy' "$pw_id"
	# Iran rule: only geosite:ir / geoip:ir, nothing China-default.
	setv 'passwall2.Iran' shunt_rules
	setv 'passwall2.Iran.remarks' Iran
	setv 'passwall2.Iran.network' 'tcp,udp'
	setv 'passwall2.Iran.domain_list' 'geosite:ir'
	setv 'passwall2.Iran.ip_list' 'geoip:ir'
	setv 'passwall2.Iran.group' IR
	if [ "$iran" != 0 ]; then
		setv 'passwall2.rulenode.Iran' _direct
	fi
	# Neutralise China-default shunt assignments if present: those
	# rules must not send traffic direct; unset = default_node.
	for r in CN DirectFront DirectGame ProxyFront ProxyGame Russia Russia_Block; do
		"$UCI" -q delete "passwall2.rulenode.$r" 2>/dev/null
	done
	setv 'passwall2.@global[0].node' rulenode
	echo "$(date '+%F %T') tippro apply: shunt rulenode default=$pw_id iran_direct=${iran:-1}" >> "$LOG" 2>/dev/null
else
	setv 'passwall2.@global[0].node' "$pw_id"
	echo "$(date '+%F %T') tippro apply: global node=$pw_id (geo data missing, no shunt)" >> "$LOG" 2>/dev/null
fi
# Legacy keys older panel versions wrote; harmless, keep consistent.
setv 'passwall2.@global[0].tcp_node' "$pw_id"
setv 'passwall2.@global[0].udp_node' "$pw_id"
"$UCI" -q commit passwall2
# Make sure PassWall2 itself is enabled at boot (rc.d link), the
# same thing its own init enable would create.
R=${TIPPRO_ROOT:-}
if [ -f "$R/etc/init.d/passwall2" ]; then
	mkdir -p "$R/etc/rc.d" 2>/dev/null
	ln -sf ../init.d/passwall2 "$R/etc/rc.d/S99passwall2" 2>/dev/null
fi
core_running() {
	pidof xray >/dev/null 2>&1 || pidof sing-box >/dev/null 2>&1 || return 1
	# SOCKS listener 1070 must really be listening.
	if command -v ss >/dev/null 2>&1; then ss -lnt 2>/dev/null | grep -q ':1070 '
	elif command -v netstat >/dev/null 2>&1; then netstat -lnt 2>/dev/null | grep -q ':1070 '
	else return 0; fi
}
disconnect_wins && exit 3
[ -n "$TIPPRO_APPLY_NOWAIT" ] && { [ -x "$PW_INIT" ] && "$PW_INIT" restart >/dev/null 2>&1; exit 0; }
try=0
while [ $try -lt 2 ]; do
	disconnect_wins && exit 3
	[ -x "$PW_INIT" ] && "$PW_INIT" restart >/dev/null 2>&1
	i=0
	while [ $i -lt 15 ]; do
		core_running && { echo "$(date '+%F %T') tippro apply: core verified running (xray/sing-box + :1070)" >> "$LOG" 2>/dev/null; exit 0; }
		sleep 1; i=$((i+1))
	done
	try=$((try+1))
	echo "$(date '+%F %T') tippro apply: core NOT running after restart (try $try), enabled=$("$UCI" -q get 'passwall2.@global[0].enabled')" >> "$LOG" 2>/dev/null
done
exit 2
