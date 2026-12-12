"""The reader's icon for webOS: app/icon.png (80 x 80) and app/largeIcon.png
(130 x 130) - what appinfo.json's "icon" and "largeIcon" name (LG's sizes;
the store's own 400 x 400 picture is uploaded apart).

The drawing is EpubReader's (Epubunum's tools/make_icons.py, copied - each
reader keeps its own copy): the navy tile, an open cream book with one
word lit amber, the amber play badge in the lower right. The launcher
shows the icon on appinfo.json's "iconColor", the same navy.

Run from the repository root (Pillow):
  python3 tools/make_icons.py
"""
from PIL import Image, ImageDraw

NAVY = (28, 52, 84, 255)
DARK = (12, 42, 87, 255)
CREAM = (251, 247, 239, 255)
CREAM2 = (236, 230, 218, 255)
GREY = (151, 151, 151, 255)
AMBER = (255, 190, 40, 255)

SS = 4  # drawn this many times larger, then scaled down

# the badge: centre and radius, fractions of the tile
BADGE_X, BADGE_Y, BADGE_R = 0.72, 0.70, 0.20

# the files: size, name
FILES = [(80, 'app/icon.png'), (130, 'app/largeIcon.png')]


def reader(size):
    """The reader's icon, size x size."""
    big = size * SS
    im = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    def f(v):
        return round(v * big)

    def box(x0, y0, x1, y1):
        return [f(x0), f(y0), f(x1), f(y1)]

    def pts(points):
        return [(f(x), f(y)) for x, y in points]

    # the tile
    d.rounded_rectangle(box(0.04, 0.04, 0.96, 0.96), radius=f(0.18), fill=NAVY)
    # the open book: two pages, a slight fold in the middle, the spine's shadow
    top, bottom = 0.16, 0.70
    d.polygon(pts([(0.12, top), (0.48, top + 0.03), (0.48, bottom + 0.03), (0.12, bottom)]), fill=CREAM)
    d.polygon(pts([(0.52, top + 0.03), (0.88, top), (0.88, bottom), (0.52, bottom + 0.03)]), fill=CREAM)
    d.polygon(pts([(0.48, top + 0.03), (0.52, top + 0.03), (0.52, bottom + 0.03), (0.48, bottom + 0.03)]),
              fill=CREAM2)
    # the left page's lines
    for i in range(4):
        y = top + 0.08 + i * 0.10
        d.rectangle(box(0.18, y, 0.42, y + 0.035), fill=GREY)
    # the right page's lines, the second with a word lit amber
    x0, x1 = 0.58, 0.82
    for i in range(3):
        y = top + 0.03 + 0.06 + i * 0.10
        if i == 1:
            d.rectangle(box(x0, y, x0 + 0.06, y + 0.035), fill=GREY)
            d.rounded_rectangle(box(x0 + 0.08, y - 0.01, x1, y + 0.045), radius=f(0.015), fill=AMBER)
        else:
            d.rectangle(box(x0, y, x1, y + 0.035), fill=GREY)
    # the badge: an amber disc in a navy ring, a play triangle in it
    cx, cy, r, ring = BADGE_X, BADGE_Y, BADGE_R, 0.03
    d.ellipse(box(cx - r - ring, cy - r - ring, cx + r + ring, cy + r + ring), fill=NAVY)
    d.ellipse(box(cx - r, cy - r, cx + r, cy + r), fill=AMBER)
    t = r * 0.55
    d.polygon(pts([(cx - t * 0.55, cy - t), (cx - t * 0.55, cy + t), (cx + t * 0.95, cy)]), fill=DARK)
    return im.resize((size, size), Image.LANCZOS)


def main():
    for size, name in FILES:
        reader(size).save(name)
        print(name, '%d x %d' % (size, size))


if __name__ == '__main__':
    main()
