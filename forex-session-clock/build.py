#!/usr/bin/env python3
"""Makes the website and the Chrome Web Store zip from the extension folder.

    python3 build.py                              website without a fixed address
    python3 build.py https://sessions.example.com/   the same, once the address is known (better for Google)
"""
import html as h, pathlib, re, shutil, sys, zipfile

root = pathlib.Path(__file__).resolve().parent
ext, out = root / 'extension', root / 'website'
url = sys.argv[1] if len(sys.argv) > 1 else ''
title = 'Forex Market Hours: Live Session Clock in Your Time | TradingMonsterAI'
desc = 'Live forex session clock for Sydney, Tokyo, London and New York in your time zone. See the busiest hours for your pair, clock changes and bank holidays.'
head = f'''<title>{title}</title>
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; object-src 'none'; form-action 'self'">
  <meta name="description" content="{desc}">
  <meta name="theme-color" content="#0D1015">
  <meta property="og:type" content="website">
  <meta property="og:title" content="{title}">
  <meta property="og:description" content="{desc}">'''
if url:
    head += f'\n  <link rel="canonical" href="{url}">\n  <meta property="og:url" content="{url}">'
about = '''    <section class="about">
      <h2>What are the forex market hours?</h2>
      <p>Forex trades from Sunday 5 pm to Friday 5 pm, New York time. It has no single exchange, so traders use the working hours of four cities:</p>
      <p>Sydney 7 am to 4 pm, Tokyo 9 am to 6 pm, London 8 am to 5 pm and New York 8 am to 5 pm, each in its own local time.</p>
      <h2>When is forex busiest?</h2>
      <p>Usually while London and New York are both open. That is 8 am to 12 pm in New York for most of the year. It lasts an hour longer in the few weeks each spring and autumn when the US and UK have not both changed their clocks.</p>
      <h2>Why do spreads widen at 5 pm New York time?</h2>
      <p>The trading day ends and fewer banks quote prices for a while. The clock marks 4:55 pm to 6 pm New York time in red.</p>
    </section>

'''
def one(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

if out.exists():
    shutil.rmtree(out)
shutil.copytree(ext, out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html', 'background.js'))
page = (ext / 'popup.html').read_text(encoding='utf-8')
page = one(page, '<title>Forex Session Clock</title>', head)
page = one(page, '<body>', '<body class="panel">\n  <h1 class="sr">Forex session clock</h1>')
page = one(page, '    <footer class="foot">\n', about + '    <footer class="foot">\n      <a href="privacy.html">Privacy policy</a>\n')
(out / 'index.html').write_text(page, encoding='utf-8')

body, in_list = [], False
for line in (root / 'PRIVACY.md').read_text(encoding='utf-8').splitlines():
    text = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', h.escape(line.lstrip('#- ').strip()))
    if in_list and not line.startswith('- '): body.append('</ul>'); in_list = False
    if line.startswith('## '): body.append(f'<h2>{text}</h2>')
    elif line.startswith('# '): body.append(f'<h1>{text}</h1>')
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
  <title>Privacy policy | TradingMonsterAI Forex Session Clock</title>
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="./">Open the session clock</a></p>
</body>
</html>
''', encoding='utf-8')

# Pine: a second copy with the website name in the panel, for sharing outside TradingView.
clean = (root / 'pine' / 'forex_session_clock.pine').read_text(encoding='utf-8')
(root / 'pine' / 'forex_session_clock_branded.pine').write_text('// For your website, Telegram and Discord. Do not publish this copy on TradingView: its rules ban website names.\n'
    + one(clean, 'PANEL_TITLE = "Session Clock"', 'PANEL_TITLE = "Session Clock   |   TradingMonsterAI.com"'), encoding='utf-8')

pack = root / 'forex-session-clock-extension.zip'
with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ext.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ext))
print('Ready:', out, 'and', pack.name)
