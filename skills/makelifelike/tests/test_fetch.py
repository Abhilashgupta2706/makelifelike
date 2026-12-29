"""Offline tests for scripts/fetch_assets.py. The fake responses follow the recorded SHAPE of the
Poly Haven and ambientCG v2 APIs as understood; they are not captures from the live services."""
import contextlib, hashlib, io, json, os, sys, tempfile, unittest, zipfile
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts"))
import fetch_assets as fa

DL = "https://dl.polyhaven.org/file/ph-assets/"


def node(name, body):
    return {"url": DL + name, "size": len(body), "md5": hashlib.md5(body).hexdigest()}


def make_zip(names):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w") as z:
        for n in names:
            z.writestr(n, b"data")
    return b.getvalue()


class Base(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.out = tmp.name
        self.requests = []
        self.routes = {}
        p = mock.patch.object(fa, "urlopen", self.fake_urlopen)
        p.start()
        self.addCleanup(p.stop)

    def fake_urlopen(self, req, timeout=None):
        self.requests.append((req.full_url, req.get_header("User-agent")))
        for prefix, body in self.routes.items():
            if req.full_url.startswith(prefix):
                return io.BytesIO(body if isinstance(body, bytes) else json.dumps(body).encode())
        raise OSError("404 " + req.full_url)

    def run_main(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = fa.main(list(args) + ["--out", self.out])
        return code, out.getvalue(), err.getvalue()

    def manifest(self, key):
        return fa.read_manifest(self.out)["assets"][key]


class PolyHaven(Base):
    def texture(self):
        self.routes = {
            fa.PH_API + "/info/brick_a": {"name": "Brick A", "type": 1, "authors": {"Jane": "All"}, "dimensions": [2000, 1500]},
            fa.PH_API + "/files/brick_a": {
                "Diffuse": {"1k": {"jpg": node("d.jpg", b"diff"), "png": node("d.png", b"diffpng")}},
                "nor_gl": {"1k": {"jpg": node("n.jpg", b"nor")}},
                "nor_dx": {"1k": {"jpg": node("x.jpg", b"dx")}},
                "Rough": {"1k": {"jpg": node("r.jpg", b"rough")}},
                "blend": {"1k": {}}},
            DL + "d.jpg": b"diff", DL + "n.jpg": b"nor", DL + "r.jpg": b"rough"}

    def test_needs_yes_then_downloads_and_pins(self):
        self.texture()
        code, out, _ = self.run_main("get", "polyhaven:brick_a")
        self.assertEqual(code, 2)
        self.assertIn("To download: 3 file(s)", out)
        self.assertFalse(any(u.startswith(DL) for u, _ in self.requests))
        self.assertFalse(os.path.exists(os.path.join(self.out, "manifest.json")))

        self.assertEqual(self.run_main("get", "polyhaven:brick_a", "--yes")[0], 0)
        e = self.manifest("polyhaven:brick_a@1k")
        self.assertEqual(set(e["files"]), {"color", "normal", "roughness"})
        self.assertEqual((e["licence"], e["author"], e["dimensions_m"]), ("CC0", "Jane", [2.0, 1.5]))
        with open(os.path.join(self.out, e["files"]["color"]), "rb") as f:
            self.assertEqual(f.read(), b"diff")
        self.assertTrue(all(ua == "makelifelike/1.2" for _, ua in self.requests))

        # pinned and cached: no network at all the second time
        self.requests.clear()
        self.assertEqual(self.run_main("get", "polyhaven:brick_a")[0], 0)
        self.assertEqual(self.requests, [])

    def test_bad_checksum_is_rejected(self):
        self.texture()
        self.routes[DL + "d.jpg"] = b"evil"
        code, _, err = self.run_main("get", "polyhaven:brick_a", "--yes")
        self.assertEqual(code, 1)
        self.assertIn("checksum", err)
        self.assertFalse([f for _, _, fs in os.walk(self.out) for f in fs if f.endswith((".part", "d.jpg"))])

    def test_hdri_and_missing_dimensions(self):
        self.routes = {fa.PH_API + "/info/sky": {"name": "Sky", "type": 0},
                       fa.PH_API + "/files/sky": {"hdri": {"2k": {"hdr": node("s.hdr", b"hdr"), "exr": node("s.exr", b"e")}}},
                       DL + "s.hdr": b"hdr"}
        self.assertEqual(self.run_main("get", "polyhaven:sky", "--res", "2k", "--yes")[0], 0)
        e = self.manifest("polyhaven:sky@2k")
        self.assertTrue(e["files"]["hdri"].endswith("sky_2k.hdr"))
        self.assertNotIn("dimensions_m", e)

    def test_model_with_includes(self):
        main = node("c.gltf", b"{}")
        main["include"] = {"textures/c.jpg": node("c.jpg", b"tex"), "c.bin": node("c.bin", b"bin")}
        self.routes = {fa.PH_API + "/info/chair": {"name": "Chair", "type": 2, "dimensions": [500, 600, 900]},
                       fa.PH_API + "/files/chair": {"gltf": {"1k": {"gltf": main}}},
                       DL + "c.gltf": b"{}", DL + "c.jpg": b"tex", DL + "c.bin": b"bin"}
        self.assertEqual(self.run_main("get", "polyhaven:chair", "--yes")[0], 0)
        base = os.path.join(self.out, "polyhaven", "chair", "1k")
        self.assertTrue(os.path.exists(os.path.join(base, "textures", "c.jpg")))
        self.assertEqual(self.manifest("polyhaven:chair@1k")["files"], {"model": "polyhaven/chair/1k/chair.gltf"})

    def test_unsafe_include_path_and_foreign_url(self):
        main = node("c.gltf", b"{}")
        main["include"] = {"../../evil": node("c.bin", b"bin")}
        self.routes = {fa.PH_API + "/info/c": {"type": 2}, fa.PH_API + "/files/c": {"gltf": {"1k": {"gltf": main}}}}
        self.assertEqual(self.run_main("get", "polyhaven:c", "--yes")[0], 1)
        with self.assertRaises(fa.AssetError):
            fa.check_url("https://polyhaven.org.example.com/x")
        with self.assertRaises(fa.AssetError):
            fa.check_url("file:///etc/passwd")
        self.assertEqual(self.run_main("get", "polyhaven:../x")[0], 1)

    def test_search(self):
        self.routes = {fa.PH_API + "/assets": {
            "a": {"name": "Red Brick", "tags": ["wall"], "download_count": 5},
            "b": {"name": "Old Brick", "categories": ["wall"], "download_count": 50},
            "c": {"name": "Sand", "download_count": 99}}}
        code, out, _ = self.run_main("search", "brick wall", "--type", "textures")
        self.assertEqual(code, 0)
        self.assertEqual(out.splitlines(), ["polyhaven:b  Old Brick", "polyhaven:a  Red Brick"])


class AmbientCG(Base):
    def test_material_zip(self):
        names = ["Bricks1_1K-JPG_%s.jpg" % s for s in ("Color", "NormalGL", "NormalDX", "Roughness", "AmbientOcclusion")]
        z = make_zip(names + ["Bricks1.usdc", "readme.txt"])
        url = "https://ambientcg.com/get?file=Bricks1_1K-JPG.zip"
        self.routes = {fa.ACG_API: {"foundAssets": [{
            "assetId": "Bricks1", "dataType": "Material", "dimensionX": "200", "dimensionY": "100", "dimensionZ": "",
            "downloadFolders": {"default": {"downloadFiletypeCategories": {"zip": {"downloads": [
                {"attribute": "1K-PNG", "size": 9, "downloadLink": url + "png"},
                {"attribute": "1K-JPG", "size": len(z), "fullDownloadPath": url}]}}}}}]}, url: z}
        code, out, _ = self.run_main("get", "ambientcg:Bricks1")
        self.assertEqual(code, 2)
        self.assertEqual(self.run_main("get", "ambientcg:Bricks1", "--yes")[0], 0)
        e = self.manifest("ambientcg:Bricks1@1k")
        self.assertEqual(set(e["files"]), {"color", "normal", "normalDX", "roughness", "ao"})
        self.assertEqual(e["dimensions_m"], [2.0, 1.0, 0.0])
        self.assertEqual(e["licence"], "CC0")
        self.assertFalse(os.path.exists(os.path.join(self.out, "ambientcg/Bricks1/1k/readme.txt")))

    def test_zip_slip(self):
        path = os.path.join(self.out, "bad.zip")
        with open(path, "wb") as f:
            f.write(make_zip(["../../evil_Color.jpg"]))
        with self.assertRaises(fa.AssetError):
            fa.unzip(path, self.out, "x")


class Cars(Base):
    def test_car_needs_yes_then_records_credit(self):
        self.routes = {"https://models.vinish.dev/realistic-cars/hot-hatchback.glb": b"glb"}
        self.assertEqual(self.run_main("get", "car:hot-hatchback")[0], 2)
        self.assertEqual(self.requests, [])
        code, out, _ = self.run_main("get", "car:hot-hatchback", "--yes")
        self.assertEqual(code, 0)
        self.assertIn("Credit required", out)
        self.assertEqual(self.manifest("car:hot-hatchback@1k")["licence"], "CC BY 4.0")

    def test_search_and_unknown_car(self):
        self.assertIn("car:sport-sedan", self.run_main("search", "sedan", "--source", "car", "--type", "models")[1])
        self.assertEqual(self.run_main("get", "car:nope", "--yes")[0], 1)


class People(Base):
    def test_search_spreads_people_and_get_unpacks_with_credit(self):
        self.assertEqual(len(fa.PEOPLE), 100)
        hits = fa.search("person", "models", "walking", self.out, 8)
        self.assertEqual(len({i[:7] for i, _ in hits}), 8)
        self.assertNotIn("female", " ".join(d for _, d in fa.search("person", "models", "male", self.out, 100)))
        aid = "HSR0081-Body-004"
        self.routes = {fa.PEOPLE_URL: make_zip(["%s_LOD1.obj" % aid, "%s_LOD1_u0_v0_diffuse.png" % aid, "pose_metadata.json"])}
        code, out, _ = self.run_main("get", "person:" + aid, "--yes")
        self.assertEqual(code, 0)
        self.assertIn("Credit required", out)
        files = self.manifest("person:%s@1k" % aid)["files"]
        self.assertTrue(files["model"].endswith(".obj") and files["color"].endswith("_diffuse.png"))


if __name__ == "__main__":
    unittest.main()
