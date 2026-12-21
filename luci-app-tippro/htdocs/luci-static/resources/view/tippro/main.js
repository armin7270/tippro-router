'use strict';
'require view';
'require rpc';
'require ui';

/* TipPro Router panel — exact Stitch design (Armin's export, approved
   preview stitch-exact-single.html). DOM/CSS/fonts are generated verbatim
   by build-stitch-assets.py into resources/tippro/{templates.js,stitch.css};
   this file only binds real backend data/actions to that design. */
var TP_FRONTEND = '1.2.3-r1';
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

var MSG = {
	fa: { passwallMissing:'PassWall2 روی این فریمور نصب نیست؛ اول طبق راهنما نصبش کن.',
		nodeMissing:'برای این کانفیگ نود PassWall2 ساخته نشد؛ هسته لازم (Xray یا sing-box) روی روتر نیست یا پروتکل پشتیبانی نمی‌شود.',
		coreNotRunning:'هسته PassWall2 روشن نشد (Core: NOT RUNNING)؛ گزارش تشخیصی را برای آنا بفرست.',
		backendDead:'بک‌اند پنل روی روتر پاسخ نمی‌دهد. روتر را یک بار ری‌بوت کن و دوباره این صفحه را باز کن؛ اگر باز هم همین بود از همین صفحه عکس بفرست.',
		retry:'تلاش دوباره', emptyAdd:'اول لینک اشتراک یا کانفیگ را وارد کن.',
		imported:'کانفیگ وارد شد', importFail:'واردات ناموفق بود', importing:'در حال وارد کردن، صبر کن…',
		qrFail:'QR خوانده نشد؛ متن لینک را دستی بچسبان.',
		pasteHint:'کادر انتخاب شد؛ حالا Ctrl+V را بزن تا لینک بچسبد، بعد ذخیره را بزن.',
		updateFailed:'بررسی آپدیت ناموفق بود؛ اینترنت روتر را چک کن.',
		newVersion:'نسخه تازه آماده است', installUpdate:'دانلود و نصب', installing:'در حال نصب…',
		upToDate:'پنل به‌روز است', checking:'در حال بررسی…',
		diag:'گزارش عیب‌یابی برای آنا', diagMaking:'در حال ساخت گزارش…',
		diagCopied:'گزارش کپی شد؛ برای آنا بفرست.', diagCopyFail:'کپی خودکار نشد؛ متن انتخاب شد، با Ctrl+C کپی کن.',
		copy:'کپی', save:'ذخیره', close:'بستن', del:'حذف', unblock:'رفع مسدود',
		leak:'تست نشتی', exitIp:'آی‌پی خروجی', coreInstall:'نصب / بررسی هسته',
		iranUpdate:'به‌روزرسانی فهرست ایران', updateAuto:'آپدیت خودکار پنل',
		updateAutoDesc:'در پس‌زمینه هر ساعت آخرین نسخه را از GitHub چک می‌کند و اگر تازه‌تر بود خودش دانلود و نصب می‌کند.',
		noServer:'سروری متصل نیست', manual:'انتخاب دستی', autoSel:'انتخاب‌شده توسط حالت خودکار',
		lastPing:'آخرین تست پینگ', devicesUnit:'دستگاه', serversUnit:'سرور',
		tunnelDirect:function(a,b){ return a + ' تونل • ' + b + ' مستقیم'; },
		iranOn:function(n){ return 'فعال • ' + n + ' دامنه'; }, iranOff:'غیرفعال',
		coreOk:'سالم و فعال', coreBad:'هسته آماده نیست' },
	en: { passwallMissing:'PassWall2 is not installed on this firmware; install it per the guide first.',
		nodeMissing:'No PassWall2 node could be created; required core (Xray/sing-box) missing or protocol unsupported.',
		coreNotRunning:'PassWall2 core did not start (Core: NOT RUNNING); send the diagnostic report to Ana.',
		backendDead:'Panel backend is not responding on the router. Reboot the router once and reopen this page.',
		retry:'Retry', emptyAdd:'Enter a subscription or config link first.',
		imported:'configs imported', importFail:'Import failed', importing:'Importing, please wait…',
		qrFail:'QR could not be read; paste the link text manually.',
		pasteHint:'Field focused; press Ctrl+V to paste, then Save.',
		updateFailed:'Update check failed; check the router internet.',
		newVersion:'New version available', installUpdate:'Download & install', installing:'Installing…',
		upToDate:'Panel is up to date', checking:'Checking…',
		diag:'Diagnostic report for Ana', diagMaking:'Building report…',
		diagCopied:'Report copied; send it to Ana.', diagCopyFail:'Auto-copy failed; text selected, copy with Ctrl+C.',
		copy:'Copy', save:'Save', close:'Close', del:'Delete', unblock:'Unblock',
		leak:'Leak test', exitIp:'Exit IP', coreInstall:'Install / check core',
		iranUpdate:'Update Iran list', updateAuto:'Automatic panel update',
		updateAutoDesc:'Checks GitHub every hour in the background and installs a newer version by itself.',
		noServer:'No server connected', manual:'Manual selection', autoSel:'Selected by Auto mode',
		lastPing:'Last ping test', devicesUnit:'devices', serversUnit:'servers',
		tunnelDirect:function(a,b){ return a + ' tunnel • ' + b + ' direct'; },
		iranOn:function(n){ return 'Active • ' + n + ' domains'; }, iranOff:'Off',
		coreOk:'Healthy & active', coreBad:'Core not ready' }
};

/* Load the exact-design assets (templates + CSS/fonts) once. */
var assetsReady = null;
function loadAssets() {
	if (window.TP_TEMPLATES) return Promise.resolve();
	if (!assetsReady) assetsReady = new Promise(function(resolve, reject) {
		var link = document.createElement('link');
		link.rel = 'stylesheet';
		link.href = '/luci-static/resources/tippro/stitch.css?v=' + TP_FRONTEND;
		document.head.appendChild(link);
		var sc = document.createElement('script');
		sc.src = '/luci-static/resources/tippro/templates.js?v=' + TP_FRONTEND;
		sc.onload = resolve; sc.onerror = reject;
		document.head.appendChild(sc);
	});
	return assetsReady;
}

