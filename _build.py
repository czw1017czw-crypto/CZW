# -*- coding: utf-8 -*-
"""把源码单页内联构建成 dist/index.html（无外部依赖，可离线打开）。"""
import pathlib, re, time

# 以脚本自身所在目录为工程根目录：源码包解压到任何位置都能直接构建
ROOT = pathlib.Path(__file__).resolve().parent
# 源码入口保存在 _source.html；构建产物写到 dist/index.html，并同步为根目录入口
# （云服务激活与站点发布必须复用同一个目录，根目录即为发布入口）
h = (ROOT / '_source.html').read_text(encoding='utf-8')

css = (ROOT / 'assets/style.css').read_text(encoding='utf-8')
h = h.replace('<link rel="stylesheet" href="assets/style.css">', '<style>\n' + css + '\n</style>', 1)

def inline(m):
    name = m.group(1)
    src = (ROOT / 'assets' / name).read_text(encoding='utf-8')
    return '<script>\n' + src + '\n</script>'

h, n = re.subn(r'<script src="assets/([^"]+\.js)"></script>', inline, h)
print('inlined scripts:', n)

stamp = time.strftime('%m-%d %H:%M')
h = h.replace('__BUILD_TAG__', stamp)
print('build tag:', stamp)

out = ROOT / 'dist' / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(h, encoding='utf-8')
(ROOT / 'index.html').write_text(h, encoding='utf-8')
print('written:', out, out.stat().st_size, 'bytes')

# 交付前静态校验
assert '__BUILD_TAG__' not in h, 'build tag not replaced'
assert 'assets/' not in h, 'external asset reference left'
assert 'createWorkBuddyCloud' in h, 'cloud init missing'
assert 'cloudPull' in h and 'cloudPush' in h, 'cloud sync missing'
assert h.count('data-act="videoRefresh"') == 2, 'refresh button missing'
assert '请先选择姓名</div>' not in h.split('function renderSelfCompare')[1][:1200], 'demo still gated by identity'
print('STATIC CHECKS: OK')
