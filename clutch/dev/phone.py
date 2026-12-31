# Half-size copies of the big pictures, for phones: assets/x.webp -> assets/m/x.webp. Run from jungle/. Writes js/core/phone.js, the list the loader reads.
import glob, os
from PIL import Image
keep = ('hair', 'cat_mask', 'backdrop', 'anaconda_c', 'anaconda_scales'); out = []; was = now = 0
for f in sorted(glob.glob('assets/**/*.*', recursive=True)):
    if '/m/' in f or not f.endswith(('.webp', '.jpg')) or any(k in f for k in keep): continue
    i = Image.open(f); big = max(i.size); body = f.startswith(('assets/human', 'assets/animals'))
    if big < 2048 and not (big == 1024 and body): continue
    p = f[7:]; o = 'assets/m/' + p; os.makedirs(os.path.dirname(o), exist_ok=True); j = i.resize((i.width // 2, i.height // 2), Image.LANCZOS)
    j.save(o, quality=88, **({'method': 6} if o.endswith('webp') else {'optimize': True, 'subsampling': 0})); out.append(p); was += os.path.getsize(f); now += os.path.getsize(o)
open('js/core/phone.js', 'w').write("// Written by dev/phone.py: pictures that have a half-size copy under assets/m/.\nexport const SMALL = new Set(%s);\n" % ("['" + "', '".join(out) + "']"))
print(len(out), 'pictures', was // 1000, 'kB ->', now // 1000, 'kB')
