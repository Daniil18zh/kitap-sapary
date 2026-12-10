import sys, numpy as np
from PIL import Image, ImageOps
src, dst = sys.argv[1], sys.argv[2]
JOBS = {  # имя: (файл, обрезка в долях (лево, верх, право, низ), сколько сепии)
    "simbirsk": ("simbirsk", (0, 0, 1, .92), .85),
    "orenburg": ("orenburg", (0, 0, 1, 1), .35),
    "kazan": ("kazan", (.02, .05, .5, .9), .2),
    "belogorsk": ("belogorsk", (0, 0, 1, 1), .25),
    "peterburg": ("peterburg", (0, 0, 1, 1), .6),
    "masha": ("masha", (0, 0, 1, 1), .6),
}
ink, paper = np.array([58, 40, 22.]), np.array([246, 236, 210.])
for name, (f, (l, t, r, b), k) in JOBS.items():
    im = Image.open(f"{src}/{f}.jpg").convert("RGB")
    w, h = im.size
    im = im.crop((int(l * w), int(t * h), int(r * w), int(b * h)))
    im.thumbnail((720, 720), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    g = np.asarray(ImageOps.autocontrast(im.convert("L"), cutoff=1)).astype(np.float32)[..., None] / 255
    sep = ink + (paper - ink) * g
    out = a * (1 - k) + sep * k
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(f"{dst}/{name}.jpg", quality=80, optimize=True, progressive=True)
    print(name, im.size)
