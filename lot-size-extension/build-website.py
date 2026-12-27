#!/usr/bin/env python3
"""Makes the website version from the extension files, so both always match.

    python3 build-website.py                        for tradingmonsterai.com/lot-size-calculator
    python3 build-website.py render                 for Render (its own address, published from website/site)
    python3 build-website.py https://calc.example.com/   the same, once it has its own domain
"""
import html as h, pathlib, re, shutil, sys
from urllib.parse import urlparse

root = pathlib.Path(__file__).resolve().parent
url = sys.argv[1] if len(sys.argv) > 1 else 'https://tradingmonsterai.com/lot-size-calculator'
if url == 'render':
    url = ''  # address not known yet, so leave out the tags that need it
path = urlparse(url).path.strip('/')
base = f'/{path}/' if path else '/'
out = root / 'website' / (path or 'site')

title = 'Lot Size Calculator for Forex, Gold & Indices | TradingMonsterAI'
desc = 'Free lot size calculator for forex, gold, indices and crypto. Includes spread, commission and prop firm loss limits. No sign-up.'
head = f'''<title>{title}</title>
  <base href="{base}">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; form-action 'self'">
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="#0D1015">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{title.replace('&', '&amp;')}">
  <meta property="og:description" content="{desc}">'''.replace('Gold & Indices', 'Gold &amp; Indices')

if url:
    head += f'\n  <link rel="canonical" href="{url}">\n  <meta property="og:url" content="{url}">'

if out.exists():
    shutil.rmtree(out)
shutil.copytree(root / 'extension', out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html'))
html = (root / 'extension' / 'popup.html').read_text(encoding='utf-8')
old = '<title>TradingMonsterAI lot size calculator</title>'
assert html.count(old) == 1, 'title line not found in popup.html'
privacy = '      <a href="privacy.html">Privacy policy</a>\n'
html = html.replace('      <a id="rateLink"', privacy + '      <a id="rateLink"')
(out / 'index.html').write_text(html.replace(old, head).replace('<body>', '<body class="panel">\n  <h1 class="sr">Lot size calculator</h1>'), encoding='utf-8')

# privacy.html, from PRIVACY.md (headings, paragraphs, bullets and bold only)
body, in_list = [], False
for line in (root / 'PRIVACY.md').read_text(encoding='utf-8').splitlines():
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', h.escape(line.lstrip('#- ').strip()))
    if in_list and not line.startswith('- '):
        body.append('</ul>'); in_list = False
    if line.startswith('# '): body.append(f'<h1>{text}</h1>')
    elif line.startswith('- '):
        if not in_list: body.append('<ul>'); in_list = True
        body.append(f'<li>{text}</li>')
    elif text: body.append(f'<p>{text}</p>')
if in_list: body.append('</ul>')
(out / 'privacy.html').write_text(f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Privacy policy | TradingMonsterAI lot size calculator</title>
  <base href="{base}">
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="{base if path == '' else '/' + path}">Open the calculator</a></p>
</body>
</html>
''', encoding='utf-8')
print('Ready:', out)
