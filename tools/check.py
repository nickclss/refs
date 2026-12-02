"""Checks every URL in tools/check-urls.json: status, final URL, title, og:image. Writes tools/check-result.json."""
import json, re, concurrent.futures as cf, urllib.request, ssl, html
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
ctx = ssl.create_default_context()
def meta(h, *names):
    for n in names:
        m = re.search(r'<meta[^>]+(?:property|name)=["\']%s["\'][^>]*content=["\']([^"\']*)' % re.escape(n), h, re.I) or \
            re.search(r'<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']%s["\']' % re.escape(n), h, re.I)
        if m: return html.unescape(m.group(1)).strip()
    return ''
def check(u):
    r = {'url': u}
    try:
        req = urllib.request.Request(u, headers={'User-Agent': UA, 'Accept': 'text/html,*/*', 'Accept-Language': 'en,ru;q=0.8'})
        with urllib.request.urlopen(req, timeout=25, context=ctx) as res:
            r['status'] = res.status; r['final'] = res.geturl()
            h = res.read(600000).decode('utf-8', 'ignore')
    except urllib.error.HTTPError as e:
        r['status'] = e.code; r['final'] = e.geturl() if hasattr(e, 'geturl') else u
        try: h = e.read(200000).decode('utf-8', 'ignore')
        except Exception: h = ''
    except Exception as e:
        r['status'] = 0; r['error'] = type(e).__name__ + ': ' + str(e)[:120]; return r
    t = re.search(r'<title[^>]*>(.*?)</title>', h, re.I | re.S)
    r['title'] = meta(h, 'og:title') or (html.unescape(re.sub(r'\s+', ' ', t.group(1))).strip() if t else '')
    r['desc'] = meta(h, 'og:description', 'description')[:300]
    img = meta(h, 'og:image', 'twitter:image', 'twitter:image:src')
    if img:
        try: img = urllib.parse.urljoin(r['final'], img)
        except Exception: pass
    r['image'] = img
    r['len'] = len(h)
    return r
import urllib.parse
urls = json.load(open('tools/check-urls.json'))
with cf.ThreadPoolExecutor(16) as ex: out = list(ex.map(check, urls))
json.dump(out, open('tools/check-result.json', 'w'), ensure_ascii=False, indent=1)
print(sum(1 for x in out if x.get('status') == 200), 'ok of', len(out))
