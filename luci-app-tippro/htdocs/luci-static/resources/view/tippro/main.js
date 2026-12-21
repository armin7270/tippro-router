'use strict';
'require view';
'require rpc';
'require ui';

/* TipPro Router panel — TipsTopNetwork. FA + light by default, FA/EN, light/dark. */
var TP_FRONTEND = '1.1.8-r1';
var callTippro = rpc.declare({ object: 'tippro', method: 'status', expect: {} });
var TP_ACTIONS = [];
function tpNote(what) {
	TP_ACTIONS.push(new Date().toISOString() + ' ' + what);
	if (TP_ACTIONS.length > 40) TP_ACTIONS.shift();
}
function call(method, params) {
	tpNote('call ' + method);
	var p = rpc.declare({ object: 'tippro', method: method, params: params ? Object.keys(params) : [], expect: {} })
		.apply(null, params ? Object.values(params) : []);
	/* A hung backend must never look like a dead click: fail loudly. */
	var timeout = new Promise(function(_, reject) {
		setTimeout(function(){ reject(new Error('timeout')); }, 45000);
	});
	return Promise.race([p, timeout]).then(function(r) {
		tpNote(method + ' -> ' + (r && r.ok === false ? 'ERROR ' + (r.error || '') : 'ok'));
		return r;
	}).catch(function(e) {
		tpNote(method + ' -> FAILED ' + (e && e.message ? e.message : e));
		var msg = (e && e.message === 'timeout')
			? 'بک‌اند پنل در ۴۵ ثانیه جواب نداد (' + method + ')؛ اینترنت روتر یا PassWall2 را چک کن.'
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
		qrFail:'QR خوانده نشد؛ متن لینک را دستی بچسبان.', selftest:'خودآزمایی پنل', diag:'گزارش تشخیصی برای آنا', diagDesc:'با یک لمس گزارش کامل (نسخه، روتر، شبکه، خطاها و لاگ) ساخته می‌شود؛ هیچ رمز و لینک اشتراکی داخلش نیست. کپی کن و برای آنا بفرست.', diagMaking:'در حال ساخت گزارش…', diagCopied:'گزارش کپی شد؛ برای آنا بفرست.', diagCopyFail:'کپی خودکار نشد؛ متن انتخاب شد، با Ctrl+C کپی کن.', backendDead:'بک‌اند پنل روی روتر پاسخ نمی‌دهد. روتر را یک بار ری‌بوت کن و دوباره این صفحه را باز کن؛ اگر باز هم همین بود از همین صفحه عکس بفرست.', retry:'تلاش دوباره', pasteHint:'کادر انتخاب شد؛ حالا Ctrl+V را بزن تا لینک بچسبد، بعد ذخیره را بزن.', nodeMissing:'برای این کانفیگ نود PassWall2 ساخته نشد؛ هسته لازم (Xray یا sing-box) روی روتر نیست یا پروتکل پشتیبانی نمی‌شود.' },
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
		qrFail:'QR could not be read; paste the link text manually.', selftest:'Panel self-test', diag:'Diagnostic report for Ana', diagDesc:'One tap builds a full report (versions, router, network, errors, log); no passwords or subscription links inside. Copy and send it to Ana.', diagMaking:'Building report…', diagCopied:'Report copied; send it to Ana.', diagCopyFail:'Auto-copy failed; text selected, copy with Ctrl+C.', backendDead:'Panel backend is not responding on the router. Reboot the router once and reopen this page.', retry:'Retry', pasteHint:'Field focused; press Ctrl+V to paste, then Save.', nodeMissing:'No PassWall2 node could be created; required core (Xray/sing-box) missing or protocol unsupported.' }
};

