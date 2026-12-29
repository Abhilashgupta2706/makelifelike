#!/usr/bin/env python3
"""Search and download free assets (standard library only): CC0 from Poly Haven and ambientCG, CC BY 4.0 cars and people.

  python3 fetch_assets.py search "brick wall" --source polyhaven --type textures
  python3 fetch_assets.py get polyhaven:ASSET_ID --res 1k            # prints the plan and size, downloads nothing
  python3 fetch_assets.py get polyhaven:ASSET_ID --res 1k --yes      # downloads
  python3 fetch_assets.py get car:hot-hatchback --yes                # GLB car, CC BY 4.0: credit it
  python3 fetch_assets.py search walking --source person --type models
  python3 fetch_assets.py get person:HSR0081-Body-004 --yes          # scanned real person, CC BY 4.0: credit it

--type is hdris, textures or models. --out (default assets_cc0) holds the files, an API cache and manifest.json.
Ids are pinned: once an id+resolution is in manifest.json, the same URLs, sizes and checksums are used again
without asking the API (--refresh asks again). Paths in the manifest are relative to --out.
Dimensions are recorded only when the API gives them (Poly Haven: millimetres, ambientCG: centimetres, assumed).
"""
import argparse, hashlib, json, os, re, sys, time, zipfile
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

USER_AGENT = "makelifelike/1.2"
PH_API = "https://api.polyhaven.com"
ACG_API = "https://ambientcg.com/api/v2/full_json"
HOSTS = ("polyhaven.com", "polyhaven.org", "ambientcg.com", "models.vinish.dev", "huggingface.co")
# Invented cars (no makes or logos), real size in metres, with interiors. CC BY 4.0, so the credit must travel with them.
CARS = ("executive-sedan", "sport-sedan", "luxury-limousine", "boxy-off-roader", "luxury-suv", "rear-engine-sports-coupe",
        "grand-tourer", "muscle-coupe", "hot-hatchback", "retro-city-car", "electric-fastback", "mid-engine-supercar")
CAR_PAGE = "https://vinish.dev/free-3d-models/realistic-cars"
CAR_CREDIT = "Car models by Vinish Kapoor (vinish.dev), CC BY 4.0"
# HSRD-100: photogrammetry scans of ten real, consenting adults in ten frozen poses each. Pose number and what they do.
PEOPLE_URL = "https://huggingface.co/datasets/digitalrealitylab/HSRD-100"
PEOPLE_CREDIT = "People scans: HSRD-100 by Digital Reality Lab (humanscanrepository.com), CC BY 4.0, " + PEOPLE_URL
_POSES = """
0015 female 23:009 standing phone,015 walking undressing,023 walking,032 walking bag,035 walking suitcase,049 standing selfie,054 walking bag,069 standing photo,070 standing selfie,087 standing stretching
0023 male 62:017 walking,029 walking bag,042 walking,046 standing phone,052 standing talking phone,053 standing relaxed,054 standing relaxed,060 walking cart,071 standing photo,077 standing
0027 female 41:004 standing relaxed,006 standing arms crossed,015 standing umbrella,025 walking,029 standing photo,038 standing pointing,039 standing waving,048 standing selfie,053 walking suitcase,068 standing texting phone
0028 female 21:010 standing phone,016 standing umbrella,021 standing phone,028 standing phone,052 standing phone,053 standing texting phone,055 standing photo,058 walking bag,062 standing pointing,093 running
0040 male 50:004 standing arms crossed,012 standing talking phone,023 standing arms crossed,027 standing phone,031 standing selfie,032 walking texting phone,037 walking suitcase,039 standing waving,074 walking,086 walking suitcase
0042 male 24:002 standing relaxed,003 standing relaxed,007 standing texting phone,008 standing talking phone,010 standing umbrella,011 walking suitcase,014 standing undressing,018 standing relaxed,043 standing,045 standing relaxed
0081 adult 25:004 walking,010 standing selfie,011 walking texting phone,014 standing,020 walking,033 standing pointing,034 standing waving,050 standing pointing,054 standing relaxed,074 standing relaxed
0102 female 22:019 standing phone,020 standing texting phone,022 standing photo,034 standing relaxed,040 standing photo,042 walking bag,043 walking bag,048 standing waving,052 standing relaxed,073 stretching
0112 female 60:007 standing texting phone,018 standing relaxed,023 standing talking phone,036 walking,044 walking suitcase,045 walking suitcase,062 walking suitcase,065 standing,074 standing phone,078 walking texting phone
0161 male 64:002 standing arms crossed,006 walking,007 standing phone,009 standing talking phone,010 standing talking phone,011 standing photo,012 walking texting phone,013 standing umbrella,014 standing undressing,015 standing jacket
"""
PEOPLE = {}
for _line in _POSES.split("\n")[1:-1]:
    _who, _list = _line.split(":")
    _pid, _sex, _age = _who.split()
    for _item in _list.split(","):
        _n, _what = _item.split(" ", 1)
        PEOPLE["HSR%s-Body-%s" % (_pid, _n)] = "%s %s, %s" % (_sex, _age, _what)
