#!/bin/sh
# TipPro core manager (1.1.9).
# Real-router problem: EA8300/Kwrt overlay is ~44MiB total; opkg
# refused sing-box ("not enough space" in /usr/bin and /tmp), so
# AnyTLS/Hysteria2/TUIC configs could never connect. Official
# sing-box 1.12.22 linux-armv7 binary is 41,287,828 bytes
# (tar.gz 15,354,604; gzip of binary ~15.2MB) - it fits RAM
# (/tmp tmpfs) easily and fits overlay only compressed.
# Strategy, fully automatic:
#   1. system binary (/usr/bin) if present and new enough -> use it
#   2. runtime copy in /tmp/tippro-cores (survives until reboot)
#   3. compressed cache in overlay /usr/share/tippro/cores/*.gz
#      (only stored when overlay free space clearly allows it)
#   4. download pinned official release, verify SHA-256 of the
#      extracted binary + that it runs and reports its version,
#      extract to /tmp, cache compressed if space, and point
#      PassWall2 at it (passwall2.@global_app[0].sing_box_file /
#      xray_file). Boot re-runs ensure, so /tmp loss self-heals.
# Usage: core.sh ensure <sing-box|xray> | status | space
UCI=${TIPPRO_UCI:-uci}
LOG=${TIPPRO_LOG:-/usr/share/tippro/tippro.log}
CORE_DIR=${TIPPRO_CORE_DIR:-/tmp/tippro-cores}
CACHE_DIR=${TIPPRO_CORE_CACHE:-/usr/share/tippro/cores}
STATE_FILE=${TIPPRO_CORE_STATE:-/tmp/tippro.core.state}
SB_VER=1.12.22
SB_URL=${TIPPRO_CORE_URL_SINGBOX:-https://github.com/SagerNet/sing-box/releases/download/v$SB_VER/sing-box-$SB_VER-linux-armv7.tar.gz}
SB_SHA=${TIPPRO_CORE_SHA_SINGBOX:-ef41b42575a4c09d5a26c7e76e3da8a4ad58011f4a46ea47eebf240900050a80}
XR_VER=26.11.9
XR_URL=${TIPPRO_CORE_URL_XRAY:-https://github.com/XTLS/Xray-core/releases/download/v$XR_VER/Xray-linux-arm32-v7a.zip}
XR_SHA=${TIPPRO_CORE_SHA_XRAY:-71ee3e29e884f7ed4bce2c1b28851db2bcf38306addc72edfbb8ec02e203caea}
log() { echo "$(date '+%F %T') tippro core: $*" >> "$LOG" 2>/dev/null; }
run_timeout() { local s=$1; shift; if command -v timeout >/dev/null 2>&1; then timeout -s KILL "$s" "$@"; else "$@"; fi; }
fetch() { # url -> stdout, hard timeout (DNS can hang on broken tunnel)
	if command -v curl >/dev/null 2>&1; then run_timeout 180 curl -fsSL --max-time 170 "$1"
	else run_timeout 180 wget -q -T 30 -O - "$1"; fi
}
ver_of() { run_timeout 5 "$1" version 2>/dev/null | head -1; }
# sing-box must be >=1.12 for AnyTLS outbound.
sb_ok() {
	local v major minor
	v=$(ver_of "$1" | sed -n 's/.*version \([0-9]*\)\.\([0-9]*\).*/\1 \2/p')
	major=${v%% *}; minor=${v##* }
	[ -n "$major" ] && { [ "$major" -gt 1 ] 2>/dev/null || { [ "$major" = 1 ] && [ "$minor" -ge 12 ] 2>/dev/null; }; }
}
core_ok() { # name path
	[ -x "$2" ] || return 1
	if [ "$1" = sing-box ]; then sb_ok "$2"; else [ -n "$(ver_of "$2")" ]; fi
}
sha_ok() { # file expected
	[ -n "$2" ] || return 0
	command -v sha256sum >/dev/null 2>&1 || return 0
	[ "$(sha256sum "$1" 2>/dev/null | awk '{print $1}')" = "$2" ]
}
set_pw_path() { # name path
	local key=sing_box_file; [ "$1" = xray ] && key=xray_file
	"$UCI" -q set "passwall2.@global_app[0].$key=$2" && "$UCI" -q commit passwall2
}
free_kb() { df -k "$1" 2>/dev/null | awk 'NR==2{print $4}'; }
cache_store() { # name runtime_path : keep compressed copy if overlay allows
	local name=$1 src=$2 free
	[ -f "$CACHE_DIR/$name.gz" ] && return 0
	free=$(free_kb "$(dirname "$CACHE_DIR")"); free=${free:-0}
	# gz is ~15-16MB; require it plus 4MB safety margin.
	if [ "$free" -gt 20480 ] 2>/dev/null; then
		mkdir -p "$CACHE_DIR" 2>/dev/null
		if gzip -c "$src" > "$CACHE_DIR/$name.gz.tmp" 2>/dev/null; then
			mv "$CACHE_DIR/$name.gz.tmp" "$CACHE_DIR/$name.gz"
			log "$name cached compressed in overlay ($(wc -c < "$CACHE_DIR/$name.gz") bytes)"
		else rm -f "$CACHE_DIR/$name.gz.tmp"; log "$name overlay cache failed"; fi
	else
		log "$name not cached: overlay free ${free}KB too small; will re-download after reboot"
	fi
}
download_core() { # name dest
	local name=$1 dest=$2 tmp="$CORE_DIR/.dl.$$"
	mkdir -p "$CORE_DIR" "$tmp" || return 1
	if [ "$name" = sing-box ]; then
		# Stream-extract only the binary; never store the tarball.
		fetch "$SB_URL" | tar -xzf - -C "$tmp" "sing-box-$SB_VER-linux-armv7/sing-box" 2>/dev/null
		[ -f "$tmp/sing-box-$SB_VER-linux-armv7/sing-box" ] && mv "$tmp/sing-box-$SB_VER-linux-armv7/sing-box" "$dest.tmp"
	else
		fetch "$XR_URL" > "$tmp/xray.zip" 2>/dev/null
		if command -v unzip >/dev/null 2>&1; then unzip -p "$tmp/xray.zip" xray > "$dest.tmp" 2>/dev/null; fi
	fi
	rm -rf "$tmp"
	[ -s "$dest.tmp" ] || { rm -f "$dest.tmp"; return 1; }
	mv "$dest.tmp" "$dest"; chmod +x "$dest"
}
ensure() {
	local name=$1 sha url sys runtime
	case "$name" in
		sing-box) sha=$SB_SHA ;;
		xray) sha=$XR_SHA ;;
		*) echo "unknown core $name" >&2; return 1 ;;
	esac
	# 1. system binary wins (opkg-installed, persistent).
	for sys in "/usr/bin/$name" "$(command -v "$name" 2>/dev/null)"; do
		if [ -n "$sys" ] && core_ok "$name" "$sys"; then
			set_pw_path "$name" "$sys"
			echo "$name system $sys $(ver_of "$sys")"
			log "$name using system binary $sys"
			return 0
		fi
	done
	mkdir -p "$CORE_DIR" 2>/dev/null
	runtime="$CORE_DIR/$name"
	# 2. runtime copy from this boot.
	if core_ok "$name" "$runtime" && sha_ok "$runtime" "$sha"; then
		set_pw_path "$name" "$runtime"; echo "$name runtime $runtime $(ver_of "$runtime")"; return 0
	fi
	# lock: one download at a time
	if ! mkdir "$CORE_DIR/.lock.$name" 2>/dev/null; then
		local i=0; while [ $i -lt 120 ] && [ -d "$CORE_DIR/.lock.$name" ]; do sleep 2; i=$((i+1)); done
		if core_ok "$name" "$runtime"; then set_pw_path "$name" "$runtime"; echo "$name runtime $runtime $(ver_of "$runtime")"; return 0; fi
		mkdir "$CORE_DIR/.lock.$name" 2>/dev/null || return 1
	fi
	# 3. compressed overlay cache.
	if [ -f "$CACHE_DIR/$name.gz" ]; then
		if gzip -dc "$CACHE_DIR/$name.gz" > "$runtime.tmp" 2>/dev/null; then
			mv "$runtime.tmp" "$runtime"; chmod +x "$runtime"
			if core_ok "$name" "$runtime" && sha_ok "$runtime" "$sha"; then
				rmdir "$CORE_DIR/.lock.$name" 2>/dev/null
				set_pw_path "$name" "$runtime"
				log "$name restored from overlay cache"
				echo "$name cache $runtime $(ver_of "$runtime")"; return 0
			fi
		fi
		rm -f "$runtime.tmp"; log "$name overlay cache invalid, re-downloading"
	fi
	# 4. download pinned official release + verify.
	echo "downloading $name" > "$STATE_FILE" 2>/dev/null
	log "$name downloading pinned official release"
	if download_core "$name" "$runtime" && sha_ok "$runtime" "$sha" && core_ok "$name" "$runtime"; then
		cache_store "$name" "$runtime"
		rmdir "$CORE_DIR/.lock.$name" 2>/dev/null
		set_pw_path "$name" "$runtime"
		echo "ready $name" > "$STATE_FILE" 2>/dev/null
		log "$name ready at $runtime ($(ver_of "$runtime"))"
		echo "$name downloaded $runtime $(ver_of "$runtime")"; return 0
	fi
	rm -f "$runtime"; rmdir "$CORE_DIR/.lock.$name" 2>/dev/null
	echo "failed $name" > "$STATE_FILE" 2>/dev/null
	log "$name download/verify FAILED"
	return 1
}
case "$1" in
	ensure) ensure "$2" ;;
	status)
		for n in sing-box xray; do
			p=""; src=missing
			for c in "/usr/bin/$n" "$CORE_DIR/$n"; do
				if core_ok "$n" "$c"; then p=$c; [ "$c" = "/usr/bin/$n" ] && src=system || src=runtime; break; fi
			done
			[ -f "$CACHE_DIR/$n.gz" ] && src="$src+cache"
			echo "$n source=$src path=${p:-none} version=$( [ -n "$p" ] && ver_of "$p" )"
		done
		echo "core_state=$(cat "$STATE_FILE" 2>/dev/null || echo idle)"
		;;
	space)
		# Evidence for freeing space; NEVER deletes anything.
		echo "overlay_free_kb=$(free_kb /overlay)"
		echo "tmp_free_kb=$(free_kb /tmp)"
		echo "usr_share_free_kb=$(free_kb /usr/share)"
		for pkg in luci-app-passwall luci-app-passwall2 xray-core sing-box; do
			sz=$(run_timeout 5 opkg status "$pkg" 2>/dev/null | sed -n 's/^Installed-Size: //p' | head -1)
			echo "pkg_$pkg=${sz:-not-installed}"
		done
		;;
	*) echo "usage: core.sh ensure <sing-box|xray>|status|space" >&2; exit 1 ;;
esac
