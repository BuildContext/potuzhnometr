#!/usr/bin/env python3
"""Карта областей из открытых геоданных -> src/data/map.ts.

Границы: geoBoundaries gbOpen UKR ADM1 (2017), данные OpenStreetMap, лицензия ODbL 1.0.
Крым и Севастополь в них входят в Украину. Границы захватывают 12 миль моря, поэтому берег
обрезан по Natural Earth ne_10m_land (только суша, общественное достояние).

Запуск: python3 -I tools/map.py <границы.geojson> <суша.geojson>   (нужен shapely 2.1+)
"""
import json
import math
import sys
from pathlib import Path

from shapely import coverage_simplify, make_valid, set_precision, transform
from shapely.geometry import MultiPolygon, box, shape
from shapely.ops import unary_union

REGIONS = {
    'UA-63': 'kharkiv', 'UA-23': 'zaporizhzhia', 'UA-65': 'kherson',
    'UA-14': 'donetsk', 'UA-09': 'luhansk', 'UA-43': 'crimea',
}
# Города со своим статусом рисуем вместе с соседями.
MERGE = {'UA-40': 'UA-43', 'UA-30': 'UA-32'}
WIDTH, PAD, STEP = 1000, 14, 2.6

borders, land = (json.load(open(path)) for path in sys.argv[1:3])
frame = box(21, 43, 42, 53)
ground = unary_union([make_valid(shape(f['geometry'])).intersection(frame) for f in land['features']])

parts = {}
for f in borders['features']:
    iso = f['properties']['shapeISO']
    parts.setdefault(MERGE.get(iso, iso), []).append(make_valid(shape(f['geometry'])))
assert 'UA-43' in parts and len(parts) == 25, 'в источнике не хватает областей'

squeeze = math.cos(math.radians(48.5))
areas = {iso: make_valid(unary_union(shapes).intersection(ground)) for iso, shapes in parts.items()}
xs = [v for a in areas.values() for v in (a.bounds[0], a.bounds[2])]
ys = [v for a in areas.values() for v in (a.bounds[1], a.bounds[3])]
scale = (WIDTH - 2 * PAD) / ((max(xs) - min(xs)) * squeeze)
place = lambda points: [(PAD + (x - min(xs)) * squeeze * scale, PAD + (max(ys) - y) * scale) for x, y in points]
height = round(2 * PAD + (max(ys) - min(ys)) * scale)


def polygons(area):
    """Крупные куски без дыр: лиманы и мелкие острова на рисованной карте только мешают."""
    found = [g for g in getattr(area, 'geoms', [area]) if g.geom_type == 'Polygon']
    biggest = max(g.area for g in found)
    return [g for g in found if g.area > biggest * .004]


names = list(areas)
flat = [MultiPolygon(polygons(transform(areas[iso], place))) for iso in names]
# Общие границы упрощаются один раз, поэтому между соседями нет щелей.
flat = [set_precision(a, .1) for a in coverage_simplify(flat, STEP)]


def path(area):
    out = []
    for g in polygons(area):
        ring = list(g.exterior.coords)[:-1]
        out.append('M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in ring) + 'Z')
    return ''.join(out)


shapes = dict(zip(names, flat))
rest = ',\n'.join(f"  '{path(shapes[iso])}'" for iso in names if iso not in REGIONS)
own = ''
for iso, name in REGIONS.items():
    spot = shapes[iso].representative_point() if name != 'crimea' else shapes[iso].centroid
    own += f"  {name}: {{ at: [{spot.x:.0f}, {spot.y:.0f}], path: '{path(shapes[iso])}' }},\n"

Path('src/data/map.ts').write_text(f'''// Сделано tools/map.py, руками не править. Границы областей: © участники OpenStreetMap (ODbL),
// через geoBoundaries. Береговая линия: Natural Earth. Крым вместе с Севастополем.
import type {{ RegionId }} from './balance.ts';

export const MAP_BOX = [{WIDTH}, {height}] as const;

/** Области, которые в игре не трогаем. */
export const MAP_REST = [
{rest},
];

/** Шесть областей, которые возвращаем. at — место для флажка. */
export const MAP_REGIONS: Record<RegionId, {{ at: [number, number]; path: string }}> = {{
{own}}};
''')
print(f'{len(names)} областей, {WIDTH}x{height}, {Path("src/data/map.ts").stat().st_size // 1024} КБ')
