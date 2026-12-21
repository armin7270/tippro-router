#!/usr/bin/env python3
"""Build luci-app-tippro .apk (OpenWrt 25.12, unsigned) + .ipk (24.10) + tarball."""
import io, os, tarfile, gzip, hashlib, time

BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "luci-app-tippro")
DIST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dist")
os.makedirs(DIST, exist_ok=True)
VERSION = "1.1.14-r1"
EXEC = {"usr/libexec/rpcd/tippro", "etc/init.d/tippro",
        "usr/share/tippro/watchdog.sh", "usr/share/tippro/iran-update.sh",
        "usr/share/tippro/parse-link.sh", "usr/share/tippro/subscription.sh",
        "usr/share/tippro/device-action.sh", "usr/share/tippro/import.sh",
        "usr/share/tippro/update.sh", "usr/share/tippro/update-loop.sh",
        "usr/share/tippro/boot.sh", "usr/share/tippro/apply.sh", "usr/share/tippro/core.sh"}

files = {}  # arcname -> bytes
for root, _dirs, names in os.walk(os.path.join(BASE, "root")):
    for n in names:
        p = os.path.join(root, n)
        arc = os.path.relpath(p, os.path.join(BASE, "root"))
        files[arc] = open(p, "rb").read()
for root, _dirs, names in os.walk(os.path.join(BASE, "htdocs")):
    for n in names:
        p = os.path.join(root, n)
        arc = "www/" + os.path.relpath(p, os.path.join(BASE, "htdocs"))
        files[arc] = open(p, "rb").read()

def tar_bytes(members):
    # USTAR only: opkg's tar reader rejects pax extended headers.
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w", format=tarfile.USTAR_FORMAT) as tf:
        for name, data, mode in members:
            ti = tarfile.TarInfo(name)
            ti.size = len(data); ti.mode = mode; ti.mtime = int(time.time()); ti.uname = ti.gname = "root"
            if name.endswith("/"):
                ti.type = tarfile.DIRTYPE
            tf.addfile(ti, io.BytesIO(data))
    return buf.getvalue()

def data_members(prefix="./"):
    dirs = set()
    for arc in files:
        parts = arc.split("/")[:-1]
        for i in range(len(parts)):
            dirs.add("/".join(parts[:i + 1]) + "/")
    members = [(prefix, b"", 0o755)]
    members += [(prefix + d, b"", 0o755) for d in sorted(dirs)]
    members += [(prefix + arc, data, 0o755 if arc in EXEC else 0o644)
                for arc, data in sorted(files.items())]
    return members

