#!/usr/bin/env python3
"""Makes the website and the Chrome Web Store zip from the extension folder.

    python3 build.py                              website without a fixed address
    python3 build.py https://psychology.example.com/   the same, once the address is known (better for Google)
"""
import html as h, pathlib, re, shutil, sys, zipfile

root = pathlib.Path(__file__).resolve().parent
ext, out = root / 'extension', root / 'website'
url = sys.argv[1] if len(sys.argv) > 1 else ''
title = 'Trading Psychology Test: Free 3-Minute Discipline Score | TradingMonsterAI'
desc = 'Free trading psychology test. Get your discipline score out of 100, find the habit that costs you most, and check if you do what you say. Private, no sign-up.'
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
      <h2>What is a trading psychology score?</h2>
      <p>It turns your trading habits into a number from 0 to 100. This test covers five areas: following your plan, handling losses, patience, staying calm, and reviewing your trades.</p>
      <h2>What is revenge trading?</h2>
      <p>Entering again quickly after a loss to win the money back. These trades are often rushed and too big. A short break after every loss is a simple way to stop it.</p>
      <h2>What is FOMO in trading?</h2>
      <p>FOMO is the fear of missing out. It makes traders jump into a move late, often just before price turns back.</p>
      <h2>How can I become more disciplined?</h2>
      <p>Fix one habit at a time. Write a plan that starts with "If", such as: "If I lose a trade, then I leave the screen for 15 minutes." Then check every day if you kept it.</p>
    </section>

'''
def one(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

if out.exists():
    shutil.rmtree(out)
shutil.copytree(ext, out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html', 'background.js'))
page = (ext / 'popup.html').read_text(encoding='utf-8')
page = one(page, '<title>Trading Psychology Score</title>', head)
page = one(page, '<body>', '<body class="panel">\n  <h1 class="sr">Trading psychology test</h1>')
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
  <title>Privacy policy | TradingMonsterAI Trading Psychology Score</title>
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="./">Open the test</a></p>
</body>
</html>
''', encoding='utf-8')

# Pine: a second copy with the website name in the panel, for sharing outside TradingView.
clean = (root / 'pine' / 'trading_discipline_panel.pine').read_text(encoding='utf-8')
(root / 'pine' / 'trading_discipline_panel_branded.pine').write_text('// For your website, Telegram and Discord. Do not publish this copy on TradingView: its rules ban website names.\n'
    + one(clean, 'PANEL_TITLE = "Discipline"', 'PANEL_TITLE = "TradingMonsterAI.com"'), encoding='utf-8')

pack = root / 'trading-psychology-score-extension.zip'
with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ext.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ext))
print('Ready:', out, 'and', pack.name)