TYPES = {"hdris": ("HDRI", 0), "textures": ("Material", 1), "models": ("3DModel", 2)}
CACHE_SECONDS = 24 * 3600
# Poly Haven map name -> manifest role (the keys applyPBRSet() in realism-assets.js reads)
PH_MAPS = {"diffuse": "color", "diff": "color", "nor_gl": "normal", "rough": "roughness", "ao": "ao",
           "metal": "metalness", "displacement": "displacement"}
ACG_MAPS = {"color": "color", "normalgl": "normal", "normaldx": "normalDX", "roughness": "roughness",
            "ambientocclusion": "ao", "metalness": "metalness", "displacement": "displacement"}
EXTRACT = (".jpg", ".jpeg", ".png", ".hdr", ".exr", ".glb", ".gltf", ".bin", ".obj", ".mtl")


class AssetError(Exception):
    pass


def check_url(url):
    p = urlsplit(url)
    host = p.hostname or ""
    if p.scheme != "https" or not any(host == h or host.endswith("." + h) for h in HOSTS):
        raise AssetError("refusing URL outside Poly Haven / ambientCG: %s" % url)
    return url


def check_id(value):
    if not re.fullmatch(r"[A-Za-z0-9_\-]+", value or ""):
        raise AssetError("bad asset id: %r" % value)
    return value


def safe_join(root, rel):
    parts = rel.replace("\\", "/").split("/")
    if not rel or os.path.isabs(rel) or any(p in ("", ".", "..") or ":" in p for p in parts):
        raise AssetError("unsafe file path: %r" % rel)
    return os.path.join(root, *parts)


def open_url(url):
    return urlopen(Request(check_url(url), headers={"User-Agent": USER_AGENT}), timeout=60)


def get_json(url, out, refresh=False):
    cache = os.path.join(out, ".cache", hashlib.sha1(url.encode()).hexdigest() + ".json")
    if not refresh and os.path.exists(cache) and time.time() - os.path.getmtime(cache) < CACHE_SECONDS:
        with open(cache, encoding="utf-8") as f:
            return json.load(f)
    with open_url(url) as r:
        data = json.loads(r.read().decode("utf-8"))
    os.makedirs(os.path.dirname(cache), exist_ok=True)
    with open(cache, "w", encoding="utf-8") as f:
        json.dump(data, f)
    return data


def acg_url(**params):
    params["include"] = "downloadData,dimensionsData"
    return ACG_API + "?" + urlencode(params)


