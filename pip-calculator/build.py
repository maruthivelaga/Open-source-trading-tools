#!/usr/bin/env python3
"""Makes the website and the Chrome Web Store zip from the extension folder.

    python3 build.py                              website without a fixed address
    python3 build.py https://pips.example.com/   the same, once the address is known (better for Google)
"""
import html as h, pathlib, re, shutil, sys, zipfile

root = pathlib.Path(__file__).resolve().parent
ext, out = root / 'extension', root / 'website'
url = sys.argv[1] if len(sys.argv) > 1 else ''
title = 'Pip Calculator: Pip Value for Forex, Gold, Indices and Crypto | TradingMonsterAI'
desc = 'Free pip calculator. See what one pip is worth for gold, forex, indices and crypto, count pips between two prices, and turn pips into money in 10 currencies.'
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
      <h2>What is a pip?</h2>
      <p>A pip is a small, standard price step. For most forex pairs it is the fourth decimal, 0.0001. For pairs with the Japanese yen it is the second decimal, 0.01.</p>
      <h2>How do I calculate pip value?</h2>
      <p>Multiply the pip size by the units in your trade. One lot of EURUSD is 100,000 units, so one pip is 100,000 x 0.0001 = 10 US dollars. If your account uses another currency, convert the result at today's exchange rate.</p>
      <h2>How many pips is a 1 dollar move in gold?</h2>
      <p>It depends on who you ask. Some brokers call 0.10 a pip, so 1 dollar is 10 pips. Others call 0.01 a pip, so 1 dollar is 100 pips. The money is the same: one lot of 100 ounces gains or loses 100 dollars.</p>
      <h2>What is the difference between a pip and a point?</h2>
      <p>In MetaTrader, a point is the last digit of the price. On most forex pairs, 10 points make 1 pip.</p>
    </section>

'''
def one(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

if out.exists():
    shutil.rmtree(out)
shutil.copytree(ext, out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html'))
page = (ext / 'popup.html').read_text(encoding='utf-8')
page = one(page, '<title>Pip Calculator</title>', head)
page = one(page, '<body>', '<body class="panel">\n  <h1 class="sr">Pip calculator</h1>')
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
  <title>Privacy policy | TradingMonsterAI Pip Calculator</title>
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="./">Open the pip calculator</a></p>
</body>
</html>
''', encoding='utf-8')

# Pine: a second copy with the website name in the panel, for sharing outside TradingView.
clean = (root / 'pine' / 'pip_ruler.pine').read_text(encoding='utf-8')
(root / 'store' / 'pip_ruler_branded.pine').write_text('// For your website, Telegram and Discord. Do not publish this copy on TradingView: its rules ban website names.\n'
    + one(clean, 'PANEL_TITLE = "Pip Calculator"', 'PANEL_TITLE = "TradingMonsterAI.com"'), encoding='utf-8')

pack = root / 'pip-calculator-extension.zip'
with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ext.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ext))
print('Ready:', out, 'and', pack.name)
