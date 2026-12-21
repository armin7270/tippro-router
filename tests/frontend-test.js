// Render main.js with a DOM shim, click through every control.
const fs = require('fs');
let pass = 0, fail = 0;
const ok = (name, cond) => { cond ? pass++ : fail++; console.log((cond ? '✅ ' : '❌ ') + name); };

class El {
  constructor(tag, attrs, kids) {
    this.tag = tag; this.attrs = attrs || {}; this.kids = [];
    this.className = this.attrs.class || ''; this.value = ''; this.files = [];
    this.listeners = {}; this.style = {};
    (kids || []).forEach(k => this.appendChild(k));
  }
  appendChild(k) { if (k != null) this.kids.push(k); return k; }
  set innerHTML(v) { this.kids = v === '' ? [] : [String(v)]; }
  get innerHTML() { return this.kids.filter(k => typeof k === 'string').join(''); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(ev, fn) { this.listeners[ev] = fn; }
  focus() {}
  select() {}
  get textContent() {
    return this.kids.map(k => typeof k === 'string' ? k : (k.textContent || '')).join('');
  }
  set textContent(v) { this.kids = [v]; }
  click() { if (this.attrs.click) return this.attrs.click(); }
  findAll(pred, out = []) {
    if (pred(this)) out.push(this);
    this.kids.forEach(k => { if (k instanceof El) k.findAll(pred, out); });
    return out;
  }
  byText(t) { return this.findAll(e => e.kids.length && e.textContent === t); }
}
global.E = (tag, attrs, kids) => new El(tag, attrs, kids);
global.sessionStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; } };
global.localStorage = { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = v; } };
global.document = { createElement: t => new El(t), execCommand: () => false, head: new El('head') };
global.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
global.Blob = class {};
global.navigator = {}; // no clipboard: HTTP case
global.window = {};

const calls = [];
const status = { state: 'disconnected', passwall2: 1, xray: 1, mode: 'fastest',
  language: 'fa', theme: 'light', autostart: '1', watchdog: '1', iran_direct: '1',
  iran_count: 10, version: '1.2.2-r1', update_auto: '1', selected: 'a', exit_ip: '83.229.85.92' };
const configs = [
  { id: 'a', name: 'آلمان · فرانکفورت ۱', proto: 'anytls', host: 'at.example.com', port: '37200', ping: 86, country: '🇩🇪', country_name: 'آلمان' },
  { id: 'b', name: 'vl-test', proto: 'vless', host: 'vl.example.com', port: '443', ping: 10 }];
const rpc = { declare: ({ method }) => function (...args) {
  calls.push([method, ...args]);
  const data = { status, configs: { configs }, ping: { id: 'a', ping: 25 },
    ping_all: { configs }, connect: { ok: true }, disconnect: { ok: true },
    config_add: { ok: true, imported: 1 }, subscription_update: { ok: false, error: 'fetch_failed', detail: 'x' },
    config_delete: { ok: true }, settings: { ok: true },
    devices: { devices: [{ mac: 'aa:bb', ip: '10.0.0.5', name: 'phone', blocked: '0', route: 'tunnel' }] },
    device_action: { ok: true }, log: { log: 'hello\\nworld' },
    leaktest: { exit_ip: '1.2.3.4', dns: '8.8.8.8' }, connections: { connections: 5 },
    iran_update: { ok: true }, selftest: { version: '1.1.7-r1', items: [{ name: 'بک‌اند', ok: 1, detail: 'ok' }] }, diagnostic: { report: '=== TipPro Router diagnostic report for Ana ===\npanel_frontend: 1.1.7-r1' }, update_check: { ok: true, latest: '1.1.3-r1', update_available: 0 } };
  return Promise.resolve(data[method] || {});
} };
let modal = null; const notes = [];
const ui = { showModal: (t, kids) => { modal = new El('div', {}, kids); },
  hideModal: () => { modal = null; },
  addNotification: (a, el) => notes.push(el.textContent) };
