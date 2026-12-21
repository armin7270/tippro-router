#!/bin/sh
# TipPro panel updater: check GitHub Releases and (auto mode) download +
# install a newer release by itself. Usage: update.sh check|install|auto
# Only assets from this repo's releases are ever downloaded/installed.
# Every outcome is written to $CACHE (panel status) and $LOG (live log),
# with a Persian message the panel shows verbatim.
REPO="armin7270/tippro-router"
API="${TIPPRO_UPDATE_API:-https://api.github.com/repos/$REPO/releases/latest}"
VERSION_FILE="${TIPPRO_VERSION_FILE:-/usr/share/tippro/version}"
CACHE="${TIPPRO_UPDATE_CACHE:-/tmp/tippro-update.json}"
LOG="${TIPPRO_LOG:-/usr/share/tippro/tippro.log}"
TMPDIR_U="${TIPPRO_UPDATE_TMP:-/tmp}"
LOCK="${TIPPRO_UPDATE_LOCK:-/tmp/tippro-update.lock}"
APK="${TIPPRO_APK:-apk}"
OPKG="${TIPPRO_OPKG:-opkg}"

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') [update] $*" >> "$LOG" 2>/dev/null; }
current_version() { cat "$VERSION_FILE" 2>/dev/null || echo "0.0.0-r0"; }

# Compare X.Y.Z-rN versions: prints 1 if $1 > $2, else 0.
version_gt() {
	awk -v a="$1" -v b="$2" 'BEGIN{
		na=split(a,pa,"[-.]"); nb=split(b,pb,"[-.]");
		for(i=1;i<=4;i++){ va=pa[i]+0; vb=pb[i]+0;
			if(va>vb){print 1; exit} if(va<vb){print 0; exit} }
		print 0 }'
}

# $1 url, $2 outfile (empty = stdout). BusyBox wget has no TLS and no
# --header, so prefer curl, then uclient-fetch (both ship with Kwrt).
fetch() {
	if [ -n "${TIPPRO_FETCH:-}" ]; then
		if [ -n "$2" ]; then "$TIPPRO_FETCH" "$1" > "$2"; else "$TIPPRO_FETCH" "$1"; fi
		return $?
	fi
	# Try every TLS-capable fetcher in turn: on Kwrt curl may exist but
	# fail (DNS/CA/IPv6) while uclient-fetch works, and vice versa.
	# 1.2.0 never arrived partly because one failed fetcher meant no check.
	local rc=1 tool
	for tool in curl uclient-fetch wget; do
		command -v "$tool" >/dev/null 2>&1 || continue
		case "$tool" in
		curl)
			if [ -n "$2" ]; then curl -fsSL --max-time 60 -A 'TipPro-Router' -o "$2" "$1" 2>>"$LOG"
			else curl -fsSL --max-time 20 -A 'TipPro-Router' -H 'Accept: application/vnd.github+json' "$1" 2>>"$LOG"; fi ;;
		uclient-fetch)
			if [ -n "$2" ]; then uclient-fetch -q -T 60 -O "$2" "$1" 2>>"$LOG"
			else uclient-fetch -q -T 20 -O - "$1" 2>>"$LOG"; fi ;;
		wget)
			if [ -n "$2" ]; then wget -q -T 60 -O "$2" "$1" 2>>"$LOG"
			else wget -q -T 20 -O - "$1" 2>>"$LOG"; fi ;;
		esac
		rc=$?
		[ "$rc" = 0 ] && return 0
		log "fetch via $tool failed (rc=$rc): $1"
		[ -n "$2" ] && rm -f "$2"
	done
	return $rc
}

fetch_latest() {
	# Sets LATEST, APK_URL, IPK_URL; returns non-zero on failure.
	local json
	json=$(fetch "$API" "") && [ -n "$json" ] && {
		LATEST=$(printf '%s' "$json" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)
		LATEST=${LATEST#v}
		APK_URL=$(printf '%s' "$json" | tr ',' '\n' | \
			sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*\.apk\)".*/\1/p' | head -1)
		IPK_URL=$(printf '%s' "$json" | tr ',' '\n' | \
			sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*\.ipk\)".*/\1/p' | head -1)
	}
	if [ -z "$LATEST" ]; then
		# Fallback: releases.atom (no API rate limit, different host path).
		# Asset names are deterministic, so URLs can be constructed.
		local atom
		atom=$(fetch "https://github.com/$REPO/releases.atom" "") || return 1
		LATEST=$(printf '%s' "$atom" | sed -n 's|.*releases/tag/v\([0-9][^<"]*\).*|\1|p' | head -1)
		[ -n "$LATEST" ] || return 1
		log "latest via atom fallback: $LATEST"
		APK_URL="https://github.com/$REPO/releases/download/v$LATEST/luci-app-tippro_${LATEST}_all.apk"
		IPK_URL="https://github.com/$REPO/releases/download/v$LATEST/luci-app-tippro_${LATEST}_all.ipk"
	fi
	# Safety: only this repo's release assets.
	case "$APK_URL" in ""|"https://github.com/$REPO/releases/download/"*) ;; *) APK_URL="" ;; esac
	case "$IPK_URL" in ""|"https://github.com/$REPO/releases/download/"*) ;; *) IPK_URL="" ;; esac
	return 0
}

