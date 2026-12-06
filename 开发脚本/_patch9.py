# -*- coding: utf-8 -*-
"""第 9 轮：视频框就地上传 + 所练任务一致性校验 + 逐点对照分析 + 姓名可筛选联动下拉。"""
import sys, subprocess, pathlib

ROOT = pathlib.Path(__file__).resolve().parent


def patch(rel, items):
    p = ROOT / rel
    s = p.read_text(encoding='utf-8')
    for it in items:
        label, old, new = it[0], it[1], it[2]
        want = it[3] if len(it) > 3 else 1
        got = s.count(old)
        if got != want:
            print('FAIL : %s (found %d, want %d)' % (label, got, want))
            sys.exit(1)
        s = s.replace(old, new)
        print('OK   : %s' % label)
    p.write_text(s, encoding='utf-8')


# ---------------- _source.html ----------------
HTML_ITEMS = [
    ('教师端主任务改为联动重置',
     '<label class="f">选择任务<select id="cp-task" onchange="renderCompare()"></select></label>',
     '<label class="f">选择任务<select id="cp-task" onchange="onMainTask(\'cp\')"></select></label>'),
    ('学生端主任务改为联动重置',
     '<label class="f">选择任务<select id="ss-task" onchange="renderSelfCompare()"></select></label>',
     '<label class="f">选择任务<select id="ss-task" onchange="onMainTask(\'ss\')"></select></label>'),
    ('教师端标准示范槽位加所练任务',
     '''            <h4><span>🎬 标准示范</span><span class="tag">教师上传</span></h4>
            <div id="cp-demo-slot"></div>''',
     '''            <h4><span>🎬 标准示范</span><span class="tag">教师上传</span></h4>
            <div class="vs-task"><label>所练任务<select id="cp-demo-task" onchange="onSlotTask('cp','demo',this.value)"></select></label></div>
            <div id="cp-demo-slot"></div>'''),
    ('教师端学生练习槽位加所练任务',
     '''            <h4><span>📹 学生练习</span><span class="tag y" id="cp-stu-name">—</span></h4>
            <div id="cp-mine-slot"></div>''',
     '''            <h4><span>📹 学生练习</span><span class="tag y" id="cp-stu-name">—</span></h4>
            <div class="vs-task"><label>所练任务<select id="cp-mine-task" onchange="onSlotTask('cp','mine',this.value)"></select></label></div>
            <div id="cp-mine-slot"></div>'''),
    ('学生端两个槽位加所练任务',
     '''          <div class="vs-pane"><h4><span>🎬 标准示范</span></h4><div id="ss-demo-slot"></div></div>
          <div class="vs-pane"><h4><span>📹 我的练习</span></h4><div id="ss-mine-slot"></div></div>''',
     '''          <div class="vs-pane"><h4><span>🎬 标准示范</span></h4>
            <div class="vs-task"><label>所练任务<select id="ss-demo-task" onchange="onSlotTask('ss','demo',this.value)"></select></label></div>
            <div id="ss-demo-slot"></div></div>
          <div class="vs-pane"><h4><span>📹 我的练习</span></h4>
            <div class="vs-task"><label>所练任务<select id="ss-mine-task" onchange="onSlotTask('ss','mine',this.value)"></select></label></div>
            <div id="ss-mine-slot"></div></div>'''),
    ('教师端对照说明',
     '说明：两段视频可单独播放，也可并排同步播放、逐帧查看；右侧「AI 对照分析」以标准示范要点为主，结合任务得分与六项观察量表给出优点、缺点、建议，<b>不自动识别视频中的人体动作</b>，每条都能回溯到量表选项或任务得分。',
     '说明：<b>直接点视频框就能上传或现场拍摄</b>，两个框各自可选「所练任务」；若两边不是同一个练习，右侧会明确提示<b>无法对照、不生成结论</b>。任务一致时，按标准示范要点 × 六项观察量表逐点给出优点、缺点与改进建议；<b>不自动识别视频中的人体动作</b>，每条都能回溯到量表选项或任务得分。'),
    ('学生端对照说明',
     '点视频自带播放键可单独播放；也可用下方按钮单独播放或同步播放。右侧「AI 对照分析」以标准示范为主，结合任务得分与六项观察量表给出优点、缺点、建议；不自动识别视频中的人体动作。',
     '<b>点视频框即可就地上传或现场拍摄</b>，标准示范与我的练习各自可选「所练任务」。两边练习不同时，右侧会明确提示无法对照、不给优缺点；换成同一个练习后，会按标准要点与六项观察量表逐点分析。不自动识别视频中的人体动作。'),
]


