"""Draws the app icons in public/icons from the tortie art. Needs Pillow.

Run from the project root: python3 scripts/make-icons.py
"""

from PIL import Image

PAPER = (246, 242, 233, 255)
SOURCE = 'public/mascot/png/tortie-sitting.png'
OUT = 'public/icons'

cat = Image.open(SOURCE).convert('RGBA')
cat = cat.crop(cat.getchannel('A').getbbox())
# The face alone stays readable at favicon size.
head = cat.crop((0, 0, cat.width, round(cat.height * 0.52)))


def icon(art, size, fill):
    """Centres the art on paper, its longer side filling `fill` of the icon."""
    scale = size * fill / max(art.size)
    resized = art.resize(
        (round(art.width * scale), round(art.height * scale)), Image.LANCZOS
    )
    canvas = Image.new('RGBA', (size, size), PAPER)
    canvas.alpha_composite(
        resized, ((size - resized.width) // 2, (size - resized.height) // 2)
    )
    return canvas.convert('RGB')


icon(cat, 192, 0.82).save(f'{OUT}/icon-192.png', optimize=True)
icon(cat, 512, 0.82).save(f'{OUT}/icon-512.png', optimize=True)
# Maskable icons may be cut to a circle 80% wide, so the art sits well inside.
icon(cat, 512, 0.64).save(f'{OUT}/icon-maskable-512.png', optimize=True)
icon(cat, 180, 0.80).save(f'{OUT}/apple-touch-icon.png', optimize=True)
favicon = icon(head, 32, 0.94)
favicon.save(f'{OUT}/favicon-32.png', optimize=True)
favicon.save('public/favicon.ico', sizes=[(32, 32)])
