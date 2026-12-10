"""Тонирует спутниковый снимок степи у Яика под старую бумагу карты.
python tone_s2.py <снимок.jpg> <paper.jpg> <выход.jpg>
Шаги: выровнять яркость (убрать швы мозаики) → приглушить цвет и согреть → поднять светлоту
→ умножить на текстуру бумаги → мягкие края."""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

src, paper_p, out = sys.argv[1:4]
im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32) / 255
H, W, _ = im.shape

# 1) выровнять освещённость: делим на сильно размытую копию (швы и пятна мозаики уходят)
low = np.stack([gaussian_filter(im[..., c], 70) for c in range(3)], -1)
flat = im / (low + 1e-3) * low.mean((0, 1))

# 2) яркость с усиленной «гравюрной» деталью
lum = flat @ np.array([0.3, 0.59, 0.11], np.float32)
detail = lum - gaussian_filter(lum, 3)
lum = np.clip((lum - lum.mean()) * 2.2 + 0.5 + detail * 2.5, 0, 1)

# 3) где зелень (лес вдоль реки) — оливково-зелёная акварель, остальное — охра степи
green = np.clip((flat[..., 1] - flat[..., 0]) * 9 + 0.1, 0, 1)
green = gaussian_filter(green, 1.2)[..., None]
paper_c = np.array([240, 228, 196], np.float32) / 255
steppe = np.array([214, 190, 140], np.float32) / 255
forest = np.array([128, 146, 104], np.float32) / 255
ink = np.array([92, 70, 44], np.float32) / 255
tint = steppe * (1 - green) + forest * green
# светлое → бумага, тёмное → цвет местности/чернила
L = lum[..., None]
col = np.where(L > 0.5, tint + (paper_c - tint) * (L - 0.5) * 2, ink + (tint - ink) * L * 2)
col = col * 0.82 + paper_c * 0.18

# 4) текстура бумаги (тот же тайл, что у карты)
tile = np.asarray(Image.open(paper_p).convert("RGB")).astype(np.float32) / 255
reps = (H // tile.shape[0] + 1, W // tile.shape[1] + 1, 1)
tex = np.tile(tile, reps)[:H, :W]
tex = tex / tex.mean((0, 1))
col = np.clip(col * (0.88 + 0.12 * tex), 0, 1)

# 5) зерно
rng = np.random.default_rng(7)
col = np.clip(col + (rng.normal(0, 0.012, (H, W, 1))), 0, 1)

Image.fromarray((col * 255).astype(np.uint8)).save(out, quality=82, optimize=True, progressive=True)
print("saved", out, W, H)