# ---------------- app.js ----------------
VS_HELPERS = '''/* ===== 视频槽位：各自所练任务 + 一致性判定 ===== */
var VST = { cp: { demo: null, mine: null }, ss: { demo: null, mine: null } };
function aiTaskOf(prefix, which) {
  var sel = document.getElementById(prefix === 'ss' ? 'ss-task' : 'cp-task');
  var main = Number(sel && sel.value) || 1;
  var v = VST[prefix][which];
  return v == null ? main : (Number(v) || main);
}
function onMainTask(prefix) {
  VST[prefix].demo = null; VST[prefix].mine = null;
  if (prefix === 'cp') renderCompare(); else renderSelfCompare();
}
function onSlotTask(prefix, which, val) {
  VST[prefix][which] = Number(val) || 1;
  if (prefix === 'cp') renderCompare(); else renderSelfCompare();
}
function syncSlotSelects(prefix) {
  ['demo', 'mine'].forEach(function (w) {
    var el = document.getElementById(prefix + '-' + w + '-task'); if (!el) return;
    el.innerHTML = TASKS.map(function (t) {
      return '<option value="' + t.no + '">任务' + t.no + ' · ' + esc(t.name) + '</option>';
    }).join('');
    el.value = String(aiTaskOf(prefix, w));
  });
}
'''

VIDEO_SLOT = '''function videoSlot(containerId, key, emptyText) {
  var box = document.getElementById(containerId); if (!box) return;
  box.dataset.key = key;
  var paintEmpty = function (note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    cur.innerHTML = '<div class="vs-drop" data-act="slotUpload" data-key="' + esc(key) + '">' +
      '<div class="vs-drop-ico">⬆️</div><b>点此上传视频</b>' +
      '<div class="vs-drop-sub">' + esc(note || emptyText) + '</div>' +
      '<div class="vs-drop-btns">' +
        '<button class="btn sm" data-act="slotUpload" data-key="' + esc(key) + '">📁 选视频文件</button>' +
        '<button class="btn ghost sm" data-act="slotCapture" data-key="' + esc(key) + '">📷 现场拍摄</button>' +
      '</div></div>';
  };
  paintEmpty(emptyText);
  if (!key || key === 'none') return;
  getVideoURL(key, function (url, note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    if (!url) { paintEmpty(note || emptyText); return; }
    cur.innerHTML = '<div class="vs-holder">' +
      '<video id="' + containerId + '-v" src="' + esc(url) + '" playsinline controls preload="metadata"></video>' +
      '<div class="vs-tools">' +
        '<button class="btn ghost sm" data-act="slotUpload" data-key="' + esc(key) + '">🔄 更换</button>' +
        '<button class="btn gray sm" data-act="slotDel" data-key="' + esc(key) + '">🗑 删除</button>' +
      '</div></div>';
    bindVS();
  });
}
'''

