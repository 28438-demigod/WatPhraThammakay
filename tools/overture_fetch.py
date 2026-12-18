"""Fetch Overture Maps features inside a bbox using HTTP range requests (no S3 SDK).
Usage: python -I overture_fetch.py OUTDIR
"""
import sys, json, re, io, os, concurrent.futures as cf
import requests
import pyarrow.parquet as pq
import pyarrow as pa
from shapely import wkb
from shapely.geometry import mapping

BASE = "https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com"
REL = "release/2026-12-16.0"
BBOX = (100.625, 14.045, 100.680, 14.095)  # xmin, ymin, xmax, ymax
THEMES = [
    "theme=buildings/type=building",
    "theme=base/type=water",
    "theme=base/type=land_use",
    "theme=base/type=land",
    "theme=base/type=infrastructure",
    "theme=transportation/type=segment",
    "theme=places/type=place",
]
S = requests.Session()
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
S.mount("https://", HTTPAdapter(max_retries=Retry(total=8, backoff_factor=1.0, allowed_methods=None, status_forcelist=[500,502,503,504]), pool_maxsize=32))
if len(sys.argv) > 2:
    THEMES = sys.argv[2:]


def list_keys(prefix):
    keys, token = [], None
    while True:
        url = f"{BASE}/?list-type=2&prefix={prefix}/"
        if token:
            url += "&continuation-token=" + requests.utils.quote(token)
        x = S.get(url, timeout=60).text
        keys += re.findall(r"<Key>([^<]*)</Key>", x)
        m = re.search(r"<NextContinuationToken>([^<]*)</NextContinuationToken>", x)
        if not m:
            return keys
        token = m.group(1)


class RangeFile(io.RawIOBase):
    def __init__(self, url):
        self.url = url
        h = S.head(url, timeout=60)
        self.size = int(h.headers["Content-Length"])
        self.pos = 0

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        if whence == 0:
            self.pos = off
        elif whence == 1:
            self.pos += off
        else:
            self.pos = self.size + off
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        if n == 0 or self.pos >= self.size:
            return b""
        end = min(self.size, self.pos + n) - 1
        r = S.get(self.url, headers={"Range": f"bytes={self.pos}-{end}"}, timeout=120)
        data = r.content
        self.pos += len(data)
        return data

    def readinto(self, b):
        d = self.read(len(b))
        b[: len(d)] = d
        return len(d)


def col_index(schema, path):
    for i in range(len(schema)):
        if schema.column(i).path == path:
            return i
    return None


def scan_file(key):
    url = f"{BASE}/{key}"
    f = RangeFile(url)
    pf = pq.ParquetFile(f)
    md = pf.metadata
    sch = md.schema
    ix = {k: col_index(sch, f"bbox.{k}") for k in ("xmin", "xmax", "ymin", "ymax")}
    hits = []
    for rg in range(md.num_row_groups):
        r = md.row_group(rg)
        st = {k: r.column(i).statistics for k, i in ix.items()}
        if any(s is None or not s.has_min_max for s in st.values()):
            hits.append(rg)
            continue
        if st["xmin"].min > BBOX[2] or st["xmax"].max < BBOX[0]:
            continue
        if st["ymin"].min > BBOX[3] or st["ymax"].max < BBOX[1]:
            continue
        hits.append(rg)
    out = []
    for rg in hits:
        t = pf.read_row_group(rg)
        bb = t.column("bbox").to_pylist()
        keep = [i for i, b in enumerate(bb) if b["xmax"] >= BBOX[0] and b["xmin"] <= BBOX[2] and b["ymax"] >= BBOX[1] and b["ymin"] <= BBOX[3]]
        if not keep:
            continue
        sub = t.take(pa.array(keep))
        rows = sub.to_pylist()
        for row in rows:
            g = wkb.loads(row.pop("geometry"))
            row.pop("bbox", None)
            out.append({"type": "Feature", "geometry": mapping(g), "properties": row})
    return key, len(hits), out


def main():
    outdir = sys.argv[1]
    os.makedirs(outdir, exist_ok=True)
    for theme in THEMES:
        keys = [k for k in list_keys(f"{REL}/{theme}") if k.endswith(".parquet") or "part-" in k]
        feats = []
        with cf.ThreadPoolExecutor(8) as ex:
            for key, nhit, out in ex.map(scan_file, keys):
                if out:
                    feats += out
        name = theme.split("type=")[1]
        with open(os.path.join(outdir, name + ".geojson"), "w") as fh:
            json.dump({"type": "FeatureCollection", "features": feats}, fh, default=str, ensure_ascii=False)
        print(theme, len(keys), "files ->", len(feats), "features", flush=True)


if __name__ == "__main__":
    main()
