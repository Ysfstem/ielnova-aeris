"""Kaynak indirme ve lisans notları docs/Kaynaklar.md içinde."""

import json, sys
from pathlib import Path
import numpy as np
import rasterio as rio
from rasterio.windows import Window
import shapefile
from shapely.geometry import shape, box, Point, mapping
from shapely.ops import transform, unary_union
from pyproj import Transformer

root = Path(sys.argv[1])
proj = Transformer.from_crs(4326, 32635, always_xy=True).transform
points = json.loads(Path("moduller/hava72/points.json").read_text(encoding="utf8"))
names = {n for n, *_ in points}


def write(path, obj):
    Path(path).write_text(
        json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":")),
        encoding="utf8",
    )


features = []
inside = {}
for f in json.loads((root / "tur.geojson").read_text())["features"]:
    name = f["properties"]["shapeName"]
    if name == "Prince Islands":
        name = "Adalar"
    if name not in names:
        continue
    poly = shape(f["geometry"])
    if not poly.centroid.within(box(27.8, 40.7, 30, 41.65)):
        continue
    ref = next(Point(x, y) for n, y, x in points if n == name)
    inside[name] = poly.covers(ref)
    features.append(
        dict(
            type="Feature",
            properties=dict(name=name),
            geometry=mapping(poly.simplify(0.00012)),
        )
    )
assert (
    len(features)
    == len(names)
    == len({f["properties"]["name"] for f in features})
    == 39
)
write("frontend/districts.json", dict(type="FeatureCollection", features=features))

with shapefile.Reader(
    str(root / "HydroRIVERS_v10_eu_shp/HydroRIVERS_v10_eu.shp")
) as reader:
    rivers = unary_union(
        [
            transform(proj, shape(s.__geo_interface__))
            for s in reader.iterShapes(bbox=(27.5, 40.3, 30.4, 41.9))
        ]
    )
assert not rivers.is_empty

dem = [rio.open(p) for p in sorted(root.glob("4[01]02[89].tif"))]
assert len(dem) == 4
cover = rio.open(root / "cover.tif")


def sample(src, x, y, r):
    row, col = src.index(x, y)
    data = src.read(1, window=Window(col - r, row - r, r * 2 + 1, r * 2 + 1))
    rows, cols = np.indices(data.shape)
    lon, lat = src.transform * (cols + col - r + 0.5, rows + row - r + 0.5)
    xx, yy = proj(lon, lat)
    a, b = proj(x, y)
    return data, xx - a, yy - b


result = {}
for name, y, x in points:
    tile = next(
        t
        for t in dem
        if t.bounds.left <= x < t.bounds.right and t.bounds.bottom < y <= t.bounds.top
    )
    height = float(next(tile.sample([(x, y)]))[0])
    # Sınır piksellerinde komşu paftadan da örnek al.
    lon, lat = np.meshgrid(x + np.arange(-2, 3) / 3600, y + np.arange(-2, 3) / 3600)
    xx, yy = proj(lon, lat)
    a, b = proj(x, y)
    zz = [
        next(t.sample([(u, v)]))[0]
        for u, v in zip(lon.flat, lat.flat)
        for t in dem
        if t.bounds.left <= u < t.bounds.right and t.bounds.bottom < v <= t.bounds.top
    ]
    assert len(zz) == 25 and np.isfinite(zz).all()
    dx, dy, _ = np.linalg.lstsq(
        np.c_[(xx - a).ravel(), (yy - b).ravel(), np.ones(25)], zz, rcond=None
    )[0]
    data, X, Y = sample(cover, x, y, 70)
    valid = (X**2 + Y**2 <= 500**2) & (data != 0)
    assert valid.sum() > 8000

    def pct(classes):
        return round(float(np.isin(data[valid], classes).mean() * 100), 1)

    distance = Point(a, b).distance(rivers)
    assert 0 <= distance < 50000
    result[name] = dict(
        lat=y,
        lon=x,
        inside=inside[name],
        elevation=round(height, 1),
        slope=round(float(np.hypot(dx, dy) * 100), 1),
        riverM=round(distance),
        vegetation=pct([10, 20, 30, 40, 90, 95, 100]),
        built=pct([50]),
        water=pct([80]),
        pixels=int(valid.sum()),
    )
write("backend/layers.json", result)
print(result["Fatih"])