# write_cache ok current latest available installed result message_fa
write_cache() {
	printf '{"ok":%s,"current":"%s","latest":"%s","update_available":%s,"installed":%s,"result":"%s","message_fa":"%s","checked_at":%s}\n' \
		"$1" "$2" "$3" "$4" "$5" "$6" "$7" "$(date +%s)" > "$CACHE.tmp" 2>/dev/null \
		&& mv "$CACHE.tmp" "$CACHE" 2>/dev/null
	cat "$CACHE" 2>/dev/null
}

fail() { # result message_fa current latest
	log "failed ($1): $2"
	write_cache false "$3" "$4" 0 false "$1" "$2"
	return 1
}

do_check() {
	local cur avail=0
	cur=$(current_version)
	if ! fetch_latest; then
		fail check_failed "بررسی آپدیت ناموفق بود؛ اینترنت روتر را چک کن و دوباره تلاش می‌شود." "$cur" ""
		return 1
	fi
	[ "$(version_gt "$LATEST" "$cur")" = "1" ] && avail=1
	log "checked: current=$cur latest=$LATEST available=$avail"
	if [ "$avail" = 1 ]; then
		write_cache true "$cur" "$LATEST" 1 false update_available "نسخه تازه $LATEST آماده است."
	else
		write_cache true "$cur" "$LATEST" 0 false up_to_date "پنل به‌روز است (نسخه $cur)."
	fi
}

do_install() {
	local cur url file pm
	cur=$(current_version)
	if ! fetch_latest; then
		fail check_failed "بررسی آپدیت ناموفق بود؛ اینترنت روتر را چک کن و دوباره تلاش می‌شود." "$cur" ""
		return 1
	fi
	if [ "$(version_gt "$LATEST" "$cur")" != "1" ]; then
		log "already up to date: $cur"
		write_cache true "$cur" "$LATEST" 0 false up_to_date "پنل به‌روز است (نسخه $cur)."
		return 0
	fi
	# opkg firmware (Kwrt/24.10) must get the .ipk even if an apk
	# binary happens to exist; apk-only firmware (25.12+) gets .apk.
	if command -v "$OPKG" >/dev/null 2>&1 && [ -n "$IPK_URL" ]; then
		url="$IPK_URL"; file="$TMPDIR_U/luci-app-tippro_${LATEST}_all.ipk"; pm=opkg
	elif command -v "$APK" >/dev/null 2>&1 && [ -n "$APK_URL" ]; then
		url="$APK_URL"; file="$TMPDIR_U/luci-app-tippro_${LATEST}_all.apk"; pm=apk
	else
		fail no_package_manager "نصب خودکار ممکن نیست: مدیر پکیج یا فایل مناسب این فریمور پیدا نشد؛ فایل نسخه $LATEST را دستی از ریلیز گیت‌هاب نصب کن." "$cur" "$LATEST"
		return 1
	fi
	log "downloading $url"
	if ! fetch "$url" "$file" || [ ! -s "$file" ]; then
		rm -f "$file"
		fail download_failed "دانلود نسخه $LATEST ناموفق بود؛ اینترنت روتر را چک کن و دوباره تلاش می‌شود." "$cur" "$LATEST"
		return 1
	fi
	cp /etc/config/tippro /tmp/tippro-config-backup 2>/dev/null
	cp /etc/config/tippro /etc/tippro-config-backup 2>/dev/null
	log "installing $file with $pm"
	if [ "$pm" = apk ]; then
		"$APK" add --allow-untrusted "$file" >> "$LOG" 2>&1
	else
		"$OPKG" install "$file" >> "$LOG" 2>&1
	fi
	if [ $? -ne 0 ]; then
		fail install_failed "نصب نسخه $LATEST ناموفق بود؛ جزئیات در لاگ زنده است و نسخه فعلی $cur سالم ماند." "$cur" "$LATEST"
		return 1
	fi
	rm -f "$file" /tmp/luci-indexcache*
	# Verify the installed version really changed (mock opkg in tests
	# updates the version file the same way the real package does).
	local now
	now=$(current_version)
	if [ "$now" != "$LATEST" ] && [ -z "${TIPPRO_UPDATE_SKIP_VERIFY:-}" ]; then
		fail install_unverified "نصب نسخه $LATEST تأیید نشد (نسخه فعلی هنوز $now است)؛ جزئیات در لاگ زنده است." "$now" "$LATEST"
		return 1
	fi
	log "installed $LATEST (was $cur)"
	write_cache true "$LATEST" "$LATEST" 0 true installed "پنل خودکار به نسخه $LATEST به‌روز شد."
}

# Serialize check/install/auto so the loop, panel button and postinst
# can never install at the same time.
acquire_lock() {
	if mkdir "$LOCK" 2>/dev/null; then echo $$ > "$LOCK/pid"; return 0; fi
	local pid
	pid=$(cat "$LOCK/pid" 2>/dev/null)
	if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then return 1; fi
	rm -rf "$LOCK"
	mkdir "$LOCK" 2>/dev/null && { echo $$ > "$LOCK/pid"; return 0; }
	return 1
}

case "$1" in
	check|install|auto)
		if ! acquire_lock; then
			cur=$(current_version)
			write_cache true "$cur" "" 0 false busy "بررسی یا نصب آپدیت دیگری در حال انجام است."
			exit 0
		fi
		trap 'rm -rf "$LOCK"' EXIT INT TERM
		case "$1" in
			check) do_check ;;
			install|auto) do_install ;;
		esac
		;;
	*) echo "usage: $0 check|install|auto" >&2; exit 2 ;;
esac
