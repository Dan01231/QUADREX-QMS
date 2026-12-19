#!/usr/bin/env python3
"""1.36: сборка src/model3d/vector-glyphs.js — контуры глифов для векторных шкал и надписей
(подмножество Liberation Sans 2.1.5 Regular/Bold → «QX Dial Sans», SIL OFL 1.1: docs/licenses/OFL-1.1.txt).
Запуск: python3 tools/fonts/extract-glyphs.py [Regular.ttf Bold.ttf]   (нужен пакет fontTools).
Чтобы добавить символ, допишите его в CHARS и пересоберите модуль: шаблон — tools/fonts/vector-glyphs.tpl.js,
метка __FONT__ заменяется JSON {upm, cap, xh, R:{ch:[adv, [[outer, hole, ...], ...]]}, B:{...}};
контур — строка команд M/L/Q в целых единицах шрифта (y вверх), триангуляция — THREE.ShapeGeometry в браузере."""
import json, sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

CHARS = "0123456789,.·-–/()%°+ abrcmsVAHPLNМПавходыклАВРИЙНОЕТКЛЮЧГСУМЗ₂²"
CHARS = ''.join(dict.fromkeys(CHARS))

class Rec(BasePen):
    def __init__(self, gs):
        super().__init__(gs); self.cs = []; self.cur = None
    def _moveTo(self, p): self.cur = [('M', p)]
    def _lineTo(self, p): self.cur.append(('L', p))
    def _qCurveToOne(self, p1, p2): self.cur.append(('Q', p1, p2))
    def _curveToOne(self, p1, p2, p3): self.cur.append(('C', p1, p2, p3))
    def _closePath(self):
        if self.cur and len(self.cur) > 1: self.cs.append(self.cur)
        self.cur = None
    _endPath = _closePath

def flat(c):
    pts = []; last = None
    for seg in c:
        if seg[0] in 'ML': last = seg[1]; pts.append(last)
        elif seg[0] == 'Q':
            (cx, cy), (x, y) = seg[1], seg[2]; x0, y0 = last
            for i in range(1, 9):
                t = i / 8; m = 1 - t
                pts.append((m*m*x0 + 2*m*t*cx + t*t*x, m*m*y0 + 2*m*t*cy + t*t*y))
            last = (x, y)
        else: raise SystemExit('cubic in TrueType?')
    return pts

def area(p):
    return sum(p[i][0]*p[(i+1) % len(p)][1] - p[(i+1) % len(p)][0]*p[i][1] for i in range(len(p))) / 2

def inside(pt, poly):
    x, y = pt; c = False; n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i+1) % n]
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1) + x1: c = not c
    return c

def enc(c):
    out = []
    for seg in c:
        if seg[0] in 'ML': out.append('%s%d %d' % (seg[0], round(seg[1][0]), round(seg[1][1])))
        else: out.append('Q%d %d %d %d' % (round(seg[1][0]), round(seg[1][1]), round(seg[2][0]), round(seg[2][1])))
    return ''.join(out)

def glyphs(path):
    f = TTFont(path); cm = f.getBestCmap(); gs = f.getGlyphSet(); hm = f['hmtx']
    res = {}
    for ch in CHARS:
        gn = cm[ord(ch)]; pen = Rec(gs); gs[gn].draw(pen)
        cs = pen.cs; P = [flat(c) for c in cs]; A = [area(p) for p in P]
        # глубина вложенности: чётная — тело, нечётная — отверстие
        depth = [sum(1 for j in range(len(cs)) if j != i and abs(A[j]) > abs(A[i]) and inside(P[i][0], P[j])) for i in range(len(cs))]
        groups = []
        for i in range(len(cs)):
            if depth[i] % 2: continue
            g = [enc(cs[i])]
            for k in range(len(cs)):
                if depth[k] == depth[i] + 1 and inside(P[k][0], P[i]):
                    # ближайший охватывающий контур именно i
                    owners = [j for j in range(len(cs)) if depth[j] == depth[k]-1 and inside(P[k][0], P[j])]
                    if min(owners, key=lambda j: abs(A[j])) == i: g.append(enc(cs[k]))
            groups.append(g)
        res[ch] = [hm[gn][0], groups]
    return res, f

HERE = pathlib.Path(__file__).resolve().parent
REG = sys.argv[1] if len(sys.argv) > 2 else '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
BLD = sys.argv[2] if len(sys.argv) > 2 else '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
R, f = glyphs(REG)
B, _ = glyphs(BLD)
os2 = f['OS/2']
data = {'upm': f['head'].unitsPerEm, 'cap': os2.sCapHeight, 'xh': os2.sxHeight, 'R': R, 'B': B}
s = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
out = HERE.parents[1] / 'src/model3d/vector-glyphs.js'
out.write_text((HERE / 'vector-glyphs.tpl.js').read_text(encoding='utf8').replace('__FONT__', s), encoding='utf8')
print(len(CHARS), 'chars', len(s), 'bytes ->', out)