def search(source, kind, query, out, limit=10, refresh=False):
    """Returns [(id, name)], best first."""
    if source == "car":
        return [(c, c.replace("-", " ")) for c in CARS if kind == "models"
                and all(w in c + " car" for w in query.lower().split())][:limit]
    if source == "person":
        words = query.lower().split()
        hits = [(i, d) for i, d in PEOPLE.items()
                if kind == "models" and all(w == "person" or w in re.findall(r"\w+", d) for w in words)]
        # one pose per person first, so a small --limit does not return the same face ten times
        turn = [sum(j[:7] == i[:7] for j, _ in hits[:n]) for n, (i, _) in enumerate(hits)]
        return [h for _, _, h in sorted(zip(turn, range(len(hits)), hits))][:limit]
    if source == "ambientcg":
        data = get_json(acg_url(q=query, type=TYPES[kind][0], limit=limit, sort="Popular"), out, refresh)
        return [(a["assetId"], a.get("displayName") or a["assetId"]) for a in data.get("foundAssets", [])][:limit]
    data = get_json(PH_API + "/assets?" + urlencode({"t": kind}), out, refresh)
    words = query.lower().split()
    hits = []
    for aid, a in data.items():
        text = " ".join([aid, a.get("name", "")] + a.get("tags", []) + a.get("categories", [])).lower()
        if all(w in text for w in words):
            hits.append((-a.get("download_count", 0), aid, a.get("name", aid)))
    return [(aid, name) for _, aid, name in sorted(hits)][:limit]


def file_entry(node, path, role=None):
    return {"url": check_url(node["url"]), "path": path, "size": node.get("size"), "md5": node.get("md5"), "role": role}


def plan_polyhaven(aid, res, out, refresh=False):
    info = get_json("%s/info/%s" % (PH_API, aid), out, refresh)
    files = get_json("%s/files/%s" % (PH_API, aid), out, refresh)
    kind = {0: "hdris", 1: "textures", 2: "models"}.get(info.get("type"))
    base = "polyhaven/%s/%s/" % (aid, res)
    items = []

    def pick(node, formats):
        for fmt in formats:
            if fmt in node.get(res, {}):
                return fmt, node[res][fmt]
        return None, None

    if kind == "hdris":
        fmt, f = pick(files.get("hdri", {}), ("hdr", "exr"))
        if f:
            items.append(file_entry(f, base + "%s_%s.%s" % (aid, res, fmt), "hdri"))
    elif kind == "textures":
        for name, node in files.items():
            role = PH_MAPS.get(name.lower())
            if not role:
                continue
            fmt, f = pick(node, ("jpg", "png"))
            if f:
                items.append(file_entry(f, base + "%s_%s_%s.%s" % (aid, role, res, fmt), role))
    elif kind == "models":
        _, f = pick(files.get("gltf", {}), ("gltf",))
        if f:
            items.append(file_entry(f, base + aid + ".gltf", "model"))
            for rel, inc in f.get("include", {}).items():
                safe_join(".", rel)
                items.append(file_entry(inc, base + rel))
    else:
        raise AssetError("unknown Poly Haven asset type for %s: %r" % (aid, info.get("type")))
    if not items:
        raise AssetError("no %s files at resolution %s for %s" % (kind, res, aid))
    meta = {"source": "Poly Haven", "id": aid, "type": kind, "resolution": res, "licence": "CC0",
            "author": ", ".join(info.get("authors", {})) or "Poly Haven",
            "page": "https://polyhaven.com/a/" + aid, "name": info.get("name", aid)}
    dims = info.get("dimensions")
    if dims:
        meta["dimensions_m"] = [round(d / 1000.0, 4) for d in dims]
    return meta, items


