"""Public raster mosaics in their native horizontal and vertical datums."""

import json
import math
from concurrent.futures import ThreadPoolExecutor
from zipfile import ZipFile

import numpy as np
import rasterio
from PIL import Image
from pyproj import Transformer
from rasterio.merge import merge
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from scipy.ndimage import distance_transform_edt, map_coordinates, spline_filter
from sources import cache, copernicus, fetch, glo_grid


def khumbu(coord, bounds):
    """Interpolate the native one-arcsecond grid across the Everest ridges."""
    # Include the 8 m terrain tiles and room for the spline on each side.
    box = transform_bounds(coord.crs, "EPSG:4326", *bounds)
    # The samples sit on whole seconds, half a cell inside the raster bounds.
    clip = (np.round(np.array(box) * 3600) + [-72.5, -72.5, 72.5, 72.5]) / 3600
    west, south, east, north = clip
    paths = [
        copernicus(lon, lat)
        for lon in range(math.floor(west), math.ceil(east))
        for lat in range(math.floor(south), math.ceil(north))
    ]
    dem, transform = merge(paths, bounds=tuple(clip))
    heights = spline_filter(dem[0])
    to_pixel = ~transform

    def sample(x, y):
        i, j = to_pixel * coord.to_geo(x, y)
        return map_coordinates(heights, (j - 0.5, i - 0.5), order=3, prefilter=False, cval=np.nan)

    return sample


def raster(coord, paths, crs, res, zero=-9999):
    grid, transform = merge(paths, nodata=zero, res=res, dtype="float32", indexes=[1])
    grid[grid == zero] = np.nan
    to_grid = Transformer.from_crs(coord.crs, crs, always_xy=True).transform
    matrix = ~transform

    def read(x, y):
        col, row = matrix * to_grid(x, y)
        z = map_coordinates(grid[0], (row - 0.5, col - 0.5), order=1, mode="constant", cval=zero)
        # Fill space beyond the survey boundary, e.g. south of the Swiss border.
        missing = (z < -300) | (z > 7000) | ~np.isfinite(z)
        if missing.any():
            z[missing] = glo_grid(coord, x[missing], y[missing])
        return z

    return read


def swiss_tiles(name, bbox):
    folder = cache / name
    href = "https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissalti3d/items"
    params = {"bbox": bbox, "limit": 100}
    urls = {}
    i = 0
    while href:
        path = fetch(folder / f"list-{i}.json", href, params)
        info = json.loads(path.read_text())
        for f in info["features"]:
            name = f["id"].split("_")[-1]
            asset = next(
                (v["href"] for k, v in f["assets"].items() if "_2_2056_5728.tif" in k), None
            )
            if asset:
                urls[name] = max(urls.get(name, ""), asset)
        href = next((v["href"] for v in info["links"] if v["rel"] == "next"), None)
        params = None
        i += 1

    def get(url):
        return fetch(folder / url.split("/")[-1], url)

    with ThreadPoolExecutor(4) as pool:
        return list(pool.map(get, urls.values()))


def swiss(coord):
    route = swiss_tiles("swiss", "7.689,45.916,7.757,46.028")
    summit = swiss_tiles("summit", "7.628,45.953,7.689,45.999")
    return raster(coord, route + summit, 2056, 2)


def tyrol(coord):
    """Land Tirol releases matching terrain and surface GeoTIFFs in each archive."""
    folder = cache / "tirol"
    url = "https://services3.arcgis.com/hG7UfxX49PQ8XkXh/arcgis/rest/services/als_tif_3857/FeatureServer/0/query"
    params = {
        "geometry": "12.353,47.414,12.407,47.457",
        "geometryType": "esriGeometryEnvelope",
        "inSR": 4326,
        "spatialRel": "esriSpatialRelIntersects",
        "returnGeometry": "false",
        "outFields": "URL",
        "f": "json",
    }
    features = json.loads(fetch(folder / "tiles.json", url, params).read_text())["features"]

    def archive(item):
        url = item["attributes"]["URL"]
        path = fetch(folder / url.split("/")[-1], url).resolve()
        with ZipFile(path) as src:
            return {
                k: "/vsizip/"
                + str(path)
                + "/"
                + next(
                    n
                    for n in src.namelist()
                    if n.startswith(k + "_50cm_") and "shd" not in n and n.endswith(".tif")
                )
                for k in ("dgm", "dom")
            }

    with ThreadPoolExecutor(3) as pool:
        files = list(pool.map(archive, features))
    return tuple(raster(coord, [a[k] for a in files], 31255, 1) for k in ["dgm", "dom"])


def cog_clip(name, url, extent):
    """Cache just the local window of a cloud-optimized public raster."""
    dest = cache / "windows" / (name + ".tif")
    if not dest.exists():
        dest.parent.mkdir(exist_ok=True)
        with (
            rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="60"),
            rasterio.open("/vsicurl/" + url) as r,
        ):
            box = transform_bounds("EPSG:4326", r.crs, *extent)
            area = from_bounds(*box, transform=r.transform).round_offsets().round_lengths()
            data = r.read(1, window=area)
            with rasterio.open(
                dest,
                "w",
                driver="GTiff",
                dtype=data.dtype,
                width=data.shape[1],
                height=data.shape[0],
                count=1,
                crs=r.crs,
                transform=r.window_transform(area),
                nodata=r.nodata,
                compress="deflate",
            ) as f:
                f.write(data, 1)
    return dest


