"""Saves a crisp 192px icon for every site in refs.json to icons/<host>.webp and lists them in icons/index.js.
Sites that already have an icon are skipped. Only sources of 64px or more are kept; the page falls back to a favicon service for the rest."""
import concurrent.futures as cf, io, json, os, re, urllib.parse as up, urllib.request as ur
import cairosvg
from PIL import Image
UA = {'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', 'Accept-Language': 'en'}
MIN, OUT = 64, 192
def get(u, n=3_000_000):
    with ur.urlopen(ur.Request(u, headers=UA), timeout=20) as r: return r.read(n), r.geturl()
def attr(tag, name):
    m = re.search(r'\b%s\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))' % name, tag, re.I)
    return next((g for g in m.groups() if g is not None), '').replace('&amp;', '&') if m else ''
def load(u):
    if u.startswith('data:'):
        b = ur.urlopen(u).read()
    else: b, _ = get(u)
    if b'<svg' in b[:3000].lower():
        return Image.open(io.BytesIO(cairosvg.svg2png(bytestring=b, output_width=OUT, output_height=OUT))).convert('RGBA'), 1000
    im = Image.open(io.BytesIO(b))
    if im.format == 'ICO': im.size = max(im.info.get('sizes', {im.size}))
    im = im.convert('RGBA'); return im, min(im.size)
def candidates(host):
    out = []
    for base in (f'https://{host}/', f'https://www.{host}/'):
        try: b, final = get(base, 1_500_000)
        except Exception: continue
        h = b.decode('utf-8', 'ignore')
        for t in re.findall(r'<link\b[^>]*>', h, re.I):
            rel, href = attr(t, 'rel').lower(), attr(t, 'href')
            if not href or 'mask' in rel: continue
            s = re.search(r'(\d+)x\d+', attr(t, 'sizes')); s = int(s.group(1)) if s else 0
            url = href if href.startswith('data:') else up.urljoin(final, href)
            if 'apple-touch-icon' in rel: out.append((3000 + s, url))
            elif 'manifest' in rel:
                try:
                    for i in json.loads(get(url)[0]).get('icons', []):
                        if 'maskable' != i.get('purpose'): out.append((1000 + int(re.search(r'\d+', i.get('sizes', '0') + '0').group()) // 10, up.urljoin(url, i['src'])))
                except Exception: pass
            elif 'icon' in rel.split(): out.append((2500 if 'svg' in href[:400] else 500 + s, url))
        out.append((900, up.urljoin(final, '/apple-touch-icon.png'))); break
    out += [(100, f'https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&size=256&url=https://{host}'), (50, f'https://icons.duckduckgo.com/ip3/{host}.ico')]
    return [u for _, u in sorted(out, key=lambda x: -x[0])]
def blank(im): return im.getchannel('A').getextrema()[1] < 10
def one(host):
    best = None
    for u in dict.fromkeys(candidates(host)):
        try: im, n = load(u)
        except Exception: continue
        if abs(im.width - im.height) > im.width * .1 or blank(im): continue
        if not best or n > best[1]: best = (im, n)
        if n >= 128: break
    if not best or best[1] < MIN: return host, best[1] if best else 0
    best[0].resize((OUT, OUT), Image.LANCZOS).save(f'icons/{host}.webp', quality=90, method=6)
    return host, best[1]
SKIP = {'youtube.com'}                  # white glyph on transparent: looks empty
def host(u): return re.sub(r'^www\.', '', up.urlparse(u).hostname or '')
os.makedirs('icons', exist_ok=True)
hosts = sorted({host(r['url']) for r in json.load(open('refs.json'))} - {''} - SKIP)
todo = [h for h in hosts if not os.path.exists(f'icons/{h}.webp')]
with cf.ThreadPoolExecutor(16) as ex: res = dict(ex.map(one, todo))
have = [h for h in hosts if os.path.exists(f'icons/{h}.webp')]
open('icons/index.js', 'w').write('window.REFS_ICONS = ' + json.dumps(have) + ';\n')
print(len(have), 'of', len(hosts)); print('low:', {k: v for k, v in res.items() if v < MIN})