AI_BLOCK = '''/* ===== AI 动作对照分析：任务一致才分析，逐点可回溯 ===== */
function liHTML(x) { return '<li>' + esc(x) + '</li>'; }
function aiMismatchHTML(a, b) {
  var ta = TASKS[a - 1] || TASKS[0], tb = TASKS[b - 1] || TASKS[0];
  return '<div class="ai-head"><b>🤖 动作对照分析</b><span class="tag r">⚠ 练习不一致</span></div>' +
    '<div class="ai-block bad ai-mismatch"><b>⛔ 本次不生成对照结论</b>' +
      '<p>左边是「<b>任务' + a + ' ' + esc(ta.name) + '</b>」的标准示范，右边是「<b>任务' + b + ' ' + esc(tb.name) + '</b>」的练习。' +
      '两个练习的动作要点、评分档位与观察重点都不同，套用同一套标准会得出错误结论，因此本次<b>不给出优点、缺点与改进建议</b>。</p>' +
      '<div class="ai-side"><b>🎬 左边标准要点（任务' + a + '）</b><ol>' + ta.standards.map(liHTML).join('') + '</ol></div>' +
      '<div class="ai-side"><b>📹 右边练习要点（任务' + b + '）</b><ol>' + tb.standards.map(liHTML).join('') + '</ol></div>' +
      '<p class="muted">请把两边「所练任务」改成同一个练习，或分别到对应任务页上传视频；改成一致后，这里会立即生成逐点对照分析。</p></div>';
}
function aiPanelHTML(sid, no, prefix) {
  var t = TASKS[no - 1], s = studentById(sid), c = calc(sid);
  var obs = s ? collectObs(sid, no) : {}, rated = Object.keys(obs).length;
  var v = scoreOfSid(sid, no);
  var rows = [], goods = [], bads = [], drills = [];
  OBSERVE.forEach(function (o) {
    var st = obs[o.id], txt = '尚未勾选，暂无法判断这一项的动作表现', cls = 'none';
    if (st === 'good') { txt = o.good; cls = 'good'; goods.push('【' + o.name + '】' + o.good); }
    else if (st === 'bad') { txt = o.bad; cls = 'bad'; bads.push('【' + o.name + '】' + o.bad); drills.push('针对【' + o.name + '】：' + o.drills[0]); }
    else if (st === 'mid') { txt = '基本达标，需巩固：' + o.focus; cls = 'mid'; bads.push('【' + o.name + '】基本达标，' + o.focus + '仍需巩固'); drills.push('针对【' + o.name + '】：' + o.drills[0]); }
    rows.push('<tr class="ai-cmp-' + cls + '"><td><b>' + esc(o.name) + '</b></td><td>' + esc(o.focus) + '</td>' +
      '<td><span class="ai-st ' + cls + '">' + ({ good: '达标', mid: '基本达标', bad: '需加强', none: '未观察' }[cls]) + '</span> ' + esc(txt) + '</td></tr>');
  });
  if (v === 5) goods.push('本任务达到 5 分档：' + t.scoring.split('；')[0] + '。');
  else if (v === 3) { bads.push('本任务仅达参与档（3 分），' + t.metric + '尚未达标。'); drills.push('按本任务标准补练：' + t.standards[0]); }
  else if (!v) bads.push('本任务尚未记录成绩，动作结论目前只依据六项观察量表，请补齐评分。');
  var self = S.selfText[obsKey(sid, no)] || {};
  if (!goods.length) goods.push('暂无可确认的动作优点：六项观察尚未勾选「达标」项。请先对照左侧标准示范，在下方量表逐项勾选。');
  if (!bads.length) bads.push('六项观察未发现明显短板，可向比赛情境与梯度难度迁移。');
  if (!drills.length) drills = ['按「' + t.name + '」标准再练 3 组×20 次：' + t.demoHint, '与同伴互评互计，重点复核击球点与移动到位'];
  drills.push('对照标准示范逐帧回看，先核这一条：' + t.standards[0]);
  return '<div class="ai-head"><b>🤖 动作对照分析</b><span class="tag b">✅ 同一练习 · 可对照</span></div>' +
    '<div class="ai-note">依据：本任务标准示范要点 ＋ 本任务得分 ＋ 六项观察量表 ＋ 学生自评，逐点生成；<b>不识别视频画面里的人体动作</b>，每条都能回溯到量表选项或任务得分。</div>' +
    '<div class="ai-now" id="' + prefix + '-ai-now">播放后这里显示当前对照要点</div>' +
    '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t.name) + '</b><ol>' + t.standards.map(liHTML).join('') + '</ol>' +
      '<div class="muted">' + esc(t.demoHint) + '</div></div>' +
    '<div class="ai-sum">' + esc(s ? s.name : '该生') + '：本课合计 <b>' + c.total + '/25</b> 分 · 本任务 <b>' + (v || '—') + '</b> 分 · 已观察 <b>' + rated + '/6</b> 项</div>' +
    '<div class="ai-block"><b>🔍 逐点对照（标准要点 × 该生动作表现）</b><div class="ai-cmp-wrap"><table class="ai-cmp">' +
      '<tr><th>观察项</th><th>对应标准要点</th><th>该生动作表现</th></tr>' + rows.join('') + '</table></div></div>' +
    '<div class="ai-block good"><b>✅ 优点</b><ul>' + goods.slice(0, 5).map(liHTML).join('') + '</ul></div>' +
    '<div class="ai-block bad"><b>🔧 缺点</b><ul>' + bads.slice(0, 5).map(liHTML).join('') + '</ul></div>' +
    '<div class="ai-block act"><b>💡 改进建议 · 需要加强的练习</b><ul>' + drills.slice(0, 4).map(liHTML).join('') + '</ul></div>' +
    (self.good || self.bad ? '<div class="ai-block"><b>✍️ 学生自评补充</b><ul><li>我写的一条优点：' + esc(self.good || '—') + '</li><li>我写的一条不足：' + esc(self.bad || '—') + '</li></ul></div>' : '') +
    '<div class="row no-print"><button class="btn ghost sm" data-act="aiRun" data-prefix="' + prefix + '">✨ 重新分析</button></div>';
}
'''

RENDER_AI = '''function renderAIPanel(prefix) {
  var box = document.getElementById(prefix === 'ss' ? 'ss-ai' : 'cp-ai'); if (!box) return;
  var d = aiTaskOf(prefix, 'demo'), m = aiTaskOf(prefix, 'mine');
  if (d !== m) { box.innerHTML = aiMismatchHTML(d, m); return; }
  var no = d;
  var sid = prefix === 'ss' ? currentStudentId() : ($('#cp-student') ? $('#cp-student').value : '');
  if (!sid) {
    var t0 = TASKS[no - 1] || TASKS[0];
    box.innerHTML = '<div class="ai-head"><b>🤖 动作对照分析</b><span class="tag b">✅ 同一练习</span></div>' +
      '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t0.name) + '</b><ol>' + t0.standards.map(liHTML).join('') + '</ol></div>' +
      '<div class="empty">选择学生／自己的姓名后，按标准示范要点与六项观察量表逐点生成优点、缺点与改进建议。</div>';
    return;
  }
  box.innerHTML = aiPanelHTML(sid, no, prefix);
}
'''

