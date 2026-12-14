"""Build the sample's OFL handwriting subset and five drawn simplified glyphs.

Usage: python3 scripts/make-handwriting.py /path/to/ChenYuluoyan-2.0-Thin.ttf
The editable strokes below use a 100-unit square, with y increasing downward.
"""
import math
import sys
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.basePen import BasePen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

STROKES = {
    '紧': [
        'M20 10 Q21 22 20 36', 'M35 7 Q34 23 35 35',
        'M48 14 Q64 12 82 10 Q77 29 49 38',
        'M52 20 Q64 31 84 37',
        'M50 42 Q43 48 34 53 L52 52',
        'M63 44 Q51 57 29 64 Q52 61 74 58',
        'M67 52 Q76 56 80 64',
        'M54 64 Q55 77 52 86 L44 82',
        'M40 71 Q33 78 23 82', 'M66 69 Q73 73 81 80',
    ],
    '绝': [
        'M28 11 Q23 25 14 33 L32 29',
        'M35 25 Q28 41 13 49 L35 44',
        'M11 65 Q24 59 37 55',
        'M62 11 Q57 23 47 31',
        'M60 21 L80 18 Q76 28 68 35',
        'M49 37 L84 33 L83 54 L50 57 L49 37',
        'M67 36 Q66 46 66 55',
        'M49 51 Q47 66 49 77 Q52 85 71 82 L87 78 Q90 75 90 68',
    ],
    '对': [
        'M12 24 L46 21 Q43 46 13 67',
        'M18 35 Q36 51 48 63',
        'M48 31 Q66 28 89 26',
        'M75 10 Q76 52 72 81 Q71 88 62 82',
        'M53 42 Q59 45 63 52',
    ],
    '讲': [
        'M14 12 Q19 15 22 21',
        'M9 34 L24 30 Q22 50 21 68 L34 56',
        'M42 28 L88 22', 'M39 50 L90 44',
        'M54 13 Q60 62 42 82', 'M76 8 Q77 40 77 80',
    ],
    '给': [
        'M28 11 Q23 25 14 33 L32 29',
        'M35 25 Q28 41 13 49 L35 44',
        'M11 65 Q24 59 37 55',
        'M65 10 Q59 28 43 40',
        'M65 15 Q76 29 91 35', 'M55 38 L78 34',
        'M49 52 L83 48 L82 73 L51 77 L49 52',
    ],
}

class SamplePen(BasePen):
    def __init__(self):
        super().__init__(None)
        self.strokes = []

    def _moveTo(self, p):
        self.strokes.append([p])

    def _lineTo(self, p):
        self.strokes[-1].append(p)

    def _curveToOne(self, a, b, c):
        p = self._getCurrentPoint()
        for i in range(1, 19):
            t = i / 18
            self.strokes[-1].append(tuple(
                (1-t)**3*p[j] + 3*(1-t)**2*t*a[j]
                + 3*(1-t)*t*t*b[j] + t**3*c[j] for j in range(2)))

    def _qCurveToOne(self, a, b):
        p = self._getCurrentPoint()
        for i in range(1, 15):
            t = i / 14
            self.strokes[-1].append(tuple(
                (1-t)**2*p[j] + 2*(1-t)*t*a[j] + t*t*b[j]
                for j in range(2)))

    def _closePath(self):
        self.strokes[-1].append(self.strokes[-1][0])

    def _endPath(self):
        pass

