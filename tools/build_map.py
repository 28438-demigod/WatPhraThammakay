"""Convert Overture Maps (OpenStreetMap-derived) GeoJSON around Wat Phra Dhammakaya
into the compact local-metre map used by the game (data/map.json).

    python -I tools/overture_fetch.py GEO_DIR          # download raw features
    python -I tools/build_map.py GEO_DIR data/map.json # build the game map

Frame: origin = centre of the Maha Dhammakaya Cetiya. x = metres east, z = metres south
(three.js convention: north is -z).
"""
import json, math, sys
import numpy as np
import shapely
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, box

GEO = sys.argv[1]
OUT = sys.argv[2]

LAT0, LON0 = 14.0814, 100.6474  # provisional origin, refined to the cetiya centre below
KX = 111320 * math.cos(math.radians(LAT0))
KY = 110574


def load(name):
    return json.load(open(f"{GEO}/{name}.geojson"))["features"]


def to_local(g, ox=0.0, oy=0.0):
    return shapely.transform(g, lambda c: np.column_stack(((c[:, 0] - LON0) * KX - ox, (c[:, 1] - LAT0) * KY - oy)))


def name_of(p):
    n = p.get("names") or {}
    return n.get("primary") if isinstance(n, dict) else None


# ---- find the cetiya and re-centre ------------------------------------------------
buildings = load("building")
cetiya = None
for f in buildings:
    if name_of(f["properties"]) == "มหาธรรมกายเจดีย์":
        cetiya = to_local(shape(f["geometry"]))
assert cetiya is not None
OX, OY = cetiya.centroid.x, cetiya.centroid.y
lon_c = LON0 + OX / KX
lat_c = LAT0 + OY / KY

# extent kept for rendering (original local frame before recentring, then shifted)
EXT = box(-1100 - OX, -1950 - OY, 1950 - OX, 1750 - OY)


def L(g):
    return to_local(g, OX, OY)


def ring_xz(coords, tol_round=1):
    # local (x east, y north) -> game (x, z=-y)
    pts = [[round(x, tol_round), round(-y, tol_round)] for x, y in coords]
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    return pts


def poly_out(p, simplify=0.25):
    p = p.simplify(simplify, preserve_topology=True)
    if p.is_empty:
        return None
    return {"o": ring_xz(p.exterior.coords), "h": [ring_xz(h.coords) for h in p.interiors]}


def polys(g):
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [p for p in getattr(g, "geoms", []) if isinstance(p, Polygon)]


out = {
    "meta": {
        "source": "Overture Maps Foundation release 2026-12-16.0 (OpenStreetMap contributors, Google Open Buildings, Microsoft ML Buildings); ODbL / CDLA",
        "origin_lat": round(lat_c, 7),
        "origin_lon": round(lon_c, 7),
        "frame": "x metres east, z metres south of the Maha Dhammakaya Cetiya centre",
    },
    "landmarks": {},
    "buildings": [],
    "water": [],
    "canals": [],
    "roads": [],
    "bridges": [],
    "barriers": [],
    "parking": [],
}

LANDMARK_NAMES = {
    "มหาธรรมกายเจดีย์": "cetiya",
    "มหารัตนวิหารคด": "ring",
    "สภาธรรมกายสากล": "wdc",
    "มหาวิหารพระมงคลเทพมุนี (สด จนฺทสโร)": "mongkol",
    "มหาวิหารคุณยายอาจารย์มหารัตนอุบาสิกาจันทร์ ขนนกยูง": "khunyay",
    "Main Chapel of Dhammakaya Temple": "ubosot",
    "หอฉันคุณยายอาจารย์มหารัตนอุบาสิกาจันทร์ ขนนกยูง": "dining",
    "อาคาร 60 ปี พระราชภาวนาวิสุทธิ์": "sixty",
}