UPDATE_AI_NOW = '''function updateAINow(t) {
  var sec = document.querySelector('section.sec.active'); if (!sec) return;
  var isSS = sec.id === 'sec-s-self';
  var el = document.getElementById(isSS ? 'ss-ai-now' : 'cp-ai-now'); if (!el) return;
  var prefix = isSS ? 'ss' : 'cp';
  var d = aiTaskOf(prefix, 'demo'), m = aiTaskOf(prefix, 'mine');
  if (d !== m) { el.textContent = '⚠ 两边不是同一个练习，暂不显示对照要点'; return; }
  var tsk = TASKS[d - 1]; if (!tsk) return;
  var n = tsk.standards.length || 1, per = Math.max(1, 30 / n);
  var idx = Math.min(n - 1, Math.floor(t / per));
  el.textContent = '▶ ' + t.toFixed(1) + 's ｜ 对照要点 ' + (idx + 1) + '/' + n + '：' + tsk.standards[idx];
}
'''

OLD_AI_BLOCK = '''/* ===== AI 对照分析面板（以标准示范要点为主，规则生成、可复核） ===== */
function liHTML(x) { return '<li>' + esc(x) + '</li>'; }
function aiPanelHTML(sid, no, prefix) {
  var t = TASKS[no - 1], s = studentById(sid), c = calc(sid);
  var obs = s ? collectObs(sid, no) : {}, rated = 0, goods = [], bads = [], mids = [], drills = [];
  OBSERVE.forEach(function (o) {
    var st = obs[o.id]; if (!st) return; rated++;
    if (st === 'good') goods.push('【' + o.name + '】' + o.good);
    else if (st === 'bad') { bads.push('【' + o.name + '】' + o.bad); drills.push(o.drills[0]); }
    else if (st === 'mid') { mids.push('【' + o.name + '】基本达标，需巩固：' + o.focus); drills.push(o.drills[0]); }
  });
  var v = scoreOfSid(sid, no);
  if (v === 5) goods.push('本任务达到 5 分档：' + t.scoring.split('；')[0] + '。');
  else if (v === 3) { bads.push('本任务仅达参与档（3 分），' + t.metric + '尚未达标。'); drills.push(t.standards[0]); }
  else if (!v) bads.push('本任务尚未记录成绩，先补齐评价再做动作对照。');
  if (!goods.length) goods.push('按标准示范完成「' + t.standards[0] + '」，可作为本课保留优点。');
  if (!bads.length) bads.push(rated ? '六项观察未发现明显短板，可向比赛情境与梯度难度迁移。' : '尚未填写观察量表；先对照左侧标准示范，再在下方六项量表逐项勾选。');
  if (!drills.length) drills = [t.demoHint, '与同伴（或对墙）按本任务标准再练 3 组×20 次'];
  if (mids.length) drills = drills.concat(mids.slice(0, 1));
  return '<div class="ai-head"><b>🤖 AI 对照分析</b><span class="tag b">以标准示范为主</span></div>' +
    '<div class="ai-note">依据：标准示范要点 ＋ 任务得分 ＋ 六项观察量表，按固定规则生成；<b>不识别视频画面中的人体动作</b>，每条可回溯。</div>' +
    '<div class="ai-now" id="' + prefix + '-ai-now">播放后这里显示当前对照要点</div>' +
    '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t.name) + '</b><ol>' + t.standards.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
      '<div class="muted">' + esc(t.demoHint) + '</div></div>' +
    '<div class="ai-sum">' + esc(s ? s.name : '该生') + '：本课合计 <b>' + c.total + '/25</b> 分 · 本任务 <b>' + (v || '—') + '</b> 分 · 已观察 <b>' + rated + '/6</b> 项</div>' +
    '<div class="ai-block good"><b>✅ 优点</b><ul>' + goods.slice(0, 4).map(liHTML).join('') + '</ul></div>' +
    '<div class="ai-block bad"><b>🔧 缺点</b><ul>' + bads.slice(0, 4).map(liHTML).join('') + '</ul></div>' +
    '<div class="ai-block act"><b>💡 建议 · 需要加强的练习</b><ul>' + drills.slice(0, 3).map(liHTML).join('') + '</ul></div>' +
    '<div class="row no-print"><button class="btn ghost sm" data-act="aiRun" data-prefix="' + prefix + '">✨ 重新分析</button></div>';
}
'''