def outline(points, width=3.7):
    """Expand a pen stroke with round ends and a gentle change in width."""
    pts = [points[0]]
    for p in points[1:]:
        if math.dist(pts[-1], p) > .001:
            pts.append(p)
    left, right = [], []
    angles = []
    for i, p in enumerate(pts):
        a, b = pts[max(0, i-1)], pts[min(len(pts)-1, i+1)]
        theta = math.atan2(b[1]-a[1], b[0]-a[0])
        angles.append(theta)
        r = width / 2 * (.9 + .1 * math.sin(i / max(1,len(pts)-1) * math.pi))
        n = (-math.sin(theta)*r, math.cos(theta)*r)
        left.append((p[0]+n[0], p[1]+n[1]))
        right.append((p[0]-n[0], p[1]-n[1]))
    r = width / 2 * .9
    def cap(p, start):
        return [(p[0]+r*math.cos(start-i*math.pi/8),
                 p[1]+r*math.sin(start-i*math.pi/8)) for i in range(1,8)]
    return left + cap(pts[-1], angles[-1]+math.pi/2) + list(reversed(right)) + cap(pts[0], angles[0]-math.pi/2)

font = TTFont(sys.argv[1])
scale = font['head'].unitsPerEm / 100
original_glyphs = font.getGlyphSet()
original_cmap = font.getBestCmap()
# Reuse the original writer's pen shapes where a full handwritten part exists.
# Only the missing simplified structures need the rounded custom strokes.
PARTS = {
    '紧': [('丨',(18,8,23,37)), ('丨',(33,6,38,36)),
           ('又',(45,8,87,38)), ('糸',(19,43,86,88))],
    '绝': [('色',(43,10,95,85))],
    '对': [('又',(9,20,53,76)), ('寸',(46,8,94,86))],
    '讲': [('井',(39,10,94,84))],
    '给': [('合',(43,8,95,83))],
}
CUSTOM_COUNTS = {'紧':0, '绝':3, '对':0, '讲':2, '给':3}
for character, paths in STROKES.items():
    pen = TTGlyphPen(None)
    for part, (left, top, right, bottom) in PARTS[character]:
        glyph = original_glyphs[original_cmap[ord(part)]]
        bounds = BoundsPen(original_glyphs)
        glyph.draw(bounds)
        x0,y0,x1,y1 = bounds.bounds
        sx = (right-left)*scale/(x1-x0)
        sy = (bottom-top)*scale/(y1-y0)
        matrix = (sx,0,0,sy,left*scale-x0*sx,(80-bottom)*scale-y0*sy)
        glyph.draw(TransformPen(pen, matrix))
    for path in paths[:CUSTOM_COUNTS[character]]:
        sampled = SamplePen()
        parse_path(path, sampled)
        for stroke in sampled.strokes:
            polygon = [(x*scale, (80-y)*scale) for x,y in outline(stroke)]
            # TrueType's outer contours use clockwise winding.
            if sum(polygon[i][0]*polygon[(i+1)%len(polygon)][1]
                   - polygon[(i+1)%len(polygon)][0]*polygon[i][1]
                   for i in range(len(polygon))) > 0:
                polygon.reverse()
            pen.moveTo(polygon[0])
            for point in polygon[1:]:
                pen.lineTo(point)
            pen.closePath()
    name = 'breeze' + str(ord(character))
    font['glyf'][name] = pen.glyph()
    font['hmtx'][name] = (1024, 85)
    if 'vmtx' in font:
        font['vmtx'][name] = (1329, 230)
    order = font.getGlyphOrder()
    if name not in order:
        font.setGlyphOrder(order + [name])
    for table in font['cmap'].tables:
        if table.isUnicode():
            table.cmap[ord(character)] = name

copy = '我和我最后的倔强握紧双手绝对不放下一站是不是天堂愿望讲给我听'
options = subset.Options()
options.hinting = False
subsetter = subset.Subsetter(options=options)
subsetter.populate(text=copy)
subsetter.subset(font)
for entry in font['name'].names:
    if entry.nameID in (1, 4, 6, 16):
        entry.string = 'BreezeLetters'.encode(entry.getEncoding())
    elif entry.nameID == 3:
        entry.string = 'BreezeLetters-2026-LyricSample'.encode(entry.getEncoding())
font.save(Path(__file__).resolve().parents[1] / 'assets/fonts/breeze-handwriting.ttf')
