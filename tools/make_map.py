"""Фон старинной карты из открытых данных Natural Earth (общественное достояние).
python make_map.py <ne_data> <project_root>
"""
import json, math, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
import shapefile

ne, root = sys.argv[1], sys.argv[2]
LON0, LON1, LAT0, LAT1 = 34.0, 64.0, 45.3, 58.3
KX = math.cos(math.radians((LAT0 + LAT1) / 2))
OUT_W = 1800
K = OUT_W / ((LON1 - LON0) * KX)          # пикселей на градус широты
OUT_H = round((LAT1 - LAT0) * K)

Image.MAX_IMAGE_PIXELS = None
src = Image.open(f"{ne}/sr/NE1_50M_SR_W/NE1_50M_SR_W.tif").convert("RGB")
W0, H0 = src.size
ppd = W0 / 360
box = (round((LON0 + 180) * ppd), round((90 - LAT1) * ppd), round((LON1 + 180) * ppd), round((90 - LAT0) * ppd))
crop = src.crop(box).resize((OUT_W, OUT_H), Image.LANCZOS)
a = np.asarray(crop).astype(np.float32) / 255

# вода: синее заметно больше красного; оставляем только крупные моря (Каспий, Арал), водохранилища XX века убираем
r, g, b = a[..., 0], a[..., 1], a[..., 2]
water = (b - r > 0.12) & (b > g - 0.02)
lab, n = ndimage.label(water)
sizes = ndimage.sum(water, lab, range(1, n + 1))
big = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > OUT_W * OUT_H * 0.004])
sea = ndimage.binary_opening(big, iterations=2)
# под убранной водой — соседний цвет суши
land_src = a.copy()
if water.any():
    idx = ndimage.distance_transform_edt(water, return_distances=False, return_indices=True)
    land_src = a[idx[0], idx[1]]

# суша: бумага; леса чуть оливковые; рельеф — только мягкие тени (без цвета спутника)
lum = land_src @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
cover = ndimage.gaussian_filter(lum, 40)
forest = np.clip((np.median(cover) - cover) * 4 + .15, 0, 1)
# чистая тень рельефа (SR_LR) — без пятен лесов и полей
sr = Image.open(f"{ne}/srlr/SR_LR.tif")
p2 = sr.size[0] / 360
box2 = (round((LON0 + 180) * p2), round((90 - LAT1) * p2), round((LON1 + 180) * p2), round((90 - LAT0) * p2))
rel = np.asarray(sr.convert("L").crop(box2).resize((OUT_W, OUT_H), Image.BICUBIC)).astype(np.float32) / 255
rel = ndimage.gaussian_filter(rel, 0.8)
# только местный рельеф: убираем крупные ступени яркости (швы между листами съёмки)
hp = rel - ndimage.gaussian_filter(rel, 22)
shade = np.clip(1 + hp * 1.7, 0.74, 1.07)
# природные зоны, акварелью: леса (по данным о покрове), лесостепь, ковыльная степь, полупустыня на юге
cov6 = ndimage.gaussian_filter(lum, 7)
forest = np.clip((np.percentile(cov6, 62) - cov6) * 9, 0, 1)
forest = ndimage.gaussian_filter(forest, 4)
lat_img = LAT1 - (np.arange(OUT_H) / K)[:, None] * np.ones((1, OUT_W))
lon_img = LON0 + (np.arange(OUT_W) / (KX * K))[None, :] * np.ones((OUT_H, 1))
semi = np.clip((49.6 - lat_img) / 1.6, 0, 1) * np.clip((lon_img - 44.5) / 2, 0, 1)   # Прикаспий
steppe = np.clip((54.2 - lat_img) / 2.2, 0, 1) * (1 - semi)
paper = np.array([0.945, 0.895, 0.785], dtype=np.float32)
C_FOREST = np.array([0.74, 0.77, 0.6], dtype=np.float32)
C_STEPPE = np.array([0.95, 0.87, 0.68], dtype=np.float32)
C_SEMI = np.array([0.95, 0.9, 0.8], dtype=np.float32)
land = paper.copy() * np.ones((OUT_H, OUT_W, 1), dtype=np.float32)
land = land * (1 - steppe[..., None] * 0.7) + C_STEPPE * steppe[..., None] * 0.7
land = land * (1 - semi[..., None] * 0.8) + C_SEMI * semi[..., None] * 0.8
land = land * (1 - forest[..., None] * 0.62) + C_FOREST * forest[..., None] * 0.62
land = land * shade[..., None]