OLD_RENDER_AI = '''function renderAIPanel(prefix) {
  var box = document.getElementById(prefix === 'ss' ? 'ss-ai' : 'cp-ai'); if (!box) return;
  var sel = document.getElementById(prefix === 'ss' ? 'ss-task' : 'cp-task');
  var no = Number(sel && sel.value) || 1;
  var sid = prefix === 'ss' ? currentStudentId() : ($('#cp-student') ? $('#cp-student').value : '');
  if (!sid) {
    var t0 = TASKS[no - 1] || TASKS[0];
    box.innerHTML = '<div class="ai-head"><b>🤖 AI 对照分析</b></div>' +
      '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t0.name) + '</b><ol>' + t0.standards.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="empty">选择学生／自己的姓名后，结合任务得分与观察量表生成优点、缺点与需要加强的练习建议。</div>';
    return;
  }
  box.innerHTML = aiPanelHTML(sid, no, prefix);
}
'''

OLD_UPDATE_NOW = '''function updateAINow(t) {
  var sec = document.querySelector('section.sec.active'); if (!sec) return;
  var isSS = sec.id === 'sec-s-self';
  var el = document.getElementById(isSS ? 'ss-ai-now' : 'cp-ai-now'); if (!el) return;
  var sel = document.getElementById(isSS ? 'ss-task' : 'cp-task');
  var no = Number(sel && sel.value) || 1, tsk = TASKS[no - 1]; if (!tsk) return;
  var idx = Math.min(tsk.standards.length - 1, Math.floor(t / 8));
  el.textContent = '▶ ' + t.toFixed(1) + 's ｜ 正在对照要点 ' + (idx + 1) + '/' + tsk.standards.length + '：' + tsk.standards[idx];
}
'''

APP_ITEMS = [
    ('全局槽位任务状态',
     'var VS = { a: null, b: null, tick: null };',
     'var VS = { a: null, b: null, tick: null };\nvar VST = { cp: { demo: null, mine: null }, ss: { demo: null, mine: null } };'),
    ('插入槽位任务辅助函数', 'function renderCompare() {', VS_HELPERS + 'function renderCompare() {'),
    ('视频槽位改为点击上传',
     '''function videoSlot(containerId, key, emptyText) {
  var box = document.getElementById(containerId); if (!box) return;
  box.innerHTML = '<div class="vs-empty">' + esc(emptyText) + '</div>';
  box.dataset.key = key;
  getVideoURL(key, function (url, note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    cur.innerHTML = url ? '<video id="' + containerId + '-v" src="' + url + '" playsinline controls preload="metadata"></video>' : '<div class="vs-empty">' + esc(note || emptyText) + '</div>';
    bindVS();
  });
}''',
     VIDEO_SLOT),
    ('教师端对照页按各自任务取视频',
     '''  var sid = ss.value, no = Number(ts.value) || 1;
  var s = studentById(sid);
  $('#cp-stu-name').textContent = s ? s.name : '未选择学生';
  videoSlot('cp-demo-slot', demoKey(no), '教师尚未上传该任务的标准示范视频');
  videoSlot('cp-mine-slot', sid ? stuKey(sid, no) : 'none', s ? '该生尚未上传本任务的练习视频' : '请先导入名单并选择学生');''',
     '''  var sid = ss.value, no = Number(ts.value) || 1;
  var dNo = aiTaskOf('cp', 'demo'), mNo = aiTaskOf('cp', 'mine');
  syncSlotSelects('cp');
  var s = studentById(sid);
  $('#cp-stu-name').textContent = (s ? s.name : '未选择学生') + (dNo !== mNo ? '（两边练习不同）' : '');
  videoSlot('cp-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
  videoSlot('cp-mine-slot', sid ? stuKey(sid, mNo) : 'none', s ? '该生尚未上传任务' + mNo + ' 的练习视频' : '请先导入名单并选择学生');'''),
    ('替换 AI 分析引擎', OLD_AI_BLOCK, AI_BLOCK),
    ('替换 AI 面板入口', OLD_RENDER_AI, RENDER_AI),
    ('替换播放时对照要点', OLD_UPDATE_NOW, UPDATE_AI_NOW),
    ('事件委托补充新动作',
     """  else if (a === 'upload') uploadVideo(el.dataset.key, '视频上传', el.dataset.capture === '1');""",
     """  else if (a === 'upload') uploadVideo(el.dataset.key, '视频上传', el.dataset.capture === '1');
  else if (a === 'slotUpload') uploadVideo(el.dataset.key, '视频上传', false);
  else if (a === 'slotCapture') uploadVideo(el.dataset.key, '视频上传', true);
  else if (a === 'slotDel') { var skey = el.dataset.key; askConfirm('删除该视频？', function () { delVideo(skey); toast('已删除'); renderAll(); }); }
  else if (a === 'qpToggle') { if (typeof qpToggle === 'function') qpToggle(); }
  else if (a === 'qpPick') { setCurrentStudentId(el.dataset.id); renderAll(); toast('已选择：' + ((studentById(el.dataset.id) || {}).name || '')); }"""),
    ('点击外部关闭姓名下拉',
     """  var el = e.target.closest ? e.target.closest('[data-act]') : null; if (!el) return;""",
     """  if (e.target.closest && !e.target.closest('.qp-combo')) {
    var qc = document.querySelector('.qp-combo.open'); if (qc) qc.classList.remove('open');
  }
  var el = e.target.closest ? e.target.closest('[data-act]') : null; if (!el) return;"""),
]