# --- .apk (Alpine format, unsigned; install with apk add --allow-untrusted) ---
pkginfo = f"""pkgname = luci-app-tippro
pkgver = {VERSION}
pkgdesc = TipPro Router panel (TipsTopNetwork)
url = https://github.com/armin7270/tippro-router
builddate = 0
packager = TipsTopNetwork
size = {sum(len(d) for d in files.values())}
arch = noarch
license = GPL-3.0
depend = luci-base
depend = rpcd
""".encode()
# NOTE: postinst must not invoke /etc/init.d/* (rc.common/procd.sh):
# on Kwrt that printed "procd.sh: shift: shift count out of range"
# during Configuring. BUT rpcd loads /usr/libexec/rpcd/* plugins and
# acl.d ONLY at startup or on SIGHUP -- without signalling it, the
# panel renders (menu.d is read dynamically) while every ubus call
# fails: dead buttons, no import, empty log. Standard luci.mk
# postinst does exactly this killall -HUP rpcd. That was the bug.
pre_install = b"""#!/bin/sh
# Back up user config before unpack: configs/settings must survive
# every update even if conffile handling fails on a firmware.
R=${TIPPRO_ROOT:-}
[ -f "$R/etc/config/tippro" ] && cp "$R/etc/config/tippro" /tmp/tippro-config-backup 2>/dev/null
[ -f "$R/etc/config/tippro" ] && cp "$R/etc/config/tippro" "$R/etc/tippro-config-backup" 2>/dev/null
exit 0
"""
post_install = b"""#!/bin/sh
# TIPPRO_ROOT is empty on the router; tests point it at a fake rootfs.
R=${TIPPRO_ROOT:-}
chmod +x $R/usr/libexec/rpcd/tippro $R/etc/init.d/tippro $R/usr/share/tippro/*.sh 2>/dev/null
mkdir -p $R/etc/rc.d
ln -sf ../init.d/tippro $R/etc/rc.d/S99tippro
ln -sf ../init.d/tippro $R/etc/rc.d/K10tippro
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache /tmp/luci-*cache*
touch $R/www/luci-static/resources/view/tippro/main.js 2>/dev/null
# Register the ubus object + ACL with the running rpcd right now.
killall -HUP rpcd 2>/dev/null
echo "$(date '+%F %T') tippro postinst: rpcd HUP sent" >> /tmp/tippro.log 2>/dev/null
# Auto-update defaults ON. An existing config (conffile) keeps the
# user's toggle; only a missing option is filled in. Plain uci here
# is safe -- the Kwrt shift error came from invoking init.d scripts.
# Restore backed-up config if the update wiped it (no config
# sections left but the backup had them).
for BK in /tmp/tippro-config-backup "$R/etc/tippro-config-backup"; do
	if [ -f "$BK" ] && grep -q "=config" "$BK" 2>/dev/null; then
		bn=$(grep -c "=config" "$BK" 2>/dev/null || echo 0)
		cn=$(grep -c "=config" "$R/etc/config/tippro" 2>/dev/null || echo 0)
		if [ "${bn:-0}" -gt "${cn:-0}" ] 2>/dev/null; then
			cp "$BK" "$R/etc/config/tippro" 2>/dev/null
			echo "$(date '+%F %T') tippro postinst: user config restored from backup ($bn configs)" >> /tmp/tippro.log 2>/dev/null
		fi
		break
	fi
done
[ -f "$R/etc/config/tippro" ] && cp "$R/etc/config/tippro" "$R/etc/tippro-config-backup" 2>/dev/null
if command -v uci >/dev/null 2>&1; then
	[ -n "$(uci -q get tippro.main.update_auto)" ] || uci -q set tippro.main.update_auto=1
	[ -n "$(uci -q get tippro.main.update_check_hours)" ] || uci -q set tippro.main.update_check_hours=6
	uci -q commit tippro
fi
# Start the background auto-update loop NOW (not only after reboot,
# not only when the panel is open). The loop is single-instance, so
# this is a no-op when procd/an older loop already runs it; after an
# auto-install the running loop exec-reloads the new code itself.
if [ -z "$TIPPRO_POSTINST_NOSTART" ]; then
	if command -v setsid >/dev/null 2>&1; then
		setsid /bin/sh $R/usr/share/tippro/update-loop.sh >/dev/null 2>&1 &
	else
		nohup /bin/sh $R/usr/share/tippro/update-loop.sh >/dev/null 2>&1 &
	fi
fi
exit 0
"""
apk_members = [(".PKGINFO", pkginfo, 0o644), (".pre-install", pre_install, 0o755), (".post-install", post_install, 0o755)] + \
              [(arc, data, 0o755 if arc in EXEC else 0o644) for arc, data in sorted(files.items())]
apk_path = os.path.join(DIST, f"luci-app-tippro_{VERSION}_all.apk")
with open(apk_path, "wb") as f:
    f.write(gzip.compress(tar_bytes(apk_members), mtime=0))

# --- .ipk (opkg, for 24.10 and older) ---
control = f"""Package: luci-app-tippro
Version: {VERSION}
Depends: luci-base, rpcd
Architecture: all
Maintainer: TipsTopNetwork
Section: luci
Description: TipPro Router panel (TipsTopNetwork)
""".encode()
# conffiles: opkg must preserve /etc/config/tippro (user configs +
# settings) across upgrades. Without this file opkg overwrote it
# with package defaults and the panel list came up empty (1.1.8).
conffiles = b"/etc/config/tippro\n"
control_tar = gzip.compress(tar_bytes([("./", b"", 0o755),
                                       ("./control", control, 0o644),
                                       ("./conffiles", conffiles, 0o644),
                                       ("./preinst", pre_install, 0o755),
                                       ("./postinst", post_install, 0o755)]), mtime=0)
data_tar = gzip.compress(tar_bytes(data_members()), mtime=0)
ipk_path = os.path.join(DIST, f"luci-app-tippro_{VERSION}_all.ipk")
# OpenWrt .ipk = gzip-compressed tar holding ./debian-binary,
# ./data.tar.gz and ./control.tar.gz (verified against a real
# luci-base .ipk from downloads.openwrt.org). A plain outer tar
# makes opkg fail with "Malformed package file".
with open(ipk_path, "wb") as f:
    f.write(gzip.compress(tar_bytes([("./debian-binary", b"2.0\n", 0o644),
                                     ("./data.tar.gz", data_tar, 0o644),
                                     ("./control.tar.gz", control_tar, 0o644)]),
                          mtime=0))

# --- plain tarball for manual install ---
tar_path = os.path.join(DIST, f"luci-app-tippro_{VERSION}_files.tar.gz")
with open(tar_path, "wb") as f:
    f.write(gzip.compress(tar_bytes(data_members()), mtime=0))

for p in (apk_path, ipk_path, tar_path):
    data = open(p, "rb").read()
    print(f"{os.path.basename(p)}  {len(data)} bytes  sha256={hashlib.sha256(data).hexdigest()}")
print("files in package:", len(files))
