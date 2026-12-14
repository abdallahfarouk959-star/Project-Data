"""Generate CLUTCHGRID web assets from the supplied artwork (requires Pillow)."""
from pathlib import Path
from PIL import Image, ImageChops

ASSETS = Path(__file__).resolve().parents[1] / 'public' / 'assets'
source = Image.open(ASSETS / 'logo.png').convert('RGBA')
red, green, blue, original_alpha = source.split()
brightness = ImageChops.lighter(ImageChops.lighter(red, green), blue)

# Remove the black matte while retaining existing transparency. Smoothstep
# coverage feathers antialiased near-black edges without blurring the artwork.
def coverage(value):
    t = max(0.0, min(1.0, (value - 3) / 21))
    return round(255 * t * t * (3 - 2 * t))

key_alpha = brightness.point(coverage)
alpha = ImageChops.multiply(original_alpha, key_alpha)
clean = Image.new('RGBA', source.size)
pixels = []
for (r, g, b, _), key, a in zip(source.get_flattened_data(), key_alpha.get_flattened_data(), alpha.get_flattened_data()):
    if a == 0:
        pixels.append((0, 0, 0, 0))
    else:
        # Remove black-matte contamination at feathered edges.
        pixels.append((min(255, round(r * 255 / key)), min(255, round(g * 255 / key)), min(255, round(b * 255 / key)), a))
clean.putdata(pixels)

# Trim transparent margins, with a little breathing room for the retained glow.
bounds = alpha.point(lambda value: 255 if value > 12 else 0).getbbox()
if not bounds:
    raise ValueError('The supplied logo has no visible artwork.')
x0, y0, x1, y1 = bounds
logo = clean.crop((max(0, x0 - 12), max(0, y0 - 12), min(clean.width, x1 + 12), min(clean.height, y1 + 12)))
logo.save(ASSETS / 'logo-transparent.png', optimize=True)

# The emblem occupies the upper central region. End above the wordmark at y=708.
# Measure its visible bounds inside that region instead of carrying the wide
# wordmark or the source canvas into the square icon.
emblem = clean.crop((430, 140, 1100, 705))
emblem_bounds = emblem.getchannel('A').point(lambda value: 255 if value > 32 else 0).getbbox()
if not emblem_bounds:
    raise ValueError('Could not locate the CG emblem.')
emblem = emblem.crop(emblem_bounds)
side = round(max(emblem.size) / .92)
square = Image.new('RGBA', (side, side))
square.alpha_composite(emblem, ((side - emblem.width) // 2, (side - emblem.height) // 2))

for filename, size in [('logo-monogram.png', 512), ('favicon.png', 64), ('favicon-32.png', 32), ('favicon-16.png', 16), ('apple-touch-icon.png', 180)]:
    # Resize premultiplied RGBA to prevent dark/colored fringes in transparent
    # pixels from bleeding into the tiny favicon edges.
    output = square.convert('RGBa').resize((size, size), Image.Resampling.LANCZOS).convert('RGBA')
    output.save(ASSETS / filename, optimize=True)
    print(f'{filename}: {size} x {size}')
print(f'logo-transparent.png: {logo.width} x {logo.height}')