# ---------------- student.js ----------------
OLD_QUICK = '''function renderQuickScore() {
  var box = $('#s-quick'); if (!box) return;
  var sid = currentStudentId(), s = studentById(sid), keys = groupKeys();
  var opts = S.students.map(function (x) {
    return '<option value="' + esc(x.name) + '" label="第' + x.group + '组 · 组员' + noInGroup(x) + '号"></option>';
  }).join('');
  var h = '<h3>👤 我的身份 <span class="tag b">只用于「我的成绩 / 我的作业 / 上传视频」</span></h3>' +
    '<div class="row">' +
      '<label class="f">我是谁（输入名字，来自教师端名单）<input type="text" id="qp-name" list="qp-names" placeholder="输入自己的名字" value="' + esc(s ? s.name : '') + '" onchange="qpPickByName()"></label>' +
      '<datalist id="qp-names">' + opts + '</datalist>' +
      '<label class="f">或按组选<select id="qp-group" onchange="qpPickByNo()">' +
        (keys.length ? keys.map(function (g) { return '<option value="' + g + '"' + (s && String(s.group) === g ? ' selected' : '') + '>第 ' + g + ' 组</option>'; }).join('') : '<option value="1">第 1 组</option>') +
      '</select></label>' +
      '<label class="f">组员几号<select id="qp-no" onchange="qpPickByNo()">' +
        rangeN(Math.max(1, Number(S.groupSize) || 8)).map(function (n) { return '<option value="' + n + '"' + (s && noInGroup(s) === n ? ' selected' : '') + '>' + n + ' 号</option>'; }).join('') +
      '</select></label>' +
      '<span class="spacer"></span>' +
      '<span class="chip" id="qp-who">' + (s ? esc('第 ' + s.group + ' 组 · 组员 ' + noInGroup(s) + ' 号 · ' + s.name) : '尚未选择') + '</span>' +
      (s ? '<button class="btn gray sm" onclick="qpReset()">🔄 重新选</button>' : '') +
    '</div>';
  if (!S.students.length) h += '<div class="empty" style="margin-top:10px;">教师端尚未导入名单，请先到「名单与分组」导入。</div>';
  h += '<div class="qp-tip">记分请直接用下方<b>各任务卡里的「⚡ 按号快速记分」表格</b>：按名单选号或名字、填实测次数，自动按档位出分；换一个号再填次数再提交，可连续录入，一屏看清本组 1—' + (Math.max(1, Number(S.groupSize) || 8)) + ' 号。</div>';
  box.innerHTML = h;
}
'''