# гравировка пером: штрихи по склонам гор, деревца в лесах, кустики ковыля в степи, точки в полупустыне
from PIL import ImageDraw
SS = 2
ink = Image.new("L", (OUT_W * SS, OUT_H * SS), 0)
dr = ImageDraw.Draw(ink)
rng_e = np.random.default_rng(3)
gy, gx = np.gradient(ndimage.gaussian_filter(rel, 3))
rough = ndimage.gaussian_filter(np.abs(hp), 8)
rq = np.percentile(rough, 95)
for y in range(4, OUT_H - 4, 4):
    for x in range(4, OUT_W - 4, 4):
        if sea[y, x] or rough[y, x] < rq or lon_img[y, x] < 56.2:
            continue
        dark = -hp[y, x]
        if dark < 0.008:
            continue
        g = np.hypot(gx[y, x], gy[y, x]) + 1e-6
        ux, uy = gx[y, x] / g, gy[y, x] / g      # вдоль склона
        L = 2.2 + min(4.5, abs(dark) * 70)
        jx, jy = rng_e.uniform(-1.6, 1.6, 2)
        a = int(np.clip(60 + dark * 2200, 50, 170))
        dr.line([((x + jx - ux * L) * SS, (y + jy - uy * L) * SS), ((x + jx + ux * L) * SS, (y + jy + uy * L) * SS)], fill=a, width=SS)
for y in range(6, OUT_H - 6, 15):
    for x in range(6, OUT_W - 6, 15):
        jx, jy = rng_e.uniform(-5, 5, 2); X, Y = int(x + jx), int(y + jy)
        if sea[Y, X]:
            continue
        if forest[Y, X] > 0.45 and rng_e.random() < forest[Y, X]:
            r = rng_e.uniform(2.0, 2.8)
            dr.ellipse([(X - r) * SS, (Y - r * 1.15) * SS, (X + r) * SS, (Y + r * 0.85) * SS], outline=150, width=SS)
            dr.line([(X * SS, (Y + r * 0.8) * SS), (X * SS, (Y + r * 1.8) * SS)], fill=150, width=SS)
            dr.line([((X + r * .35) * SS, (Y - r * .1) * SS), ((X + r * .9) * SS, (Y + r * .5) * SS)], fill=110, width=SS)
        elif steppe[Y, X] > 0.5 and forest[Y, X] < 0.2 and rough[Y, X] < rq * 0.8 and rng_e.random() < 0.07:
            for dx_ in (-2, 0, 2):
                dr.line([(X * SS, Y * SS), ((X + dx_ * 1.2) * SS, (Y - 3.4 + abs(dx_) * .5) * SS)], fill=80, width=SS)
        elif semi[Y, X] > 0.5 and rng_e.random() < 0.35:
            dr.point([(X * SS, Y * SS), ((X + 3) * SS, (Y + 1) * SS)], fill=120)
ink = np.asarray(ink.resize((OUT_W, OUT_H), Image.LANCZOS)).astype(np.float32) / 255
ink_col = np.array([0.36, 0.27, 0.16], dtype=np.float32)
land = land * (1 - ink[..., None] * 0.75) + ink_col * ink[..., None] * 0.75

# море: акварельная заливка и линии вдоль берега, как гравировали на старых картах
dist = ndimage.distance_transform_edt(sea)
sea_col = np.array([0.73, 0.79, 0.74], dtype=np.float32)
out = np.where(sea[..., None], sea_col, land)
for d, k in ((1.6, 0.42), (7, 0.16), (13, 0.11), (20, 0.07)):
    ring = sea & (np.abs(dist - d) < (1.0 if d > 2 else 1.6))
    out[ring] = out[ring] * (1 - k) + np.array([0.27, 0.36, 0.36]) * k
# зелёно-голубая кайма по берегу снаружи
land_dist = ndimage.distance_transform_edt(~sea)
halo = (~sea) & (land_dist < 6)
out[halo] = out[halo] * 0.9 + sea_col * 0.1

