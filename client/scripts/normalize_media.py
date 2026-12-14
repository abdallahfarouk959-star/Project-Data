from collections import deque
from pathlib import Path
from tempfile import gettempdir
from zipfile import ZipFile, ZIP_DEFLATED
import json
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'public' / 'assets' / 'media'
MAPPINGS = {
    'sponsors': {'Intel.png': 'intel.png', 'Logitech.png': 'logitech.png', 'Red-Bull.png': 'red-bull.png', 'Samsung.png': 'samsung.png', 'NVIDIA.png': 'nvidia.png'},
    'teams': {'falcons.png': 'falcons.png', 'FURIA Esports.png': 'furia.png', 'g2-esports .png': 'g2-esports.png', 'NAVI.jpg': 'navi.png', 'Team Liquid.png': 'team-liquid.png', 'Vitality.png': 'vitality.png'},
    'games': {'cs2.jpg': 'counter-strike-2.png', 'fc27.jpg': 'fifa-26.png', 'league-of-legends.jpg': 'league-of-legends.png', 'pubg.jpg': 'pubg-mobile.png', 'valorant.png': 'valorant.png'},
    'tournaments': {'Valo.jpg': 'world-valorant-championship.jpg', 'fc27.jpg': 'fifa-champions-cup.jpg', 'pubg.jpg': 'pubg-global-tournament.jpg', 'League of Legends.jpg': 'league-masters.jpg', 'CS2.jpg': 'cs2-world-series.jpg'},
}


def connected_mask(image, black=False, floor=240):
    width, height = image.size
    pixels = list(image.get_flattened_data())
    mask = bytearray(width * height)
    queue = deque()
    def qualifies(index):
        r, g, b, alpha = pixels[index]
        return alpha < 8 or (max(r, g, b) < 20 if black else min(r, g, b) > floor and max(r, g, b) - min(r, g, b) < 22)
    def add(index):
        if not mask[index] and qualifies(index):
            mask[index] = 1
            queue.append(index)
    for x in range(width):
        add(x)
        add((height - 1) * width + x)
    for y in range(height):
        add(y * width)
        add(y * width + width - 1)
    while queue:
        index = queue.popleft()
        x, y = index % width, index // width
        if x: add(index - 1)
        if x < width - 1: add(index + 1)
        if y: add(index - width)
        if y < height - 1: add(index + width)
    return pixels, mask


def clean(image, black=False, floor=240):
    image = image.convert('RGBA')
    pixels, mask = connected_mask(image, black, floor)
    width, height = image.size
    result = list(pixels)
    for index, (r, g, b, alpha) in enumerate(pixels):
        if mask[index]:
            result[index] = (0, 0, 0, 0)
            continue
        x, y = index % width, index // width
        neighbors = [ny * width + nx for ny in range(max(0, y - 2), min(height, y + 3)) for nx in range(max(0, x - 2), min(width, x + 3))]
        if not any(mask[neighbor] for neighbor in neighbors):
            continue
        coverage = max(r, g, b) / 255 if black else (255 - min(r, g, b)) / 255
        coverage = max(.001, min(1, coverage))
        matte = 0 if black else 255
        channels = tuple(max(0, min(255, round((channel - matte * (1 - coverage)) / coverage))) for channel in (r, g, b))
        result[index] = (*channels, round(alpha * coverage))
    image.putdata(result)
    return image


def main():
    backup = Path(gettempdir()) / 'clutchgrid-media-originals.zip'
    if not backup.exists():
        with ZipFile(backup, 'w', ZIP_DEFLATED) as archive:
            for source in MEDIA.glob('*/*'):
                if source.is_file(): archive.write(source, source.relative_to(MEDIA))
    report = []
    for category, files in MAPPINGS.items():
        for original, target in files.items():
            source = MEDIA / category / original
            destination = MEDIA / category / target
            if not source.exists():
                if destination.exists(): continue
                raise FileNotFoundError(source)
            with Image.open(source) as opened:
                image = ImageOps.exif_transpose(opened).convert('RGBA')
            if category == 'tournaments':
                width = image.width - image.width % 16
                height = width * 9 // 16
                if height > image.height:
                    height = image.height - image.height % 9
                    width = height * 16 // 9
                image = ImageOps.fit(image.convert('RGB'), (width, height), Image.Resampling.LANCZOS)
                image.save(destination, 'JPEG', quality=94, subsampling=0, optimize=True)
            else:
                image = clean(image, floor=205 if target == 'fifa-26.png' else 240)
                if target in {'navi.png', 'vitality.png'}: image = clean(image, black=True)
                image.save(destination, 'PNG', optimize=True)
            if original.casefold() != target.casefold(): source.unlink()
            elif original != target:
                temporary = destination.with_suffix('.normalized')
                destination.rename(temporary)
                temporary.rename(destination)
            report.append({'file': f'{category}/{target}', 'width': image.width, 'height': image.height, 'mode': image.mode})
    valorant = MEDIA / 'tournaments' / 'world-valorant-championship.jpg'
    (MEDIA / 'tournaments' / 'valorant-winter-cup.jpg').write_bytes(valorant.read_bytes())
    print(json.dumps({'backup': str(backup), 'processed': report}, indent=2))


if __name__ == '__main__':
    main()
