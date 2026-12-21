// Static checks for the verbatim-Stitch frontend (rendered DOM checks run in
// preview/render-harness-123.html via Playwright before release).
const fs = require('fs');
const base = __dirname + '/../luci-app-tippro/htdocs/luci-static/resources/';
const main = fs.readFileSync(base + 'view/tippro/main.js', 'utf8');
const tpl = fs.readFileSync(base + 'tippro/templates.js', 'utf8');
const css = fs.readFileSync(base + 'tippro/stitch.css', 'utf8');
let pass = 0, fail = 0;
function has(name, hay, needle) {
  if (hay.includes(needle)) { pass++; } else { fail++; console.log('FAIL', name); }
}
has('version', main, "TP_FRONTEND = '1.2.3-r1'");
['dashboard','configs','add_config_sheet','devices','live_log','settings'].forEach(p =>
  has('template ' + p, tpl, '"' + p + '"'));
has('dashboard fa', tpl, 'داشبورد کنترل روتر');
has('configs fa', tpl, 'مدیریت کانفیگ');
has('settings fa', tpl, 'تنظیمات روتر');
has('light bg', css, '#E4E6EB');
has('dark bg', css, '#16181D');
has('fullscreen', css, 'position:fixed!important;inset:0!important');
has('body level', main, 'document.body.appendChild(root)');
['connect','disconnect','config_add','subscription_update','config_delete','ping','ping_all',
 'device_action','settings','log','selftest','diagnostic','update_check','update_install',
 'core_install','leaktest','iran_update','import_status'].forEach(m =>
  has('rpc ' + m, main, "call('" + m + "'"));
has('diagnostics button fa', main, 'گزارش عیب‌یابی برای آنا');
has('update banner', main, 'update_available');
console.log('FRONTEND PASS=' + pass + ' FAIL=' + fail);
process.exit(fail ? 1 : 0);