NEW_QUICK = '''/* ===== 我的身份：姓名可筛选全员下拉，与「组 / 组员号」三方联动 ===== */
function qpListHTML(filter) {
  var q = (filter || '').trim().toLowerCase();
  if (!S.students.length) return '<div class="qp-empty">教师端尚未导入名单</div>';
  var arr = S.students.filter(function (x) {
    if (!q) return true;
    return x.name.toLowerCase().indexOf(q) >= 0 ||
      ('第' + x.group + '组').indexOf(q) >= 0 ||
      ('组员' + noInGroup(x) + '号').indexOf(q) >= 0 ||
      String(noInGroup(x)) === q || String(x.group) === q;
  });
  if (!arr.length) return '<div class="qp-empty">没有匹配的同学，换个关键字试试</div>';
  return arr.map(function (x) {
    return '<button type="button" class="qp-item" data-act="qpPick" data-id="' + esc(x.id) + '">' +
      '<b>' + esc(x.name) + '</b><span>第 ' + x.group + ' 组 · 组员 ' + noInGroup(x) + ' 号</span></button>';
  }).join('');
}
function qpOpen() { var c = document.querySelector('.qp-combo'); if (c) c.classList.add('open'); }
function qpClose() { var c = document.querySelector('.qp-combo.open'); if (c) c.classList.remove('open'); }
function qpToggle() {
  var c = document.querySelector('.qp-combo'); if (!c) return;
  if (c.classList.contains('open')) c.classList.remove('open'); else { c.classList.add('open'); var i = document.getElementById('qp-name'); if (i) i.focus(); }
}
function qpFilter() {
  var i = document.getElementById('qp-name'), l = document.getElementById('qp-list');
  if (l) l.innerHTML = qpListHTML(i ? i.value : '');
  qpOpen();
}
function qpNameKey(e) {
  if (e.key === 'Escape') { qpClose(); return; }
  if (e.key !== 'Enter') return;
  e.preventDefault();
  var first = document.querySelector('#qp-list .qp-item');
  if (!first) { toast('名单里没有匹配的同学'); return; }
  setCurrentStudentId(first.dataset.id); renderAll();
  toast('已选择：' + ((studentById(first.dataset.id) || {}).name || ''));
}
function renderQuickScore() {
  var box = $('#s-quick'); if (!box) return;
  var sid = currentStudentId(), s = studentById(sid), keys = groupKeys();
  var h = '<h3>👤 我的身份 <span class="tag b">只用于「我的成绩 / 我的作业 / 上传视频」</span></h3>' +
    '<div class="row">' +
      '<div class="f qp-combo"><span>我是谁（点 ▾ 看全班名单，可输入筛选）</span>' +
        '<div class="qp-input-wrap">' +
          '<input type="text" id="qp-name" autocomplete="off" placeholder="输入名字／组号，或点 ▾ 选人" value="' + esc(s ? s.name : '') + '" oninput="qpFilter()" onfocus="qpOpen()" onkeydown="qpNameKey(event)">' +
          '<button type="button" class="qp-arrow" data-act="qpToggle" aria-label="展开全员名单">▾</button>' +
        '</div>' +
        '<div class="qp-list" id="qp-list">' + qpListHTML('') + '</div>' +
      '</div>' +
      '<label class="f">或按组选<select id="qp-group" onchange="qpPickByNo()">' +
        (keys.length ? keys.map(function (g) { return '<option value="' + g + '"' + (s && String(s.group) === g ? ' selected' : '') + '>第 ' + g + ' 组</option>'; }).join('') : '<option value="1">第 1 组</option>') +
      '</select></label>' +
      '<label class="f">组员几号<select id="qp-no" onchange="qpPickByNo()">' +
        rangeN(Math.max(1, Number(S.groupSize) || 8)).map(function (n) { return '<option value="' + n + '"' + (s && noInGroup(s) === n ? ' selected' : '') + '>' + n + ' 号</option>'; }).join('') +
      '</select></label>' +
      '<span class="spacer"></span>' +
      '<span class="chip" id="qp-who">' + (s ? esc('第 ' + s.group + ' 组 · 组员 ' + noInGroup(s) + ' 号 · ' + s.name) : '尚未选择') + '</span>' +
      (s ? '<button class="btn gray sm" onclick="qpReset()">🔄 重新选</button>' : '') +
    '</div>';
  if (!S.students.length) h += '<div class="empty" style="margin-top:10px;">教师端尚未导入名单，请先到「名单与分组」导入。</div>';
  h += '<div class="qp-tip"><b>三个控件互相联动</b>：点名字下拉选人，组和组员号会自动跟着变；反过来选组＋组员号，名字也会自动变。记分请直接用下方<b>各任务卡里的「⚡ 按号快速记分」表格</b>：填实测次数自动出分，一屏看清本组 1—' + (Math.max(1, Number(S.groupSize) || 8)) + ' 号。</div>';
  box.innerHTML = h;
}
'''

STU_ITEMS = [
    ('姓名全员可筛选下拉 + 三方联动', OLD_QUICK, NEW_QUICK),
    ('学生端对照页按各自任务取视频',
     '''  if (!s) {
    $('#ss-observe').innerHTML = noPickHTML();
    videoSlot('ss-demo-slot', demoKey(no), '教师尚未上传该任务的标准示范视频');
    videoSlot('ss-mine-slot', '', '请先在「今日任务」选择自己的姓名，再上传练习视频');
    bindVS(); renderAIPanel('ss');
    return;
  }
  videoSlot('ss-demo-slot', demoKey(no), '教师尚未上传该任务的标准示范视频');
  videoSlot('ss-mine-slot', stuKey(sid, no), '你尚未上传本任务的练习视频');''',
     '''  var dNo = aiTaskOf('ss', 'demo'), mNo = aiTaskOf('ss', 'mine');
  syncSlotSelects('ss');
  if (!s) {
    $('#ss-observe').innerHTML = noPickHTML();
    videoSlot('ss-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
    videoSlot('ss-mine-slot', '', '请先在「今日任务」选择自己的姓名，再点视频框上传练习');
    bindVS(); renderAIPanel('ss');
    return;
  }
  videoSlot('ss-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
  videoSlot('ss-mine-slot', stuKey(sid, mNo), '你尚未上传任务' + mNo + ' 的练习视频，点此框上传');'''),
]


