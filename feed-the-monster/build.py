#!/usr/bin/env python3
"""Makes the website and the Chrome Web Store zip from the extension folder.

    python3 build.py                              website without a fixed address
    python3 build.py https://monster.example.com/   the same, once the address is known (better for Google)
"""
import html as h, pathlib, re, shutil, sys, zipfile

root = pathlib.Path(__file__).resolve().parent
ext, out = root / 'extension', root / 'website'
url = sys.argv[1] if len(sys.argv) > 1 else ''
title = 'Feed the Monster: A Pet That Grows With Your Trading Discipline | TradingMonsterAI'
desc = 'Hatch a furry 3D monster and help it grow by keeping your trading rules. Free, private, no account. It remembers you, calms you down and celebrates your festivals.'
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
      <h2>How does it work?</h2>
      <p>You choose your trading rules. At the end of each day you tell your monster which ones you kept. Kept rules make it grow. Broken rules show on its body, and good days heal it again.</p>
      <h2>Why a monster and not a score?</h2>
      <p>Each rule shapes one body part. Revenge trades make its eyes red. Too many trades fill its belly. You see your weakest habit at a glance.</p>
      <h2>Does it reward trading more?</h2>
      <p>No. It grows from keeping rules, never from profit or from more trades. A weekday without a trade is a good day too.</p>
      <h2>What if I break a rule or miss a day?</h2>
      <p>Tell the truth and carry on. Honest check-ins still count, two missed weekdays a month are free, and your monster never dies or shrinks.</p>
      <h2>Is my data private?</h2>
      <p>Yes. Everything stays in your browser. There is no account.</p>
    </section>

'''
def one(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

if out.exists():
    shutil.rmtree(out)
shutil.copytree(ext, out, ignore=shutil.ignore_patterns('manifest.json', 'popup.html', 'background.js', 'float.js'))
page = (ext / 'popup.html').read_text(encoding='utf-8')
page = one(page, '<title>Feed the Monster</title>', head)
page = one(page, '<body>', '<body class="panel">\n  <h1 class="sr">Feed the Monster</h1>')
page = one(page, '  </main>', about.rstrip() + '\n    <p class="about"><a href="privacy.html">Privacy policy</a></p>\n  </main>')
(out / 'index.html').write_text(page, encoding='utf-8')

# One file that puts the floating monster on any page of your own website.
widget = out / 'widget'
widget.mkdir()
parts = [(ext / f).read_text(encoding='utf-8') for f in ('brand.js', 'content.js', 'engine.js', 'monster.js', 'float.js')]
(widget / 'monster-widget.js').write_text('/* TradingMonsterAI: the floating monster. Made by build.py. */\nif (!window.MonsterWidget) {\nwindow.MonsterWidget = { page: (document.currentScript && document.currentScript.dataset.page) || "" };\n' + '\n'.join(parts) + '\n}\n', encoding='utf-8')
(widget / 'index.html').write_text('''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A Monster on Your Page | TradingMonsterAI</title>
  <link rel="icon" href="../icons/icon32.png">
  <link rel="stylesheet" href="../styles.css">
</head>
<body class="page">
<h1>It lives on the page</h1>
<p>Look at the right edge. Pick the monster up and drop it on the left, right or bottom edge. Click it to feed it or talk.</p>
<p><a href="../">See your monster's whole story</a></p>
<script src="monster-widget.js" data-page="../" defer></script>
</body>
</html>
''', encoding='utf-8')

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
  <title>Privacy policy | TradingMonsterAI Feed the Monster</title>
  <link rel="icon" href="icons/icon32.png">
  <link rel="stylesheet" href="styles.css">
</head>
<body class="page">
{chr(10).join(body)}
<p><a href="./">Meet your monster</a></p>
</body>
</html>
''', encoding='utf-8')

# Pine: a second copy with the website name in the panel, for sharing outside TradingView.
clean = (root / 'pine' / 'chart_monster.pine').read_text(encoding='utf-8')
(root / 'pine' / 'chart_monster_branded.pine').write_text('// For your website, Telegram and Discord. Do not publish this copy on TradingView: its rules ban website names.\n'
    + one(clean, 'PANEL_TITLE = "Chart Monster"', 'PANEL_TITLE = "TradingMonsterAI.com"'), encoding='utf-8')

pack = root / 'feed-the-monster-extension.zip'
with zipfile.ZipFile(pack, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(ext.rglob('*')):
        if f.is_file(): z.write(f, f.relative_to(ext))
print('Ready:', out, 'and', pack.name)
