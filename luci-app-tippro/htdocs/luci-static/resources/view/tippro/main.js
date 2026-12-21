'use strict';
'require view';
'require rpc';
'require ui';

/* TipPro Router panel — TipsTopNetwork. FA + light by default, FA/EN, light/dark. */
var TP_FRONTEND = '1.1.14-r1';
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
		updateAuto:'آپدیت خودکار پنل', updateAutoDesc:'در پس‌زمینه هر ۶ ساعت آخرین نسخه را از GitHub چک می‌کند و اگر تازه‌تر بود خودش دانلود و نصب می‌کند؛ نتیجه در همین بخش و لاگ زنده دیده می‌شود.',
		updateFailed:'بررسی آپدیت ناموفق بود؛ اینترنت روتر را چک کن.',
		pasteFail:'مرورگر روی این آدرس (HTTP) اجازه خواندن کلیپ‌بورد نمی‌دهد؛ لینک را دستی با Ctrl+V در کادر بچسبان.',
		emptyAdd:'اول لینک اشتراک یا کانفیگ را وارد کن.', imported:'کانفیگ وارد شد', importFail:'واردات ناموفق بود',
		qrFail:'QR خوانده نشد؛ متن لینک را دستی بچسبان.', selftest:'خودآزمایی پنل', diag:'گزارش تشخیصی برای آنا', diagDesc:'با یک لمس گزارش کامل (نسخه، روتر، شبکه، خطاها و لاگ) ساخته می‌شود؛ هیچ رمز و لینک اشتراکی داخلش نیست. کپی کن و برای آنا بفرست.', diagMaking:'در حال ساخت گزارش…', diagCopied:'گزارش کپی شد؛ برای آنا بفرست.', diagCopyFail:'کپی خودکار نشد؛ متن انتخاب شد، با Ctrl+C کپی کن.', backendDead:'بک‌اند پنل روی روتر پاسخ نمی‌دهد. روتر را یک بار ری‌بوت کن و دوباره این صفحه را باز کن؛ اگر باز هم همین بود از همین صفحه عکس بفرست.', retry:'تلاش دوباره', pasteHint:'کادر انتخاب شد؛ حالا Ctrl+V را بزن تا لینک بچسبد، بعد ذخیره را بزن.', core:'هسته sing-box (AnyTLS)', coreDesc:'برای کانفیگ‌های AnyTLS لازم است؛ اگر روی روتر نباشد خودش دانلود و نصب می‌شود و بعد هر ری‌بوت خودکار برمی‌گردد.', coreInstall:'نصب / بررسی هسته', coreReady:'آماده است', coreMissing:'هنوز نصب نیست', coreDownloading:'در حال دانلود هسته…', nodeMissing:'برای این کانفیگ نود PassWall2 ساخته نشد؛ هسته لازم (Xray یا sing-box) روی روتر نیست یا پروتکل پشتیبانی نمی‌شود.', claudeHint:'اگر یوتیوب باز شد ولی Muse خطای 403 داد، آی‌پی خروجی این کانفیگ را خود Muse رد کرده؛ یک کانفیگ یا سرور دیگر انتخاب کن.' },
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
		updateAuto:'Automatic panel update', updateAutoDesc:'Checks GitHub every 6h in the background and downloads & installs a newer version by itself; the result shows here and in the live log.',
		updateFailed:'Update check failed; check the router internet.',
		pasteFail:'Browser blocks clipboard on this HTTP address; paste manually with Ctrl+V.',
		emptyAdd:'Enter a subscription or config link first.', imported:'configs imported', importFail:'Import failed',
		qrFail:'QR could not be read; paste the link text manually.', selftest:'Panel self-test', diag:'Diagnostic report for Ana', diagDesc:'One tap builds a full report (versions, router, network, errors, log); no passwords or subscription links inside. Copy and send it to Ana.', diagMaking:'Building report…', diagCopied:'Report copied; send it to Ana.', diagCopyFail:'Auto-copy failed; text selected, copy with Ctrl+C.', backendDead:'Panel backend is not responding on the router. Reboot the router once and reopen this page.', retry:'Retry', pasteHint:'Field focused; press Ctrl+V to paste, then Save.', core:'sing-box core (AnyTLS)', coreDesc:'Required for AnyTLS configs; if missing it downloads and installs itself and returns automatically after every reboot.', coreInstall:'Install / check core', coreReady:'Ready', coreMissing:'Not installed yet', coreDownloading:'Downloading core…', nodeMissing:'No PassWall2 node could be created; required core (Xray/sing-box) missing or protocol unsupported.', claudeHint:'If YouTube opens but Muse returns 403, Muse itself rejected this config exit IP; choose another config/server.' }
};

