"""Cuts the illustrated sheets in art/source into single transparent PNGs.

    python3 scripts/extract_assets.py [contact-sheet.png]

Needs Pillow, numpy and scipy. Every object is found by its own outline (never by assuming it sits in the middle
of its cell), so the sheets only have to keep their rows and columns.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'art' / 'source', ROOT / 'assets'
PAD = 4          # transparent margin round every object
CLEAR = 70       # this much more red-and-blue than green is background
SPILL = 10       # above this the edge has taken on some of the background; take it out again

# sheet, folder, rows of names
SHEETS = [
    ('store-a', 'store', ['tri needle flat half', 'caliper jig premium maglamp', 'vac vise2 cabinet organizer', 'polisher rotary mpress deburr']),
    ('store-b', 'store', ['assist duplicator fitout annex semi', 'packer display display2 autobench elecbench', 'assembly auto feeder finisher restock']),
    ('store-c', 'store', ['fitout2 assistant line2 express', 'slots2 computer2 slots3 network', 'hatch picks stand heavy']),
]
UI = [('ui/buttons', 'cream red navy ochre'), ('ui/buttons', 'clipped tag torn green'),
      ('ui/icons', 'mail computer key briefcase settings inspect'), ('ui/icons', 'file workbench market cash night heat'), ('ui/icons', 'play cancel confirm back locked reputation')]
UI_ROWS = [0, 145, 325, 550, 745, 941]   # the strips and icons are not in equal rows


def cut_out(path):
    """RGBA array with the magenta gone and no pink left on the edges."""
    px = np.asarray(Image.open(path).convert('RGB')).astype(np.int16)
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    pink = np.minimum(r, b) - g
    clear = pink > CLEAR
    # Half-mixed pixels right beside the background belong to it unless they are clearly outline
    beside = ndimage.binary_dilation(clear, iterations=1) & ~clear
    clear |= beside & (pink > 34) & (np.maximum(r, b) > 110)
    near = ndimage.binary_dilation(clear, iterations=4)
    out = px.copy()
    spill = near & ~clear & (pink > SPILL)
    out[..., 0] = np.where(spill, np.maximum(g, r - pink + SPILL // 2), r)
    out[..., 2] = np.where(spill, np.maximum(0, b - pink + SPILL // 2), b)
    alpha = np.where(clear, 0, 255)
    return np.dstack([out, alpha]).clip(0, 255).astype(np.uint8)


def pieces(img):
    """Connected bits of ink: (label image, [(label, slices, area)]). Dust of a few pixels is dropped."""
    lab, _ = ndimage.label(img[..., 3] > 0, structure=np.ones((3, 3)))
    area = np.bincount(lab.ravel())
    return lab, [(i + 1, s, area[i + 1]) for i, s in enumerate(ndimage.find_objects(lab)) if area[i + 1] >= 24]


def save(img, lab, mine, path, colours=128):
    """Only this object's own pieces, tightly cropped, with a margin. Returns (path, size, touches the sheet's edge)."""
    y0, y1 = min(s[0].start for _, s, _ in mine), max(s[0].stop for _, s, _ in mine)
    x0, x1 = min(s[1].start for _, s, _ in mine), max(s[1].stop for _, s, _ in mine)
    crop = img[y0:y1, x0:x1].copy()
    crop[~np.isin(lab[y0:y1, x0:x1], [m[0] for m in mine])] = 0
    full = np.zeros((y1 - y0 + 2 * PAD, x1 - x0 + 2 * PAD, 4), np.uint8)
    full[PAD:-PAD, PAD:-PAD] = crop
    path.parent.mkdir(parents=True, exist_ok=True)
    solid = full[..., 3] > 0
    rgb = Image.fromarray(full[..., :3]).quantize(colours, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    idx = np.asarray(rgb).astype(np.uint8) + 1
    idx[~solid] = 0                                     # colour 0 is the transparent one
    pal = Image.fromarray(idx, 'P')
    pal.putpalette([0, 0, 0] + rgb.getpalette()[:colours * 3])
    pal.save(path, transparency=0, optimize=True)
    h, w = img.shape[:2]
    return path, (full.shape[1], full.shape[0]), x0 == 0 or y0 == 0 or x1 == w or y1 == h


def centre(s, axis):
    return (s[axis].start + s[axis].stop) / 2


def main():
    made = []
    for name, folder, rows in SHEETS:
        img = cut_out(SRC / f'{name}.webp')
        lab, found = pieces(img)
        h, w = img.shape[:2]
        names = [r.split() for r in rows]
        cells = {}
        for p in found:
            row, col = int(centre(p[1], 0) * len(names) / h), int(centre(p[1], 1) * len(names[0]) / w)
            cells.setdefault(names[row][col], []).append(p)
        made += [save(img, lab, cells[n], OUT / folder / f'{n}.png') for r in names for n in r]
    img = cut_out(SRC / 'ui.webp')
    lab, found = pieces(img)
    for (folder, row), y0, y1 in zip(UI, UI_ROWS, UI_ROWS[1:]):
        row, cells = row.split(), {}
        for p in found:
            if y0 <= centre(p[1], 0) < y1:
                cells.setdefault(row[int(centre(p[1], 1) * len(row) / img.shape[1])], []).append(p)
        made += [save(img, lab, cells[n], OUT / folder / f'{n}.png', 64) for n in row]
    img = cut_out(SRC / 'paper.webp')
    lab, found = pieces(img)
    # The sheet in the repository has had its old lettering taken off since; the logo lies over it as menu/logo.png. Keep that one.
    made.append(save(img, lab, found, OUT / 'menu' / 'paper.png', 96))

    # Plain paper to lay under cards and slips: the clean middle of the sheet, mirrored both ways so it repeats without a seam
    a = np.asarray(Image.open(OUT / 'menu' / 'paper.png').convert('RGB'))[760:1060, 130:530]
    a = np.concatenate([a, a[:, ::-1]], 1)
    Image.fromarray(np.concatenate([a, a[::-1]], 0)).quantize(48, dither=Image.Dither.NONE).save(OUT / 'ui' / 'sheet.png', optimize=True)

    # ---- checks: no pink anywhere, nothing cut off, nothing empty
    bad = []
    for path, size, edge in made:
        a = np.asarray(Image.open(path).convert('RGBA')).astype(int)
        ink = a[..., 3] > 0
        pink = (np.minimum(a[..., 0], a[..., 2]) - a[..., 1]) * ink
        if (pink > 40).sum() > 0:
            bad.append(f'{path.stem}: {(pink > 40).sum()} pink pixels, worst {pink.max()}')
        if edge:
            bad.append(f'{path.stem}: reaches the edge of the sheet')
        if ink.mean() < 0.12:
            bad.append(f'{path.stem}: nearly empty')
    print(f'{len(made)} pictures, {sum(p.stat().st_size for p, *_ in made) // 1024} KB', *bad, sep='\n')

    if len(sys.argv) > 1:
        cell, cols = 190, 10
        sheet = Image.new('RGB', (cols * cell, -(-len(made) // cols) * (cell + 18)), (128, 140, 128))
        d = ImageDraw.Draw(sheet)
        for i, (path, size, _) in enumerate(made):
            x, y = i % cols * cell, i // cols * (cell + 18)
            d.rectangle((x + 2, y + 2, x + cell // 2, y + cell - 3), fill=(236, 228, 206))
            im = Image.open(path).convert('RGBA')
            im.thumbnail((cell - 10, cell - 10), Image.Resampling.LANCZOS)
            sheet.paste(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2), im)
            d.text((x + 6, y + cell), f'{path.stem} {size[0]}x{size[1]}', fill=(0, 0, 0))
        sheet.save(sys.argv[1])


main()
