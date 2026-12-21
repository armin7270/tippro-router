#!/usr/bin/env python3
"""Generate panel assets verbatim from Armin's approved Stitch preview.

Source of truth: preview/stitch-exact-single.html (6 pages x light/dark,
byte-identical to his Stitch export). We extract the light page bodies
(dark is the same DOM with the .dark class, verified in the export),
the generated Tailwind CSS + custom CSS, and the embedded fonts.
No color/layout/text/element is changed; only:
  - <script> blocks and inline onclick handlers are dropped (main.js binds
    the same controls to the real backend),
  - min-h-[1024px] (preview iframe height) becomes min-h-full,
  - font data-URIs become sibling .woff2 files,
  - the add-sheet .glass-card shadow is scoped to .tp-add (it differs
    from the other pages in the export; pages were separate documents).
"""
import base64, json, os, re

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(ROOT, "preview/stitch-exact-single.html"), encoding="utf-8").read()
PAGES = json.loads(re.search(r"const PAGES=(\{.*?\});\n", SRC, re.S).group(1))
FONTS = json.loads('"' + re.search(r'const FONTS="(.*?)";\nlet page', SRC, re.S).group(1) + '"')
OUT = os.path.join(ROOT, "luci-app-tippro/htdocs/luci-static/resources/tippro")
os.makedirs(OUT, exist_ok=True)

ORDER = ["dashboard", "configs", "add_config_sheet", "devices", "live_log", "settings"]
templates, css_parts, seen_css = {}, [], set()
for name in ORDER:
    html = PAGES[name + "-light"]
    body_m = re.search(r'<body class="([^"]*)"[^>]*>(.*)</body>', html, re.S)
    body_cls, body = body_m.group(1), body_m.group(2)
    body = re.sub(r"<script.*?</script>", "", body, flags=re.S)
    body = re.sub(r'\s+onclick="[^"]*"', "", body)
    body = re.sub(r'\s+data-design-text-token="[^"]*"', "", body)
    body_cls = body_cls.replace("min-h-[1024px]", "min-h-full")
    templates[name] = {"cls": body_cls, "html": body.strip()}
    for css in re.findall(r"<style[^>]*>(.*?)</style>", html, re.S):
        if name == "add_config_sheet":
            # scope the sheet's own glass-card shadow (differs in export)
            css = css.replace(".glass-card {", ".tp-add .glass-card {")
            css = css.replace(".dark .glass-card {", ".dark .tp-add .glass-card {")
        if css not in seen_css:
            seen_css.add(css)
            css_parts.append(css)

# Fonts: data URIs -> sibling files, keep @font-face rules otherwise verbatim.
font_css, n = [], 0
for m in re.finditer(r"@font-face\{[^}]*\}", FONTS):
    rule = m.group(0)
    dm = re.search(r"url\(data:font/woff2;base64,([A-Za-z0-9+/=]+)\)", rule)
    if dm:
        fname = "font-%d.woff2" % n
        n += 1
        open(os.path.join(OUT, fname), "wb").write(base64.b64decode(dm.group(1)))
        rule = rule.replace(dm.group(0), "url(%s)" % fname)
    font_css.append(rule)
icon_rule = re.search(r"\.material-symbols-outlined\{[^}]*\}", FONTS)
if icon_rule:
    font_css.append(icon_rule.group(0))

css = "\n".join(font_css) + "\n" + "\n".join(css_parts)
# Tailwind orders breakpoints ascending; the per-page union breaks that
# (a later page's md: rule would override an earlier page's xl: rule).
_media, _out, _i = [], [], 0
while True:
    _m = re.search(r'@media \(min-width: (\d+)px\)\{', css[_i:])
    if not _m:
        _out.append(css[_i:]); break
    _start = _i + _m.start(); _out.append(css[_i:_start])
    _depth, _j = 0, _start
    while _j < len(css):
        if css[_j] == '{': _depth += 1
        elif css[_j] == '}':
            _depth -= 1
            if _depth == 0: break
        _j += 1
    _media.append((int(_m.group(1)), css[_start:_j + 1])); _i = _j + 1
css = ''.join(_out) + '\n' + '\n'.join(b for _, b in sorted(_media, key=lambda x: x[0]))
# Panel root plumbing only (not design): fixed overlay covering LuCI,
# own scroll, page wrapper fills it. Tailwind preflight in the export
# already resets margins; scope the root so LuCI chrome stays covered.
css += """
#tippro-root{background:#E4E6EB;position:fixed!important;inset:0!important;z-index:2147483000!important;overflow-y:auto;overflow-x:hidden;margin:0;padding:0}
#tippro-root.dark{background:#16181D}
#tippro-root .tp-page{min-height:100%}
#tippro-root [hidden]{display:none!important}
"""
open(os.path.join(OUT, "stitch.css"), "w", encoding="utf-8").write(css)
js = "window.TP_TEMPLATES = " + json.dumps(templates, ensure_ascii=False) + ";\n"
open(os.path.join(OUT, "templates.js"), "w", encoding="utf-8").write(js)
print("templates.js", len(js), "stitch.css", len(css), "fonts", n)
for name in ORDER:
    print(name, len(templates[name]["html"]))
