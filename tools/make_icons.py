"""The reader's icon for webOS: app/icon.png (80 x 80) and app/largeIcon.png
(130 x 130) - what appinfo.json's "icon" and "largeIcon" name (LG's sizes;
used on the TV only) - and store/icon-512.png, the LG Content Store's own
icon, uploaded apart in Seller Lounge (zip 43: "Upload 400 x 400 pixels
and greater icons only" - the 80 x 80 of appinfo.json was refused there;
zip 45: 512 x 512 - the owner, "it says minimum").
store/ is not packaged (ares-package packs app/ only).

The drawing is EpubReader's (Epubunum's tools/make_icons.py, copied - each
reader keeps its own copy): the navy tile, an open cream book with one
word lit amber, the amber play badge in the lower right. The launcher
shows the icon on appinfo.json's "iconColor" - the same navy, #1c3454
(zip 49; zip 44 had made it #1e1e1e, and Seller Lounge wants the icon's
background and the tile one colour). A Navy theme to match is owed to
Epubunum's reader-themes.json (CLAUDE.md, the owed list).

Run from the repository root (Pillow):
  python3 tools/make_icons.py
"""
import random

from PIL import Image, ImageDraw, ImageFont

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
FILES = [(80, 'app/icon.png'), (130, 'app/largeIcon.png'), (512, 'store/icon-512.png')]
# the splash screen's background (appinfo's splashBackground; also uploaded in Seller Lounge): splash() below
SPLASH = 'app/splash.png'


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

    # the tile: THE WHOLE SQUARE since zip 49 (Seller Lounge: "Background colors of icon and tile must be
    # same", no gradation - the rounded tile on transparent corners was not; the tile colour is appinfo's
    # iconColor, this navy)
    d.rectangle([0, 0, big, big], fill=NAVY)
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


# the splash screen: its size, drawn at S times, the colours beside NAVY / CREAM / AMBER, the fonts' folder
W, H, S = 1920, 1080, 2
DEEP = (16, 29, 51)
FONT = '/usr/share/fonts/opentype/inter/'


def splash():
    """The splash screen (zip 50 - the owner, 23:13: the title "epubunum Reader", the strap-line "You've seen
    the Film, now Watch the Book" and some library image): the navy; the title cream and amber, the line under
    it; a shelf of books along the foot, one lit amber. Drawn at 2x with Inter (SIL Open Font Licence) - None
    where Inter is not installed (the kept app/splash.png stays)."""
    import os
    if not os.path.exists(FONT + 'InterDisplay-Bold.otf'):
        return None
    big = Image.new('RGB', (W * S, H * S), NAVY[:3])
    d = ImageDraw.Draw(big)
    f = lambda v: int(v * S)
    # the title: "epubunum" cream, "Reader" amber
    t1 = ImageFont.truetype(FONT + 'InterDisplay-Bold.otf', f(132))
    t2 = ImageFont.truetype(FONT + 'InterDisplay-SemiBold.otf', f(132))
    a, b = 'epubunum ', 'Reader'
    wa = d.textlength(a, font=t1); wb = d.textlength(b, font=t2)
    x = (W * S - wa - wb) / 2; y = f(150)
    d.text((x, y), a, font=t1, fill=CREAM[:3])
    d.text((x + wa, y), b, font=t2, fill=AMBER[:3])
    # the strap-line
    st = ImageFont.truetype(FONT + 'InterDisplay-MediumItalic.otf', f(56))
    line = 'You\u2019ve seen the Film, now Watch the Book'
    wl = d.textlength(line, font=st)
    d.text(((W * S - wl) / 2, f(330)), line, font=st, fill=(214, 222, 234))
    # the library: a shelf of spines along the foot, one lit amber (the book being read)
    rnd = random.Random(7)
    palette = [(122, 46, 46), (150, 64, 52), (60, 96, 74), (44, 80, 120), (198, 186, 160), (92, 62, 104),
               (176, 120, 60), (70, 70, 90), (140, 150, 120), (210, 200, 182), (110, 40, 60), (48, 110, 120)]
    shelf_y = 960
    d.rectangle([0, f(shelf_y), W * S, f(shelf_y + 22)], fill=DEEP)
    x = 60.0
    lit_at = 1010
    while x < W - 60:
        w = rnd.choice([34, 38, 42, 46, 52, 58, 64])
        h = rnd.choice([250, 270, 290, 310, 330, 350, 300, 320])
        lit = abs(x - lit_at) < 30 and w >= 40
        col = AMBER[:3] if lit else rnd.choice(palette)
        top = shelf_y - h
        d.rounded_rectangle([f(x), f(top), f(x + w - 4), f(shelf_y)], radius=f(4), fill=col)
        # bands on the spine
        band = tuple(max(0, c - 40) for c in col)
        d.rectangle([f(x), f(top + 28), f(x + w - 4), f(top + 36)], fill=band)
        d.rectangle([f(x), f(shelf_y - 44), f(x + w - 4), f(shelf_y - 36)], fill=band)
        if lit:
            lit_at = -1000
        x += w + rnd.choice([0, 2, 4])
        if rnd.random() < 0.03 and x > 300:
            x += 60   # a gap
    # a soft glow round the lit book
    out = big.resize((W, H), Image.LANCZOS)
    return out


def inline_splash():
    """The splash IN app/index.html, as a data: address (zip 53 - the owner, 23:38: "splash, entire screen went
    the background colour, splash, app": a picture in a file of its own came a moment after the page's first
    paint; one inside the page is in it). Its <img id="splashimg" src="..."> rewritten from app/splash.png."""
    import base64
    import re
    with open(SPLASH, 'rb') as f:
        data = base64.b64encode(f.read()).decode('ascii')
    with open('app/index.html', encoding='utf-8') as f:
        html = f.read()
    html, n = re.subn(r'<img id="splashimg" src="[^"]*"', '<img id="splashimg" src="data:image/png;base64,' + data + '"',
                      html)
    if n != 1:
        raise SystemExit('app/index.html: no <img id="splashimg" src="..."> to write the splash into')
    with open('app/index.html', 'w', encoding='utf-8') as f:
        f.write(html)
    print('app/index.html', 'the splash inside it (%d KB)' % (len(data) // 1024))


def main():
    import os
    os.makedirs('store', exist_ok=True)
    for size, name in FILES:
        # (no transparency: a store icon must be its tile colour to the edge)
        reader(size).convert('RGB').save(name)
        print(name, '%d x %d' % (size, size))
    made = splash()
    if made:
        # 128 colours, no dither (flat colours and the title's edges: 35 KB, not 109)
        made.quantize(colors=128, method=Image.MEDIANCUT, dither=Image.NONE).save(SPLASH, optimize=True)
        print(SPLASH, '1920 x 1080')
    else:
        print(SPLASH, 'kept (Inter is not installed here)')
    inline_splash()


if __name__ == '__main__':
    main()
