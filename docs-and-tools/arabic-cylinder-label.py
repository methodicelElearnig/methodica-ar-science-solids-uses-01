"""Component 01, s14: the measuring cylinder carried a Hebrew label baked into the picture ("volume (mm)").
This paints it out and writes the Arabic label, with the unit the screen itself uses (cubic millimetres).
Run once from the unit root, on the re-encoded file of the Hebrew unit (sha1 c1e1636e...). It updates media-map.json, so
the platform pass keeps the result. The label is written with the joined letter
forms in visual order, so Pillow needs no Arabic shaping library.   python -I -X utf8 docs-and-tools/arabic-cylinder-label.py"""
import hashlib, io, json, pathlib, sys
from PIL import Image, ImageDraw, ImageFont

KEY = 'methodica-ar-science-solids-uses-01-01/assets/img/microscopic-cylinder.png'
HEBREW_SHA1 = 'c1e1636eaa687998f0e83546907b298fa203da4d'
LABEL = '(\u00b3\ufee2\ufee0\ufee3) \ufee2\ufea0\ufea4\ufedf\ufe8d'      # al-hajm (mlm3)
ROOT = pathlib.Path(__file__).resolve().parent.parent
p, mp = ROOT / KEY, ROOT / 'docs-and-tools/platform-pass/media-map.json'
if hashlib.sha1(p.read_bytes()).hexdigest() != HEBREW_SHA1:
    sys.exit('not the Hebrew file: nothing done')
src = Image.open(p)
im = src.convert('RGBA')
before = im.copy()
px, (y0, y1) = im.load(), (55, 90)          # the label sits between these two clean rows
for x in range(300, 416):
    a, b = px[x, y0], px[x, y1]
    for y in range(y0 + 1, y1):
        k = (y - y0) / (y1 - y0)
        px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(4))
S = 4                                        # drawn at 4x and reduced, for clean edges
layer = Image.new('RGBA', (im.width * S, im.height * S), (0, 0, 0, 0))
ImageDraw.Draw(layer).text((411 * S, 72 * S), LABEL, font=ImageFont.truetype('arialbd.ttf', 25 * S), fill=(17, 17, 17, 255), anchor='rm')
im.alpha_composite(layer.resize(im.size, Image.LANCZOS))
# only the changed pixels are written, each as the nearest colour of the picture's own palette: the rest stays as it was
idx, old, new = src.load(), before.load(), im.load()
pal = {}
for y in range(src.height):
    for x in range(src.width):
        pal.setdefault(idx[x, y], old[x, y])
for y in range(y0, y1 + 1):
    for x in range(300, 416):
        if new[x, y] != old[x, y]:
            idx[x, y] = min(pal, key=lambda k: sum((pal[k][i] - new[x, y][i]) ** 2 for i in range(4)))
buf = io.BytesIO()
src.save(buf, 'PNG', optimize=True)
p.write_bytes(buf.getvalue())
raw = mp.read_text('utf-8')
assert raw.count(HEBREW_SHA1) == 1
mp.write_bytes(raw.replace(HEBREW_SHA1, hashlib.sha1(buf.getvalue()).hexdigest()).encode('utf-8'))
print('done', len(buf.getvalue()), 'bytes')
