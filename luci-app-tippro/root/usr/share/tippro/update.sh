#!/bin/sh
# TipPro in-panel updater: check GitHub Releases, one-click download+install.
# Usage: update.sh check | install
# Only assets from this repo's releases are ever downloaded/installed.
REPO="armin7270/tippro-router"
API="${TIPPRO_UPDATE_API:-https://api.github.com/repos/$REPO/releases/latest}"
VERSION_FILE="${TIPPRO_VERSION_FILE:-/usr/share/tippro/version}"
CACHE="${TIPPRO_UPDATE_CACHE:-/tmp/tippro-update.json}"
LOG="${TIPPRO_LOG:-/tmp/tippro.log}"
WGET="${TIPPRO_WGET:-wget}"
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

fetch_latest() {
	# Sets LATEST, APK_URL, IPK_URL; returns non-zero on failure.
	local json
	if command -v curl >/dev/null 2>&1 && [ "$WGET" = wget ]; then
		json=$(curl -fsSL --max-time 15 -A 'TipPro-Router' -H 'Accept: application/vnd.github+json' "$API" 2>/dev/null) || return 1
	else
		json=$("$WGET" -q -T 15 -O - --header="User-Agent: TipPro-Router" \
			--header="Accept: application/vnd.github+json" "$API" 2>/dev/null) || return 1
	fi
	[ -n "$json" ] || return 1
	LATEST=$(printf '%s' "$json" | sed -n 's/.*"tag_name"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)
	LATEST=${LATEST#v}
	APK_URL=$(printf '%s' "$json" | tr ',' '\n' | \
		sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*\.apk\)".*/\1/p' | head -1)
	IPK_URL=$(printf '%s' "$json" | tr ',' '\n' | \
		sed -n 's/.*"browser_download_url"[[:space:]]*:[[:space:]]*"\([^"]*\.ipk\)".*/\1/p' | head -1)
	[ -n "$LATEST" ] || return 1
	# Safety: only this repo's release assets.
	case "$APK_URL" in ""|"https://github.com/$REPO/releases/download/"*) ;; *) APK_URL="" ;; esac
	case "$IPK_URL" in ""|"https://github.com/$REPO/releases/download/"*) ;; *) IPK_URL="" ;; esac
	return 0
}

do_check() {
	local cur avail=0
	cur=$(current_version)
	if ! fetch_latest; then
		printf '{"ok":false,"error":"check_failed","current":"%s"}\n' "$cur"
		log "update check failed"
		return 1
	fi
	[ "$(version_gt "$LATEST" "$cur")" = "1" ] && avail=1
	printf '{"ok":true,"current":"%s","latest":"%s","update_available":%s,"apk_url":"%s","ipk_url":"%s","checked_at":%s}\n' \
		"$cur" "$LATEST" "$avail" "$APK_URL" "$IPK_URL" "$(date +%s)" | tee "$CACHE"
	log "checked: current=$cur latest=$LATEST available=$avail"
}

do_install() {
	local cur url file
	cur=$(current_version)
	if ! fetch_latest; then
		printf '{"ok":false,"error":"check_failed","current":"%s"}\n' "$cur"; return 1
	fi
	if [ "$(version_gt "$LATEST" "$cur")" != "1" ]; then
		printf '{"ok":true,"current":"%s","latest":"%s","update_available":0,"installed":false}\n' "$cur" "$LATEST"
		return 0
	fi
	if command -v "$APK" >/dev/null 2>&1 && [ -n "$APK_URL" ]; then
		url="$APK_URL"; file="/tmp/luci-app-tippro_${LATEST}_all.apk"
	elif command -v "$OPKG" >/dev/null 2>&1 && [ -n "$IPK_URL" ]; then
		url="$IPK_URL"; file="/tmp/luci-app-tippro_${LATEST}_all.ipk"
	else
		printf '{"ok":false,"error":"no_package_manager","current":"%s","latest":"%s"}\n' "$cur" "$LATEST"
		return 1
	fi
	log "downloading $url"
	download_ok=0
	if command -v curl >/dev/null 2>&1 && [ "$WGET" = wget ]; then
		curl -fsSL --max-time 60 -o "$file" "$url" 2>/dev/null && download_ok=1
	else
		"$WGET" -q -T 60 -O "$file" "$url" 2>/dev/null && download_ok=1
	fi
	if [ "$download_ok" != 1 ] || [ ! -s "$file" ]; then
		printf '{"ok":false,"error":"download_failed","current":"%s","latest":"%s"}\n' "$cur" "$LATEST"
		log "download failed: $url"; return 1
	fi
	case "$file" in
		*.apk) "$APK" add --allow-untrusted "$file" >> "$LOG" 2>&1 ;;
		*.ipk) "$OPKG" install "$file" >> "$LOG" 2>&1 ;;
	esac
	if [ $? -ne 0 ]; then
		printf '{"ok":false,"error":"install_failed","current":"%s","latest":"%s"}\n' "$cur" "$LATEST"
		log "install failed: $file"; return 1
	fi
	rm -f /tmp/luci-indexcache* "$CACHE"
	log "installed $LATEST (was $cur)"
	printf '{"ok":true,"current":"%s","latest":"%s","update_available":0,"installed":true}\n' "$LATEST" "$LATEST"
}

case "$1" in
	check) do_check ;;
	install) do_install ;;
	*) echo "usage: $0 check|install" >&2; exit 2 ;;
esac