for f in buildings:
    p = f["properties"]
    g = L(shape(f["geometry"]))
    if not g.intersects(EXT):
        continue
    n = name_of(p)
    src = (p.get("sources") or [{}])[0].get("dataset")
    c = g.centroid
    a = g.area
    key = LANDMARK_NAMES.get(n)
    # the unnamed 700 m square inside the ring is the meditation plaza (Lan Dhamma)
    if key is None and n is None and a > 400000:
        key = "plaza"
    # round unnamed 78 m building = Master Nun Chandra Centennial Building (place data)
    if key is None and n is None and a > 3000 and abs(c.x - 941) < 30 and abs(c.y + 1466) < 30:
        key = "centennial"
    if key:
        pp = polys(g)[0]
        lm = poly_out(pp, 0.1)
        lm["c"] = [round(c.x, 2), round(-c.y, 2)]
        lm["r"] = round((a / math.pi) ** 0.5, 2)
        lm["name"] = n
        out["landmarks"][key] = lm
        continue
    for pp in polys(g):
        po = poly_out(pp, 0.3)
        if not po or len(po["o"]) < 3:
            continue
        aa = pp.area
        if src == "OpenStreetMap":
            h = 4 if aa < 120 else 7 if aa < 500 else 10 if aa < 2500 else 14
        else:
            h = 3.5 if aa < 90 else 6 if aa < 400 else 8
        if p.get("height"):
            h = float(p["height"])
        elif p.get("num_floors"):
            h = 3.3 * float(p["num_floors"])
        po["ht"] = h
        if n:
            po["n"] = n
        if p.get("class"):
            po["cl"] = p["class"]
        out["buildings"].append(po)

for f in load("water"):
    p = f["properties"]
    g = L(shape(f["geometry"]))
    if not g.intersects(EXT):
        continue
    g = g.intersection(EXT.buffer(400))
    if g.geom_type in ("LineString", "MultiLineString"):
        lines = [g] if g.geom_type == "LineString" else list(g.geoms)
        w = 3 if p.get("class") == "ditch" else 9
        for ln in lines:
            ln = ln.simplify(0.5)
            out["canals"].append({"l": [[round(x, 1), round(-y, 1)] for x, y in ln.coords], "w": w, "n": name_of(p)})
    else:
        for pp in polys(g):
            po = poly_out(pp, 0.4)
            if po:
                po["k"] = p.get("class")
                out["water"].append(po)

RW = {"secondary": 12, "tertiary": 9, "unclassified": 6.5, "residential": 6, "service": 4.5, "footway": 2.5, "unknown": 4, "pedestrian": 4, "path": 2}
for f in load("segment"):
    p = f["properties"]
    if p.get("subtype") != "road":
        continue
    g = L(shape(f["geometry"]))
    if not g.intersects(EXT) or g.geom_type != "LineString":
        continue
    g = g.simplify(0.4)
    cls = p.get("class") or "unknown"
    out["roads"].append({"l": [[round(x, 1), round(-y, 1)] for x, y in g.coords], "w": RW.get(cls, 4), "c": cls})

for f in load("infrastructure"):
    p = f["properties"]
    g = L(shape(f["geometry"]))
    if not g.intersects(EXT):
        continue
    st = p.get("subtype")
    if st == "bridge" and g.geom_type == "LineString":
        out["bridges"].append([[round(x, 1), round(-y, 1)] for x, y in g.coords])
    elif st == "barrier" and g.geom_type == "LineString":
        out["barriers"].append({"l": [[round(x, 1), round(-y, 1)] for x, y in g.coords], "c": p.get("class")})
    elif p.get("class") == "parking" and g.geom_type == "Polygon":
        po = poly_out(g, 0.5)
        if po:
            out["parking"].append(po)

# named points of interest inside the temple, used for in-game signs
POIS = []
for f in load("place"):
    p = f["properties"]
    g = L(shape(f["geometry"]))
    n = name_of(p) or ""
    if -700 - OX < g.x < 1800 - OX and -1800 - OY < g.y < 800 - OY and ("ธรรมกาย" in n or "ประตู" in n or "วิหาร" in n or "อุโบสถ" in n):
        POIS.append({"n": n, "p": [round(g.x, 1), round(-g.y, 1)]})
out["pois"] = POIS

def dump(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))

# one record per line, so the file stays readable and diffs stay small
with open(OUT, "w") as fh:
    fh.write("{\n")
    keys = list(out.keys())
    for ki, k in enumerate(keys):
        v = out[k]
        if isinstance(v, list):
            fh.write(f' "{k}": [\n' + ",\n".join("  " + dump(r) for r in v) + "\n ]")
        elif k == "landmarks":
            fh.write(f' "{k}": {{\n' + ",\n".join(f"  {dump(n)}: {dump(r)}" for n, r in v.items()) + "\n }")
        else:
            fh.write(f" {dump(k)}: {dump(v)}")
        fh.write(",\n" if ki < len(keys) - 1 else "\n")
    fh.write("}\n")
print("cetiya centre", lat_c, lon_c, "offset", OX, OY)
print({k: (len(v) if isinstance(v, list) else list(v.keys())) for k, v in out.items() if k != "meta"})
