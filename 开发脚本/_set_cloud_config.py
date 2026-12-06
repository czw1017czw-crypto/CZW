# -*- coding: utf-8 -*-
"""
拿到「排球垫球学练平台」的 publicConfig 后，一键更新配置并重建发布文件。

用法：
  python _set_cloud_config.py <endpoint> <publishableKey> <oauthRelayBaseUrl>

三个值必须逐字来自 workbuddy_cloud_service(action="activate") 的返回的 publicConfig，
不要自行拼接或推测域名 / 密钥。执行后需再用 workbuddy_sites_deploy 重新发布。
"""
import pathlib, re, sys, subprocess

ROOT = pathlib.Path(__file__).resolve().parent

if len(sys.argv) != 4:
    print(__doc__)
    sys.exit(1)

endpoint, key, relay = sys.argv[1:4]
if not endpoint.startswith('https://') or not key.startswith('wbpk_') or not relay.startswith('https://'):
    print('参数形状不正确：endpoint/relay 应为 https:// 开头，publishableKey 应为 wbpk_ 开头')
    sys.exit(1)

p = ROOT / 'assets' / 'cloud.js'
s = p.read_text(encoding='utf-8')
new = ("var publicConfig = {\n"
       "  endpoint: '%s',\n"
       "  oauthRelayBaseUrl: '%s',\n"
       "  publishableKey: '%s'\n"
       "};" % (endpoint, relay, key))
s2, n = re.subn(r'var publicConfig = \{.*?\};', new, s, count=1, flags=re.S)
if n != 1:
    print('未找到 publicConfig 定义，终止')
    sys.exit(1)
p.write_text(s2, encoding='utf-8')
print('publicConfig 已更新；endpoint =', endpoint)

subprocess.check_call([sys.executable, str(ROOT / '_build.py')])
print('已重建 index.html 与 dist/index.html；下一步：重新发布并验证云端读写。')
