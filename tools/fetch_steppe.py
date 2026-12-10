"""Скачивает плитки EOxCloudless 2016 (CC BY 4.0) для степи у Яика и склеивает в одно изображение.
python s2tiles.py <папка_для_плиток> <выход.jpg> [zoom]"""
import math, sys, time, urllib.request, io
from pathlib import Path
from PIL import Image

out_dir, out_img = Path(sys.argv[1]), sys.argv[2]
Z = int(sys.argv[3]) if len(sys.argv) > 3 else 9
LON0, LON1, LAT0, LAT1 = 51.2, 56.4, 50.9, 53.3
URL = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg"
UA = "KitapSaparyMapBuilder/1.0 (school hackathon project; python-urllib)"

def tx(lon): return (lon + 180) / 360 * 2 ** Z
def ty(lat):
    r = math.radians(lat)
    return (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * 2 ** Z

x0, x1 = int(tx(LON0)), int(tx(LON1))
y0, y1 = int(ty(LAT1)), int(ty(LAT0))
print("tiles", (x1 - x0 + 1) * (y1 - y0 + 1), "x", x0, x1, "y", y0, y1)
out_dir.mkdir(parents=True, exist_ok=True)
canvas = Image.new("RGB", ((x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256))
for y in range(y0, y1 + 1):
    for x in range(x0, x1 + 1):
        f = out_dir / f"{Z}_{y}_{x}.jpg"
        if not f.exists():
            req = urllib.request.Request(URL.format(z=Z, y=y, x=x), headers={"User-Agent": UA})
            for attempt in range(4):
                try:
                    f.write_bytes(urllib.request.urlopen(req, timeout=30).read()); break
                except Exception as e:
                    print("retry", x, y, e); time.sleep(3 * (attempt + 1))
            time.sleep(0.4)
        canvas.paste(Image.open(f).convert("RGB"), ((x - x0) * 256, (y - y0) * 256))
# обрезать точно по рамке
px = lambda lon: (tx(lon) - x0) * 256
py = lambda lat: (ty(lat) - y0) * 256
canvas = canvas.crop((round(px(LON0)), round(py(LAT1)), round(px(LON1)), round(py(LAT0))))
canvas.save(out_img, quality=90)
print("saved", canvas.size)