def plan_ambientcg(aid, res, out, refresh=False):
    data = get_json(acg_url(id=aid), out, refresh)
    found = [a for a in data.get("foundAssets", []) if a.get("assetId", "").lower() == aid.lower()]
    if not found:
        raise AssetError("ambientCG has no asset %s" % aid)
    a = found[0]
    downloads = []
    for folder in a.get("downloadFolders", {}).values():
        for cat in folder.get("downloadFiletypeCategories", {}).values():
            downloads += cat.get("downloads", [])
    want = res.upper()
    matches = [d for d in downloads if d.get("attribute", "").upper().split("-")[0] == want]
    if not matches:
        raise AssetError("no %s download for %s (has: %s)" % (want, aid, ", ".join(d.get("attribute", "?") for d in downloads)))
    d = sorted(matches, key=lambda d: "JPG" not in d["attribute"].upper())[0]
    kind = {"Material": "textures", "HDRI": "hdris", "3DModel": "models"}.get(a.get("dataType"), a.get("dataType"))
    name = "%s_%s.zip" % (aid, d["attribute"])
    safe_join(".", name)
    url = d.get("fullDownloadPath") or d.get("downloadLink")
    if not url:
        raise AssetError("no download link for %s" % aid)
    meta = {"source": "ambientCG", "id": aid, "type": kind, "resolution": res, "licence": "CC0",
            "author": "ambientCG (Lennart Demes)", "page": "https://ambientcg.com/a/" + aid,
            "name": a.get("displayName") or aid}
    dims = [float(a.get(k) or 0) for k in ("dimensionX", "dimensionY", "dimensionZ")]
    if any(dims):
        meta["dimensions_m"] = [round(v / 100.0, 4) for v in dims]
    return meta, [{"url": check_url(url), "path": "ambientcg/%s/%s/%s" % (aid, res, name),
                   "size": d.get("size"), "md5": None, "role": "zip"}]


def plan_car(aid, res, out, refresh=False):
    if aid not in CARS:
        raise AssetError("unknown car %r; one of: %s" % (aid, ", ".join(CARS)))
    meta = {"source": "vinish.dev", "id": aid, "type": "models", "resolution": res, "licence": "CC BY 4.0",
            "author": "Vinish Kapoor", "credit": CAR_CREDIT, "page": CAR_PAGE, "name": aid.replace("-", " ")}
    return meta, [{"url": "https://models.vinish.dev/realistic-cars/%s.glb" % aid, "path": "cars/%s.glb" % aid,
                   "size": None, "md5": None, "role": "model"}]


def plan_person(aid, res, out, refresh=False):
    if aid not in PEOPLE:
        raise AssetError("unknown person pose %r; see: search person --source person --type models" % aid)
    meta = {"source": "HSRD-100", "id": aid, "type": "models", "resolution": res, "licence": "CC BY 4.0",
            "author": "Digital Reality Lab", "credit": PEOPLE_CREDIT, "page": PEOPLE_URL, "name": PEOPLE[aid]}
    url = "%s/resolve/main/data/%s/%s/scans/%s-Scan-LOD1.zip" % (PEOPLE_URL, aid[:7], aid, aid)
    return meta, [{"url": url, "path": "people/%s/%s-Scan-LOD1.zip" % (aid, aid), "size": None, "md5": None, "role": "zip"}]


PLANS = {"person": plan_person, "polyhaven": plan_polyhaven, "ambientcg": plan_ambientcg, "car": plan_car}


def md5_of(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""):
            h.update(chunk)
    return h.hexdigest()


def is_cached(item, out):
    path = safe_join(out, item["path"])
    if not os.path.exists(path):
        return False
    if item.get("size") and os.path.getsize(path) != item["size"]:
        return False
    return not item.get("md5") or md5_of(path) == item["md5"]


def download(item, out):
    path = safe_join(out, item["path"])
    if is_cached(item, out):
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    part = path + ".part"
    try:
        with open_url(item["url"]) as r, open(part, "wb") as f:
            for chunk in iter(lambda: r.read(1 << 16), b""):
                f.write(chunk)
        if item.get("size") and os.path.getsize(part) != item["size"]:
            raise AssetError("size mismatch for %s" % item["url"])
        if item.get("md5") and md5_of(part) != item["md5"]:
            raise AssetError("checksum mismatch for %s" % item["url"])
        os.replace(part, path)
    finally:
        if os.path.exists(part):
            os.remove(part)
    return path


