# -*- coding: utf-8 -*-
"""第七轮：接入云服务 + 合并 patch6 的视频呈现修复。所有替换均断言命中，避免静默失败。"""
import pathlib, sys

ROOT = pathlib.Path(r'D:\临时新建WorkBuddy 默认工作空间存储路径\2026-11-06-22-21-27\volleyball-dig-teaching')

def read(p):
    return (ROOT / p).read_text(encoding='utf-8')

def write(p, s):
    (ROOT / p).write_text(s, encoding='utf-8')

def rep(s, old, new, tag):
    if old not in s:
        print('MISS: ' + tag); sys.exit(1)
    if s.count(old) != 1:
        print('DUP(%d): %s' % (s.count(old), tag)); sys.exit(1)
    print('OK  : ' + tag)
    return s.replace(old, new, 1)

# ============================ app.js ============================
a = read('assets/app.js')

a = rep(a, "homeworkExtra: '' };", "homeworkExtra: '', videoRefs: {} };", 'defaults.videoRefs')

a = rep(a,
"""function saveState(broadcast) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('本地存储写入失败：' + e.message); }
  if (broadcast !== false && CHANNEL) { try { CHANNEL.postMessage('sync'); } catch (e) {} }
}""",
"""function saveState(broadcast) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('本地存储写入失败：' + e.message); }
  if (broadcast !== false && CHANNEL) { try { CHANNEL.postMessage('sync'); } catch (e) {} }
  if (typeof cloudSchedulePush === 'function') cloudSchedulePush();
}""", 'saveState.cloudPush')

a = rep(a,
"""function putVideo(id, file, cb) {
  openVideoDB(function (db) {
    if (!db) { VID_MEM[id] = URL.createObjectURL(file); cb('视频仅本次会话可播放（本机不支持持久存储）'); return; }
    var tx = db.transaction('v', 'readwrite'); tx.objectStore('v').put({ id: id, blob: file, name: file.name, ts: Date.now() });
    tx.oncomplete = function () { cb('示范／练习视频已保存'); };
    tx.onerror = function () { VID_MEM[id] = URL.createObjectURL(file); cb('持久存储失败，仅本次会话可播放'); };
  });
}""",
"""function localPutVideo(id, file, cb) {
  openVideoDB(function (db) {
    if (!db) { VID_MEM[id] = URL.createObjectURL(file); cb('视频仅本次会话可播放（本机不支持持久存储）'); return; }
    var tx = db.transaction('v', 'readwrite'); tx.objectStore('v').put({ id: id, blob: file, name: file.name, ts: Date.now() });
    tx.oncomplete = function () { cb('示范／练习视频已保存本机'); };
    tx.onerror = function () { VID_MEM[id] = URL.createObjectURL(file); cb('持久存储失败，仅本次会话可播放'); };
  });
}
function putVideo(id, file, cb) {
  if (typeof cloudVideoReady === 'function' && cloudVideoReady()) {
    cloudPutVideo(id, file, function (msg, ok) {
      if (ok) { cb(msg); return; }
      toast(msg);
      localPutVideo(id, file, function (m) { cb(m + '（云端未成功，已存本机）'); });
    });
    return;
  }
  localPutVideo(id, file, function (m) {
    cb(m + '｜未登录班级账号，视频仅本机可播放');
  });
}""", 'putVideo.cloud')

a = rep(a,
"""function videoIds(cb) {
  openVideoDB(function (db) {
    var ids = Object.keys(VID_MEM);
    if (!db) { cb(ids); return; }
    try { var req = db.transaction('v', 'readonly').objectStore('v').getAllKeys(); req.onsuccess = function () { cb(req.result.concat(ids)); }; req.onerror = function () { cb(ids); }; }
    catch (e) { cb(ids); }
  });
}""",
"""function videoIds(cb) {
  var extra = typeof cloudVideoIds === 'function' ? cloudVideoIds() : [];
  openVideoDB(function (db) {
    var ids = Object.keys(VID_MEM);
    if (!db) { cb(ids.concat(extra)); return; }
    try { var req = db.transaction('v', 'readonly').objectStore('v').getAllKeys(); req.onsuccess = function () { cb(req.result.concat(ids).concat(extra)); }; req.onerror = function () { cb(ids.concat(extra)); }; }
    catch (e) { cb(ids.concat(extra)); }
  });
}""", 'videoIds.cloud')

a = rep(a,
"""function getVideoURL(id, cb) {
  if (VID_MEM[id]) { cb(VID_MEM[id]); return; }""",
"""function getVideoURL(id, cb) {
  if (typeof cloudVideoRef === 'function' && cloudVideoRef(id)) { cloudGetVideoURL(id, cb); return; }
  if (VID_MEM[id]) { cb(VID_MEM[id]); return; }""", 'getVideoURL.cloud')