# бумага: крупные пятна, мелкое зерно, потемневшие края
rng = np.random.default_rng(7)
blot = ndimage.gaussian_filter(rng.standard_normal((OUT_H, OUT_W)), 60)
blot = blot / np.abs(blot).max()
grain = ndimage.gaussian_filter(rng.standard_normal((OUT_H, OUT_W)), 0.7) * 0.035
yy, xx = np.mgrid[0:OUT_H, 0:OUT_W]
vig = ((xx / OUT_W - 0.5) ** 2 * 1.3 + (yy / OUT_H - 0.5) ** 2 * 1.6)
age = 1 - blot * 0.035 - np.clip(vig - 0.12, 0, 1) * 0.32
out = out * age[..., None] * np.array([1, 0.985, 0.95]) + grain[..., None]
out = np.clip(out, 0, 1)
Image.fromarray((out * 255).astype(np.uint8)).save(f"{root}/app/static/maps/grinev.jpg", quality=80, optimize=True, progressive=True)

# реки → пути SVG в тех же координатах
def proj(lon, lat):
    return ((lon - LON0) * KX * K, (LAT1 - lat) * K)

def simplify(pts, tol):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    L = math.hypot(dx, dy) or 1e-9
    dmax, imax = 0, 0
    for i in range(1, len(pts) - 1):
        d = abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L
        if d > dmax:
            dmax, imax = d, i
    if dmax > tol:
        return simplify(pts[: imax + 1], tol)[:-1] + simplify(pts[imax:], tol)
    return [pts[0], pts[-1]]

KEEP = {"Volga": 3.2, "Ural": 2.8, "Kama": 2.4, "Oka": 2.0, "Don": 2.2, "Belaya": 1.6, "Vyatka": 1.6, "Sura": 1.4, "Khopr": 1.3, "Tobol": 1.5}
rivers = {}
rd = shapefile.Reader(f"{ne}/rivers/ne_10m_rivers_lake_centerlines.shp")
for sr in rd.iterShapeRecords():
    name = sr.record.as_dict().get("name")
    if name not in KEEP:
        continue
    parts = list(sr.shape.parts) + [len(sr.shape.points)]
    for s, e in zip(parts, parts[1:]):
        pts = [proj(*p) for p in sr.shape.points[s:e]]
        if not any(-20 < x < OUT_W + 20 and -20 < y < OUT_H + 20 for x, y in pts):
            continue
        pts = simplify(pts, 1.2)
        d = "M" + "L".join(f"{x:.0f} {y:.0f}" for x, y in pts)
        rivers.setdefault(name, []).append(d)

geo = {"w": OUT_W, "h": OUT_H, "lon0": LON0, "lat1": LAT1, "kx": round(KX, 5), "k": round(K, 4),
       "rivers": [{"name": n, "w": KEEP[n], "d": "".join(ds)} for n, ds in rivers.items()]}
js = "// Реки и проекция карты пути Гринёва. Natural Earth (общественное достояние), см. tools/make_map.py\n"
js += "const GEO = " + json.dumps(geo, ensure_ascii=False) + ";\n"
open(f"{root}/app/static/geo.js", "w", encoding="utf-8").write(js)
print(OUT_W, OUT_H, {n: len(v) for n, v in rivers.items()})

# бумага для дороги глав: бесшовная плитка того же тона
T = 640
rng2 = np.random.default_rng(11)
bl = ndimage.gaussian_filter(rng2.standard_normal((T, T)), 40, mode="wrap"); bl /= np.abs(bl).max()
fib = ndimage.gaussian_filter(rng2.standard_normal((T, T)), (0.6, 3.5), mode="wrap") * 0.018
gr = ndimage.gaussian_filter(rng2.standard_normal((T, T)), 0.7, mode="wrap") * 0.03
tile = np.array([0.945, 0.895, 0.785]) * (1 - bl * 0.03)[..., None] + (fib + gr)[..., None]
Image.fromarray((np.clip(tile, 0, 1) * 255).astype(np.uint8)).save(f"{root}/app/static/maps/paper.jpg", quality=78, optimize=True)
print("paper ok")