def unzip(path, out, rel_dir):
    """Extract known asset files only. Returns {role: relative path}."""
    roles = {}
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if name.endswith("/") or not name.lower().endswith(EXTRACT):
                continue
            rel = rel_dir + "/" + name
            target = safe_join(out, rel)
            os.makedirs(os.path.dirname(target), exist_ok=True)
            with z.open(name) as src, open(target, "wb") as dst:
                for chunk in iter(lambda: src.read(1 << 16), b""):
                    dst.write(chunk)
            stem, ext = os.path.splitext(name.lower())
            last = stem.rsplit("_", 1)[-1]
            role = "color" if last == "diffuse" else ACG_MAPS.get(last)
            if ext in (".hdr", ".exr"):
                role = "hdri"
            elif ext in (".glb", ".gltf", ".obj"):
                role = "model"
            if role:
                roles.setdefault(role, rel)
    return roles


def read_manifest(out):
    path = os.path.join(out, "manifest.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return {"assets": {}}


def human(n):
    return "%.1f MB" % (n / 1e6) if n >= 1e5 else "%.1f kB" % (n / 1e3)


def get(spec, res, out, yes=False, refresh=False):
    source, _, aid = spec.partition(":")
    if source not in PLANS:
        raise AssetError("use polyhaven:ID, ambientcg:ID, car:NAME or person:ID")
    check_id(aid)
    check_id(res)
    key = "%s:%s@%s" % (source, aid, res)
    pinned = read_manifest(out)["assets"].get(key)
    if pinned and not refresh:
        items = pinned["downloads"]
        meta = {k: v for k, v in pinned.items() if k not in ("downloads", "files")}
    else:
        meta, items = PLANS[source](aid, res, out, refresh)

    todo = [i for i in items if not is_cached(i, out)]
    total = sum(i.get("size") or 0 for i in todo)
    unknown = sum(1 for i in todo if not i.get("size"))
    print("%s  %s  by %s  (%s)" % (key, meta["name"], meta["author"], meta["licence"]))
    if meta.get("credit"):
        print("Credit required in the finished work: " + meta["credit"])
    for i in items:
        state = "cached" if i not in todo else human(i["size"]) if i.get("size") else "size unknown"
        print("  %-60s %s\n    %s" % (i["path"], state, i["url"]))
    print("To download: %d file(s), %s%s" % (len(todo), human(total), " plus %d of unknown size" % unknown if unknown else ""))
    if todo and not yes:
        print("Nothing downloaded. Run again with --yes to download.")
        return None

    files = {}
    for i in items:
        path = download(i, out)
        if i["role"] == "zip":
            files.update(unzip(path, out, os.path.dirname(i["path"])))
        elif i["role"]:
            files[i["role"]] = i["path"]
    entry = dict(meta, files=files, downloads=items)
    manifest = read_manifest(out)
    manifest["assets"][key] = entry
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
    print("Wrote %s" % os.path.join(out, "manifest.json"))
    return entry


def main(argv=None):
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--out", default="assets_cc0")
    common.add_argument("--refresh", action="store_true", help="ignore the API cache and manifest pins")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("search", parents=[common])
    s.add_argument("query")
    s.add_argument("--source", choices=("polyhaven", "ambientcg", "car", "person"), default="polyhaven")
    s.add_argument("--type", choices=tuple(TYPES), required=True)
    s.add_argument("--limit", type=int, default=10)
    g = sub.add_parser("get", parents=[common])
    g.add_argument("asset", help="polyhaven:ID, ambientcg:ID, car:NAME or person:ID")
    g.add_argument("--res", default="1k")
    g.add_argument("--yes", action="store_true")
    a = ap.parse_args(argv)
    try:
        if a.cmd == "search":
            hits = search(a.source, a.type, a.query, a.out, a.limit, a.refresh)
            for aid, name in hits:
                print("%s:%s  %s" % (a.source, aid, name))
            return 0 if hits else 1
        return 0 if get(a.asset, a.res, a.out, a.yes, a.refresh) else 2
    except (AssetError, OSError, ValueError, KeyError, zipfile.BadZipFile) as e:
        print("error: %s" % e, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
