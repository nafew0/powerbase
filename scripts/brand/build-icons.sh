#!/usr/bin/env bash
# Rebuild every PowerBase icon from scripts/brand/icon.svg (macOS: uses QuickLook
# and sips, plus Python Pillow for the rounded mask and favicon.ico).
# Output goes to public/. Run from the repository root after editing the SVG.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
WORK="$(mktemp -d)"  # left for the OS to clean up

# Full-bleed square (no rounded corners) for platforms that round icons themselves.
sed 's/ rx="114"//' "$ROOT/scripts/brand/icon.svg" > "$WORK/square.svg"
qlmanage -t -s 1024 -o "$WORK" "$WORK/square.svg" >/dev/null 2>&1
SQUARE="$WORK/square.svg.png"

python3 - "$SQUARE" "$ROOT/public" <<'PY'
import sys
from PIL import Image, ImageDraw

square_path, public = sys.argv[1], sys.argv[2]
square = Image.open(square_path).convert('RGBA')

def rounded(img, radius_ratio=114 / 512):
    size = img.size[0]
    mask = Image.new('L', (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * radius_ratio), fill=255)
    out = img.copy()
    out.putalpha(mask.resize((size, size), Image.LANCZOS))
    return out

def save(img, size, name):
    img.resize((size, size), Image.LANCZOS).save(f'{public}/{name}', optimize=True)

round_icon = rounded(square)
for size in (16, 32, 48, 64, 96):
    save(round_icon, size, f'favicon-{size}x{size}.png')
save(round_icon, 32, 'favicon.png')
for size in (128, 192, 512):
    save(round_icon, size, f'android-chrome-{size}x{size}.png')
save(square, 180, 'apple-touch-icon.png')  # iOS rounds it
save(round_icon, 512, 'logo-hd.png')
save(round_icon, 96, 'logo-square-sm.png')
save(round_icon, 96, 'logo-square-sm-dark.png')
round_icon.resize((48, 48), Image.LANCZOS).save(
    f'{public}/favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
PY

# Social preview image (1200 x 630)
qlmanage -t -s 1200 -o "$WORK" "$ROOT/scripts/brand/og.svg" >/dev/null 2>&1
python3 - "$WORK/og.svg.png" "$ROOT/public/og-image.jpg" <<'PY'
import sys
from PIL import Image
Image.open(sys.argv[1]).convert('RGB').crop((0, 0, 1200, 630)).save(sys.argv[2], quality=88, optimize=True)
PY

echo "Icons written to public/"
