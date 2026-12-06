# -*- coding: utf-8 -*-
"""
只读验收：云数据面对不同 Origin 的 GET / OPTIONS 响应。
用法：python _verify_cloud_origin.py [基线HTML路径]
不会写入云端、不会改动任何页面或数据。
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

GH = 'https://czw1017czw-crypto.github.io'
WB = 'https://volleyball-dig-class.app.workbuddy.host'
RAW = 'https://raw.githubusercontent.com/czw1017czw-crypto/sports/main/index.html'
PAGES = 'https://czw1017czw-crypto.github.io/sports/'


def load_config(argv):
    """优先用本机基线，其次用线上 raw 基线；只提取公开配置，不打印密钥。"""
    candidates = []
    if len(argv) > 1:
        candidates.append(('local', pathlib.Path(argv[1])))
    candidates.append(('github-raw', RAW))
    candidates.append(('github-pages', PAGES))
    for name, target in candidates:
        try:
            if name == 'local':
                if not target.exists():
                    continue
                text = target.read_text(encoding='utf-8', errors='ignore')
            else:
                req = urllib.request.Request(target, headers={'User-Agent': 'Mozilla/5.0'})
                text = urllib.request.urlopen(req, timeout=20).read().decode('utf-8', 'ignore')
            ep = re.search(r"endpoint:\s*'([^']+)'", text)
            pk = re.search(r"publishableKey:\s*'([^']+)'", text)
            if ep and pk:
                return name, ep.group(1), pk.group(1), len(text)
        except Exception:
            continue
    raise SystemExit('无法读取公开配置')


def probe(name, url, method, headers):
    req = urllib.request.Request(url, method=method, headers=headers)
    out = {'check': name, 'method': method}
    try:
        r = urllib.request.urlopen(req, timeout=15)
        out.update(status=r.status, body=r.read(200).decode('utf-8', 'ignore'))
        hdr = r.headers
    except urllib.error.HTTPError as e:
        out.update(status=e.code, body=e.read(220).decode('utf-8', 'ignore'))
        hdr = e.headers
    except Exception as e:
        out.update(status=None, error='%s %s' % (type(e).__name__, str(e)[:100]))
        return out
    for k in ('Access-Control-Allow-Origin', 'Access-Control-Allow-Methods',
              'Access-Control-Allow-Headers'):
        out[k] = hdr.get(k)
    return out


def main():
    src, ep, pk, size = load_config(sys.argv)
    url = ep.rstrip('/') + '/.cloud/database/rest/vbd_class_state?select=rev,updated_at&id=eq.1'
    base = {'User-Agent': 'Mozilla/5.0', 'x-wb-webapp-access-key': pk}
    cases = [
        ('no-origin GET', 'GET', base),
        ('workbuddy-origin GET', 'GET', dict(base, **{'Origin': WB})),
        ('github-origin GET', 'GET', dict(base, **{'Origin': GH})),
        ('github OPTIONS preflight', 'OPTIONS', {
            'User-Agent': 'Mozilla/5.0', 'Origin': GH,
            'Access-Control-Request-Method': 'GET',
            'Access-Control-Request-Headers': 'x-wb-webapp-access-key'
        }),
    ]
    print('config source : %s (%d chars)' % (src, size))
    print('endpoint      : %s' % ep)
    print('target origin : %s' % GH)
    print('-' * 100)
    results = [probe(n, url, m, h) for n, m, h in cases]
    for r in results:
        print(json.dumps(r, ensure_ascii=False))
    print('-' * 100)
    get_ok = any(r['check'] == 'github-origin GET' and r.get('status') == 200
                 and r.get('Access-Control-Allow-Origin') == GH for r in results)
    opt_ok = any(r['check'] == 'github OPTIONS preflight' and r.get('status') in (200, 204)
                 and r.get('Access-Control-Allow-Origin') == GH for r in results)
    print('GITHUB_GET_ALLOWED   : %s' % ('YES' if get_ok else 'NO'))
    print('GITHUB_OPTIONS_ALLOWED: %s' % ('YES' if opt_ok else 'NO'))
    print('RESULT               : %s' % ('PASS (来源已放行)' if get_ok and opt_ok
                                         else 'FAIL (来源未被放行，服务端 403 仍在)'))


if __name__ == '__main__':
    main()