CSS9 = '''

/* ===== 第 9 轮：视频框就地上传 / 所练任务 / 逐点对照 / 姓名下拉 ===== */
.vs-task{margin:0 0 8px;}
.vs-task label{display:flex;align-items:center;gap:6px;font-size:11.5px;color:var(--gray);font-weight:600;}
.vs-task select{flex:1;min-width:0;padding:5px 7px;border:1px solid var(--line);border-radius:7px;font-size:12px;background:#fff;color:var(--ink);}
.vs-drop{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-height:150px;border:2px dashed #B9CDE3;border-radius:12px;background:#F7FAFE;cursor:pointer;text-align:center;padding:14px;}
.vs-drop:hover{border-color:var(--b);background:#EEF6FF;}
.vs-drop-ico{font-size:30px;line-height:1;}
.vs-drop b{font-size:14px;color:var(--b);}
.vs-drop-sub{font-size:11.5px;color:var(--gray);line-height:1.6;max-width:260px;}
.vs-drop-btns{display:flex;gap:7px;flex-wrap:wrap;justify-content:center;margin-top:2px;}
.vs-holder{position:relative;}
.vs-holder video{width:100%;display:block;border-radius:9px;}
.vs-tools{display:flex;gap:6px;justify-content:flex-end;margin-top:6px;}
.ai-mismatch p{font-size:12.5px;line-height:1.85;margin:8px 0;}
.ai-side{background:#fff;border:1px solid var(--line);border-radius:9px;padding:8px 12px;margin:8px 0;font-size:12px;}
.ai-side ol{margin:6px 0 0;padding-left:18px;line-height:1.8;color:var(--ink);}
.ai-cmp-wrap{overflow-x:auto;margin-top:8px;}
.ai-cmp{width:100%;min-width:430px;border-collapse:collapse;font-size:11.5px;}
.ai-cmp th,.ai-cmp td{border:1px solid var(--line);padding:6px 7px;text-align:left;vertical-align:top;line-height:1.6;}
.ai-cmp th{background:#EDF4FC;color:var(--b);white-space:nowrap;}
.ai-cmp tr.ai-cmp-good td{background:#F3FBF6;} .ai-cmp tr.ai-cmp-bad td{background:#FFF5F4;}
.ai-cmp tr.ai-cmp-mid td{background:#FFFBF0;}
.ai-st{display:inline-block;padding:1px 6px;border-radius:5px;font-size:10.5px;font-weight:bold;margin-right:4px;white-space:nowrap;}
.ai-st.good{background:#2E9E63;color:#fff;} .ai-st.bad{background:#D9534F;color:#fff;}
.ai-st.mid{background:#E9A23B;color:#fff;} .ai-st.none{background:#E6EBF1;color:#6B7A8C;}
.qp-combo{position:relative;min-width:270px;}
.qp-combo>span{font-size:12px;font-weight:600;color:var(--gray);}
.qp-input-wrap{position:relative;display:flex;}
.qp-input-wrap input{width:100%;box-sizing:border-box;padding:9px 34px 9px 11px;border:1px solid var(--line);border-radius:9px;font-size:14px;background:#fff;color:var(--ink);}
.qp-arrow{position:absolute;right:4px;top:3px;bottom:3px;width:28px;border:0;background:transparent;color:var(--gray);font-size:15px;cursor:pointer;border-radius:7px;}
.qp-arrow:hover{background:#EDF4FC;}
.qp-list{display:none;position:absolute;left:0;right:0;top:100%;z-index:60;max-height:280px;overflow-y:auto;background:#fff;border:1px solid var(--line);border-radius:9px;box-shadow:0 10px 26px rgba(14,47,87,.16);padding:5px;}
.qp-combo.open .qp-list{display:block;}
.qp-item{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;box-sizing:border-box;padding:8px 10px;border:0;border-radius:7px;background:#fff;cursor:pointer;text-align:left;font-size:13px;color:var(--ink);}
.qp-item:hover{background:#EDF4FC;}
.qp-item b{font-weight:600;} .qp-item span{font-size:11px;color:var(--gray);white-space:nowrap;}
.qp-empty{padding:12px;text-align:center;font-size:12px;color:var(--gray);}
@media (max-width:720px){.qp-combo{min-width:200px;}}
'''


def main():
    patch('_source.html', HTML_ITEMS)
    patch('assets/app.js', APP_ITEMS)
    patch('assets/student.js', STU_ITEMS)
    c = ROOT / 'assets' / 'style.css'
    s = c.read_text(encoding='utf-8')
    if '.vs-drop{' not in s:
        c.write_text(s + CSS9, encoding='utf-8')
        print('OK   : 追加第 9 轮样式')
    else:
        print('SKIP : 第 9 轮样式已存在')
    print('\nPATCH9 DONE -> rebuilding')
    subprocess.check_call([sys.executable, str(ROOT / '_build.py')])


if __name__ == '__main__':
    main()
