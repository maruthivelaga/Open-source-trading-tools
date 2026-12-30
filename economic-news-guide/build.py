#!/usr/bin/env python3
"""Makes the website and the Chrome Web Store zip from the extension folder.

    python3 build.py                              website without a fixed address
    python3 build.py https://news.example.com/   the same, once the address is known (better for Google)
"""
import html as h, pathlib, re, shutil, sys, zipfile

root = pathlib.Path(__file__).resolve().parent
ext, out = root / 'extension', root / 'website'
url = sys.argv[1] if len(sys.argv) > 1 else ''
title = 'Economic News Guide for Traders: What CPI, NFP and Fed News Means | TradingMonsterAI'
desc = 'See the next big economic news for gold, forex and indices in your time, what a higher or lower result usually means, and when not to trade.'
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
      <h2>What does economic news do to prices?</h2>
      <p>Traders compare each result with the forecast. A result that surprises them can move prices within seconds. A result close to the forecast usually moves them less.</p>
      <h2>Why does gold often fall after strong US news?</h2>
      <p>Strong US numbers often lift the dollar and interest rates. Gold is priced in dollars and pays no interest, so both tend to weigh on it. It does not happen every time.</p>
      <h2>Which releases matter most?</h2>
      <p>Interest rate decisions, inflation (CPI) and jobs reports, such as US non-farm payrolls (NFP). For oil, the weekly US crude stocks report matters too.</p>
      <h2>Why do some traders stay out around news?</h2>
      <p>Spreads can widen and a stop loss can fill at a worse price. Some prop firms also forbid opening or closing trades within a few minutes of certain releases.</p>
    </section>

'''
def one(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

if out.exists():
    shutil.rmtree(out)
shutil.copytree(ext, out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html', 'background.js'))
page = (ext / 'popup.html').read_text(encoding='utf-8')
page = one(page, '<title>Economic News Guide</title>', head)
page = one(page, '<body>', '<body class="panel">\n  <h1 class="sr">Economic news guide</h1>')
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
  <title>Privacy policy | TradingMonsterAI Economic News Guide</title>
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="./">Open the news guide</a></p>
</body>
</html>
''', encoding='utf-8')

# Pine: a second copy with the website name in the panel, for sharing outside TradingView.
clean = (root / 'pine' / 'economic_news_guide.pine').read_text(encoding='utf-8')
(root / 'pine' / 'economic_news_guide_branded.pine').write_text('// For your website, Telegram and Discord. Do not publish this copy on TradingView: its rules ban website names.\n'
    + one(clean, 'PANEL_TITLE = "Economic News"', 'PANEL_TITLE = "TradingMonsterAI.com"'), encoding='utf-8')

pack = root / 'economic-news-guide-extension.zip'
with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ext.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ext))
print('Ready:', out, 'and', pack.name)
