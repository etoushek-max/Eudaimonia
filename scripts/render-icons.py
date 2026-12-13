"""Render the app icons from Theo's drawing (assets/images/theo.svg) with headless Microsoft Edge.

Run from the project folder:  python scripts/render-icons.py
Needs Edge (standard on Windows) and Pillow. Writes the icon PNGs into assets/images/.
"""
import os
import re
import subprocess
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMAGES = os.path.join(ROOT, 'assets', 'images')
EDGE = next(
    p
    for p in [
        r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
        r'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    ]
    if os.path.exists(p)
)

PEACH = '#FFE9DC'  # Theo's background in the app
TERRACOTTA = '#E8825F'  # splash screen colour

with open(os.path.join(IMAGES, 'theo.svg'), encoding='utf8') as f:
    THEO = re.search(r'<g id="theo">.*</g>', f.read(), re.S).group(0)


def medallion(fill=PEACH):
    """Theo inside a round frame (his toga clipped to the circle), centred on 0..100."""
    return (
        f'<defs><clipPath id="c"><circle cx="50" cy="50" r="49"/></clipPath></defs>'
        f'<circle cx="50" cy="50" r="49" fill="{fill}"/><g clip-path="url(#c)">{THEO}</g>'
    )


def render(name, size, view_box, body, background=None):
    bg = f'<rect x="-500" y="-500" width="1100" height="1100" fill="{background}"/>' if background else ''
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{view_box}">'
        f'{bg}{body}</svg>'
    )
    html = (
        '<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">'
        f'{svg}</body></html>'
    )
    with tempfile.TemporaryDirectory() as tmp:
        page = os.path.join(tmp, 'icon.html')
        shot = os.path.join(tmp, 'shot.png')
        with open(page, 'w', encoding='utf8') as f:
            f.write(html)
        subprocess.run(
            [
                EDGE,
                '--headless',
                '--disable-gpu',
                '--hide-scrollbars',
                '--default-background-color=00000000',
                f'--window-size={size},{size}',
                f'--screenshot={shot}',
                'file:///' + page.replace('\\', '/'),
            ],
            check=True,
            capture_output=True,
        )
        img = Image.open(shot).convert('RGBA').crop((0, 0, size, size))
        img.save(os.path.join(IMAGES, name))
    print('wrote', name)


# iOS / default app icon: full-bleed peach, Theo's bust filling the square (must be opaque).
render('icon.png', 1024, '7 13 86 86', THEO, background=PEACH)
# Android adaptive icon: terracotta background, Theo's medallion inside the safe zone.
render('android-icon-background.png', 512, '0 0 100 100', '', background=TERRACOTTA)
render('android-icon-foreground.png', 512, '-32 -32 164 164', medallion())
# Android themed (monochrome) icon: the system tints the shape, so Theo's bust as one silhouette in a ring.
silhouette = re.sub(r'(fill|stroke)="#[0-9A-Fa-f]{6}"', r'\1="#000000"', THEO).replace('opacity="0.45"', 'opacity="0"')
render(
    'android-icon-monochrome.png',
    432,
    '-32 -32 164 164',
    '<defs><clipPath id="c"><circle cx="50" cy="50" r="44"/></clipPath></defs>'
    '<circle cx="50" cy="50" r="47" fill="none" stroke="#000000" stroke-width="4"/>'
    f'<g clip-path="url(#c)">{silhouette}</g>',
)
# Web tab and splash screen.
render('favicon.png', 48, '0 0 100 100', medallion())
render('splash-icon.png', 512, '0 0 100 100', medallion())
