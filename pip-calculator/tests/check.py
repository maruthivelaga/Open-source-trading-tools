"""The same sums written separately in Python with exact fractions. Reads cases on stdin, prints answers. Used by engine.test.js."""
import json, sys
from fractions import Fraction as F
def f(x): return F(str(x))
D = json.load(sys.stdin); per = {k: f(v) for k, v in D['perUSD'].items()}; order = D['order']
def cross(q, a):
    if q == a: return F(1)
    x, y = (q, a) if order.index(q) < order.index(a) else (a, q)
    v = f(float('%.5g' % float(per[y] / per[x])))       # the rate as shown on screen
    return v if x == q else 1 / v
out = []
for c in D['cases']:
    units = f(c['contract']) * f(c['lots']); r = cross(c['quote'], c['acct'])
    move = (f(c['to']) - f(c['from'])) * c['dir']
    end = 1 / f(c['to']) if c['base'] == c['acct'] else r
    out.append([float(units * f(c['pip']) * r), float(move / f(c['pip'])), float(move * units * end)])
print(json.dumps(out))