a = rep(a,
"""function delVideo(id) {
  if (VID_MEM[id]) { URL.revokeObjectURL(VID_MEM[id]); delete VID_MEM[id]; }
  openVideoDB(function (db) { if (db) { try { db.transaction('v', 'readwrite').objectStore('v').delete(id); } catch (e) {} } });
}""",
"""function delVideo(id) {
  if (VID_MEM[id]) { URL.revokeObjectURL(VID_MEM[id]); delete VID_MEM[id]; }
  openVideoDB(function (db) { if (db) { try { db.transaction('v', 'readwrite').objectStore('v').delete(id); } catch (e) {} } });
  if (typeof cloudDelVideo === 'function') cloudDelVideo(id);
}""", 'delVideo.cloud')

a = rep(a,
"""function uploadVideo(key, label, capture) {
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/*';
  if (capture) inp.setAttribute('capture', 'environment');
  inp.onchange = function () {
    var f = inp.files[0]; if (!f) return;
    if (f.size > 100 * 1024 * 1024) { toast('视频超过 100 MB，请压缩或分段后再上传'); return; }
    putVideo(key, f, function (msg) { toast(msg); renderAll(); });
  };
  inp.click();
}""",
"""function broadcastVideo(key) {
  if (CHANNEL) { try { CHANNEL.postMessage({ t: 'video', key: key }); } catch (e) {} }
}
function videoSyncRefresh() {
  S = loadState();
  if (typeof cloudVideoClearCache === 'function') cloudVideoClearCache();
  if (ROLE) renderAll();
  markVideos();
  if (typeof cloudPull === 'function') cloudPull();
  toast('已重新读取最新视频');
}
function uploadVideo(key, label, capture) {
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'video/*';
  if (capture) inp.setAttribute('capture', 'environment');
  inp.onchange = function () {
    var f = inp.files[0]; if (!f) return;
    if (f.size > 100 * 1024 * 1024) { toast('视频超过 100 MB，请压缩或分段后再上传'); return; }
    putVideo(key, f, function (msg) { toast(msg); renderAll(); broadcastVideo(key); });
  };
  inp.click();
}""", 'uploadVideo.broadcast')

a = rep(a,
"""  getVideoURL(key, function (url) {
    if (!url) { toast('该视频尚未上传'); return; }""",
"""  getVideoURL(key, function (url, note) {
    if (!url) { toast(note || '该视频尚未上传'); return; }""", 'playVideo.note')

a = rep(a,
"""  getVideoURL(key, function (url) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    cur.innerHTML = url ? '<video id="' + containerId + '-v" src="' + url + '" playsinline controls preload="metadata"></video>' : '<div class="vs-empty">' + esc(emptyText) + '</div>';
    bindVS();
  });""",
"""  getVideoURL(key, function (url, note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    cur.innerHTML = url ? '<video id="' + containerId + '-v" src="' + url + '" playsinline controls preload="metadata"></video>' : '<div class="vs-empty">' + esc(note || emptyText) + '</div>';
    bindVS();
  });""", 'videoSlot.note')

a = rep(a,
"""  if (!sid) { box.innerHTML = '<div class="ai-head"><b>🤖 AI 对照分析</b></div><div class="empty">请先选择学生／自己的姓名。</div>'; return; }""",
"""  if (!sid) {
    var t0 = TASKS[no - 1] || TASKS[0];
    box.innerHTML = '<div class="ai-head"><b>🤖 AI 对照分析</b></div>' +
      '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t0.name) + '</b><ol>' + t0.standards.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="empty">选择学生／自己的姓名后，结合任务得分与观察量表生成优点、缺点与需要加强的练习建议。</div>';
    return;
  }""", 'aiPanel.noSid')

a = rep(a,
"""  try { CHANNEL = new BroadcastChannel('vbd_sync'); CHANNEL.onmessage = function () { S = loadState(); if (ROLE) renderAll(); }; } catch (e) {}""",
"""  try { CHANNEL = new BroadcastChannel('vbd_sync'); CHANNEL.onmessage = function (e) {
    var d = e && e.data;
    if (d && typeof d === 'object' && d.t === 'video') { if (typeof videoSyncRefresh === 'function') videoSyncRefresh(); return; }
    S = loadState(); if (ROLE) renderAll();
  }; } catch (e) {}""", 'boot.channel')

write('assets/app.js', a)

# ============================ student.js ============================
s = read('assets/student.js')

s = rep(s,
"""  if (!s) { $('#ss-observe').innerHTML = noPickHTML(); $('#ss-demo-slot').innerHTML = '<div class="vs-empty">请先选择姓名</div>'; $('#ss-mine-slot').innerHTML = '<div class="vs-empty">请先选择姓名</div>'; return; }""",
"""  if (!s) {
    $('#ss-observe').innerHTML = noPickHTML();
    videoSlot('ss-demo-slot', demoKey(no), '教师尚未上传该任务的标准示范视频');
    videoSlot('ss-mine-slot', '', '请先在「今日任务」选择自己的姓名，再上传练习视频');
    bindVS(); renderAIPanel('ss');
    return;
  }""", 'selfCompare.demoAlways')