return view.extend({
	load: function() {
		return loadAssets().then(function() {
			return Promise.all([callTippro(), call('configs'), call('devices').catch(function(){ return { devices: [] }; })]);
		}).catch(function() { return [{ backend_dead: true }, { configs: [] }, { devices: [] }]; });
	},
	render: function(data) {
		var status = data[0] || {}, configs = (data[1] && data[1].configs) || [];
		var devices = (data[2] && data[2].devices) || [];
		var lang = localStorage.getItem('tippro-lang') || status.language || 'fa';
		var theme = localStorage.getItem('tippro-theme') || status.theme || 'light';
		var mode = status.mode || 'fastest', viewMode = 'grid', tab = 'dashboard';
		var logFilter = 'ALL', logTimer = null, lastWan = null, speed = { down: null, up: null };
		if (status.version && status.version !== TP_FRONTEND && typeof sessionStorage !== 'undefined' && typeof location !== 'undefined' && !sessionStorage.getItem('tippro-reloaded-' + status.version)) {
			sessionStorage.setItem('tippro-reloaded-' + status.version, '1');
			location.replace(location.pathname + '?tpv=' + encodeURIComponent(status.version) + '&t=' + Date.now());
		}
		var root = document.createElement('div');
		root.id = 'tippro-root';

		/* True fullscreen: Kwrt's LuCI wrapper creates a containing block
		   that shifted/clipped a fixed root under its sidebar (1.2.1).
		   Move root to <body>, return a placeholder, self-remove on
		   SPA navigation. */
		function mount() {
			if (!document.body) return root;
			var old = document.getElementById('tippro-root');
			if (old && old !== root && old.parentNode) old.parentNode.removeChild(old);
			var de = document.documentElement, prevHtml = de.style.overflow, prevBody = document.body.style.overflow;
			de.style.overflow = 'hidden'; document.body.style.overflow = 'hidden';
			document.body.appendChild(root);
			var ph = document.createElement('div');
			var iv = setInterval(function() {
				if (!document.contains(ph)) {
					clearInterval(iv);
					if (logTimer) clearTimeout(logTimer);
					if (root.parentNode) root.parentNode.removeChild(root);
					de.style.overflow = prevHtml; document.body.style.overflow = prevBody;
				}
			}, 500);
			return ph;
		}

		function t() { return MSG[lang]; }
		function setSetting(key, value) { return call('settings', { key: key, value: String(value) }); }
		function faNum(n) { return lang === 'fa' ? String(n).replace(/[0-9]/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'[d]; }) : String(n); }
		function esc(s) { return String(s == null ? '' : s); }

		/* Replace a sample-data text node (exact FA text from the export)
		   with a real value; returns the element for further styling. */
		function setText(scope, sample, value) {
			var els = scope.querySelectorAll('*');
			for (var i = 0; i < els.length; i++) {
				var el = els[i];
				if (el.children.length === 0 && el.textContent.trim() === sample) {
					el.textContent = value;
					el.removeAttribute('data-fa'); el.removeAttribute('data-en');
					return el;
				}
			}
			return null;
		}
		function replaceSub(scope, sample, value) {
			var w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT), n;
			while ((n = w.nextNode())) if (n.nodeValue.indexOf(sample) >= 0) n.nodeValue = n.nodeValue.replace(sample, value);
		}
		function translate(scope) {
			scope.querySelectorAll('[data-fa][data-en]').forEach(function(el) {
				el.textContent = el.getAttribute('data-' + lang);
			});
			scope.querySelectorAll('[data-fa-ph][data-en-ph]').forEach(function(el) {
				el.placeholder = el.getAttribute('data-' + lang + '-ph');
			});
		}
		function currentConfig() {
			for (var i = 0; i < configs.length; i++) if (configs[i].id === status.selected) return configs[i];
			return null;
		}
		function countryCode(c) {
			var flag = (c && c.country) || '';
			var pts = Array.from(flag).map(function(ch){ return ch.codePointAt(0); })
				.filter(function(p){ return p >= 0x1F1E6 && p <= 0x1F1FF; });
			if (pts.length >= 2) return pts.slice(0, 2).map(function(p){ return String.fromCharCode(65 + p - 0x1F1E6); }).join('');
			return ((c && c.country_name) || '🌐').slice(0, 2).toUpperCase();
		}

		function bindCommon(page) {
			/* Sidebar / bottom-nav / stat-card links -> SPA tabs. */
			var map = { 'Dashboard': 'dashboard', 'Configs': 'configs', 'Devices': 'devices',
				'LiveLog': 'live_log', 'Settings': 'settings', 'AddSheet': 'add_config_sheet' };
			page.querySelectorAll('a[href]').forEach(function(a) {
				var m = /\/([A-Za-z]+)(?:Dark)?\.html/.exec(a.getAttribute('href') || '');
				if (m && map[m[1]]) a.addEventListener('click', function(ev) { ev.preventDefault(); tab = map[m[1]]; draw(); });
			});
			var lt = page.querySelector('#lang-toggle') || Array.from(page.querySelectorAll('button')).filter(function(b){ return b.textContent.indexOf('FA / EN') >= 0; })[0];
			if (lt) lt.addEventListener('click', function() {
				lang = lang === 'fa' ? 'en' : 'fa';
				localStorage.setItem('tippro-lang', lang); setSetting('language', lang); draw();
			});
			var tt = page.querySelector('#theme-toggle') || Array.from(page.querySelectorAll('button')).filter(function(b){ return b.querySelector('#theme-icon'); })[0];
			if (tt) tt.addEventListener('click', function() {
				theme = theme === 'dark' ? 'light' : 'dark';
				localStorage.setItem('tippro-theme', theme); setSetting('theme', theme); draw();
			});
			var icon = page.querySelector('#theme-icon');
			if (icon) icon.textContent = theme === 'dark' ? 'light_mode' : 'dark_mode';
			replaceSub(page, 'نسخه ۴.۲', (lang === 'fa' ? 'نسخه ' : 'v') + (status.version || TP_FRONTEND));
			replaceSub(page, 'v4.2', 'v' + (status.version || TP_FRONTEND));
			replaceSub(page, '192.168.1.1', status.gateway || '10.0.0.1');
			if (!status.passwall2 || !status.xray) {
				var warn = document.createElement('div');
				warn.className = 'glass-card rounded-xl p-4 m-4 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-lg';
				warn.textContent = !status.passwall2 ? t().passwallMissing : t().nodeMissing;
				var main = page.querySelector('main') || page;
				main.insertBefore(warn, main.firstChild);
			}
		}

		function draw() {
			if (logTimer) { clearTimeout(logTimer); logTimer = null; }
			root.className = theme === 'dark' ? 'dark' : '';
			root.setAttribute('lang', lang);
			root.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
			var tpl = window.TP_TEMPLATES[tab];
			root.innerHTML = '';
			var page = document.createElement('div');
			page.className = 'tp-page ' + tpl.cls + (tab === 'add_config_sheet' ? ' tp-add' : '');
			page.innerHTML = tpl.html;
			root.appendChild(page);
			if (tab === 'dashboard') bindDashboard(page);
			else if (tab === 'configs') bindConfigs(page);
			else if (tab === 'add_config_sheet') bindAdd(page);
			else if (tab === 'devices') bindDevices(page);
			else if (tab === 'live_log') bindLog(page);
			else if (tab === 'settings') bindSettings(page);
			translate(page);
			bindCommon(page);
			root.scrollTop = 0;
		}

		/* ---------- dashboard ---------- */
		function bindDashboard(page) {
			var st = status.state || 'disconnected';
			var cur = currentConfig();
			/* disc state: exact classes from the export's own script */
			var halo = page.querySelector('#disc-halo'), amber = page.querySelector('#disc-amber-ring');
			var power = page.querySelector('#disc-power-icon'), mainLbl = page.querySelector('#disc-main-label');
			var subLbl = page.querySelector('#disc-sub-label'), badge = page.querySelector('#status-badge');
			var dot = page.querySelector('#status-dot'), pill = page.querySelector('#status-pill-text');
			halo.className = 'absolute inset-0 rounded-full blur-xl pointer-events-none';
			amber.hidden = true;
			var pillBase = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ';
			if (st === 'connected') {
				halo.classList.add('halo-connected', 'bg-disc-green/25');
				power.className = 'material-symbols-outlined text-[44px] 2xl:text-[52px] text-disc-green transition-colors duration-state-change';
				mainLbl.textContent = lang === 'fa' ? 'متصل' : 'Connected';
				var secs = status.conn_since ? Math.max(0, Math.floor(Date.now() / 1000) - status.conn_since) : 0;
				subLbl.textContent = [secs / 3600, secs / 60 % 60, secs % 60].map(function(x){ return ('0' + Math.floor(x)).slice(-2); }).join(':');
				badge.className = pillBase + 'bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container';
				dot.className = 'w-2 h-2 rounded-full bg-disc-green';
				pill.textContent = lang === 'fa' ? 'متصل و ایمن' : 'Connected';
			} else if (st === 'connecting') {
				halo.classList.add('bg-disc-amber/20'); amber.hidden = false;
				power.className = 'material-symbols-outlined text-[44px] 2xl:text-[52px] text-disc-amber transition-colors duration-state-change';
				mainLbl.textContent = lang === 'fa' ? 'در حال اتصال' : 'Connecting';
				subLbl.textContent = status.core_state && status.core_state.indexOf('downloading') === 0 ? 'sing-box…' : 'TLS Handshake...';
				badge.className = pillBase + 'bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container';
				dot.className = 'w-2 h-2 rounded-full bg-disc-amber';
				pill.textContent = lang === 'fa' ? 'در حال برقراری...' : 'Establishing...';
			} else {
				halo.classList.add('bg-disc-red/20');
				power.className = 'material-symbols-outlined text-[44px] 2xl:text-[52px] text-disc-red transition-colors duration-state-change';
				mainLbl.textContent = lang === 'fa' ? 'قطع شده' : 'Disconnected';
				subLbl.textContent = lang === 'fa' ? 'آماده اتصال' : 'Tap to connect';
				badge.className = pillBase + 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container';
				dot.className = 'w-2 h-2 rounded-full bg-disc-red';
				pill.textContent = lang === 'fa' ? 'قطع شده' : 'Disconnected';
			}
			[mainLbl, subLbl, pill].forEach(function(el){ el.removeAttribute('data-fa'); el.removeAttribute('data-en'); });
			page.querySelector('#connect-disc-btn').addEventListener('click', toggleConnect);
			/* mode buttons */
			var modeMap = { 'auto-fastest': 'fastest', 'auto-gaming': 'gaming', 'balance': 'balance', 'manual': 'manual' };
			var onCls = 'mode-btn glossy-btn flex items-center gap-2.5 p-3.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-start transition-transform duration-state-change active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var offCls = 'mode-btn glossy-surface flex items-center gap-2.5 p-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-start transition-transform duration-state-change active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			page.querySelectorAll('.mode-btn').forEach(function(b) {
				b.className = modeMap[b.dataset.mode] === mode ? onCls : offCls;
				b.addEventListener('click', function() {
					mode = modeMap[b.dataset.mode]; setSetting('mode', mode); draw();
				});
			});
			/* current server card: real data replaces sample data */
			if ((st === 'connected' || st === 'connecting') && cur) {
				setText(page, 'DE', countryCode(cur));
				setText(page, 'آلمان — فرانکفورت (DE-04)', cur.name || cur.host);
				setText(page, 'VLESS Reality', (cur.proto || '').toUpperCase());
				setText(page, 'de04.tipstopnetwork.net:443', cur.host + ':' + cur.port);
				setText(page, '42 ms', cur.ping != null ? cur.ping + ' ms' : '—');
				setText(page, 'انتخاب‌شده توسط حالت خودکار', mode === 'manual' ? t().manual : t().autoSel);
			} else {
				setText(page, 'DE', '—');
				setText(page, 'آلمان — فرانکفورت (DE-04)', t().noServer);
				setText(page, 'VLESS Reality', '—');
				setText(page, 'de04.tipstopnetwork.net:443', '—');
				setText(page, '42 ms', '—');
				setText(page, 'انتخاب‌شده توسط حالت خودکار', mode === 'manual' ? t().manual : t().autoSel);
			}
			setText(page, '185.220.101.48', status.exit_ip || '—');
			setText(page, '84.6', speed.down == null ? '—' : speed.down.toFixed(1));
			setText(page, '31.2', speed.up == null ? '—' : speed.up.toFixed(1));
			var tun = devices.filter(function(d){ return d.route !== 'direct' && d.blocked !== '1'; }).length;
			var dir = devices.filter(function(d){ return d.route === 'direct' && d.blocked !== '1'; }).length;
			setText(page, '۶ دستگاه', faNum(devices.length) + ' ' + t().devicesUnit);
			setText(page, '۴ تونل • ۱ مستقیم', t().tunnelDirect(faNum(tun), faNum(dir)));
			setText(page, 'فعال (۳۸٪)', status.iran_direct !== '0' ? t().iranOn(faNum(status.iran_count || 0)) : t().iranOff);
			setText(page, '۱۲ سرور', faNum(configs.length) + ' ' + t().serversUnit);
			setText(page, 'آخرین تست: ۲ دقیقه پیش', t().lastPing);
			/* update banner (feature preserved; cloned card styling) */
			if (status.update_available) {
				var main = page.querySelector('main') || page;
				var banner = document.createElement('div');
				banner.className = 'glass-card rounded-xl p-4 m-4 flex items-center justify-between gap-3 flex-wrap bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-lg';
				var txt = document.createElement('span');
				txt.textContent = t().newVersion + ': ' + status.update_latest;
				var btn = document.createElement('button');
				btn.className = 'glossy-btn px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm';
				btn.textContent = t().installUpdate;
				btn.addEventListener('click', function() { installUpdate(btn); });
				banner.appendChild(txt); banner.appendChild(btn);
				main.insertBefore(banner, main.firstChild);
			}
		}
		function installUpdate(btn) {
			btn.textContent = t().installing; btn.disabled = true;
			call('update_install').then(function(r) {
				if (r && r.installed) setTimeout(function(){ location.replace(location.pathname + '?tpv=' + encodeURIComponent(r.current) + '&t=' + Date.now()); }, 600);
				else { ui.addNotification(null, E('p', {}, [t().updateFailed])); draw(); }
			}).catch(draw);
		}
		function toggleConnect() {
			if (status.state === 'connected' || status.state === 'connecting')
				call('disconnect').then(function(){ status.state = 'disconnected'; draw(); });
			else call('connect', { id: status.selected || '', mode: mode }).then(function(r) {
				if (r && r.ok) { status.state = r.state || 'connecting'; draw(); if (status.state === 'connecting') poll(); }
				else {
					ui.addNotification(null, E('p', {}, [r && r.error === 'passwall2_missing' ? t().passwallMissing
						: r && r.error === 'core_not_running' ? t().coreNotRunning : t().nodeMissing]));
					status.state = (r && r.state) || 'disconnected'; draw();
					if (status.state === 'connecting') poll();
				}
			});
		}
		function poll() {
			setTimeout(function() {
				callTippro().then(function(s) {
					updateSpeed(s); status = s; draw();
					if (s.state === 'connecting') poll();
				});
			}, 4000);
		}
		function updateSpeed(s) {
			var now = Date.now();
			if (lastWan && s.wan_rx != null && now > lastWan.at) {
				var dt = (now - lastWan.at) / 1000;
				speed.down = Math.max(0, (s.wan_rx - lastWan.rx) * 8 / dt / 1e6);
				speed.up = Math.max(0, (s.wan_tx - lastWan.tx) * 8 / dt / 1e6);
			}
			lastWan = { rx: s.wan_rx || 0, tx: s.wan_tx || 0, at: now };
		}
		updateSpeed(status);
		setInterval(function() {
			if (tab !== 'dashboard' || !document.contains(root)) return;
			callTippro().then(function(s){ updateSpeed(s); status = s; draw(); }).catch(function(){});
		}, 5000);

		/* ---------- configs ---------- */
		function bindConfigs(page) {
			var container = page.querySelector('#configs-container');
			var cards = Array.from(container.querySelectorAll('.config-card'));
			var connectedTpl = cards[0], normalTpl = cards[1] || cards[0];
			container.innerHTML = '';
			configs.forEach(function(c) {
				var sel = status.selected === c.id && (status.state === 'connected' || status.state === 'connecting');
				var card = (sel ? connectedTpl : normalTpl).cloneNode(true);
				card.dataset.ping = c.ping == null ? 99999 : c.ping;
				card.dataset.protocol = (c.proto || '').toLowerCase();
				card.dataset.country = ((c.country_name || '') + ' ' + (c.name || '')).toLowerCase();
				/* sample fields inside the cloned card */
				var codeEl = Array.from(card.querySelectorAll('*')).filter(function(e){ return e.children.length === 0 && /^[A-Z]{2}$/.test(e.textContent.trim()); })[0];
				if (codeEl) codeEl.textContent = countryCode(c);
				var nameEl = card.querySelector('h2,h3') || Array.from(card.querySelectorAll('*')).filter(function(e){ return e.children.length === 0 && /—/.test(e.textContent); })[0];
				if (nameEl) { nameEl.textContent = c.name || c.host; nameEl.removeAttribute('data-fa'); nameEl.removeAttribute('data-en'); }
				Array.from(card.querySelectorAll('*')).forEach(function(e) {
					if (e.children.length) return;
					var tx = e.textContent.trim();
					if (/^(VLESS|VMess|Trojan|Hysteria2|WireGuard)/.test(tx) && tx.length < 24) {
						e.textContent = (c.proto || '').toUpperCase();
						e.removeAttribute('data-fa'); e.removeAttribute('data-en');
					} else if (/\.tipstopnetwork\.net:/.test(tx)) e.textContent = c.host + ':' + c.port;
				});
				var badge = card.querySelector('.ping-badge');
				if (badge) badge.textContent = c.ping != null ? c.ping + ' ms' : '—';
				/* ping + connect + delete (delete cloned from ping button:
				   the export has no delete control, feature preserved) */
				var btns = Array.from(card.querySelectorAll('button'));
				var pingBtn = btns.filter(function(b){ return b.textContent.indexOf('network_ping') >= 0; })[0];
				if (pingBtn) pingBtn.addEventListener('click', function() {
					if (badge) badge.textContent = '...';
					call('ping', { id: c.id }).then(function(r) {
						c.ping = r.ping; card.dataset.ping = r.ping == null ? 99999 : r.ping;
						if (badge) badge.textContent = r.ping != null ? r.ping + ' ms' : '—';
					});
				});
				var connBtn = btns.filter(function(b){ return b !== pingBtn; })[0];
				if (connBtn && !sel) connBtn.addEventListener('click', function() {
					status.selected = c.id; mode = 'manual';
					call('connect', { id: c.id, mode: 'manual' }).then(function(r) {
						status.state = 'connecting';
						if (r && r.core_downloading) status.core_state = 'downloading ' + r.core_downloading;
						tab = 'dashboard'; draw(); poll();
					});
				});
				if (pingBtn) {
					var delBtn = pingBtn.cloneNode(true);
					delBtn.innerHTML = '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span><span>' + t().del + '</span>';
					delBtn.addEventListener('click', function() {
						call('config_delete', { id: c.id }).then(function() {
							configs = configs.filter(function(x){ return x.id !== c.id; }); draw();
						});
					});
					pingBtn.parentNode.insertBefore(delBtn, pingBtn.nextSibling);
				}
				container.appendChild(card);
			});
			var search = page.querySelector('#config-search'), sort = page.querySelector('#config-sort');
			function filter() {
				var q = (search.value || '').trim().toLowerCase();
				var list = Array.from(container.querySelectorAll('.config-card'));
				list.forEach(function(card) {
					card.hidden = !!q && card.textContent.toLowerCase().indexOf(q) < 0 && card.dataset.country.indexOf(q) < 0;
				});
				list.sort(function(a, b) {
					if (sort.value === 'ping') return Number(a.dataset.ping) - Number(b.dataset.ping);
					if (sort.value === 'protocol') return a.dataset.protocol.localeCompare(b.dataset.protocol);
					return a.dataset.country.localeCompare(b.dataset.country);
				});
				list.forEach(function(card){ container.appendChild(card); });
			}
			search.addEventListener('input', filter);
			sort.addEventListener('change', filter);
			var gridBtn = page.querySelector('#view-grid-btn'), listBtn = page.querySelector('#view-list-btn');
			var activeCls = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-label-sm glossy-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var idleCls = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			function setView(v) {
				viewMode = v;
				container.className = v === 'list' ? 'grid grid-cols-1 gap-3 items-stretch'
					: 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 2xl:gap-6 items-stretch';
				gridBtn.className = v === 'grid' ? activeCls : idleCls;
				listBtn.className = v === 'list' ? activeCls : idleCls;
			}
			gridBtn.addEventListener('click', function(){ setView('grid'); });
			listBtn.addEventListener('click', function(){ setView('list'); });
			setView(viewMode);
			Array.from(page.querySelectorAll('button')).forEach(function(b) {
				if (b.textContent.indexOf('speed') >= 0 && b.textContent.indexOf('تست پینگ همه') >= 0)
					b.addEventListener('click', function() {
						call('ping_all').then(function(r){ configs = r.configs || configs; draw(); });
					});
			});
		}

		/* ---------- add sheet ---------- */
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
		function bindAdd(page) {
			var method = 'sub';
			var panels = { sub: '#panel-sub', single: '#panel-single', clipboard: '#panel-clipboard',
				file: '#panel-file', qr: '#panel-qr', manual: '#panel-manual' };
			var tabOn = 'tab-btn glossy-btn flex items-center gap-2 p-3 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var tabOff = 'tab-btn glossy-surface flex items-center gap-2 p-3 rounded bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50 text-light-on-surface dark:text-dark-on-surface font-label text-label-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var subInput = page.querySelector('#panel-sub input[type="url"]');
			var cfgArea = page.querySelector('#panel-single textarea');
			var msg = document.createElement('p');
			msg.className = 'font-label text-label-lg text-light-on-surface dark:text-dark-on-surface';
			msg.style.minHeight = '1.4em';
			function say(m) { msg.textContent = m; }
			var saveBtn = Array.from(page.querySelectorAll('button')).filter(function(b){ return b.textContent.indexOf('check_circle') >= 0; })[0];
			var cancelBtn = Array.from(page.querySelectorAll('button')).filter(function(b){ return b.textContent.trim() === 'انصراف'; })[0];
			if (saveBtn) saveBtn.parentNode.insertBefore(msg, saveBtn.parentNode.firstChild);
			if (cancelBtn) cancelBtn.addEventListener('click', function(){ tab = 'configs'; draw(); });
			Array.from(page.querySelectorAll('a[href]')).forEach(function(a) {
				if ((a.getAttribute('href') || '').indexOf('Configs') >= 0)
					a.addEventListener('click', function(ev){ ev.preventDefault(); tab = 'configs'; draw(); });
			});
			page.querySelectorAll('.tab-btn').forEach(function(b, i) {
				var keys = Object.keys(panels);
				b.addEventListener('click', function() {
					method = keys[i];
					page.querySelectorAll('.tab-panel').forEach(function(p){ p.hidden = true; });
					page.querySelector(panels[method]).hidden = false;
					page.querySelectorAll('.tab-btn').forEach(function(x){ x.className = tabOff; x.setAttribute('aria-selected', 'false'); });
					b.className = tabOn; b.setAttribute('aria-selected', 'true');
					if (method === 'clipboard') pasteClipboard();
				});
			});
			function pasteClipboard() {
				if (navigator.clipboard && navigator.clipboard.readText)
					navigator.clipboard.readText().then(function(x){ if (x) cfgArea.value = x; say('✅'); })
						.catch(function(){ say(t().pasteHint); cfgArea.focus(); });
				else { say(t().pasteHint); cfgArea.focus(); }
			}
			var clipBtn = Array.from(page.querySelectorAll('#panel-clipboard button'))[0];
			if (clipBtn) clipBtn.addEventListener('click', pasteClipboard);
			/* file + QR inputs feed the config textarea */
			page.querySelectorAll('input[type="file"]').forEach(function(file) {
				file.addEventListener('change', function() {
					var f = file.files[0]; if (!f) return;
					if (/^image\//.test(f.type)) {
						decodeQrImage(f).then(function(text) {
							if (text) { cfgArea.value = text; method = 'single'; say('✅ QR'); }
							else say('❌ ' + t().qrFail);
						}).catch(function(){ say('❌ ' + t().qrFail); });
					} else f.text().then(function(txt){ cfgArea.value = txt.trim(); method = 'single'; });
				});
			});
			if (saveBtn) saveBtn.addEventListener('click', function() {
				var link = '';
				if (method === 'manual') {
					var inputs = page.querySelectorAll('#panel-manual input, #panel-manual select');
					var proto = inputs[0].value.toLowerCase(), host = inputs[1].value.trim(),
						port = inputs[2].value.trim() || '443', id = inputs[3].value.trim();
					if (host && id) link = proto + '://' + id + '@' + host + ':' + port + '#manual';
				} else link = cfgArea.value.trim();
				var useSub = method === 'sub' && subInput.value.trim();
				if (!useSub && !link && !subInput.value.trim()) { say('⚠ ' + t().emptyAdd); return; }
				saveBtn.disabled = true; say('⏳ ' + t().importing);
				var done = function(r) {
					saveBtn.disabled = false;
					if (r && r.ok) {
						say('✅ ' + (r.imported || 0) + ' ' + t().imported + (r.unsupported ? ' · ' + r.unsupported : ''));
						call('configs').then(function(x){ configs = x.configs || []; tab = 'configs'; draw(); });
					} else say('❌ ' + t().importFail + ': ' + ((r && (r.detail || r.error)) || '?'));
				};
				var fail = function(e) { saveBtn.disabled = false; say('❌ ' + t().importFail + ': ' + (e && e.message ? e.message : e)); };
				var pollImport = function(tries) {
					call('import_status', null, 15000).then(function(r) {
						if (r && r.state === 'importing' && tries < 90) { say('⏳ ' + t().importing + ' (' + (tries * 2) + 's)'); setTimeout(function(){ pollImport(tries + 1); }, 2000); }
						else if (r && r.state === 'importing') fail(new Error('import > 3min; send live log + diagnostic report'));
						else done(r);
					}, function(e) { if (tries < 90) setTimeout(function(){ pollImport(tries + 1); }, 2000); else fail(e); });
				};
				var startImport = function(p) { p.then(function(r){ if (r && r.state === 'importing') pollImport(0); else done(r); }, fail); };
				if (useSub || (subInput.value.trim() && !link)) startImport(call('subscription_update', { url: subInput.value.trim() }, 30000));
				else startImport(call('config_add', { link: link }, 30000));
			});
		}

		/* ---------- devices ---------- */
		function bindDevices(page) {
			var articles = Array.from(page.querySelectorAll('article'));
			var tpl = articles[0], container = tpl.parentNode;
			var tun = devices.filter(function(d){ return d.route !== 'direct' && d.blocked !== '1'; }).length;
			var dir = devices.filter(function(d){ return d.route === 'direct' && d.blocked !== '1'; }).length;
			var blk = devices.filter(function(d){ return d.blocked === '1'; }).length;
			setText(page, '۶ دستگاه', faNum(devices.length) + ' ' + t().devicesUnit);
			/* the three summary values share the same sample text shape */
			var summaries = Array.from(page.querySelectorAll('*')).filter(function(e){
				return e.children.length === 0 && /^[۰-۹0-9]+ دستگاه$/.test(e.textContent.trim());
			});
			[tun, dir, blk].forEach(function(v, i) { i += 1;
				if (summaries[i]) { summaries[i].textContent = faNum(v) + ' ' + t().devicesUnit;
					summaries[i].removeAttribute('data-fa'); summaries[i].removeAttribute('data-en'); }
			});
			articles.forEach(function(a){ a.remove(); });
			devices.forEach(function(d) {
				var card = tpl.cloneNode(true);
				var nm = (d.name || '').toLowerCase();
				var icon = /tv|تلویزیون/.test(nm) ? 'tv' : /phone|mobile|گوشی|iphone|android|آیفون/.test(nm) ? 'smartphone'
					: /ps|playstation|پلی/.test(nm) ? 'sports_esports' : /mac|laptop|مک/.test(nm) ? 'laptop_mac' : 'devices';
				Array.from(card.querySelectorAll('.material-symbols-outlined')).forEach(function(e, i){ if (i === 0) e.textContent = icon; });
				var h = card.querySelector('h2');
				if (h) { h.textContent = d.name || d.mac; h.removeAttribute('data-fa'); h.removeAttribute('data-en'); }
				Array.from(card.querySelectorAll('*')).forEach(function(e) {
					if (e.children.length) return;
					var tx = e.textContent.trim();
					if (/^192\.168\./.test(tx)) e.textContent = (d.ip || '—') + ' • ' + d.mac;
					else if (/^[0-9.]+ (GB|MB)$/.test(tx)) e.textContent = d.blocked === '1' ? t().unblock : (d.route === 'direct' ? (lang === 'fa' ? 'مستقیم' : 'Direct') : 'VPN');
				});
				var routeBtns = Array.from(card.querySelectorAll('.route-btn'));
				var routeOn = { tunnel: 'route-btn px-3 py-1.5 rounded-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm glossy-btn',
					direct: 'route-btn px-3 py-1.5 rounded-sm bg-light-success dark:bg-dark-success text-light-on-success dark:text-dark-on-success font-label text-label-sm glossy-surface' };
				var routeOff = 'route-btn px-3 py-1.5 rounded-sm text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm';
				routeBtns.forEach(function(b, i) {
					var v = i === 0 ? 'tunnel' : 'direct';
					b.className = (d.route || 'tunnel') === v ? routeOn[v] : routeOff;
					b.addEventListener('click', function() {
						call('device_action', { mac: d.mac, action: 'route', value: v }).then(function(){ d.route = v; draw(); });
					});
				});
				var sel = card.querySelector('select');
				if (sel) sel.addEventListener('change', function() {
					var mbps = parseInt(sel.value, 10);
					call('device_action', { mac: d.mac, action: 'limit', value: isNaN(mbps) ? '0' : String(mbps * 125) });
				});
				Array.from(card.querySelectorAll('button')).forEach(function(b) {
					if (b.textContent.indexOf('link_off') >= 0)
						b.addEventListener('click', function(){ call('device_action', { mac: d.mac, action: 'disconnect', value: '' }); });
					else if (b.textContent.indexOf('block') >= 0) {
						if (d.blocked === '1') {
							var lbl = Array.from(b.querySelectorAll('*')).filter(function(e){ return e.children.length === 0 && e.textContent.trim() === 'مسدود'; })[0];
							if (lbl) { lbl.textContent = t().unblock; lbl.removeAttribute('data-fa'); lbl.removeAttribute('data-en'); }
						}
						b.addEventListener('click', function() {
							call('device_action', { mac: d.mac, action: d.blocked === '1' ? 'unblock' : 'block', value: '' })
								.then(function(){ return call('devices'); })
								.then(function(r){ devices = r.devices || []; draw(); });
						});
					}
				});
				container.appendChild(card);
			});
		}

		/* ---------- live log ---------- */
		function bindLog(page) {
			var stream = page.querySelector('#log-stream');
			var rowTpl = stream.querySelector('.log-row').cloneNode(true);
			var filterOn = 'log-filter-btn glossy-btn px-3.5 py-2 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm';
			var filterOff = 'log-filter-btn glossy-surface px-3.5 py-2 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-mono text-mono-sm';
			var levels = ['ALL', 'INFO', 'ROUTE', 'WARN', 'ERROR'];
			page.querySelectorAll('.log-filter-btn').forEach(function(b, i) {
				b.className = levels[i] === logFilter ? filterOn : filterOff;
				b.addEventListener('click', function(){ logFilter = levels[i]; draw(); });
			});
			function levelOf(line) {
				if (/error|fail/i.test(line)) return 'ERROR';
				if (/warn/i.test(line)) return 'WARN';
				if (/route|direct|tunnel/i.test(line)) return 'ROUTE';
				return 'INFO';
			}
			var badgeCls = {
				INFO: 'px-2 py-0.5 rounded-sm bg-light-primary/15 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary shrink-0',
				ROUTE: 'px-2 py-0.5 rounded-sm bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container shrink-0',
				WARN: 'px-2 py-0.5 rounded-sm bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container shrink-0',
				ERROR: 'px-2 py-0.5 rounded-sm bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container shrink-0'
			};
			call('log').then(function(r) {
				if (tab !== 'live_log') return;
				var full = (r.log || '').replace(/\\n/g, '\n');
				stream.innerHTML = '';
				full.split('\n').filter(Boolean).slice(-200).forEach(function(line) {
					var lv = levelOf(line);
					if (logFilter !== 'ALL' && lv !== logFilter) return;
					var row = rowTpl.cloneNode(true);
					row.dataset.level = lv;
					var spans = row.querySelectorAll('span');
					var tm = /(\d{2}:\d{2}:\d{2})/.exec(line);
					spans[0].textContent = tm ? tm[1] : '';
					spans[1].textContent = lv; spans[1].className = badgeCls[lv];
					spans[2].textContent = line;
					stream.appendChild(row);
				});
				setText(page, '16:04:12 UTC', new Date().toISOString().slice(11, 19) + ' UTC');
				logTimer = setTimeout(function(){ if (tab === 'live_log') draw(); }, 3000);
			});
			Array.from(page.querySelectorAll('button')).forEach(function(b) {
				if (b.textContent.indexOf('content_copy') >= 0)
					b.addEventListener('click', function() {
						if (navigator.clipboard) navigator.clipboard.writeText(stream.innerText).catch(function(){});
					});
				else if (b.textContent.indexOf('save') >= 0 && b.textContent.indexOf('ذخیره') >= 0)
					b.addEventListener('click', function() {
						var a = document.createElement('a');
						a.href = URL.createObjectURL(new Blob([stream.innerText], { type: 'text/plain' }));
						a.download = 'tippro-log.txt'; a.click(); URL.revokeObjectURL(a.href);
					});
				else if (b.textContent.indexOf('delete_sweep') >= 0)
					b.addEventListener('click', function(){ stream.innerHTML = ''; });
			});
		}

		/* ---------- settings ---------- */
		function bindSettings(page) {
			var switchOn = 'relative inline-flex h-7 w-12 shrink-0 items-center justify-end rounded-full bg-light-primary dark:bg-dark-primary p-1 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var switchOff = 'relative inline-flex h-7 w-12 shrink-0 items-center justify-start rounded-full bg-light-surface-container-highest dark:bg-dark-surface-container-highest p-1 transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand-blue/50';
			var keys = ['autostart', 'watchdog', 'iran_direct'];
			var switches = Array.from(page.querySelectorAll('button[role="switch"]'));
			switches.forEach(function(b, i) {
				if (!keys[i]) return;
				var on = status[keys[i]] !== '0';
				b.setAttribute('aria-checked', String(on));
				b.className = on ? switchOn : switchOff;
				b.addEventListener('click', function() {
					status[keys[i]] = on ? '0' : '1';
					setSetting(keys[i], status[keys[i]]).then(draw);
				});
			});
			/* update-auto switch: cloned row (export has no such control) */
			if (switches[0]) {
				var row = switches[0].closest('div');
				while (row && row.parentNode && row.querySelectorAll('button[role="switch"]').length < 1) row = row.parentNode;
				var host = switches[0].parentNode;
				var clone = host.cloneNode(true);
				var lbls = Array.from(clone.querySelectorAll('*')).filter(function(e){ return e.children.length === 0 && e.textContent.trim(); });
				if (lbls[0]) { lbls[0].textContent = t().updateAuto; lbls[0].removeAttribute('data-fa'); lbls[0].removeAttribute('data-en'); }
				if (lbls[1]) { lbls[1].textContent = t().updateAutoDesc; lbls[1].removeAttribute('data-fa'); lbls[1].removeAttribute('data-en'); }
				var sw = clone.querySelector('button[role="switch"]');
				var on = status.update_auto !== '0';
				sw.setAttribute('aria-checked', String(on));
				sw.className = on ? switchOn : switchOff;
				sw.addEventListener('click', function() {
					status.update_auto = on ? '0' : '1';
					setSetting('update_auto', status.update_auto).then(draw);
				});
				host.parentNode.appendChild(clone);
			}
			setText(page, 'Xray 1.8.24', 'Xray ' + (status.xray_version || '—'));
			setText(page, '4.2 %', status.load1 ? status.load1 : '—');
			setText(page, '42 / 256 MB', (status.mem_used || 0) + ' / ' + (status.mem_total || 0) + ' MB');
			setText(page, 'سالم و فعال', status.core_running || status.xray ? t().coreOk : t().coreBad);
			var result = page.querySelector('#selftest-result');
			Array.from(page.querySelectorAll('button')).forEach(function(b) {
				var tx = b.textContent;
				if (tx.indexOf('system_update') >= 0) {
					if (status.update_available) {
						var lbl = Array.from(b.querySelectorAll('*')).filter(function(e){ return e.children.length === 0 && e.textContent.trim() === 'بررسی بروزرسانی'; })[0];
						if (lbl) { lbl.textContent = t().installUpdate + ' ' + status.update_latest; lbl.removeAttribute('data-fa'); lbl.removeAttribute('data-en'); }
						b.addEventListener('click', function(){ installUpdate(b); });
					} else b.addEventListener('click', function() {
						b.disabled = true;
						call('update_check').then(function(r) {
							if (r && r.ok) {
								status.update_latest = r.latest; status.update_available = r.update_available;
								if (result) result.textContent = r.update_available ? t().newVersion + ': ' + r.latest : t().upToDate;
							} else ui.addNotification(null, E('p', {}, [t().updateFailed]));
							draw();
						}).catch(draw);
					});
				} else if (tx.indexOf('verified_user') >= 0) {
					b.addEventListener('click', function() {
						if (result) result.textContent = lang === 'fa' ? 'در حال اجرای خودآزمایی...' : 'Running self-test...';
						call('selftest').then(function(r) {
							var items = r.items || [];
							var bad = items.filter(function(it){ return !it.ok; });
							if (result) result.textContent = (bad.length
								? bad.map(function(it){ return '❌ ' + it.name + ' — ' + it.detail; }).join(' · ')
								: items.map(function(it){ return '✅ ' + it.name; }).join(' · '));
						});
					});
				} else if (tx.indexOf('summarize') >= 0) {
					b.addEventListener('click', function(){ diagnostic(b, result); });
				} else if (tx.indexOf('content_copy') >= 0) {
					b.addEventListener('click', function(){ diagnostic(b, result, 'copy'); });
				} else if (tx.indexOf('download') >= 0) {
					b.addEventListener('click', function(){ diagnostic(b, result, 'save'); });
				}
			});
			/* preserved extras cloned with the same button styling:
			   leak test, sing-box core install, Iran list update */
			var refBtn = Array.from(page.querySelectorAll('button')).filter(function(b){ return b.textContent.indexOf('system_update') >= 0; })[0];
			if (refBtn) {
				var extras = [
					[t().leak, function(btn) {
						call('leaktest').then(function(r) {
							call('connections').then(function(c) {
								ui.addNotification(null, E('p', {}, [t().exitIp + ': ' + (r.exit_ip || '—') + ' · DNS: ' + (r.dns || '—') + ' · ' + (c.connections || 0)]));
							});
						});
					}],
					[t().coreInstall, function(btn) {
						btn.disabled = true;
						call('core_install', { core: 'sing-box' }).then(function() {
							setTimeout(function(){ callTippro().then(function(s){ status = s; draw(); }); }, 8000);
						});
					}],
					[t().iranUpdate, function(btn) {
						call('iran_update').then(function(){ callTippro().then(function(s){ status = s; draw(); }); });
					}]
				];
				extras.forEach(function(x) {
					var btn = refBtn.cloneNode(true);
					btn.innerHTML = '<span>' + x[0] + '</span>';
					btn.addEventListener('click', function(){ x[1](btn); });
					refBtn.parentNode.appendChild(btn);
				});
			}
		}
		var diagReport = '';
		function diagnostic(btn, result, mode) {
			if (diagReport && mode) { deliverDiag(mode, result); return; }
			if (btn) btn.disabled = true;
			if (result) result.textContent = t().diagMaking;
			tpNote('diagnostic requested');
			call('diagnostic', { actions: TP_ACTIONS.join('\n'), frontend: TP_FRONTEND }, 90000).then(function(r) {
				diagReport = (r && r.report) || '';
				if (!diagReport) diagReport = '=== TipPro Router diagnostic report for Ana ===\npanel_frontend: ' + TP_FRONTEND + '\nnote: backend returned empty report\n--- last user actions in panel ---\n' + TP_ACTIONS.join('\n') + '\n=== end of report (no secrets included) ===';
				if (btn) btn.disabled = false;
				deliverDiag(mode || 'modal', result);
			}, function(e) {
				diagReport = '=== TipPro Router diagnostic report for Ana ===\npanel_frontend: ' + TP_FRONTEND + '\nerror: ' + (e && e.message ? e.message : e) + '\n--- last user actions in panel ---\n' + TP_ACTIONS.join('\n') + '\n=== end of report (no secrets included) ===';
				if (btn) btn.disabled = false;
				deliverDiag(mode || 'modal', result);
			});
		}
		function deliverDiag(mode, result) {
			if (mode === 'save') {
				var a = document.createElement('a');
				a.href = URL.createObjectURL(new Blob([diagReport], { type: 'text/plain' }));
				a.download = 'tippro-diagnostic.txt'; a.click(); URL.revokeObjectURL(a.href);
				if (result) result.textContent = '✅ tippro-diagnostic.txt';
				return;
			}
			if (mode === 'copy') {
				var done = function(){ if (result) result.textContent = '✅ ' + t().diagCopied; };
				if (navigator.clipboard && navigator.clipboard.writeText)
					navigator.clipboard.writeText(diagReport).then(done, function(){ deliverDiag('modal', result); });
				else deliverDiag('modal', result);
				return;
			}
			var area = E('textarea', { rows: 18, readonly: 'readonly', style: 'width:100%;direction:ltr;text-align:left;font-size:12px' });
			area.value = diagReport;
			var msg = E('p', { style: 'font-weight:700' }, ['']);
			ui.showModal(t().diag, [
				area, msg,
				E('div', { 'class': 'right' }, [
					E('button', { 'class': 'btn', click: ui.hideModal }, [t().close]),
					E('button', { 'class': 'btn', click: function(){ deliverDiag('save', result); } }, [t().save]),
					E('button', { 'class': 'btn cbi-button-action', click: function() {
						area.focus(); area.select();
						var done = function(){ msg.textContent = '✅ ' + t().diagCopied; };
						if (navigator.clipboard && navigator.clipboard.writeText)
							navigator.clipboard.writeText(diagReport).then(done, function(){ msg.textContent = t().diagCopyFail; });
						else if (document.execCommand && document.execCommand('copy')) done();
						else msg.textContent = t().diagCopyFail;
					} }, [t().copy])
				])
			]);
		}

		if (status.backend_dead) {
			root.className = theme === 'dark' ? 'dark' : '';
			root.setAttribute('dir', lang === 'fa' ? 'rtl' : 'ltr');
			var tpl = window.TP_TEMPLATES.dashboard;
			var page = document.createElement('div');
			page.className = 'tp-page ' + tpl.cls;
			page.innerHTML = tpl.html;
			root.appendChild(page);
			translate(page); bindCommon(page);
			var main = page.querySelector('main') || page;
			var warn = document.createElement('div');
			warn.className = 'glass-card rounded-xl p-4 m-4 bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-label text-label-lg';
			warn.textContent = t().backendDead + ' ';
			var retry = document.createElement('button');
			retry.className = 'glossy-btn px-4 py-2 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm';
			retry.textContent = t().retry;
			retry.addEventListener('click', function(){ location.reload(); });
			warn.appendChild(retry);
			main.insertBefore(warn, main.firstChild);
			return mount();
		}
		draw();
		/* Opening the panel checks for a new release if the last check is
		   stale (>15 min), so an update never waits for the hourly loop. */
		var checkedAt = parseInt(status.update_checked_at || '0', 10);
		if (!checkedAt || Date.now() / 1000 - checkedAt > 900) {
			call('update_check').then(function(r) {
				if (r && r.ok) {
					status.update_latest = r.latest; status.update_available = r.update_available;
					status.update_message = r.message_fa;
					status.update_checked_at = String(Math.floor(Date.now() / 1000));
					if (r.update_available) draw();
				}
			}).catch(function() {});
		}
		return mount();
	},
	handleSaveApply: null, handleSave: null, handleReset: null
});