def whistler(coord):
    """CanElevation DTM over the mountain, blended with airborne laser coverage in Creekside."""
    base = "https://canelevation-dem.s3.ca-central-1.amazonaws.com/"
    path = cog_clip(
        "whistler-mr", base + "mrdem-30/mrdem-30-dtm.tif", (-123.045, 50.02, -122.90, 50.141)
    )
    high = cog_clip(
        "whistler-hr",
        base + "hrdem-lidar/BC-Squamish_2016-1m-dtm.tif",
        (-123.013, 50.084, -122.973, 50.12),
    )
    mr = raster(coord, [path], 3979, 30)
    project = Transformer.from_crs(coord.crs, 3979, always_xy=True).transform
    with rasterio.open(high) as r:
        z = r.read(1)
        conf = np.clip(distance_transform_edt(z != r.nodata) / 56, 0, 1).astype("float32")
        z[z == r.nodata] = 0
        inv = ~r.transform

    def read(x, y):
        h = mr(x, y)
        col, row = inv * project(x, y)
        loc = (row - 0.5, col - 0.5)
        coverage = map_coordinates(conf, loc, order=1, mode="constant")
        t = np.clip((coverage - 0.05) / 0.95, 0, 1)
        return h + t * t * (3 - 2 * t) * (map_coordinates(z, loc, order=1, mode="constant") - h)

    return read


def land_cover(coord, name, extent):
    """ESA WorldCover land classes, including forest (10) and water (80)."""
    west, south, east, north = extent
    layers = []
    for lon in range(math.floor(west / 3) * 3, math.ceil(east / 3) * 3, 3):
        for lat in range(math.floor(south / 3) * 3, math.ceil(north / 3) * 3, 3):
            k = f"{'N' if lat >= 0 else 'S'}{abs(lat):02d}{'E' if lon >= 0 else 'W'}{abs(lon):03d}"
            url = f"https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{k}_Map.tif"
            path = cog_clip(
                name + k,
                url,
                (max(west, lon), max(south, lat), min(east, lon + 3), min(north, lat + 3)),
            )
            with rasterio.open(path) as r:
                layers.append((~r.transform, r.read(1)))

    def read(x, y):
        lonlat = coord.to_geo(x, y)
        out = np.zeros_like(x, dtype="uint8")
        for inv, z in layers:
            col, row = inv * lonlat
            samples = map_coordinates(z, (row - 0.5, col - 0.5), order=0, mode="constant")
            out = np.maximum(out, samples)
        return out

    return read


def wyoming(coord):
    href = (
        "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/"
        "WY_North_Converse_2020_D20/TIFF/USGS_1M_12_x51y483_WY_North_Converse_2020_D20.tif"
    )
    path = cog_clip("teton-3", href, (-110.8761, 43.58, -110.813, 43.612))
    return raster(coord, [path], 26912, 1)


def gsi(coord, layer, zoom, bounds):
    # GSI elevation tiles use signed RGB centimetres with -2^23 as no data.
    m = 2 * math.pi * 6378137
    size = 2**zoom
    project = Transformer.from_crs(coord.crs, 3857, always_xy=True).transform

    def tile(x, y):
        u, v = project(x, y)
        return (0.5 + u / m) * size, (0.5 - v / m) * size

    x0, y0, x1, y1 = bounds
    a, b = map(math.floor, tile(x0, y1))
    w, h = map(math.ceil, tile(x1, y0))
    grid = np.full(((h - b) * 256, (w - a) * 256), np.nan, dtype="float32")

    def get(pair):
        x, y = pair
        p = f"{layer}_png/{zoom}/{x}/{y}.png"
        path = cache / "gsi" / p
        fetch(path, "https://cyberjapandata.gsi.go.jp/xyz/" + p)
        img = np.asarray(Image.open(path).convert("RGB"), dtype=np.int32)
        rgb = (img[:, :, 0] << 16) + (img[:, :, 1] << 8) + img[:, :, 2]
        z = np.where(rgb >= 0x800000, rgb - 0x1000000, rgb) * 0.01
        z[rgb == 0x800000] = np.nan
        col, row = (x - a) * 256, (y - b) * 256
        grid[row : row + 256, col : col + 256] = z

    with ThreadPoolExecutor(4) as pool:
        list(pool.map(get, [(x, y) for x in range(a, w) for y in range(b, h)]))

    def read(x, y):
        u, v = tile(x, y)
        return map_coordinates(
            grid, ((v - b) * 256 - 0.5, (u - a) * 256 - 0.5), order=1, mode="constant", cval=np.nan
        )

    return read


def hokkaido(coord):
    hill = gsi(coord, "dem1a", 17, [-335, -1800, 3610, 515])
    cone = gsi(coord, "dem", 14, [10100, -6070, 15300, -1430])

    def read(x, y):
        z = hill(x, y)
        b = np.isnan(z)
        if b.any():
            z[b] = cone(x[b], y[b])
        b = np.isnan(z)
        if b.any():
            z[b] = glo_grid(coord, x[b], y[b])
        return z

    return read


def otago(coord):
    href = "https://nz-elevation.s3.ap-southeast-2.amazonaws.com/new-zealand/new-zealand/dem_1m/2193/CC11.tiff"
    path = cog_clip("queenstown", href, (168.779, -45.071, 168.84, -45.034))
    return raster(coord, [path], 2193, 1)