s = rep(s,
"""上传后可在「视频对照自查」与教师端「视频对比分析」单独 / 同步播放。<br><b>口径：</b>视频只存在<b>当前这台设备的浏览器</b>里，换设备不会自动同步；Pad / 手机请用教师端「学生端入口」给出的局域网地址打开，并让教师端在同一台设备查看。</p>""",
"""上传后可在「视频对照自查」与教师端「视频对比分析」单独 / 同步播放。<br><b>云端口径：</b>点右上角「班级登录」后，视频存到<b>云端</b>，教师端、Pad、手机等任意设备打开同一网址并登录同一班级账号都能看到；未登录时视频只存本机，换设备看不到。</p>""", 'upload.cloudNote')

write('assets/student.js', s)

# ============================ index.html ============================
h = read('index.html')

h = rep(h,
"""      数据保存在本机浏览器，<b>同一浏览器的多个标签页实时同步</b>；不同设备只打开界面、不共享评分与视频。<br>
      Pad / 手机可现场拍摄并上传（需与电脑同一 WiFi，用教师端「学生端入口」的局域网地址打开）。<br>""",
"""      <b>☁ 已开启云服务</b>：名单、评分、量表、作业自动同步到云端，任意设备打开本网址都看到同一份数据。<br>
      标准示范与学生练习视频在登录「班级账号」后存入云端，Pad / 手机可现场拍摄并跨设备播放。<br>""", 'role.tip')

h = rep(h,
"""      <div>纯前端版 · 数据存本机浏览器</div>""",
"""      <div id="side-cloud">正在连接云端…</div>""", 'side.cloud')

h = rep(h,
"""        <span class="chip gray" id="build-tag" title="页面构建版本：若与最新交付不一致，请按 Ctrl+Shift+R 强制刷新">构建 __BUILD_TAG__</span>
        <button class="btn ghost sm" onclick="switchRole()">切换角色</button>""",
"""        <span class="chip b" id="cloud-chip" title="正在连接云端">☁ 连接中…</span>
        <button class="btn ghost sm" data-act="cloudPanel" id="cloud-login-btn">☁ 班级登录</button>
        <span class="chip gray" id="build-tag" title="页面构建版本：若与最新交付不一致，请按 Ctrl+Shift+R 强制刷新">构建 __BUILD_TAG__</span>
        <button class="btn ghost sm" onclick="switchRole()">切换角色</button>""", 'topbar.cloud')

h = h.replace("""          <button class="btn gray sm" data-act="vsFwd">+ 0.2s</button>""",
"""          <button class="btn gray sm" data-act="vsFwd">+ 0.2s</button>
          <button class="btn gray sm" data-act="videoRefresh">🔄 刷新视频</button>""")
print('OK  : vs-ctrl.refresh x%d' % h.count('data-act="videoRefresh"'))

h = rep(h,
"""<script src="assets/qrcode.min.js"></script>""",
"""<script src="https://cdn.jsdelivr.net/npm/@tencent-ai/workbuddy-cloud-sdk@dev/lib/index.global.js"></script>
<script src="assets/qrcode.min.js"></script>""", 'sdk.cdn')

h = rep(h,
"""<script src="assets/student.js"></script>
</body>""",
"""<script src="assets/student.js"></script>
<script src="assets/cloud.js"></script>
</body>""", 'cloud.script')

write('index.html', h)

# ============================ style.css ============================
c = read('assets/style.css')
c = rep(c, ".btn.blue{background:var(--b);border-color:var(--b);}",
           ".btn.blue{background:var(--b);border-color:var(--b);color:#fff;}", 'btn.blue')
c += """

/* ===== 云服务：状态条 / 班级登录面板 ===== */
.chip.r{background:#FDECEC;color:#C0392B;border-color:#F3C4C4;}
.cloud-line{font-size:13px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:9px;padding:9px 12px;margin-bottom:10px;line-height:1.8;}
.cloud-form label{display:block;font-size:12px;font-weight:600;color:var(--gray);margin:10px 0 5px;}
.cloud-form input{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid var(--line);border-radius:9px;font-size:14px;background:#fff;color:var(--ink);}
.cloud-form input:focus{outline:none;border-color:var(--b);box-shadow:0 0 0 3px rgba(30,91,158,.12);}
.cloud-or{text-align:center;font-size:12px;color:var(--gray);margin:14px 0 8px;position:relative;}
.cloud-or:before,.cloud-or:after{content:"";position:absolute;top:50%;width:38%;height:1px;background:var(--line);}
.cloud-or:before{left:0;} .cloud-or:after{right:0;}
"""
write('assets/style.css', c)

print('\nPATCH7 DONE')