var CSS = `
.tp{--bg:#F6F8FB;--surface:#fff;--text:#0E1A2B;--muted:#5B718C;--accent:#2196F3;--border:rgba(14,26,43,.08);
--shadow:0 12px 32px rgba(14,26,43,.10),0 2px 8px rgba(14,26,43,.06);font-family:Vazirmatn,system-ui,sans-serif;color:var(--text)}
.tp.dark{--bg:#0A1F44;--surface:#163468;--text:#E8EEF7;--muted:#8CA3BF;--border:rgba(255,255,255,.10);
--shadow:0 12px 32px rgba(0,0,0,.35),0 2px 8px rgba(0,0,0,.25)}
.tp .card{background:var(--surface);border:1px solid var(--border);border-radius:20px;box-shadow:var(--shadow);
padding:16px;margin:12px 0;backdrop-filter:blur(12px) saturate(1.4)}
.tp .head{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.tp .word{font-weight:800;font-size:22px}.tp .word b{color:var(--accent)}
.tp .seg{display:inline-flex;background:var(--bg);border:1px solid var(--border);border-radius:999px;padding:3px;gap:2px}
.tp .seg button{border:0;background:transparent;color:var(--muted);border-radius:999px;padding:6px 14px;cursor:pointer;font-weight:600}
.tp .seg button.on{background:var(--accent);color:#fff;box-shadow:0 4px 14px rgba(33,150,243,.4)}
.tp .disc{width:150px;height:150px;border-radius:50%;margin:18px auto;display:flex;align-items:center;justify-content:center;
font-weight:800;font-size:18px;color:#fff;cursor:pointer;border:1px solid rgba(255,255,255,.5);
background:radial-gradient(circle at 35% 30%,#7FC4FF,#2F7FE0 55%,#174A9E);box-shadow:0 18px 40px rgba(23,74,158,.45),inset 0 2px 6px rgba(255,255,255,.6)}
.tp .disc.disconnected{box-shadow:0 0 0 6px rgba(255,51,68,.25),0 18px 40px rgba(23,74,158,.45)}
.tp .disc.connecting{box-shadow:0 0 0 6px rgba(245,158,11,.45),0 18px 40px rgba(23,74,158,.45);animation:tpulse 1.2s infinite}
.tp .disc.connected{box-shadow:0 0 0 6px rgba(34,197,94,.35),0 18px 40px rgba(23,74,158,.45);animation:tpulse 2.6s infinite}
@keyframes tpulse{50%{transform:scale(1.03)}}
.tp .cfg{display:flex;align-items:center;gap:10px;padding:12px;border:1px solid var(--border);border-radius:16px;margin:8px 0;background:var(--surface);box-shadow:var(--shadow)}
.tp .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.tp .grid .cfg{flex-direction:column;text-align:center}
.tp .ping{font-variant-numeric:tabular-nums;font-weight:700;color:var(--accent)}
.tp button.act{background:var(--accent);color:#fff;border:0;border-radius:14px;padding:9px 18px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(33,150,243,.35)}
.tp button.ghost{background:transparent;color:var(--text);border:1px solid var(--border);border-radius:14px;padding:8px 14px;cursor:pointer}
.tp input[type=text],.tp input[type=search]{width:100%;padding:10px;border-radius:12px;border:1px solid var(--border);background:var(--bg);color:var(--text)}
.tp .row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)}
.tp .muted{color:var(--muted);font-size:13px}
.tp .switch{width:52px;height:30px;border-radius:999px;background:rgba(128,128,128,.35);position:relative;cursor:pointer;flex:none}
.tp .switch:after{content:'';position:absolute;top:3px;inset-inline-start:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:.2s;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.tp .switch.on{background:#22C55E}.tp .switch.on:after{transform:translateX(22px)}
[dir=rtl] .tp .switch.on:after{transform:translateX(-22px)}
.tp pre{white-space:pre-wrap;direction:ltr;text-align:left;font-size:12px;max-height:260px;overflow:auto}
.tp .warn{background:rgba(245,158,11,.15);border:1px solid rgba(245,158,11,.5);border-radius:14px;padding:12px;margin:10px 0}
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
			var head = E('div', { 'class': 'card head' }, [
				E('span', { 'class': 'word' }, ['TipsTop', E('b', {}, ['Network']), ' · TipPro']),
				E('span', { 'class': 'muted' }, ['v' + TP_FRONTEND + (status.version && status.version !== TP_FRONTEND ? ' / بک‌اند v' + status.version + ' ⚠' : '')]),
				seg([['fa','فارسی'],['en','English']], lang, function(v){ lang=v; localStorage.setItem('tippro-lang',v); setSetting('language',v); draw(); }),
				seg([['light',t().light],['dark',t().dark]], theme, function(v){ theme=v; localStorage.setItem('tippro-theme',v); root.className='tp'+(v==='dark'?' dark':''); setSetting('theme',v); draw(); })
			]);
			body.appendChild(head);
			if (!status.passwall2) body.appendChild(E('div', { 'class': 'warn' }, [t().passwallMissing]));
			else if (!status.xray) body.appendChild(E('div', { 'class': 'warn' }, [t().xrayMissing]));

			body.appendChild(E('div', { 'class': 'card' }, [
				seg([['connect',t().connect],['configs',t().configs],['devices',t().devices],['settings',t().settings],['log',t().log]],
					tab, function(v){ tab=v; draw(); })
			]));

			if (tab === 'connect') {
				var disc = E('div', { 'class': 'disc ' + (status.state || 'disconnected'), click: toggleConnect },
					[status.state === 'disconnected' || !status.state ? t().connect : t().disconnect]);
				body.appendChild(E('div', { 'class': 'card', style: 'text-align:center' }, [
					disc,
					E('div', {}, [(status.state === 'connected' ? t().connected : status.state === 'connecting' ? t().connecting : t().disconnected)]),
					E('div', { 'class': 'muted' }, [t().exitIp + ': ' + (status.exit_ip || '—')]),
					E('h4', {}, [t().auto]),
					seg([['fastest',t().fastest],['gaming',t().gaming],['balance',t().balance],['manual',t().manual]], mode,
						function(v){ mode=v; setSetting('mode',v); draw(); })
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
				if (r && r.ok) { status.state='connecting'; draw(); poll(); }
				else { ui.addNotification(null, E('p', {}, [r && r.error === 'passwall2_missing' ? t().passwallMissing : r && r.error === 'core_not_running' ? 'هسته PassWall2 روشن نشد (Core: NOT RUNNING)؛ گزارش تشخیصی را برای آنا بفرست.' : t().nodeMissing])); status.state='connecting'; draw(); poll(); }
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
				var items = configs.filter(function(c){ return !q || (c.name+' '+c.host+' '+c.proto).toLowerCase().indexOf(q) >= 0; });
				var box = E('div', { 'class': viewMode === 'grid' ? 'grid' : '' });
				items.forEach(function(c) {
					box.appendChild(E('div', { 'class': 'cfg' }, [
						E('span', {}, [c.country || '🌐']),
						E('span', { style: 'flex:1' }, [E('b', {}, [c.name || c.host]), E('div', { 'class': 'muted' }, [c.proto + ' · ' + c.host + ':' + c.port])]),
						E('span', { 'class': 'ping' }, [c.ping != null ? c.ping + ' ms' : '—']),
						E('button', { 'class': 'ghost', click: function(){ call('ping',{id:c.id}).then(function(r){ c.ping=r.ping; renderList(); }); } }, ['Ping']),
						E('button', { 'class': 'ghost', click: function(){ call('config_delete',{id:c.id}).then(function(){ configs=configs.filter(function(x){return x.id!==c.id;}); renderList(); }); } }, ['✕']),
						E('button', { 'class': 'act', click: function(){ status.selected=c.id; mode='manual'; call('connect',{id:c.id,mode:'manual'}).then(function(){ status.state='connecting'; tab='connect'; draw(); poll(); }); } }, [t().connect])
					]));
				});
				list.appendChild(box);
			}
			search.addEventListener('input', renderList);
			wrap.appendChild(E('div', { 'class': 'head' }, [
				seg([['column',t().viewColumn],['grid',t().viewGrid]], viewMode, function(v){ viewMode=v; renderList(); }),
				E('button', { 'class': 'ghost', click: function(){ call('ping_all').then(function(r){ configs=r.configs||configs; renderList(); }); } }, [t().pingAll]),
				E('button', { 'class': 'ghost', click: function(){ configs.sort(function(a,b){ return (a.ping==null?1e9:a.ping)-(b.ping==null?1e9:b.ping); }); renderList(); } }, [t().sortPing]),
				E('button', { 'class': 'act', click: addSheet }, ['+ ' + t().add])
			]));
			wrap.appendChild(search); wrap.appendChild(list); renderList();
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
						if (sub.value.trim()) call('subscription_update', { url: sub.value.trim() }).then(done, fail);
						else call('config_add', { link: cfg.value.trim() }).then(done, fail);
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
						if (r && r.installed) { status.version = r.current; status.update_available = 0; }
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
					E('span', {}, [E('b', {}, [t().selftest])]),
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
						call('diagnostic', { actions: TP_ACTIONS.join('\n'), frontend: TP_FRONTEND }).then(function(r) {
							if (btn) { btn.disabled = false; btn.textContent = t().diag; }
							report = (r && r.report) || '';
							area.value = report || 'گزارش خالی برگشت؛ یک بار دیگر بزن و اگر باز خالی بود از همین صفحه عکس بفرست.';
						}, function(e) {
							if (btn) { btn.disabled = false; btn.textContent = t().diag; }
							area.value = 'ساخت گزارش ناموفق بود: ' + (e && e.message ? e.message : e) + '\nاز همین صفحه عکس بگیر و برای آنا بفرست.';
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

		function loadLog(box) {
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