const view = { extend: o => o };

let src = fs.readFileSync(__dirname + '/../luci-app-tippro/htdocs/luci-static/resources/view/tippro/main.js', 'utf8');
src = src.replace(/'require [^']+';/g, '');
const factory = new Function('view', 'rpc', 'ui', src);
const v = factory(view, rpc, ui);

(async () => {
  const data = await v.load();
  const root = v.render(data);
  ok('رندر فارسی و برند', root.textContent.includes('psTop') && root.textContent.includes('اتصال'));
  ok('دیسک قطع با هاله قرمز', root.findAll(e => (e.className || '').includes('discwrap disconnected')).length === 1);
  ok('کارت سرور فعلی در حالت قطع صادقانه خالی است', root.textContent.includes('سروری متصل نیست'));
  ok('سایدبار و ناوبری شناور هر دو هست', root.findAll(e => (e.className||'').includes('bottomnav')).length === 1 && root.findAll(e => e.className === 'side').length === 1);
  // language + theme toggles
  root.byText('EN')[0].click();
  ok('تغییر زبان به انگلیسی', root.textContent.includes('Connect'));
  root.byText('فا')[0].click();
  root.byText('☾')[0].click();
  ok('حالت تیره', root.className.includes('dark'));
  root.byText('☀')[0].click();
  // mode seg + disc connect
  root.findAll(e => (e.className||'').startsWith('mode'))[1].click();
  root.findAll(e => e.className === 'disc')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('اتصال با دیسک', calls.some(c => c[0] === 'connect'));
  ok('کارت سرور فعلی در حالت اتوماتیک/در حال اتصال', root.textContent.includes('سرور فعلی متصل') && root.textContent.includes('فرانکفورت') && root.textContent.includes('ANYTLS') && root.textContent.includes('86 ms'));
  // 1.1.8: disc while connecting must disconnect, not re-connect
  const disc2 = root.findAll(e => e.className === 'disc')[0];
  ok('دیسک در حال اتصال برچسب قطع دارد', disc2.textContent === 'قطع اتصال');
  disc2.click(); await new Promise(r => setTimeout(r, 10));
  ok('قطع اتصال در حالت connecting', calls.some(c => c[0] === 'disconnect'));
  // configs tab
  root.findAll(e => (e.className||'').includes('bottomnav'))[0].byText('کانفیگ‌ها')[0].click();
  ok('لیست کانفیگ‌ها', root.textContent.includes('فرانکفورت') && root.textContent.includes('vl-test'));
  root.byText('مربعی')[0].click();
  ok('حالت نمایش مربعی', root.findAll(e => e.className === 'grid').length === 1);
  root.byText('ستونی')[0].click();
  const search = root.findAll(e => e.tag === 'input' && e.attrs.type === 'search')[0];
  search.value = 'anytls'; search.listeners.input();
  ok('جست‌وجوی کانفیگ', root.textContent.includes('فرانکفورت') && !root.textContent.includes('vl-test'));
  search.value = ''; search.listeners.input();
  root.byText('مرتب‌سازی با پینگ')[0].click();
  ok('مرتب‌سازی با پینگ', root.textContent.indexOf('vl-test') < root.textContent.indexOf('فرانکفورت'));
  root.byText('تست پینگ همه')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('پینگ دسته‌ای', calls.some(c => c[0] === 'ping_all'));
  root.byText('Ping')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('پینگ دونه‌ای', calls.some(c => c[0] === 'ping'));
  // add sheet: clipboard fallback + empty + manual save + subscription error
  const sheet = () => root.findAll(e => e.className === 'sheet')[0];
  root.byText('+ افزودن')[0].click();
  ok('شیت افزودن باز شد', !!sheet());
  ok('شش راه افزودن در شیت هست', ['لینک اشتراک','لینک کانفیگ','چسباندن از کلیپ‌بورد','فایل','QR (عکس یا متن کد)','دستی / کیبورد'].every(m => sheet().textContent.includes(m)));
  sheet().findAll(e => (e.className||'').split(' ').includes('method'))[2].click();
  ok('کلیپ‌بورد روی HTTP پیام روشن می‌دهد', sheet().textContent.includes('Ctrl+V'));
  sheet().byText('ذخیره')[0].click();
  ok('ذخیره خالی هشدار می‌دهد', sheet().textContent.includes('وارد کن'));
  sheet().findAll(e => (e.className||'').split(' ').includes('method'))[5].click();
  const cfg = sheet().findAll(e => e.tag === 'textarea')[0];
  cfg.value = 'anytls://pw@at.example.com:37200#at';
  sheet().byText('ذخیره')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('افزودن دستی anytls', calls.some(c => c[0] === 'config_add') && sheet().textContent.includes('وارد شد'));
  sheet().byText('بستن')[0].click();
  root.byText('+ افزودن')[0].click();
  const sub = sheet().findAll(e => e.tag === 'input')[0];
  sub.value = 'https://panel.example.com/sub';
  sheet().byText('ذخیره')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('خطای اشتراک در پنل دیده می‌شود', sheet().textContent.includes('ناموفق'));
  sheet().byText('بستن')[0].click();
  // devices tab
  root.findAll(e => (e.className||'').includes('bottomnav'))[0].byText('دستگاه‌ها')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('دستگاه‌ها رندر شد', root.textContent.includes('phone'));
  root.byText('بلاک')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('بلاک دستگاه', calls.some(c => c[0] === 'device_action'));
  // settings tab
  root.findAll(e => (e.className||'').includes('bottomnav'))[0].byText('تنظیمات')[0].click();
  ok('تنظیمات: بوت/واچ‌داگ/ایران/آپدیت', root.textContent.includes('روشن‌شدن روتر') &&
     root.textContent.includes('پس‌زمینه') && root.textContent.includes('سایت‌های ایران') &&
     root.textContent.includes('به‌روزرسانی پنل'));
  root.byText('بررسی آپدیت')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('بررسی آپدیت', calls.some(c => c[0] === 'update_check'));
  ok('دکمه گزارش تشخیصی در تنظیمات', root.byText('گزارش تشخیصی برای آنا').length >= 1);
  root.findAll(e => e.tag === 'button' && e.textContent === 'گزارش تشخیصی برای آنا')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('گزارش تشخیصی با کلیک ساخته و نمایش داده شد', calls.some(c => c[0] === 'diagnostic') && !!modal && modal.findAll(e => e.tag === 'textarea')[0].value.includes('diagnostic report'));
  ok('گزارش دکمه کپی و ذخیره دارد', modal.byText('کپی').length >= 1 && modal.byText('ذخیره').length >= 1);
  modal.byText('کپی')[0].click();
  ok('کپی گزارش روی HTTP پیام روشن می‌دهد', modal.textContent.includes('Ctrl+C') || modal.textContent.includes('کپی شد'));
  modal.byText('بستن')[0].click();
  // log tab
  root.findAll(e => (e.className||'').includes('bottomnav'))[0].byText('لاگ زنده')[0].click();
  await new Promise(r => setTimeout(r, 10));
  ok('لاگ زنده + کپی/ذخیره/پاک', root.textContent.includes('hello') &&
     root.byText('کپی').length && root.byText('ذخیره').length && root.byText('پاک‌کردن').length);
  const cssText = root.findAll(e => e.tag === 'style').map(e => e.textContent).join('');
  ok('تمام‌صفحه: قاب LuCI پنل را قاب نمی‌کند (fixed inset:0)', cssText.includes('position:fixed!important') && cssText.includes('z-index:2147483000') && cssText.includes('#E4E6EB') && cssText.includes('#16181D'));
  console.log(`---- PASS=${pass} FAIL=${fail}`);
  process.exit(fail ? 1 : 0);
})();