var CSS = `
.tp{--bg:#EDF2F8;--surface:rgba(255,255,255,.82);--surface2:#fff;--text:#0E1A2B;--muted:#5B718C;--accent:#2196F3;
--border:rgba(14,26,43,.09);--shadow:0 18px 42px rgba(23,74,158,.14),0 4px 14px rgba(14,26,43,.08),inset 0 1px 0 rgba(255,255,255,.9);
--btn-shadow:0 8px 20px rgba(33,150,243,.35),inset 0 1px 0 rgba(255,255,255,.45);
font-family:Vazirmatn,system-ui,-apple-system,sans-serif;color:var(--text);max-width:980px;margin:0 auto;padding:14px 14px 28px;box-sizing:border-box;
background:radial-gradient(720px 420px at 50% -60px,rgba(56,189,248,.22),transparent 65%),linear-gradient(180deg,#F6F8FB,var(--bg));border-radius:24px}
.tp.dark{--bg:#071633;--surface:rgba(22,52,104,.72);--surface2:#163468;--text:#E8EEF7;--muted:#8CA3BF;--border:rgba(255,255,255,.11);
--shadow:0 18px 42px rgba(0,0,0,.45),0 4px 14px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.14);
background:radial-gradient(720px 420px at 50% -60px,rgba(33,150,243,.28),transparent 65%),linear-gradient(180deg,#0A1F44,#071633)}
.tp *{box-sizing:border-box}
.tp .card{background:var(--surface);border:1px solid var(--border);border-radius:22px;box-shadow:var(--shadow);
padding:18px;margin:12px 0;backdrop-filter:blur(14px) saturate(1.5);-webkit-backdrop-filter:blur(14px) saturate(1.5)}
.tp .head{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.tp .brand{display:flex;align-items:center;gap:11px;flex:1 1 auto;min-width:0}
.tp .brand svg{flex:none;padding:7px 8px;border-radius:14px;background:linear-gradient(145deg,#0B2A5B,#071A3A);box-shadow:0 8px 18px rgba(11,42,91,.4),inset 0 1px 0 rgba(255,255,255,.35)}
.tp .word{font-weight:800;font-size:23px;letter-spacing:-.3px;white-space:nowrap;line-height:1.15}
.tp .word b{background:linear-gradient(90deg,#2196F3,#22D3EE);-webkit-background-clip:text;background-clip:text;color:transparent}
.tp .word .dot{color:#FF3344}
.tp .sub{font-size:11px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:var(--muted);white-space:nowrap}
.tp .ver{font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}
.tp .roundbtns{display:flex;gap:10px;align-items:center}
.tp .roundbtn{width:48px;height:48px;border-radius:50%;border:1px solid rgba(255,138,30,.45);cursor:pointer;color:#fff;
font-weight:800;font-size:14px;background:linear-gradient(145deg,#35B6E9,#2196F3 55%,#1565C0);
box-shadow:0 8px 18px rgba(33,150,243,.4),inset 0 2px 4px rgba(255,255,255,.55),inset 0 -3px 6px rgba(0,0,0,.18);transition:transform .15s}
.tp .roundbtn:active{transform:scale(.94)}
.tp .nav{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;background:var(--bg);border:1px solid var(--border);
border-radius:999px;padding:4px;box-shadow:inset 0 2px 6px rgba(14,26,43,.08)}
.tp.dark .nav{background:rgba(7,22,51,.65)}
.tp .nav button{border:0;background:transparent;color:var(--muted);border-radius:999px;padding:10px 4px;cursor:pointer;
font-weight:700;font-size:14px;font-family:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:.2s}
.tp .nav button.on{background:linear-gradient(145deg,#35B6E9,#2196F3 60%,#1E88E5);color:#fff;
box-shadow:0 6px 16px rgba(33,150,243,.45),inset 0 1px 0 rgba(255,255,255,.5)}
.tp .seg{display:inline-flex;background:var(--bg);border:1px solid var(--border);border-radius:999px;padding:3px;gap:2px;flex-wrap:wrap}
.tp.dark .seg{background:rgba(7,22,51,.65)}
.tp .seg button{border:0;background:transparent;color:var(--muted);border-radius:999px;padding:8px 16px;cursor:pointer;
font-weight:700;font-size:13.5px;font-family:inherit;white-space:nowrap;transition:.2s}
.tp .seg button.on{background:linear-gradient(145deg,#35B6E9,#2196F3 60%,#1E88E5);color:#fff;box-shadow:0 5px 14px rgba(33,150,243,.45),inset 0 1px 0 rgba(255,255,255,.5)}
.tp .hero{text-align:center;padding:26px 18px 22px}
.tp .discwrap{position:relative;width:196px;height:196px;margin:6px auto 4px}
.tp .disc{position:absolute;inset:23px;border-radius:50%;display:flex;align-items:center;justify-content:center;text-align:center;
font-weight:800;font-size:19px;color:#fff;cursor:pointer;user-select:none;
border:1.5px solid rgba(255,255,255,.55);
background:radial-gradient(circle at 34% 26%,rgba(255,255,255,.85),rgba(255,255,255,0) 42%),radial-gradient(circle at 50% 45%,#7FC4FF,#2F7FE0 58%,#174A9E);
box-shadow:0 24px 48px rgba(23,74,158,.5),0 6px 16px rgba(23,74,158,.35),inset 0 3px 8px rgba(255,255,255,.65),inset 0 -14px 26px rgba(10,31,68,.45);transition:transform .15s}
.tp .disc:active{transform:scale(.96)}
.tp .discwrap:before{content:'';position:absolute;inset:8px;border-radius:50%;border:3px solid #FF8A1E;opacity:.9;
box-shadow:0 0 22px rgba(255,138,30,.35)}
.tp .discwrap.disconnected:after{content:'';position:absolute;inset:0;border-radius:50%;
box-shadow:0 0 0 5px rgba(255,51,68,.28),0 0 34px rgba(255,51,68,.35)}
.tp .discwrap.connecting:after{content:'';position:absolute;inset:0;border-radius:50%;
border:5px solid rgba(245,158,11,.25);border-top-color:#F59E0B;animation:tspin 1.1s linear infinite;
box-shadow:0 0 30px rgba(245,158,11,.4)}
.tp .discwrap.connected:after{content:'';position:absolute;inset:0;border-radius:50%;
box-shadow:0 0 0 5px rgba(34,197,94,.35),0 0 40px rgba(34,197,94,.5);animation:tpulse 2.6s ease-in-out infinite}
@keyframes tspin{to{transform:rotate(360deg)}}
@keyframes tpulse{50%{box-shadow:0 0 0 9px rgba(34,197,94,.18),0 0 54px rgba(34,197,94,.65)}}
.tp .state{font-size:26px;font-weight:800;margin-top:10px}
.tp .state.connected{color:#16A34A}.tp.dark .state.connected{color:#22C55E}
.tp .state.connecting{color:#D97706}.tp.dark .state.connecting{color:#F59E0B}
.tp .exitip{display:inline-block;margin-top:8px;padding:5px 14px;border-radius:10px;font-variant-numeric:tabular-nums;
direction:ltr;font-weight:700;color:var(--accent);background:rgba(33,150,243,.12);border:1px solid rgba(33,150,243,.35)}
.tp .modes{margin-top:18px}
.tp .modes h4{margin:0 0 10px;font-size:14px;color:var(--muted)}
.tp .toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}
.tp .toolbar .spacer{flex:1}
.tp .cfg{display:flex;align-items:center;gap:12px;padding:13px 15px;border:1px solid var(--border);border-radius:18px;
margin:9px 0;background:var(--surface2);box-shadow:0 8px 22px rgba(23,74,158,.10),inset 0 1px 0 rgba(255,255,255,.7)}
.tp.dark .cfg{box-shadow:0 8px 22px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,255,255,.1)}
.tp .cfg.sel{border-color:rgba(33,150,243,.65);box-shadow:0 0 0 2px rgba(33,150,243,.3),0 10px 24px rgba(33,150,243,.22)}
.tp .flag{width:42px;height:42px;flex:none;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:21px;
background:linear-gradient(145deg,rgba(56,189,248,.25),rgba(33,150,243,.12));border:1px solid rgba(33,150,243,.3)}
.tp .cfg .meta{flex:1;min-width:0}
.tp .cfg .meta b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tp .cfg .meta .muted{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;direction:ltr;text-align:start}
.tp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:12px}
.tp .grid .cfg{flex-direction:column;text-align:center;margin:0;align-items:center}
.tp .grid .cfg .meta{width:100%}
.tp .grid .cfg .acts{justify-content:center}
.tp .acts{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
.tp .ping{font-variant-numeric:tabular-nums;font-weight:800;color:var(--accent);white-space:nowrap;direction:ltr}
.tp .proto{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.4px;
color:#fff;background:linear-gradient(145deg,#8D7CFF,#6D5DF0);direction:ltr}
.tp button.act{background:linear-gradient(145deg,#35B6E9,#2196F3 60%,#1E88E5);color:#fff;border:0;border-radius:14px;
padding:10px 18px;font-weight:800;font-size:13.5px;cursor:pointer;font-family:inherit;box-shadow:var(--btn-shadow);white-space:nowrap;transition:transform .15s}
.tp button.act:active{transform:scale(.96)}
.tp button.act:disabled{opacity:.55;cursor:wait}
.tp button.ghost{background:var(--surface2);color:var(--text);border:1px solid var(--border);border-radius:14px;
padding:9px 15px;cursor:pointer;font-weight:700;font-size:13.5px;font-family:inherit;white-space:nowrap;
box-shadow:0 4px 12px rgba(23,74,158,.10),inset 0 1px 0 rgba(255,255,255,.7);transition:transform .15s}
.tp button.ghost:active{transform:scale(.96)}
.tp input[type=text],.tp input[type=search],.tp textarea{width:100%;padding:11px 14px;border-radius:14px;
border:1px solid var(--border);background:var(--surface2);color:var(--text);font-family:inherit;font-size:14px;outline:none}
.tp input:focus,.tp textarea:focus{border-color:rgba(33,150,243,.7);box-shadow:0 0 0 3px rgba(33,150,243,.2)}
.tp .row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 2px;border-bottom:1px solid var(--border)}
.tp .row:last-child{border-bottom:0}
.tp .row .grow{flex:1;min-width:0}
.tp .muted{color:var(--muted);font-size:13px;line-height:1.7}
.tp .switch{width:54px;height:31px;border-radius:999px;background:rgba(128,140,160,.4);position:relative;cursor:pointer;flex:none;
box-shadow:inset 0 2px 5px rgba(0,0,0,.22);transition:.25s}
.tp .switch:after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:25px;height:25px;border-radius:50%;
background:linear-gradient(145deg,#fff,#D9E4F2);transition:.25s;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.tp .switch.on{background:linear-gradient(145deg,#2BD968,#16A34A)}
.tp .switch.on:after{transform:translateX(23px)}
[dir=rtl] .tp .switch.on:after{transform:translateX(-23px)}
.tp pre{white-space:pre-wrap;word-break:break-word;direction:ltr;text-align:left;font-size:12px;max-height:300px;overflow:auto;
background:rgba(7,22,51,.06);border:1px solid var(--border);border-radius:14px;padding:12px}
.tp.dark pre{background:rgba(0,0,0,.3)}
.tp .warn{background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.55);border-radius:16px;padding:13px 16px;margin:12px 0;font-weight:600}
@media (max-width:640px){
 .tp{padding:10px 8px 22px;border-radius:18px}
 .tp .card{padding:14px;border-radius:18px}
 .tp .word{font-size:19px}.tp .sub{display:none}
 .tp .roundbtn{width:44px;height:44px}
 .tp .nav button{font-size:12.5px;padding:9px 2px}
 .tp .discwrap{width:176px;height:176px}
 .tp .cfg{flex-wrap:wrap}
 .tp .row{flex-wrap:wrap}
 .tp .seg button{padding:7px 11px}
 .tp .ver{display:none}
 .tp .modes .seg{display:grid;grid-template-columns:1fr 1fr;width:100%}
 .tp .head{gap:9px}
}
@media (prefers-reduced-motion:reduce){.tp *{animation:none!important;transition:none!important}}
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

		function t() { return I18N[lang]; }
		function seg(options, current, fn) {
			return E('span', { 'class': 'seg' }, options.map(function(o) {
				return E('button', { 'class': o[0] === current ? 'on' : '', click: function() { fn(o[0]); } }, [o[1]]);
			}));
		}
		function sw(on, fn) { return E('span', { 'class': 'switch' + (on ? ' on' : ''), click: function() { fn(!on); } }); }
		function setSetting(key, value) { return call('settings', { key: key, value: String(value) }); }

		function draw() {
			body.innerHTML = '';
			body.setAttribute('dir', t().dir);
			var logo = E('span', { 'class': 'brand' });
			logo.innerHTML = '<svg width="44" height="34" viewBox="0 0 64 48" aria-hidden="true"><defs>'
				+ '<linearGradient id="tpk1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9BE7FB"/><stop offset="1" stop-color="#35B6E9"/></linearGradient>'
				+ '<linearGradient id="tpk2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9EFFF"/></linearGradient></defs>'
				+ '<path d="M4 44 L20 16 L32 34 L40 44 Z" fill="url(#tpk1)"/>'
				+ '<path d="M26 44 L44 6 L60 44 Z" fill="url(#tpk2)"/></svg>'
				+ '<span><span class="word">T<span class="dot">i</span>psTop<b>Network</b></span>'
				+ '<div class="sub">TipPro Router</div></span>';
			var head = E('div', { 'class': 'card head' }, [
				logo,
				E('span', { 'class': 'ver' }, ['v' + TP_FRONTEND + (status.version && status.version !== TP_FRONTEND ? ' / backend v' + status.version + ' ⚠' : '')]),
				E('span', { 'class': 'roundbtns' }, [
					E('button', { 'class': 'roundbtn', title: t().lang, click: function(){ lang = lang === 'fa' ? 'en' : 'fa'; localStorage.setItem('tippro-lang',lang); setSetting('language',lang); draw(); } }, [lang === 'fa' ? 'EN' : 'فا']),
					E('button', { 'class': 'roundbtn', title: t().theme, click: function(){ theme = theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('tippro-theme',theme); root.className='tp'+(theme==='dark'?' dark':''); setSetting('theme',theme); draw(); } }, [theme === 'dark' ? '☀' : '☾'])
				])
			]);
			body.appendChild(head);
			if (!status.passwall2) body.appendChild(E('div', { 'class': 'warn' }, [t().passwallMissing]));
			else if (!status.xray) body.appendChild(E('div', { 'class': 'warn' }, [t().xrayMissing]));

			body.appendChild(E('div', { 'class': 'card', style: 'padding:10px' }, [
				E('div', { 'class': 'nav' }, [['connect',t().connect],['configs',t().configs],['devices',t().devices],['settings',t().settings],['log',t().log]].map(function(o){
					return E('button', { 'class': o[0] === tab ? 'on' : '', click: function(){ tab=o[0]; draw(); } }, [o[1]]);
				}))
			]));

			if (tab === 'connect') {
				var st = status.state || 'disconnected';
				var disc = E('div', { 'class': 'discwrap ' + st }, [
					E('div', { 'class': 'disc', click: toggleConnect },
						[st === 'disconnected' ? t().connect : t().disconnect])
				]);
				body.appendChild(E('div', { 'class': 'card hero' }, [
					disc,
					E('div', { 'class': 'state ' + st }, [(st === 'connected' ? t().connected : st === 'connecting' ? t().connecting : t().disconnected)]),
					E('div', {}, [E('span', { 'class': 'exitip' }, [t().exitIp + ': ' + (status.exit_ip || '—')])]),
					(status.core_state && status.core_state.indexOf('downloading') === 0)
						? E('div', { 'class': 'warn' }, [t().coreDownloading]) : E('span'),
					E('div', { 'class': 'modes' }, [
						E('h4', {}, [t().auto]),
						seg([['fastest',t().fastest],['gaming',t().gaming],['balance',t().balance],['manual',t().manual]], mode,
							function(v){ mode=v; setSetting('mode',v); draw(); })
					])
				]));
			}
			if (tab === 'configs') body.appendChild(configsCard());
			if (tab === 'devices') { var dc = E('div', { 'class': 'card' }, ['…']); body.appendChild(dc); loadDevices(dc); }
			if (tab === 'settings') body.appendChild(settingsCard());
			if (tab === 'log') { var lc = E('div', { 'class': 'card' }, ['…']); body.appendChild(lc); loadLog(lc); }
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
			var wrap = E('div', { 'class': 'card' });
			var search = E('input', { type: 'search', placeholder: t().search });
			var list = E('div');
			function renderList() {
				list.innerHTML = '';
				var q = (search.value || '').toLowerCase();
				var items = configs.filter(function(c){ return !q || (c.name+' '+c.host+' '+c.proto+' '+(c.country_name||'')).toLowerCase().indexOf(q) >= 0; });
				var box = E('div', { 'class': viewMode === 'grid' ? 'grid' : '' });
				items.forEach(function(c) {
					box.appendChild(E('div', { 'class': 'cfg' + (status.selected === c.id ? ' sel' : '') }, [
						E('span', { 'class': 'flag' }, [c.country || '🌐']),
						E('span', { 'class': 'meta' }, [E('b', {}, [c.name || c.host]),
							E('div', { 'class': 'muted' }, [E('span', { 'class': 'proto' }, [(c.proto || '').toUpperCase()]), (c.country_name ? ' ' + c.country_name + ' ·' : '') + ' ' + c.host + ':' + c.port])]),
						E('span', { 'class': 'ping' }, [c.ping != null ? c.ping + ' ms' : '—']),
						E('span', { 'class': 'acts' }, [
							E('button', { 'class': 'ghost', click: function(){ call('ping',{id:c.id}).then(function(r){ c.ping=r.ping; renderList(); }); } }, ['Ping']),
							E('button', { 'class': 'ghost', click: function(){ call('config_delete',{id:c.id}).then(function(){ configs=configs.filter(function(x){return x.id!==c.id;}); renderList(); }); } }, ['✕']),
							E('button', { 'class': 'act', click: function(){ status.selected=c.id; mode='manual'; call('connect',{id:c.id,mode:'manual'}).then(function(r){ status.state='connecting'; if (r && r.core_downloading) status.core_state='downloading '+r.core_downloading; tab='connect'; draw(); poll(); }); } }, [t().connect])
						])
					]));
				});
				list.appendChild(box);
			}
			search.addEventListener('input', renderList);
			wrap.appendChild(E('div', { 'class': 'toolbar' }, [
				seg([['column',t().viewColumn],['grid',t().viewGrid]], viewMode, function(v){ viewMode=v; renderList(); }),
				E('button', { 'class': 'ghost', click: function(){ call('ping_all').then(function(r){ configs=r.configs||configs; renderList(); }); } }, [t().pingAll]),
				E('button', { 'class': 'ghost', click: function(){ configs.sort(function(a,b){ return (a.ping==null?1e9:a.ping)-(b.ping==null?1e9:b.ping); }); renderList(); } }, [t().sortPing]),
				E('span', { 'class': 'spacer' }),
				E('button', { 'class': 'act', click: addSheet }, ['+ ' + t().add])
			]));
			wrap.appendChild(search); wrap.appendChild(E('p',{class:'muted'},[t().claudeHint])); wrap.appendChild(list); renderList();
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
			var sub = E('input', { type: 'text', placeholder: t().subLink });
			var cfg = E('textarea', { placeholder: t().configLink + ' / ' + t().qr, rows: 3, style: 'width:100%' });
			var file = E('input', { type: 'file' });
			file.addEventListener('change', function() {
				var f = file.files[0]; if (!f) return;
				if (/^image\//.test(f.type)) {
					decodeQrImage(f).then(function(text) {
						if (text) { cfg.value = text; }
						else ui.addNotification(null, E('p', {}, [t().qrFail]));
					}).catch(function(){ ui.addNotification(null, E('p', {}, [t().qrFail])); });
				} else {
					f.text().then(function(txt){ cfg.value = txt.trim(); });
				}
			});
			cfg.addEventListener('paste', function(){ setTimeout(function(){ cfg.value = cfg.value.trim(); }, 0); });
			/* Inline status inside the sheet: notifications render behind
			   the modal, so a save used to look like no reaction at all. */
			var sheetMsg = E('p', { style: 'font-weight:700;min-height:1.4em' }, ['']);
			function say(m) { sheetMsg.textContent = m; }
			ui.showModal(t().addTitle, [
				E('p', {}, [t().subLink]), sub,
				E('p', {}, [t().manualEntry + ' / ' + t().qr]), cfg,
				E('p', {}, [t().file]), file,
				sheetMsg,
				E('div', { 'class': 'right' }, [
					E('button', { 'class': 'btn', click: ui.hideModal }, [t().close]),
					E('button', { 'class': 'btn', click: function(){
						cfg.focus(); cfg.select();
						if (navigator.clipboard && navigator.clipboard.readText) {
							navigator.clipboard.readText().then(function(x){ if (x) cfg.value = x; })
								.catch(function(){ ui.addNotification(null, E('p', {}, [t().pasteHint])); });
						} else if (!document.execCommand || !document.execCommand('paste')) {
							ui.addNotification(null, E('p', {}, [t().pasteHint]));
						}
					} }, [t().paste]),
					E('button', { 'class': 'btn cbi-button-action', click: function(ev) {
						var btn = ev && ev.currentTarget;
						var done = function(r) {
							if (btn) { btn.disabled = false; btn.textContent = t().save; }
							if (r && r.ok) {
								say('✅ ' + (r.imported || 0) + ' ' + t().imported + (r.unsupported ? ' · ' + r.unsupported : ''));
								call('configs').then(function(x){ configs=x.configs||[]; draw(); });
								setTimeout(ui.hideModal, 1200);
							} else {
								say('❌ ' + t().importFail + ': ' + ((r && (r.detail || r.error)) || '?'));
							}
						};
						var fail = function(e) {
							if (btn) { btn.disabled = false; btn.textContent = t().save; }
							say('❌ ' + t().importFail + ': ' + (e && e.message ? e.message : e));
						};
						if (!sub.value.trim() && !cfg.value.trim()) { say('⚠ ' + t().emptyAdd); return; }
						if (btn) { btn.disabled = true; btn.textContent = 'در حال وارد کردن…'; }
						say('⏳ در حال وارد کردن، صبر کن…');
						var pollImport = function(tries) {
							call('import_status', null, 15000).then(function(r) {
								if (r && r.state === 'importing' && tries < 90) { say('⏳ در حال وارد کردن کانفیگ‌ها… (' + (tries*2) + ' ثانیه)'); setTimeout(function(){ pollImport(tries+1); }, 2000); }
								else if (r && r.state === 'importing') fail(new Error('واردات بیش از ۳ دقیقه طول کشید؛ لاگ زنده و گزارش تشخیصی را بفرست'));
								else done(r);
							}, function(e) { if (tries < 90) setTimeout(function(){ pollImport(tries+1); }, 2000); else fail(e); });
						};
						var startImport = function(p) { p.then(function(r) { if (r && r.state === 'importing') pollImport(0); else done(r); }, fail); };
						if (sub.value.trim()) startImport(call('subscription_update', { url: sub.value.trim() }, 30000));
						else startImport(call('config_add', { link: cfg.value.trim() }, 30000));
					} }, [t().save])
				])
			]);
		}

		function loadDevices(box) {
			call('devices').then(function(r) {
				box.innerHTML = '';
				(r.devices || []).forEach(function(d) {
					box.appendChild(E('div', { 'class': 'row' }, [
						E('span', {}, [E('b', {}, [d.name || d.mac]), E('div', { 'class': 'muted' }, [d.ip + ' · ' + d.mac])]),
						seg([['tunnel',t().tunnel],['direct',t().direct]], d.route || 'tunnel', function(v){ call('device_action',{mac:d.mac,action:'route',value:v}); }),
						E('button', { 'class': 'ghost', click: function(){ call('device_action',{mac:d.mac,action:'disconnect',value:''}); } }, [t().kick]),
						E('button', { 'class': 'ghost', click: function(){ call('device_action',{mac:d.mac,action:d.blocked==='1'?'unblock':'block',value:''}).then(function(){ loadDevices(box); }); } },
							[d.blocked === '1' ? t().unblock : t().block])
					]));
					var lim = E('input', { type: 'text', placeholder: t().limit, style: 'max-width:180px' });
					box.appendChild(E('div', { 'class': 'row' }, [lim,
						E('button', { 'class': 'ghost', click: function(){ call('device_action',{mac:d.mac,action:'limit',value:lim.value}); } }, [t().limit])]));
				});
				if (!(r.devices || []).length) box.appendChild(E('p', { 'class': 'muted' }, ['—']));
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
				return E('div', { 'class': 'row' }, [E('span', {}, [E('b', {}, [title]), E('div', { 'class': 'muted' }, [desc || ''])]), control]);
			}
			return E('div', { 'class': 'card' }, [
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

		var logTimer = null;
		function loadLog(box) {
			if (logTimer) { clearTimeout(logTimer); logTimer = null; }
			call('log').then(function(r) {
				box.innerHTML = '';
				var pre = E('pre', {}, [(r.log || '').replace(/\\n/g, '\n')]);
				box.appendChild(E('div', { 'class': 'head' }, [
					E('button', { 'class': 'ghost', click: function(){
						if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pre.textContent).catch(function(){});
					} }, [t().copy]),
					E('button', { 'class': 'ghost', click: function(){
						var a = document.createElement('a');
						a.href = URL.createObjectURL(new Blob([pre.textContent], { type: 'text/plain' }));
						a.download = 'tippro-log.txt'; a.click(); URL.revokeObjectURL(a.href);
					} }, [t().save]),
					E('button', { 'class': 'ghost', click: function(){ pre.textContent=''; } }, [t().clear]),
					E('button', { 'class': 'ghost', click: function(){ loadLog(box); } }, [t().update])
				]));
				box.appendChild(pre);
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
			return root;
		}
		draw();
		return root;
	},
	handleSaveApply: null, handleSave: null, handleReset: null
});
