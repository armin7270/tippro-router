'use strict';
'require view';
'require rpc';
'require ui';

/* TipPro Router panel — TipsTopNetwork. FA + light by default, FA/EN, light/dark. */
var TP_FRONTEND = '1.2.2-r1';
var callTippro = rpc.declare({ object: 'tippro', method: 'status', expect: {} });
var TP_ACTIONS = [];
function tpNote(what) {
	TP_ACTIONS.push(new Date().toISOString() + ' ' + what);
	if (TP_ACTIONS.length > 40) TP_ACTIONS.shift();
}
function call(method, params, timeoutMs) {
	tpNote('call ' + method);
	var p = rpc.declare({ object: 'tippro', method: method, params: params ? Object.keys(params) : [], expect: {} })
		.apply(null, params ? Object.values(params) : []);
	/* A hung backend must never look like a dead click: fail loudly. */
	var timeout = new Promise(function(_, reject) {
		setTimeout(function(){ reject(new Error('timeout')); }, timeoutMs || 45000);
	});
	return Promise.race([p, timeout]).then(function(r) {
		tpNote(method + ' -> ' + (r && r.ok === false ? 'ERROR ' + (r.error || '') : 'ok'));
		return r;
	}).catch(function(e) {
		tpNote(method + ' -> FAILED ' + (e && e.message ? e.message : e));
		var msg = (e && e.message === 'timeout')
			? 'بک‌اند پنل به‌موقع جواب نداد (' + method + ')؛ اینترنت روتر یا PassWall2 را چک کن.'
			: 'خطای بک‌اند پنل (' + method + '): ' + (e && e.message ? e.message : e) + ' — روتر را یک بار ری‌بوت کن.';
		ui.addNotification(null, E('p', {}, [msg]));
		throw e;
	});
}

var I18N = {
	fa: { dir:'rtl', connect:'اتصال', disconnect:'قطع اتصال', connecting:'در حال اتصال…', connected:'متصل', disconnected:'قطع',
		auto:'اتصال خودکار', manual:'اتصال دستی', fastest:'سریع‌ترین', gaming:'مخصوص گیم', balance:'بالانس',
		configs:'کانفیگ‌ها', devices:'دستگاه‌ها', settings:'تنظیمات', log:'لاگ زنده', search:'جست‌وجو…',
		pingAll:'تست پینگ همه', add:'افزودن', sortPing:'مرتب‌سازی با پینگ', iran:'مستقیم‌کردن سایت‌های ایران',
		iranDesc:'مایکت، بازار، دیوار و سایت‌های ایرانی مستقیم رد می‌شوند؛ فهرست دامنه و آی‌پی ایران خودکار به‌روز می‌شود.',
		autostart:'اتصال خودکار هنگام روشن‌شدن روتر', autostartDesc:'با آخرین حالت و کانفیگ انتخاب‌شده وصل می‌شود؛ لازم نیست دستی اتصال بزنی.',
		watchdog:'نگه‌داری اتصال در پس‌زمینه', watchdogDesc:'اگر تونل بیفتد یا اینترنت قطع و وصل شود، خودش دوباره وصل می‌شود.',
		theme:'حالت', light:'روشن', dark:'تیره', lang:'زبان', exitIp:'آی‌پی خروجی', leak:'تست نشتی',
		block:'بلاک', unblock:'رفع بلاک', kick:'قطع دستگاه', limit:'محدودیت سرعت (KB/s)', route:'مسیر',
		tunnel:'از تونل', direct:'مستقیم', update:'به‌روزرسانی', copy:'کپی', clear:'پاک‌کردن',
		addTitle:'افزودن اشتراک / کانفیگ', subLink:'لینک اشتراک', configLink:'لینک کانفیگ', paste:'چسباندن از کلیپ‌بورد',
		file:'فایل', qr:'QR (عکس یا متن کد)', manualEntry:'دستی / کیبورد', save:'ذخیره', close:'بستن',
		passwallMissing:'PassWall2 روی این فریمور نصب نیست؛ اول طبق راهنما نصبش کن.', xrayMissing:'هسته Xray نصب نیست.',
		viewColumn:'ستونی', viewGrid:'مربعی', lastUpdate:'آخرین به‌روزرسانی', domains:'دامنه',
		panelUpdate:'به‌روزرسانی پنل', currentVersion:'نسخه فعلی', checkUpdate:'بررسی آپدیت', checking:'در حال بررسی…',
		upToDate:'پنل به‌روز است', newVersion:'نسخه تازه آماده است', installUpdate:'دانلود و نصب', installing:'در حال نصب…',
		updateAuto:'آپدیت خودکار پنل', updateAutoDesc:'در پس‌زمینه هر ساعت آخرین نسخه را از GitHub چک می‌کند و اگر تازه‌تر بود خودش دانلود و نصب می‌کند؛ نتیجه در همین بخش و لاگ زنده دیده می‌شود.',
		updateFailed:'بررسی آپدیت ناموفق بود؛ اینترنت روتر را چک کن.',
		pasteFail:'مرورگر روی این آدرس (HTTP) اجازه خواندن کلیپ‌بورد نمی‌دهد؛ لینک را دستی با Ctrl+V در کادر بچسبان.',
		emptyAdd:'اول لینک اشتراک یا کانفیگ را وارد کن.', imported:'کانفیگ وارد شد', importFail:'واردات ناموفق بود',
		qrFail:'QR خوانده نشد؛ متن لینک را دستی بچسبان.', selftest:'خودآزمایی پنل', diag:'گزارش تشخیصی برای آنا', diagDesc:'با یک لمس گزارش کامل (نسخه، روتر، شبکه، خطاها و لاگ) ساخته می‌شود؛ هیچ رمز و لینک اشتراکی داخلش نیست. کپی کن و برای آنا بفرست.', diagMaking:'در حال ساخت گزارش…', diagCopied:'گزارش کپی شد؛ برای آنا بفرست.', diagCopyFail:'کپی خودکار نشد؛ متن انتخاب شد، با Ctrl+C کپی کن.', backendDead:'بک‌اند پنل روی روتر پاسخ نمی‌دهد. روتر را یک بار ری‌بوت کن و دوباره این صفحه را باز کن؛ اگر باز هم همین بود از همین صفحه عکس بفرست.', retry:'تلاش دوباره', pasteHint:'کادر انتخاب شد؛ حالا Ctrl+V را بزن تا لینک بچسبد، بعد ذخیره را بزن.', core:'هسته sing-box (AnyTLS)', coreDesc:'برای کانفیگ‌های AnyTLS لازم است؛ اگر روی روتر نباشد خودش دانلود و نصب می‌شود و بعد هر ری‌بوت خودکار برمی‌گردد.', coreInstall:'نصب / بررسی هسته', coreReady:'آماده است', coreMissing:'هنوز نصب نیست', coreDownloading:'در حال دانلود هسته…', nodeMissing:'برای این کانفیگ نود PassWall2 ساخته نشد؛ هسته لازم (Xray یا sing-box) روی روتر نیست یا پروتکل پشتیبانی نمی‌شود.',  currentServer:'سرور فعلی متصل', currentAuto:'در حالت اتوماتیک', currentManual:'انتخاب دستی', noServer:'سروری متصل نیست', noServerHint:'برای اتصال روی دیسک بزن؛ سرور فعلی اینجا نمایش داده می‌شود.', pingLbl:'پینگ', readyConfigs:'کانفیگ آماده', coreState:'وضعیت هسته', modeTitle:'حالت اتصال', hintConnected:'ترافیک واقعی از تونل رد می‌شود', hintConnecting:'در حال برقراری تونل امن…', hintDisconnected:'برای اتصال روی دیسک بزن', modeFastestDesc:'کمترین پینگ به‌صورت خودکار', modeGamingDesc:'پایدارترین مسیر برای بازی', modeBalanceDesc:'پخش بار بین سرورها', modeManualDesc:'خودت کانفیگ را انتخاب کن', selectedNow:'متصل فعلی', ready:'آماده', devicesTitle:'دستگاه‌های متصل به روتر', logAll:'همه', logErrors:'فقط خطاها', addHint:'لینک اشتراک یا کانفیگ را بچسبان؛ همه کانفیگ‌ها با پرچم و کشور استخراج می‌شوند.', importing:'در حال وارد کردن، صبر کن…', claudeHint:'اگر یوتیوب باز شد ولی Muse خطای 403 داد، آی‌پی خروجی این کانفیگ را خود Muse رد کرده؛ یک کانفیگ یا سرور دیگر انتخاب کن.' },
	en: { dir:'ltr', connect:'Connect', disconnect:'Disconnect', connecting:'Connecting…', connected:'Connected', disconnected:'Disconnected',
		auto:'Auto connect', manual:'Manual', fastest:'Fastest', gaming:'Gaming', balance:'Balance',
		configs:'Configs', devices:'Devices', settings:'Settings', log:'Live log', search:'Search…',
		pingAll:'Ping all', add:'Add', sortPing:'Sort by ping', iran:'Direct Iranian sites',
		iranDesc:'Myket, Bazaar, Divar and Iranian sites go direct; the Iran domain/IP list auto-updates.',
		autostart:'Auto-connect when router boots', autostartDesc:'Connects with the last selected mode/config; no manual connect needed.',
		watchdog:'Keep connection alive in background', watchdogDesc:'If the tunnel drops or internet reconnects, it reconnects by itself.',
		theme:'Theme', light:'Light', dark:'Dark', lang:'Language', exitIp:'Exit IP', leak:'Leak test',
		block:'Block', unblock:'Unblock', kick:'Disconnect device', limit:'Speed limit (KB/s)', route:'Route',
		tunnel:'Tunnel', direct:'Direct', update:'Update', copy:'Copy', clear:'Clear',
		addTitle:'Add subscription / config', subLink:'Subscription link', configLink:'Config link', paste:'Paste from clipboard',
		file:'File', qr:'QR (image or code text)', manualEntry:'Manual / keyboard', save:'Save', close:'Close',
		passwallMissing:'PassWall2 is not installed on this firmware; install it per the guide first.', xrayMissing:'Xray core is not installed.',
		viewColumn:'Column', viewGrid:'Grid', lastUpdate:'Last update', domains:'domains',
		panelUpdate:'Panel update', currentVersion:'Current version', checkUpdate:'Check for update', checking:'Checking…',
		upToDate:'Panel is up to date', newVersion:'New version available', installUpdate:'Download & install', installing:'Installing…',
		updateAuto:'Automatic panel update', updateAutoDesc:'Checks GitHub every hour in the background and downloads & installs a newer version by itself; the result shows here and in the live log.',
		updateFailed:'Update check failed; check the router internet.',
		pasteFail:'Browser blocks clipboard on this HTTP address; paste manually with Ctrl+V.',
		emptyAdd:'Enter a subscription or config link first.', imported:'configs imported', importFail:'Import failed',
		qrFail:'QR could not be read; paste the link text manually.', selftest:'Panel self-test', diag:'Diagnostic report for Ana', diagDesc:'One tap builds a full report (versions, router, network, errors, log); no passwords or subscription links inside. Copy and send it to Ana.', diagMaking:'Building report…', diagCopied:'Report copied; send it to Ana.', diagCopyFail:'Auto-copy failed; text selected, copy with Ctrl+C.', backendDead:'Panel backend is not responding on the router. Reboot the router once and reopen this page.', retry:'Retry', pasteHint:'Field focused; press Ctrl+V to paste, then Save.', core:'sing-box core (AnyTLS)', coreDesc:'Required for AnyTLS configs; if missing it downloads and installs itself and returns automatically after every reboot.', coreInstall:'Install / check core', coreReady:'Ready', coreMissing:'Not installed yet', coreDownloading:'Downloading core…', nodeMissing:'No PassWall2 node could be created; required core (Xray/sing-box) missing or protocol unsupported.',  currentServer:'Current connected server', currentAuto:'in Auto mode', currentManual:'manual selection', noServer:'No server connected', noServerHint:'Tap the disc to connect; the current server will show here.', pingLbl:'Ping', readyConfigs:'Ready configs', coreState:'Core state', modeTitle:'Connection mode', hintConnected:'Real traffic is going through the tunnel', hintConnecting:'Establishing the secure tunnel…', hintDisconnected:'Tap the disc to connect', modeFastestDesc:'Lowest ping, automatically', modeGamingDesc:'Most stable path for games', modeBalanceDesc:'Load shared across servers', modeManualDesc:'Pick a config yourself', selectedNow:'Currently connected', ready:'Ready', devicesTitle:'Devices on this router', logAll:'All', logErrors:'Errors only', addHint:'Paste a subscription or config link; every config is extracted with flag and country.', importing:'Importing, please wait…', claudeHint:'If YouTube opens but Muse returns 403, Muse itself rejected this config exit IP; choose another config/server.' }
};

