# TipPro Router — پنل TipPro برای روتر

**TipsTopNetwork** · [tipstopnetwork.ir](https://tipstopnetwork.ir)

پنل LuCI فارسی و پریمیوم TipPro برای روترهای OpenWrt (ساخته‌شده و تست‌شده روی Linksys EA8300)، روی بک‌اند PassWall2 + Xray. فارسی و حالت روشن پیش‌فرض‌اند؛ هر دو زبان فارسی/انگلیسی و هر دو حالت روشن/تیره کامل‌اند.

## امکانات

- اتصال خودکار (سریع‌ترین / مخصوص گیم / بالانس) و دستی، با دو حالت نمایش ستونی و مربعی
- تست پینگ دونه‌ای و دسته‌ای، مرتب‌سازی و جست‌وجوی کانفیگ
- افزودن اشتراک/کانفیگ با لینک، کلیپ‌بورد، فایل، دستی و QR
- مستقیم‌کردن خودکار سایت‌های ایران (مایکت، بازار، دیوار…) با به‌روزرسانی خودکار فهرست دامنه
- شروع خودکار هنگام روشن‌شدن روتر و نگه‌داری اتصال در پس‌زمینه با وصل مجدد خودکار (watchdog)
- مدیریت دستگاه‌ها: مسیر تونل/مستقیم، قطع، بلاک، محدودیت سرعت
- لاگ زنده و تست نشتی
- **آپدیت خودکار پنل:** در پس‌زمینه هر ۶ ساعت آخرین Release همین ریپو را چک می‌کند و نسخه تازه‌تر را خودش دانلود و نصب می‌کند (کلید روشن/خاموش در تنظیمات، پیش‌فرض روشن؛ نتیجه در پنل و لاگ زنده)

## نصب

راهنمای فارسی قدم‌به‌قدم: [راهنمای نصب](راهنمای-نصب-TipPro-روتر.md)

خلاصه: PassWall2 و Xray را نصب کن، بعد از [Releases](https://github.com/armin7270/tippro-router/releases) فایل `luci-app-tippro_*_all.apk` (OpenWrt 25.12+) یا `.ipk` (24.10 و قدیمی‌تر) را بگیر و نصب کن:

```sh
apk add --allow-untrusted /tmp/luci-app-tippro_*_all.apk
```

بعد پنل اینجاست: `http://10.0.0.1/cgi-bin/luci/admin/services/tippro`

## ساخت از سورس

```sh
python3 build-packages.py   # dist/*.apk + *.ipk + *.tar.gz
```

یا با OpenWrt buildroot: پوشه `luci-app-tippro/` یک پکیج استاندارد LuCI است (`luci.mk`).

## انتشار نسخه تازه

تگ `vX.Y.Z-rN` بزن؛ GitHub Actions پکیج‌های apk/ipk/tarball را می‌سازد و Release منتشر می‌کند. پنل‌های نصب‌شده همان را در بررسی آپدیت می‌بینند.

---

# TipPro Router (English)

Premium Persian-first LuCI panel for TipPro on OpenWrt routers (built for the Linksys EA8300), on top of PassWall2 + Xray. Persian + light theme by default; full FA/EN and light/dark.

Features: auto connect (fastest/gaming/balance) and manual with column/grid views, per-config and bulk ping tests, subscription/config import (link, clipboard, file, manual, QR), automatic direct routing for Iranian sites with an auto-updating domain list, boot autostart + background watchdog reconnect, per-device tunnel/direct/kick/block/speed-limit, live log, leak test, and **automatic panel update** checking this repo's latest GitHub Release every 6h in the background and installing a newer version by itself (toggle in settings, on by default).

Install: see the Persian guide above; in short, install PassWall2 + Xray, then `apk add --allow-untrusted` the `.apk` from [Releases](https://github.com/armin7270/tippro-router/releases) (`.ipk` for OpenWrt 24.10 and older).

License: GPL-3.0 · © TipsTopNetwork
