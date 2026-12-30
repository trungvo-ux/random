# Turns bake.c's raw plates into JPEG (light) and PNG (coverage). Light is stored as sqrt(x / top), so 8 bits last longer in the shadows.
import sys, numpy as np
from PIL import Image
TOP_M, TOP_G = 3.0, 4.0
def load(f):
    b = open(f, 'rb').read(); w, h = np.frombuffer(b, np.int32, 2); return np.frombuffer(b, np.float32, offset=8).reshape(h, w, 7)
def enc(x, top, seed):
    d = np.random.default_rng(seed).random(x.shape) - .5
    return np.clip(np.sqrt(np.clip(x / top, 0, 1)) * 255 + d + .5, 0, 255).astype(np.uint8)
mode, out = sys.argv[1], sys.argv[2]; ims = [load(f) for f in sys.argv[3:]]
if mode == 'look':
    m = ims[0]; tint = np.array([1.0, .93, .70]); x = m[..., :3] * .55 + m[..., 3:6] * tint * .8 + (1 - m[..., 6:7]) * np.array([.02, .10, .12]); x = x * 1.15
    x = np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1) ** (1 / 2.2); Image.fromarray((x * 255).astype(np.uint8)).save(out)
else:
    a = np.concatenate(ims, 0); q = int(mode)
    if out.endswith('room'): # the bare desk is all slow gradients: smooth out what is left of the noise
        h, w = a.shape[:2]; y0 = int(h * .775); d = a[y0:, :, :6]; p = np.pad(d, ((30, 30), (30, 30), (0, 0)), 'edge'); k = np.exp(-(np.arange(-30, 31) / 11) ** 2 / 2); k /= k.sum()
        for ax in (0, 1): p = np.apply_along_axis(lambda v: np.convolve(v, k, 'same'), ax, p)
        t = np.clip(np.arange(h - y0) / 60, 0, 1)[:, None, None]; a = a.copy(); a[y0:, :, :6] = d * (1 - t) + p[30:-30, 30:-30] * t
    cov = (a[..., 6] * 255 + .5).astype(np.uint8)
    Image.fromarray(enc(a[..., :3], TOP_M, 1)).save(out + '-m.jpg', quality=q, subsampling=0, optimize=True)
    Image.fromarray(enc(a[..., 3:6], TOP_G, 2)).save(out + '-g.jpg', quality=q, subsampling=0, optimize=True)
    if cov.min() < 255: Image.fromarray(cov).save(out + '-a.png', optimize=True)