var CSS = `
.tp{--bg:#E4E6EB;--bg2:#D5D8DF;--card:rgba(242,244,247,.82);--card2:#F2F4F7;--inset:#EAECEF;
--text:#181B20;--muted:#4B525E;--accent:#2563EB;--green:#059669;--amber:#D97706;--red:#DC2626;--orange:#EA580C;
--border:rgba(24,27,32,.10);
--shadow:0 18px 42px rgba(24,27,32,.14),0 4px 14px rgba(24,27,32,.08),inset 0 1px 0 rgba(255,255,255,.55);
--btn:0 10px 22px rgba(37,99,235,.35),inset 0 1px 0 rgba(255,255,255,.5),inset 0 -3px 7px rgba(0,74,198,.35);
font-family:Vazirmatn,system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:var(--text);
box-sizing:border-box;position:fixed!important;top:0!important;left:0!important;right:0!important;bottom:0!important;width:100vw;height:100dvh;z-index:2147483000!important;overflow-y:auto;overflow-x:hidden;
margin:0;padding:0;max-width:none;border-radius:0;
background:radial-gradient(900px 520px at 50% -140px,rgba(37,99,235,.16),transparent 65%),linear-gradient(180deg,var(--bg),var(--bg2))}
.tp.dark{--bg:#16181D;--bg2:#111317;--card:rgba(29,32,38,.85);--card2:#1D2026;--inset:#121418;
--text:#ECEEF2;--muted:#A6ADBB;--accent:#618BFF;--green:#49BF8F;--amber:#FA9129;--red:#FF897E;
--border:rgba(255,255,255,.09);
--shadow:0 18px 42px rgba(0,0,0,.5),0 4px 14px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.08)}
.tp *{box-sizing:border-box}
/* 1.2.2: root is reparented to <body> (see mount) — Kwrt theme wrapper offsets/clips fixed descendants, so CSS alone never covered its sidebar (Armin screenshot 2026-12-21). */
.tp button,.tp input,.tp select,.tp textarea{font-family:inherit}
.tp button{cursor:pointer}
.tp .app{display:grid;grid-template-columns:260px minmax(0,1fr);gap:18px;max-width:1400px;margin:0 auto;padding:18px}
.tp .card{background:var(--card);border:1px solid var(--border);border-radius:24px;box-shadow:var(--shadow);
backdrop-filter:blur(14px) saturate(1.4);-webkit-backdrop-filter:blur(14px) saturate(1.4)}
.tp .side{position:sticky;top:18px;height:calc(100vh - 36px);display:flex;flex-direction:column;gap:14px;min-width:0}
.tp .brand{padding:18px 16px;display:flex;align-items:center;gap:11px}
.tp .logo{flex:none;width:52px;height:44px;border-radius:15px;display:grid;place-items:center;
background:linear-gradient(145deg,#0B2A5B,#071A3A);box-shadow:0 10px 22px rgba(11,42,91,.45),inset 0 1px 0 rgba(255,255,255,.4)}
.tp .word{font-weight:900;font-size:19px;letter-spacing:-.3px;white-space:nowrap;line-height:1.15}
.tp .word b{background:linear-gradient(90deg,#2563EB,#22D3EE);-webkit-background-clip:text;background-clip:text;color:transparent}
.tp .word .dot{color:#FF3344}
.tp .sub{font-size:10.5px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:var(--muted)}
.tp .ver{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.tp .nav{padding:10px;display:flex;flex-direction:column;gap:5px}
.tp .nav button{display:flex;align-items:center;gap:11px;border:0;background:transparent;color:var(--muted);
border-radius:16px;padding:13px 15px;font-weight:800;font-size:15px;text-align:start;transition:.18s;min-height:48px}
.tp .nav button svg{flex:none}
.tp .nav button.on{color:#fff;background:linear-gradient(145deg,#3B82F6,#2563EB 60%,#004AC6);box-shadow:var(--btn)}
.tp .spacer{flex:1}
.tp .roundrow{display:flex;gap:12px;justify-content:center;padding:14px;align-items:center}
.tp .roundbtn{width:56px;height:56px;border-radius:50%;border:1px solid rgba(234,88,12,.55);color:#fff;font-weight:900;font-size:15px;
background:linear-gradient(145deg,#3B82F6,#2563EB 55%,#004AC6);
box-shadow:0 10px 22px rgba(37,99,235,.4),inset 0 2px 5px rgba(255,255,255,.5),inset 0 -4px 8px rgba(0,0,0,.2);transition:transform .15s}
.tp .roundbtn:active{transform:scale(.93)}
.tp main{min-width:0;display:flex;flex-direction:column;gap:18px}
.tp .topbar{display:none}
.tp .page{display:flex;flex-direction:column;gap:18px}
.tp .hero{padding:28px 24px 24px;text-align:center;position:relative;overflow:hidden}
.tp .hero:before{content:'';position:absolute;inset:0;background:radial-gradient(520px 300px at 50% 28%,rgba(37,99,235,.14),transparent 70%);pointer-events:none}
.tp .discwrap{position:relative;width:216px;height:216px;margin:2px auto}
.tp .disc{position:absolute;inset:25px;border-radius:50%;display:flex;flex-direction:column;gap:2px;align-items:center;justify-content:center;
color:#fff;border:1.5px solid rgba(255,255,255,.55);user-select:none;cursor:pointer;text-align:center;padding:10px;
background:radial-gradient(circle at 34% 24%,rgba(255,255,255,.85),rgba(255,255,255,0) 42%),radial-gradient(circle at 50% 45%,#7FC4FF,#2F7FE0 58%,#174A9E);
box-shadow:0 28px 54px rgba(23,74,158,.45),0 7px 18px rgba(23,74,158,.3),inset 0 3px 9px rgba(255,255,255,.6),inset 0 -16px 30px rgba(10,31,68,.45);transition:transform .15s}
.tp .disc:active{transform:scale(.96)}
.tp .disc .lbl{font-weight:900;font-size:20px}
.tp .discwrap:before{content:'';position:absolute;inset:9px;border-radius:50%;border:3px solid var(--orange);box-shadow:0 0 24px rgba(234,88,12,.35)}
.tp .discwrap.disconnected:after{content:'';position:absolute;inset:0;border-radius:50%;box-shadow:0 0 0 5px rgba(220,38,38,.22),0 0 36px rgba(220,38,38,.32)}
.tp .discwrap.connecting:after{content:'';position:absolute;inset:0;border-radius:50%;border:5px solid rgba(217,119,6,.22);
border-top-color:var(--amber);animation:tspin 1.1s linear infinite;box-shadow:0 0 32px rgba(217,119,6,.4)}
.tp .discwrap.connected:after{content:'';position:absolute;inset:0;border-radius:50%;
box-shadow:0 0 0 5px rgba(5,150,105,.3),0 0 44px rgba(5,150,105,.5);animation:tpulse 2.6s ease-in-out infinite}
@keyframes tspin{to{transform:rotate(360deg)}}
@keyframes tpulse{50%{box-shadow:0 0 0 11px rgba(5,150,105,.13),0 0 60px rgba(5,150,105,.65)}}
.tp .state{font-size:29px;font-weight:900;margin-top:10px;position:relative}
.tp .state.connected{color:var(--green)}.tp .state.connecting{color:var(--amber)}.tp .state.disconnected{color:var(--red)}
.tp .hint{color:var(--muted);font-size:13px;margin-top:3px;position:relative}
.tp .current{position:relative;margin:18px auto 0;max-width:660px;display:flex;align-items:center;gap:14px;text-align:start;
padding:15px 18px;border-radius:20px;background:var(--card2);border:1px solid rgba(5,150,105,.45);
box-shadow:0 12px 28px rgba(5,150,105,.14),inset 0 1px 0 rgba(255,255,255,.5)}
.tp .current.empty{border-color:var(--border);box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
.tp .flag{width:50px;height:50px;flex:none;border-radius:16px;display:grid;place-items:center;font-size:26px;
background:var(--inset);border:1px solid var(--border);color:var(--accent)}
.tp .current .grow,.tp .row .grow,.tp .cfg .grow{flex:1;min-width:0}
.tp .current .name{font-weight:900;font-size:17px;line-height:1.7}
.tp .current .host{white-space:normal;word-break:break-all;text-align:start}
.tp .muted{color:var(--muted);font-size:12.5px;line-height:1.7}
.tp .host{direction:ltr;text-align:end;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp [dir=ltr] .host{text-align:start}
.tp .badge,.tp .proto{display:inline-block;padding:2px 9px;border-radius:999px;font-size:10.5px;font-weight:900;color:#fff;
background:linear-gradient(145deg,#0891B2,#2563EB);direction:ltr}
.tp .pingbox{text-align:center;flex:none}
.tp .pingbox .p,.tp .ping{font-weight:900;font-size:17px;color:var(--accent);direction:ltr;font-variant-numeric:tabular-nums;white-space:nowrap}
.tp .stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
.tp .stat{padding:16px 18px;position:relative;overflow:hidden;min-width:0}
.tp .stat:before{content:'';position:absolute;inset-inline-start:0;top:14px;bottom:14px;width:4px;border-radius:4px;background:var(--accent)}
.tp .stat .k{color:var(--muted);font-size:12.5px;font-weight:700}
.tp .stat .v{font-size:21px;font-weight:900;margin-top:5px;direction:ltr;text-align:end;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tp [dir=ltr] .stat .v{text-align:start}
.tp .v.blue{color:var(--accent)}.tp .v.green{color:var(--green)}
.tp .section{padding:20px}
.tp .section h2{margin:0 0 14px;font-size:17px;font-weight:900}
.tp .modes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.tp .mode{border:1px solid var(--border);background:var(--card2);color:var(--text);border-radius:18px;padding:16px 12px;
text-align:center;font-weight:900;font-size:15px;box-shadow:inset 0 1px 0 rgba(255,255,255,.4);transition:.18s;min-height:76px}
.tp .mode small{display:block;color:var(--muted);font-weight:600;font-size:11.5px;margin-top:5px;line-height:1.5}
.tp .mode.on{color:#fff;background:linear-gradient(145deg,#3B82F6,#2563EB 60%,#004AC6);box-shadow:var(--btn);border-color:transparent}
.tp .mode.on small{color:rgba(255,255,255,.85)}
.tp .toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.tp .toolbar .grow{flex:1;min-width:160px}
.tp .toolbar .spacer{flex:1}
.tp input[type=search],.tp input[type=text],.tp textarea,.tp select{width:100%;border:1px solid var(--border);background:var(--inset);
color:var(--text);border-radius:14px;padding:12px 14px;font-size:14px;outline:none}
.tp input:focus,.tp textarea:focus,.tp select:focus{border-color:var(--accent)}
.tp button.act,.tp .btn{border:0;border-radius:14px;padding:12px 18px;font-weight:900;font-size:14px;color:#fff;min-height:46px;
background:linear-gradient(145deg,#3B82F6,#2563EB 60%,#004AC6);box-shadow:var(--btn);transition:transform .15s;white-space:nowrap}
.tp button.act:active,.tp .btn:active{transform:scale(.97)}
.tp button.act:disabled,.tp .btn:disabled{opacity:.55;cursor:wait}
.tp button.ghost,.tp .btn.ghost{background:var(--card2);color:var(--text);border:1px solid var(--border);
border-radius:14px;padding:11px 16px;font-weight:800;font-size:13.5px;min-height:44px;white-space:nowrap;
box-shadow:inset 0 1px 0 rgba(255,255,255,.4);transition:transform .15s}
.tp button.ghost:active{transform:scale(.97)}
.tp .btn.danger,.tp button.danger{background:linear-gradient(145deg,#F87171,#DC2626);color:#fff;border:0;border-radius:14px;
padding:11px 16px;font-weight:800;font-size:13.5px;min-height:44px;box-shadow:0 10px 22px rgba(220,38,38,.3);white-space:nowrap}
.tp .seg{display:inline-flex;background:var(--inset);border:1px solid var(--border);border-radius:999px;padding:4px;gap:4px;flex-wrap:wrap}
.tp .seg button{border:0;background:transparent;color:var(--muted);font-weight:900;border-radius:999px;padding:8px 16px;font-size:13px;white-space:nowrap}
.tp .seg button.on{color:#fff;background:linear-gradient(145deg,#3B82F6,#2563EB);box-shadow:var(--btn)}
.tp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.tp .grid.list{grid-template-columns:1fr}
.tp .grid:not(.list) .cfg{flex-direction:column;align-items:stretch}
.tp .grid:not(.list) .cfg .flag{align-self:flex-start}
.tp .grid:not(.list) .cfg .pingbox{display:flex;align-items:center;gap:10px;text-align:start}
.tp .grid:not(.list) .cfg .acts{margin-inline-start:auto}
.tp .cfg{border:1px solid var(--border);background:var(--card2);border-radius:18px;padding:15px 16px;display:flex;gap:12px;align-items:center;min-width:0;
box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
.tp .cfg.sel{border-color:rgba(5,150,105,.6);box-shadow:0 10px 24px rgba(5,150,105,.15)}
.tp .cfg .name{font-weight:900;line-height:1.6;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tp .acts{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.tp .row{display:flex;align-items:center;gap:12px;padding:13px 4px;border-bottom:1px solid var(--border);min-width:0}
.tp .row:last-child{border-bottom:0}
.tp .row .name{font-weight:800;line-height:1.6}
.tp .pill{display:inline-block;padding:3px 11px;border-radius:999px;font-size:11px;font-weight:900;white-space:nowrap}
.tp .pill.ok{background:rgba(5,150,105,.15);color:var(--green)}
.tp .pill.off{background:rgba(220,38,38,.13);color:var(--red)}
.tp .pill.warn{background:rgba(217,119,6,.15);color:var(--amber)}
.tp .switch{position:relative;width:52px;height:30px;flex:none;border:0;border-radius:999px;background:var(--inset);
border:1px solid var(--border);transition:.2s;cursor:pointer}
.tp .switch:after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:22px;height:22px;border-radius:50%;
background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.25);transition:.2s}
.tp .switch.on{background:linear-gradient(145deg,#10B981,#059669)}
.tp .switch.on:after{transform:translateX(-22px)}
.tp [dir=ltr] .switch.on:after{transform:translateX(22px)}
.tp pre,.tp .logbox{background:var(--inset);border:1px solid var(--border);border-radius:16px;padding:14px 16px;
font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;line-height:1.9;direction:ltr;text-align:left;
overflow-x:auto;white-space:pre-wrap;word-break:break-word;max-height:420px;overflow-y:auto;margin:0}
.tp .btns{display:flex;gap:10px;flex-wrap:wrap}
.tp .warn{background:rgba(217,119,6,.14);border:1px solid rgba(217,119,6,.5);border-radius:16px;padding:13px 16px;font-weight:600;position:relative}
.tp .okbox{border:1px solid rgba(5,150,105,.45);background:rgba(5,150,105,.1);border-radius:16px;padding:14px 16px;line-height:1.9;font-size:13.5px}
.tp .exitip{display:inline-block;padding:5px 14px;border-radius:10px;font-variant-numeric:tabular-nums;direction:ltr;
font-weight:700;color:var(--accent);background:rgba(37,99,235,.12);border:1px solid rgba(37,99,235,.35)}
.tp .modal{position:fixed;inset:0;background:rgba(10,12,16,.55);backdrop-filter:blur(6px);display:none;
align-items:flex-end;justify-content:center;z-index:9999;padding:0}
.tp .modal.on{display:flex}
.tp .sheet{background:var(--card2);color:var(--text);width:min(640px,100%);max-height:92vh;overflow-y:auto;
border-radius:26px 26px 0 0;padding:14px 22px 26px;box-shadow:0 -18px 50px rgba(0,0,0,.35);animation:tpup .28s cubic-bezier(.16,1,.3,1)}
@keyframes tpup{from{transform:translateY(40px);opacity:.4}}
.tp .handle{width:44px;height:5px;border-radius:99px;background:var(--border);margin:2px auto 14px}
.tp .sheet h2{margin:0;font-size:19px;font-weight:900}
.tp .sheet .head{display:flex;align-items:center;gap:10px}
.tp .sheet .head .grow{flex:1}
.tp .xbtn{width:40px;height:40px;border-radius:50%;border:1px solid var(--border);background:var(--inset);color:var(--text);font-size:17px;font-weight:900}
.tp .methods{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:10px;margin:16px 0}
.tp .method{border:1px solid var(--border);background:var(--inset);color:var(--text);border-radius:16px;padding:14px 8px;
font-weight:900;font-size:13px;text-align:center;min-height:74px}
.tp .method .ic{display:grid;place-items:center;margin-bottom:6px}
.tp .method.on{color:#fff;background:linear-gradient(145deg,#3B82F6,#2563EB);border-color:transparent;box-shadow:var(--btn)}
.tp textarea{min-height:96px;resize:vertical;direction:ltr;text-align:left}
.tp .bottomnav{display:none}
@media(max-width:1023px){.tp .app{grid-template-columns:84px minmax(0,1fr)}
.tp .side .word,.tp .side .sub,.tp .side .ver,.tp .nav button span{display:none}
.tp .nav button{justify-content:center;padding:13px 6px}
.tp .brand{justify-content:center;padding:14px 8px}
.tp .roundrow{flex-direction:column;align-items:center}
.tp .stats{grid-template-columns:repeat(2,minmax(0,1fr))}
.tp .modes{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:767px){.tp .app{grid-template-columns:minmax(0,1fr);padding:14px 14px 104px}
.tp .row{flex-wrap:wrap}.tp .row .grow{flex:1 1 150px}.tp .cfg{flex-wrap:wrap}
.tp .side{display:none}
.tp .topbar{display:flex;align-items:center;gap:10px;padding:12px 14px}
.tp .topbar .grow{flex:1;min-width:0}
.tp .topbar .logo{width:46px;height:40px}
.tp .topbar .roundbtn{width:46px;height:46px;font-size:13px}
.tp .discwrap{width:196px;height:196px}.tp .current{flex-wrap:wrap}
.tp .bottomnav{display:flex;position:fixed;bottom:14px;inset-inline:14px;z-index:9990;padding:7px;gap:4px;border-radius:999px}
.tp .bottomnav button{flex:1;border:0;background:transparent;color:var(--muted);font-weight:900;font-size:12px;
border-radius:999px;padding:10px 2px;min-height:48px;white-space:nowrap;overflow:hidden}
.tp .bottomnav button.on{color:#fff;background:linear-gradient(145deg,#3B82F6,#2563EB);box-shadow:var(--btn)}}
@media(min-width:1600px){.tp .app{max-width:1680px;padding:48px;gap:26px}
.tp{font-size:18px}.tp .discwrap{width:256px;height:256px}.tp .disc .lbl{font-size:24px}
.tp .nav button{font-size:17px;padding:16px 18px;min-height:58px}
.tp button.act,.tp .btn{min-height:56px;font-size:16px}
.tp button:focus-visible,.tp input:focus-visible,.tp select:focus-visible,.tp textarea:focus-visible{outline:3px solid var(--accent);outline-offset:2px}}
@media(prefers-reduced-motion:reduce){.tp *{animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;

return view.extend({
	load: function() {
		return Promise.all([callTippro(), call('configs')]).catch(function() { return [{ backend_dead: true }, { configs: [] }]; });
	},
	render: function(data) {
		var status = data[0] || {}, configs = (data[1] && data[1].configs) || [];
		var lang = localStorage.getItem('tippro-lang') || status.language || 'fa';
		var theme = localStorage.getItem('tippro-theme') || status.theme || 'light';
		var mode = status.mode || 'fastest', viewMode = 'column', tab = 'connect';
		/* Cache-bust: after an update the browser may keep the old
		   frontend (seen: frontend 1.1.7 vs backend 1.1.8). Reload
		   once with a version query so UI matches backend. */
		if (status.version && status.version !== TP_FRONTEND && typeof sessionStorage !== 'undefined' && typeof location !== 'undefined' && !sessionStorage.getItem('tippro-reloaded-' + status.version)) {
			sessionStorage.setItem('tippro-reloaded-' + status.version, '1');
			location.replace(location.pathname + '?tpv=' + encodeURIComponent(status.version) + '&t=' + Date.now());
		}
		var root = E('div', { 'class': 'tp' + (theme === 'dark' ? ' dark' : '') });
		root.appendChild(E('style', {}, [CSS]));
		var body = E('div'); root.appendChild(body);
		/* True fullscreen: Kwrt's LuCI wrapper creates a containing block
		   (transform/offset) that shifted/clipped this fixed root under its
		   sidebar in 1.2.1. Move root to <body> so inset:0 is the viewport,
		   return a placeholder to LuCI, and self-remove on SPA navigation. */
		function mount() {
			if (typeof document === 'undefined' || !document.body || !document.body.appendChild) return root;
			var old = document.getElementById && document.getElementById('tippro-root');
			if (old && old !== root && old.parentNode) old.parentNode.removeChild(old);
			root.id = 'tippro-root';
			var de = document.documentElement, prevHtml = de ? de.style.overflow : '', prevBody = document.body.style.overflow;
			if (de) { de.style.overflow = 'hidden'; }
			document.body.style.overflow = 'hidden';
			document.body.appendChild(root);
			var ph = E('div', { 'class': 'tippro-placeholder' });
			var iv = setInterval(function() {
				/* LuCI SPA navigation removes the placeholder we returned. */
				var onPage = !document.contains || document.contains(ph);
				if (!onPage) {
					clearInterval(iv);
					if (root.parentNode) root.parentNode.removeChild(root);
					if (de) de.style.overflow = prevHtml;
					document.body.style.overflow = prevBody;
				}
			}, 500);
			return ph;
		}

		function t() { return I18N[lang]; }
		function seg(options, current, fn) {
			return E('span', { 'class': 'seg' }, options.map(function(o) {
				return E('button', { 'class': o[0] === current ? 'on' : '', click: function() { fn(o[0]); } }, [o[1]]);
			}));
		}
		function sw(on, fn) { return E('span', { 'class': 'switch' + (on ? ' on' : ''), click: function() { fn(!on); } }); }
		function setSetting(key, value) { return call('settings', { key: key, value: String(value) }); }

		var IC = {
			connect: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.5a8 8 0 1 0 11.4 0"/></svg>',
			configs: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
			devices: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6"/></svg>',
			log: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h4"/></svg>',
			settings: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9L17 7M7 17l-2.1 2.1"/></svg>',
			link: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7L12.5 19"/></svg>',
			puzzle: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 4h6v3a2 2 0 1 0 4 0h1v6h-3a2 2 0 1 0 0 4h3v3H9v-3a2 2 0 1 0-4 0H4V9h3a2 2 0 1 0 2-2z"/></svg>',
			clip: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/></svg>',
			file: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
			qr: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><path d="M14 14h3v3h-3zM20 20h.01"/></svg>',
			pen: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/></svg>',
			monitor: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M12 17v4"/></svg>',
			phone: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/></svg>',
			tv: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 3l4 3 4-3"/></svg>',
			cam: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3.5"/><path d="M4 8h3l2-3h6l2 3h3v11H4z"/></svg>'
		};
		function iconSpan(svg) { var el = E('span', { 'class': 'ic' }); el.innerHTML = svg; return el; }
		var logoSeq = 0;
		function logoEl() {
			var uid = 'tpk' + (++logoSeq);
			var el = E('span', { 'class': 'logo' });
			el.innerHTML = '<svg width="34" height="26" viewBox="0 0 34 26" aria-hidden="true"><defs>'
				+ '<linearGradient id="' + uid + 'a" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#9BE7FB"/><stop offset="1" stop-color="#35B6E9"/></linearGradient>'
				+ '<linearGradient id="' + uid + 'b" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9EFFF"/></linearGradient></defs>'
				+ '<path d="M2 24 L11 8 L17 18 L20 24 Z" fill="url(#' + uid + 'a)"/>'
				+ '<path d="M13 24 L24 2 L32 24 Z" fill="url(#' + uid + 'b)"/></svg>';
			return el;
		}
		function wordEl() {
			var el = E('span');
			el.innerHTML = '<span class="word">T<span class="dot">i</span>psTop<b>Network</b></span><div class="sub">TipPro Router</div>';
			return el;
		}
		function roundBtns() {
			return [
				E('button', { 'class': 'roundbtn', title: t().theme, click: function(){ theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('tippro-theme',theme); root.className='tp'+(theme==='dark'?' dark':''); setSetting('theme',theme); draw(); } }, [theme === 'dark' ? '☀' : '☾']),
				E('button', { 'class': 'roundbtn', title: t().lang, click: function(){ lang = lang === 'fa' ? 'en' : 'fa'; localStorage.setItem('tippro-lang',lang); setSetting('language',lang); draw(); } }, [lang === 'fa' ? 'EN' : 'فا'])
			];
		}
		function navItems() {
			return [['connect',t().connect],['configs',t().configs],['devices',t().devices],['log',t().log],['settings',t().settings]];
		}
		function currentConfig() {
			for (var i = 0; i < configs.length; i++) if (configs[i].id === status.selected) return configs[i];
			return null;
		}
		function modeLabel(m) {
			return m === 'gaming' ? t().gaming : m === 'balance' ? t().balance : m === 'manual' ? t().manual : t().fastest;
		}

		function draw() {
			body.innerHTML = '';
			body.setAttribute('dir', t().dir);
			var side = E('aside', { 'class': 'side' }, [
				E('div', { 'class': 'card brand' }, [logoEl(), wordEl()]),
				E('nav', { 'class': 'card nav' }, navItems().map(function(o){
					var b = E('button', { 'class': o[0] === tab ? 'on' : '', click: function(){ tab=o[0]; draw(); } });
					b.innerHTML = IC[o[0]]; b.appendChild(E('span', {}, [o[1]])); return b;
				})),
				E('div', { 'class': 'spacer' }),
				E('div', { 'class': 'card roundrow' }, roundBtns().concat([
					E('span', { 'class': 'ver' }, ['v' + TP_FRONTEND + (status.version && status.version !== TP_FRONTEND ? ' / backend v' + status.version + ' ⚠' : '')])
				]))
			]);
			var main = E('main');
			main.appendChild(E('div', { 'class': 'card topbar' }, [logoEl(),
				E('span', { 'class': 'grow' }, [wordEl()])].concat(roundBtns())));
			if (!status.passwall2) main.appendChild(E('div', { 'class': 'warn' }, [t().passwallMissing]));
			else if (!status.xray) main.appendChild(E('div', { 'class': 'warn' }, [t().xrayMissing]));

			if (tab === 'connect') {
				var st = status.state || 'disconnected';
				var cur = currentConfig();
				var disc = E('div', { 'class': 'discwrap ' + st }, [
					E('div', { 'class': 'disc', click: toggleConnect, role: 'button' },
						[E('span', { 'class': 'lbl' }, [st === 'disconnected' ? t().connect : t().disconnect])])
				]);
				var heroKids = [
					disc,
					E('div', { 'class': 'state ' + st }, [(st === 'connected' ? t().connected : st === 'connecting' ? t().connecting : t().disconnected)]),
					E('div', { 'class': 'hint' }, [st === 'connected' ? t().hintConnected : st === 'connecting' ? t().hintConnecting : t().hintDisconnected])
				];
				if ((st === 'connected' || st === 'connecting') && cur) {
					heroKids.push(E('div', { 'class': 'current' }, [
						E('span', { 'class': 'flag' }, [cur.country || '🌐']),
						E('span', { 'class': 'grow' }, [
							E('div', { 'class': 'muted' }, [t().currentServer + ' · ' + (mode === 'manual' ? t().currentManual : t().currentAuto) + ' · ' + modeLabel(mode)]),
							E('div', { 'class': 'name' }, [(cur.name || cur.host) + ' ', E('span', { 'class': 'badge' }, [(cur.proto || '').toUpperCase()])]),
							E('div', { 'class': 'muted host' }, [cur.host + ':' + cur.port + (status.exit_ip ? ' · ' + status.exit_ip : '')])
						]),
						E('span', { 'class': 'pingbox' }, [
							E('div', { 'class': 'p' }, [cur.ping != null ? cur.ping + ' ms' : '—']),
							E('div', { 'class': 'muted' }, [t().pingLbl])
						])
					]));
				} else {
					heroKids.push(E('div', { 'class': 'current empty' }, [
						E('span', { 'class': 'flag' }, ['🌐']),
						E('span', { 'class': 'grow' }, [
							E('div', { 'class': 'name' }, [t().noServer]),
							E('div', { 'class': 'muted' }, [t().noServerHint])
						])
					]));
				}
				if (status.core_state && status.core_state.indexOf('downloading') === 0)
					heroKids.push(E('div', { 'class': 'warn', style: 'margin-top:14px' }, [t().coreDownloading]));
				var page = E('div', { 'class': 'page' }, [
					E('div', { 'class': 'card hero' }, heroKids),
					E('div', { 'class': 'stats' }, [
						[t().exitIp, status.exit_ip || '—', 'blue'],
						[t().pingLbl, cur && cur.ping != null ? cur.ping + ' ms' : '—', ''],
						[t().readyConfigs, String(configs.length), 'green'],
						[t().coreState, status.core_running ? 'ON' : (status.singbox || status.xray ? 'READY' : '—'), '']
					].map(function(s2) {
						return E('div', { 'class': 'card stat' }, [
							E('div', { 'class': 'k' }, [s2[0]]),
							E('div', { 'class': 'v ' + s2[2] }, [s2[1]])
						]);
					})),
					E('div', { 'class': 'card section' }, [
						E('h2', {}, [t().modeTitle]),
						E('div', { 'class': 'modes' }, [
							['fastest', t().fastest, t().modeFastestDesc],
							['gaming', t().gaming, t().modeGamingDesc],
							['balance', t().balance, t().modeBalanceDesc],
							['manual', t().manual, t().modeManualDesc]
						].map(function(m) {
							return E('button', { 'class': 'mode' + (mode === m[0] ? ' on' : ''),
								click: function(){ mode=m[0]; setSetting('mode',m[0]); draw(); } },
								[m[1], E('small', {}, [m[2]])]);
						}))
					])
				]);
				if (status.update_available) {
					var updBtn = E('button', { 'class': 'act', click: function() {
						updBtn.textContent = t().installing; updBtn.disabled = true;
						call('update_install').then(function(r) {
							if (r && r.installed) setTimeout(function(){ location.replace(location.pathname + '?tpv=' + encodeURIComponent(r.current) + '&t=' + Date.now()); }, 600);
							else { ui.addNotification(null, E('p', {}, [t().updateFailed])); draw(); }
						});
					} }, [t().installUpdate]);
					main.appendChild(E('div', { 'class': 'warn', style: 'display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap' },
						[E('span', {}, [t().newVersion + ': ' + status.update_latest]), updBtn]));
				}
				main.appendChild(page);
			}
			if (tab === 'configs') main.appendChild(configsCard());
			if (tab === 'devices') { var dc = E('div', { 'class': 'page' }, ['…']); main.appendChild(dc); loadDevices(dc); }
			if (tab === 'settings') main.appendChild(settingsCard());
			if (tab === 'log') { var lc = E('div', { 'class': 'page' }, ['…']); main.appendChild(lc); loadLog(lc); }

			body.appendChild(E('div', { 'class': 'app' }, [side, main]));
			body.appendChild(E('nav', { 'class': 'card bottomnav' }, navItems().map(function(o){
				return E('button', { 'class': o[0] === tab ? 'on' : '', click: function(){ tab=o[0]; draw(); } }, [o[1]]);
			})));
		}

		function toggleConnect() {
			if (status.state === 'connected' || status.state === 'connecting') call('disconnect').then(function(){ status.state='disconnected'; draw(); });
			else call('connect', { id: status.selected || '', mode: mode }).then(function(r){
				if (r && r.ok) { status.state=(r && r.state)||'connecting'; draw(); if (status.state==='connecting') poll(); }
				else { ui.addNotification(null, E('p', {}, [r && r.error === 'passwall2_missing' ? t().passwallMissing : r && r.error === 'core_not_running' ? 'هسته PassWall2 روشن نشد (Core: NOT RUNNING)؛ گزارش تشخیصی را برای آنا بفرست.' : t().nodeMissing])); status.state=(r && r.state)||'disconnected'; draw(); if (status.state==='connecting') poll(); }
			});
		}
		function poll() { setTimeout(function(){ callTippro().then(function(s){ status=s; draw(); if (s.state==='connecting') poll(); }); }, 4000); }

		function configsCard() {
			var wrap = E('div', { 'class': 'page' });
			var search = E('input', { type: 'search', placeholder: t().search });
			var list = E('div');
			function renderList() {
				list.innerHTML = '';
				var q = (search.value || '').toLowerCase();
				var items = configs.filter(function(c){ return !q || (c.name+' '+c.host+' '+c.proto+' '+(c.country_name||'')).toLowerCase().indexOf(q) >= 0; });
				var box = E('div', { 'class': 'grid' + (viewMode === 'grid' ? '' : ' list') });
				items.forEach(function(c) {
					var sel = status.selected === c.id && (status.state === 'connected' || status.state === 'connecting');
					box.appendChild(E('div', { 'class': 'cfg' + (sel ? ' sel' : '') }, [
						E('span', { 'class': 'flag' }, [c.country || '🌐']),
						E('span', { 'class': 'grow' }, [
							E('div', { 'class': 'name' }, [c.name || c.host]),
							E('div', { 'class': 'muted host' }, [c.host + ':' + c.port]),
							E('div', { style: 'margin-top:5px' }, [
								E('span', { 'class': 'badge' }, [(c.proto || '').toUpperCase()]), ' ',
								E('span', { 'class': 'pill ' + (sel ? 'ok' : 'warn') }, [sel ? t().selectedNow : t().ready])
							])
						]),
						E('span', { 'class': 'pingbox' }, [
							E('div', { 'class': 'p' }, [c.ping != null ? c.ping + ' ms' : '—']),
							E('div', { 'class': 'muted' }, [t().pingLbl]),
							E('span', { 'class': 'acts', style: 'margin-top:6px;justify-content:center' }, [
								E('button', { 'class': 'ghost', style: 'padding:7px 12px;min-height:36px', click: function(){ call('ping',{id:c.id}).then(function(r){ c.ping=r.ping; renderList(); }); } }, ['Ping']),
								E('button', { 'class': 'ghost', style: 'padding:7px 12px;min-height:36px', click: function(){ call('config_delete',{id:c.id}).then(function(){ configs=configs.filter(function(x){return x.id!==c.id;}); renderList(); }); } }, ['✕']),
								sel ? E('span') : E('button', { 'class': 'act', style: 'padding:7px 14px;min-height:36px', click: function(){ status.selected=c.id; mode='manual'; call('connect',{id:c.id,mode:'manual'}).then(function(r){ status.state='connecting'; if (r && r.core_downloading) status.core_state='downloading '+r.core_downloading; tab='connect'; draw(); poll(); }); } }, [t().connect])
							])
						])
					]));
				});
				list.appendChild(box);
			}
			search.addEventListener('input', renderList);
			wrap.appendChild(E('div', { 'class': 'card section' }, [
				E('div', { 'class': 'toolbar' }, [
					E('span', { 'class': 'grow' }, [search]),
					E('button', { 'class': 'ghost', click: function(){ call('ping_all').then(function(r){ configs=r.configs||configs; renderList(); }); } }, [t().pingAll]),
					E('button', { 'class': 'ghost', click: function(){ configs.sort(function(a,b){ return (a.ping==null?1e9:a.ping)-(b.ping==null?1e9:b.ping); }); renderList(); } }, [t().sortPing]),
					seg([['column',t().viewColumn],['grid',t().viewGrid]], viewMode, function(v){ viewMode=v; draw(); }),
					E('button', { 'class': 'act', click: addSheet }, ['+ ' + t().add])
				]),
				E('p', { 'class': 'muted' }, [t().claudeHint])
			]));
			wrap.appendChild(list); renderList();
			return wrap;
		}

		var jsqrReady = null;
		function loadJsQr() {
			if (window.jsQR) return Promise.resolve(window.jsQR);
			if (!jsqrReady) jsqrReady = new Promise(function(resolve, reject) {
				var sc = document.createElement('script');
				sc.src = '/luci-static/resources/tippro/jsqr.js';
				sc.onload = function(){ resolve(window.jsQR); };
				sc.onerror = reject;
				document.head.appendChild(sc);
			});
			return jsqrReady;
		}
		function decodeQrImage(f) {
			// Try native BarcodeDetector first, then bundled jsQR on canvas
			// pixels (desktop browsers on HTTP have no BarcodeDetector).
			var native = ('BarcodeDetector' in window)
				? createImageBitmap(f).then(function(bmp){ return new BarcodeDetector({ formats: ['qr_code'] }).detect(bmp); })
					.then(function(c){ return c && c.length ? c[0].rawValue : null; }).catch(function(){ return null; })
				: Promise.resolve(null);
			return native.then(function(text) {
				if (text) return text;
				return Promise.all([loadJsQr(), createImageBitmap(f)]).then(function(r) {
					var jsQR = r[0], bmp = r[1];
					var scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
					var cv = document.createElement('canvas');
					cv.width = Math.round(bmp.width * scale); cv.height = Math.round(bmp.height * scale);
					var ctx = cv.getContext('2d');
					ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
					var img = ctx.getImageData(0, 0, cv.width, cv.height);
					var code = jsQR(img.data, img.width, img.height);
					return code ? code.data : null;
				});
			});
		}

		function addSheet() {
			var method = 'sub';
			var sub = E('input', { type: 'text', placeholder: t().subLink });
			var cfg = E('textarea', { placeholder: t().configLink + ' / ' + t().qr, rows: 3, style: 'width:100%' });
			var file = E('input', { type: 'file' });
			file.addEventListener('change', function() {
				var f = file.files[0]; if (!f) return;
				if (/^image\//.test(f.type)) {
					decodeQrImage(f).then(function(text) {
						if (text) { cfg.value = text; say('✅ QR'); }
						else { say('❌ ' + t().qrFail); ui.addNotification(null, E('p', {}, [t().qrFail])); }
					}).catch(function(){ say('❌ ' + t().qrFail); });
				} else {
					f.text().then(function(txt){ cfg.value = txt.trim(); });
				}
			});
			cfg.addEventListener('paste', function(){ setTimeout(function(){ cfg.value = cfg.value.trim(); }, 0); });
			/* Inline status inside the sheet: notifications render behind
			   the modal, so a save used to look like no reaction at all. */
			var sheetMsg = E('p', { style: 'font-weight:700;min-height:1.4em' }, ['']);
			function say(m) { sheetMsg.textContent = m; }
			var fieldBox = E('div');
			var methodsBox = E('div', { 'class': 'methods' });
			var modal = E('div', { 'class': 'modal on' });
			function closeSheet() { var par = modal.parentNode || root; if (par.removeChild) par.removeChild(modal); else if (par.kids) par.kids = par.kids.filter(function(k){ return k !== modal; }); modal.className = 'modal'; }
			function renderMethod() {
				methodsBox.innerHTML = '';
				[['sub', t().subLink, IC.link], ['link', t().configLink, IC.puzzle],
				 ['clip', t().paste, IC.clip], ['file', t().file, IC.file],
				 ['qr', t().qr, IC.qr], ['manual', t().manualEntry, IC.pen]].forEach(function(m) {
					var b = E('button', { 'class': 'method' + (method === m[0] ? ' on' : ''), click: function() {
						method = m[0]; renderMethod();
						if (method === 'clip') {
							cfg.focus(); if (cfg.select) cfg.select();
							if (navigator.clipboard && navigator.clipboard.readText) {
								navigator.clipboard.readText().then(function(x){ if (x) cfg.value = x; })
									.catch(function(){ say(t().pasteHint); });
							} else if (!document.execCommand || !document.execCommand('paste')) {
								say(t().pasteHint);
							}
						}
					} });
					b.appendChild(iconSpan(m[2])); b.appendChild(E('span', {}, [m[1]]));
					methodsBox.appendChild(b);
				});
				fieldBox.innerHTML = '';
				if (method === 'sub') fieldBox.appendChild(sub);
				else if (method === 'file' || method === 'qr') { fieldBox.appendChild(file); fieldBox.appendChild(cfg); }
				else fieldBox.appendChild(cfg);
			}
			var saveBtn = E('button', { 'class': 'btn', style: 'flex:1', click: function(ev) {
				var btn = (ev && ev.currentTarget) || saveBtn;
				var done = function(r) {
					btn.disabled = false; btn.textContent = t().save;
					if (r && r.ok) {
						say('✅ ' + (r.imported || 0) + ' ' + t().imported + (r.unsupported ? ' · ' + r.unsupported : ''));
						call('configs').then(function(x){ configs=x.configs||[]; draw(); });
						setTimeout(closeSheet, 1200);
					} else {
						say('❌ ' + t().importFail + ': ' + ((r && (r.detail || r.error)) || '?'));
					}
				};
				var fail = function(e) {
					btn.disabled = false; btn.textContent = t().save;
					say('❌ ' + t().importFail + ': ' + (e && e.message ? e.message : e));
				};
				var useSub = method === 'sub' && sub.value.trim();
				if (!useSub && !cfg.value.trim() && !sub.value.trim()) { say('⚠ ' + t().emptyAdd); return; }
				btn.disabled = true; btn.textContent = t().importing;
				say('⏳ ' + t().importing);
				var pollImport = function(tries) {
					call('import_status', null, 15000).then(function(r) {
						if (r && r.state === 'importing' && tries < 90) { say('⏳ ' + t().importing + ' (' + (tries*2) + 's)'); setTimeout(function(){ pollImport(tries+1); }, 2000); }
						else if (r && r.state === 'importing') fail(new Error('import > 3min; send live log + diagnostic report'));
						else done(r);
					}, function(e) { if (tries < 90) setTimeout(function(){ pollImport(tries+1); }, 2000); else fail(e); });
				};
				var startImport = function(p) { p.then(function(r) { if (r && r.state === 'importing') pollImport(0); else done(r); }, fail); };
				if (useSub || (sub.value.trim() && !cfg.value.trim())) startImport(call('subscription_update', { url: sub.value.trim() }, 30000));
				else startImport(call('config_add', { link: cfg.value.trim() }, 30000));
			} }, [t().save]);
			var sheet = E('div', { 'class': 'sheet' }, [
				E('div', { 'class': 'handle' }),
				E('div', { 'class': 'head' }, [
					E('h2', {}, [t().addTitle]), E('span', { 'class': 'grow' }),
					E('button', { 'class': 'xbtn', click: closeSheet, 'aria-label': 'close' }, ['✕'])
				]),
				methodsBox,
				E('p', { 'class': 'muted' }, [t().addHint]),
				fieldBox,
				sheetMsg,
				E('div', { 'class': 'btns', style: 'margin-top:16px' }, [
					saveBtn,
					E('button', { 'class': 'btn ghost', click: closeSheet }, [t().close])
				])
			]);
			modal.appendChild(sheet);
			modal.addEventListener('click', function(e) { if (e.target === modal) closeSheet(); });
			renderMethod();
			root.appendChild(modal);
		}

		function loadDevices(box) {
			call('devices').then(function(r) {
				box.innerHTML = '';
				var card = E('div', { 'class': 'card section' }, [E('h2', {}, [t().devicesTitle])]);
				(r.devices || []).forEach(function(d) {
					var nm = (d.name || '').toLowerCase();
					var ic = /tv|تلویزیون/.test(nm) ? IC.tv : /phone|mobile|گوشی|iphone|android/.test(nm) ? IC.phone
						: /cam|دوربین/.test(nm) ? IC.cam : IC.monitor;
					var flag = E('span', { 'class': 'flag' }); flag.innerHTML = ic;
					card.appendChild(E('div', { 'class': 'row' }, [
						flag,
						E('span', { 'class': 'grow' }, [
							E('div', { 'class': 'name' }, [d.name || d.mac]),
							E('div', { 'class': 'muted host' }, [d.ip + ' · ' + d.mac])
						]),
						E('span', { 'class': 'pill ' + (d.blocked === '1' ? 'off' : (d.route === 'direct' ? 'warn' : 'ok')) },
							[d.blocked === '1' ? t().block : (d.route === 'direct' ? t().direct : t().tunnel)]),
						seg([['tunnel',t().tunnel],['direct',t().direct]], d.route || 'tunnel', function(v){ call('device_action',{mac:d.mac,action:'route',value:v}); }),
						E('button', { 'class': 'ghost', click: function(){ call('device_action',{mac:d.mac,action:'disconnect',value:''}); } }, [t().kick]),
						E('button', { 'class': d.blocked === '1' ? 'ghost' : 'danger', click: function(){ call('device_action',{mac:d.mac,action:d.blocked==='1'?'unblock':'block',value:''}).then(function(){ loadDevices(box); }); } },
							[d.blocked === '1' ? t().unblock : t().block])
					]));
					var lim = E('input', { type: 'text', placeholder: t().limit, style: 'flex:1 1 160px;max-width:280px' });
					card.appendChild(E('div', { 'class': 'row' }, [lim,
						E('button', { 'class': 'ghost', click: function(){ call('device_action',{mac:d.mac,action:'limit',value:lim.value}); } }, [t().limit])]));
				});
				if (!(r.devices || []).length) card.appendChild(E('p', { 'class': 'muted' }, ['—']));
				box.appendChild(card);
			});
		}



		function updateRow() {
			var info = E('span', { 'class': 'muted' }, [
				t().currentVersion + ': ' + (status.version || '—') +
				(status.update_available ? ' · ' + t().newVersion + ': ' + status.update_latest : '') +
				(status.update_message ? ' · ' + status.update_message : '')
			]);
			var checkBtn = E('button', { 'class': 'ghost', click: function() {
				checkBtn.textContent = t().checking; checkBtn.disabled = true;
				call('update_check').then(function(r) {
					if (r && r.ok) { status.update_latest = r.latest; status.update_available = r.update_available; }
					else ui.addNotification(null, E('p', {}, [t().updateFailed]));
					draw();
				});
			} }, [t().checkUpdate]);
			var kids = [E('span', {}, [E('b', {}, [t().panelUpdate]), E('div', {}, [info])]), checkBtn];
			if (status.update_available) {
				var instBtn = E('button', { 'class': 'act', click: function() {
					instBtn.textContent = t().installing; instBtn.disabled = true;
					call('update_install').then(function(r) {
						if (r && r.installed) { status.version = r.current; status.update_available = 0; setTimeout(function(){ location.replace(location.pathname + '?tpv=' + encodeURIComponent(r.current) + '&t=' + Date.now()); }, 600); }
						else ui.addNotification(null, E('p', {}, [t().updateFailed]));
						draw();
					});
				} }, [t().installUpdate]);
				kids.push(instBtn);
			} else if (status.update_latest) {
				info.textContent += ' · ' + t().upToDate;
			}
			return E('div', { 'class': 'row' }, kids);
		}

		function settingsCard() {
			function row(title, desc, control) {
				return E('div', { 'class': 'row' }, [E('span', { 'class': 'grow' }, [E('div', { 'class': 'name' }, [title]), E('div', { 'class': 'muted' }, [desc || ''])]), control]);
			}
			return E('div', { 'class': 'card section' }, [
				E('h2', {}, [t().settings]),
				row(t().autostart, t().autostartDesc, sw(status.autostart !== '0', function(v){ status.autostart=v?'1':'0'; setSetting('autostart',status.autostart).then(draw); })),
				row(t().watchdog, t().watchdogDesc, sw(status.watchdog !== '0', function(v){ status.watchdog=v?'1':'0'; setSetting('watchdog',status.watchdog).then(draw); })),
				row(t().iran, t().iranDesc + ' (' + (status.iran_count || 0) + ' ' + t().domains + ')',
					sw(status.iran_direct !== '0', function(v){ status.iran_direct=v?'1':'0'; setSetting('iran_direct',status.iran_direct).then(draw); })),
				E('div', { 'class': 'row' }, [
					E('span', { 'class': 'muted' }, [t().lastUpdate + ': ' + (status.iran_updated ? new Date(status.iran_updated*1000).toLocaleString() : '—')]),
					E('button', { 'class': 'ghost', click: function(){ call('iran_update').then(function(){ callTippro().then(function(s){ status=s; draw(); }); }); } }, [t().update])
				]),
				E('div', { 'class': 'row' }, [
					E('span', { 'class': 'grow' }, [E('b', {}, [t().core]),
						E('div', { 'class': 'muted' }, [t().coreDesc + ' ' + (status.singbox ? '✅ ' + t().coreReady : (status.core_state && status.core_state.indexOf('downloading') === 0 ? '⏳ ' + t().coreDownloading : '⚠ ' + t().coreMissing))])]),
					E('button', { 'class': 'act', click: function(ev) {
						var btn = ev && ev.currentTarget; if (btn) { btn.disabled = true; btn.textContent = t().coreDownloading; }
						call('core_install', { core: 'sing-box' }).then(function(){ setTimeout(function(){ callTippro().then(function(s){ status=s; draw(); }); }, 8000); });
					} }, [t().coreInstall])
				]),
				E('div', { 'class': 'row' }, [
					E('span', { 'class': 'grow' }, [E('b', {}, [t().selftest])]),
					E('button', { 'class': 'act', click: function() {
						call('selftest').then(function(r) {
							ui.showModal(t().selftest + ' · ' + (r.version || ''), [
								E('div', {}, (r.items || []).map(function(it) {
									return E('p', {}, [(it.ok ? '✅ ' : '❌ ') + it.name + ' — ' + it.detail]);
								})),
								E('div', { 'class': 'right' }, [E('button', { 'class': 'btn', click: ui.hideModal }, [t().close])])
							]);
						});
					} }, [t().selftest])
				]),
				E('div', { 'class': 'row' }, [
					E('span', {}, [E('b', {}, [t().diag]), E('div', { 'class': 'muted' }, [t().diagDesc])]),
					E('button', { 'class': 'act', click: function(ev) {
						var btn = ev && ev.currentTarget;
						if (btn) { btn.disabled = true; btn.textContent = t().diagMaking; }
					tpNote('diagnostic requested');
						var area = E('textarea', { rows: 18, readonly: 'readonly', style: 'width:100%;direction:ltr;text-align:left;font-size:12px' });
						area.value = t().diagMaking;
						var msg = E('p', { style: 'font-weight:700' }, ['']);
						var report = '';
						ui.showModal(t().diag, [
							area, msg,
							E('div', { 'class': 'right' }, [
								E('button', { 'class': 'btn', click: ui.hideModal }, [t().close]),
								E('button', { 'class': 'btn', click: function() {
									var a = document.createElement('a');
									a.href = URL.createObjectURL(new Blob([report], { type: 'text/plain' }));
									a.download = 'tippro-diagnostic.txt'; a.click(); URL.revokeObjectURL(a.href);
								} }, [t().save]),
								E('button', { 'class': 'btn cbi-button-action', click: function() {
									area.focus(); area.select();
									var done = function() { msg.textContent = '✅ ' + t().diagCopied; };
									if (navigator.clipboard && navigator.clipboard.writeText)
										navigator.clipboard.writeText(report).then(done, function(){ msg.textContent = t().diagCopyFail; });
									else if (document.execCommand && document.execCommand('copy')) done();
									else msg.textContent = t().diagCopyFail;
								} }, [t().copy])
							])
						]);
						call('diagnostic', { actions: TP_ACTIONS.join('\n'), frontend: TP_FRONTEND }, 90000).then(function(r) {
							if (btn) { btn.disabled = false; btn.textContent = t().diag; }
							report = (r && r.report) || '';
							if (!report) report = '=== TipPro Router diagnostic report for Ana ===\npanel_frontend: ' + TP_FRONTEND + '\nnote: backend returned empty report\n--- last user actions in panel ---\n' + TP_ACTIONS.join('\n') + '\n=== end of report (no secrets included) ===';
						area.value = report;
						}, function(e) {
							if (btn) { btn.disabled = false; btn.textContent = t().diag; }
							report = '=== TipPro Router diagnostic report for Ana ===\npanel_frontend: ' + TP_FRONTEND + '\nerror: ' + (e && e.message ? e.message : e) + '\n--- last user actions in panel ---\n' + TP_ACTIONS.join('\n') + '\n=== end of report (no secrets included) ===';
						area.value = report;
						});
					} }, [t().diag])
				]),
				row(t().updateAuto, t().updateAutoDesc, sw(status.update_auto !== '0', function(v){ status.update_auto=v?'1':'0'; setSetting('update_auto',status.update_auto).then(draw); })),
				updateRow(),
				E('div', { 'class': 'row' }, [
					E('span', {}, [t().leak]),
					E('button', { 'class': 'ghost', click: function(){ call('leaktest').then(function(r){ call('connections').then(function(c){ ui.addNotification(null, E('p',{},[t().exitIp+': '+(r.exit_ip||'—')+' · DNS: '+(r.dns||'—')+' · '+(c.connections||0)])); }); }); } }, [t().leak])
				])
			]);
		}

		var logTimer = null, logErrorsOnly = false;
		function loadLog(box) {
			if (logTimer) { clearTimeout(logTimer); logTimer = null; }
			call('log').then(function(r) {
				box.innerHTML = '';
				var full = (r.log || '').replace(/\\n/g, '\n');
				var shown = logErrorsOnly
					? full.split('\n').filter(function(l){ return /error|fail/i.test(l); }).join('\n')
					: full;
				var pre = E('pre', { 'class': 'logbox' }, [shown]);
				box.appendChild(E('div', { 'class': 'card section' }, [
					E('h2', {}, [t().log]),
					E('div', { 'class': 'toolbar', style: 'margin-bottom:14px' }, [
						seg([['all', t().logAll], ['errors', t().logErrors]], logErrorsOnly ? 'errors' : 'all',
							function(v){ logErrorsOnly = v === 'errors'; loadLog(box); }),
						E('span', { 'class': 'spacer' }),
						E('button', { 'class': 'ghost', click: function(){
							if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pre.textContent).catch(function(){});
							else { var ta = E('textarea', {}); ta.value = pre.textContent; box.appendChild(ta); ta.focus(); if (ta.select) ta.select(); document.execCommand && document.execCommand('copy'); }
						} }, [t().copy]),
						E('button', { 'class': 'ghost', click: function(){
							var a = document.createElement('a');
							a.href = URL.createObjectURL(new Blob([pre.textContent], { type: 'text/plain' }));
							a.download = 'tippro-log.txt'; a.click(); URL.revokeObjectURL(a.href);
						} }, [t().save]),
						E('button', { 'class': 'ghost', click: function(){ pre.textContent=''; } }, [t().clear]),
						E('button', { 'class': 'ghost', click: function(){ loadLog(box); } }, [t().update])
					]),
					pre
				]));
				/* live: refresh every 3s while the log tab is open */
				if (tab === 'log') logTimer = setTimeout(function(){ if (tab === 'log') loadLog(box); }, 3000);
			});
		}

		if (status.backend_dead) {
			body.innerHTML = '';
			body.appendChild(E('div', { 'class': 'card warn' }, [
				E('p', {}, [t().backendDead]),
				E('button', { 'class': 'act', click: function(){ location.reload(); } }, [t().retry])
			]));
			return mount();
		}
		draw();
		/* Opening the panel checks for a new release if the last check is
		   stale (>15 min), so an update never waits for the hourly loop. */
		var checkedAt = parseInt(status.update_checked_at || '0', 10);
		if (!status.backend_dead && (!checkedAt || Date.now() / 1000 - checkedAt > 900)) {
			call('update_check').then(function(r) {
				if (r && r.ok) { status.update_latest = r.latest; status.update_available = r.update_available; status.update_message = r.message_fa; status.update_checked_at = String(Math.floor(Date.now() / 1000)); if (r.update_available) draw(); }
			}).catch(function() {});
		}
		return mount();
	},
	handleSaveApply: null, handleSave: null, handleReset: null
});
