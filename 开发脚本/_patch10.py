# -*- coding: utf-8 -*-
"""第 10 轮：思考问题改为「按组作答」，并入任务一卡片，去掉独立栏目与保存按键。"""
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


HTML_ITEMS = [
    ('角色页文案',
     '五个任务自评、思考问题、现场拍摄上传<br>视频对照、AI 对照分析、我的作业',
     '五个任务自评、任务一内本组思考问题、现场拍摄上传<br>视频对照、AI 对照分析、我的作业'),
    ('教师端独立思考问题栏隐藏',
     '''    <section class="sec" id="sec-think">
      <div class="sec-head"><h2>思考问题（学法问题化）</h2><p>任务单中的三个问题 · 查看学生作答并导出</p></div>
      <div class="card"><div id="th-teacher"></div>
        <button class="btn ghost sm" onclick="exportThink()">⬇️ 导出作答汇总（CSV）</button></div>
    </section>''',
     '''    <section class="sec" id="sec-think" style="display:none"><div id="th-teacher"></div></section>'''),
    ('学生端独立思考问题栏隐藏',
     '''    <section class="sec" id="sec-s-think">
      <div class="sec-head"><h2>🤔 三个思考问题</h2><p>先练后问，写下自己的回答</p></div>
      <div id="s-think"></div>
    </section>''',
     '''    <section class="sec" id="sec-s-think" style="display:none"><div id="s-think"></div></section>'''),
]

GROUP_THINK = '''/* ===== 思考问题：按组共同作答，入口放在任务一卡片内 ===== */
function groupThinkKey() {
  var s = studentById(currentStudentId());
  return s ? String(s.group) : '';
}
function groupThinkAnswers() {
  var g = groupThinkKey();
  if (!S.thinkGroup) S.thinkGroup = {};
  return (g && S.thinkGroup[g]) || {};
}
function thinkInlineHTML() {
  var g = groupThinkKey(), m = groupThinkAnswers();
  if (!g) return '<div class="think-inline"><span class="muted">🤔 本组思考问题：请先在上方「我的身份」选好自己的姓名。</span></div>';
  return '<div class="think-inline">' +
    '<button class="btn ghost sm think-open" data-act="thinkToggle">🤔 本组思考问题（3 题）· 点开作答</button>' +
    '<span class="muted">第 ' + g + ' 组共同作答 · 同组同学看到同一份 · 输入后自动保存</span>' +
    '<div class="think-body" id="think-body" style="display:none">' +
      THINK.map(function (q) {
        return '<div class="think-card"><b>问题 ' + q.no + '：' + esc(q.q) + '</b><div class="hint">' + esc(q.hint) + '</div>' +
          '<textarea rows="3" data-gthink-no="' + q.no + '" onchange="saveGroupThink()" placeholder="写下本组的回答……">' + esc(m[q.no] || '') + '</textarea></div>';
      }).join('') +
    '</div></div>';
}
function thinkToggle() {
  var b = document.getElementById('think-body'); if (!b) return;
  b.style.display = (b.style.display === 'none' || !b.style.display) ? 'block' : 'none';
}
function saveGroupThink() {
  var g = groupThinkKey(); if (!g) { toast('请先选好自己的姓名'); return; }
  if (!S.thinkGroup) S.thinkGroup = {};
  var m = S.thinkGroup[g] || {};
  $$('[data-gthink-no]').forEach(function (el) { m[el.dataset.gthinkNo] = el.value.trim(); });
  m.by = (studentById(currentStudentId()) || {}).name || '';
  m.ts = Date.now();
  S.thinkGroup[g] = m; saveState();
  if (typeof renderThinkTeacher === 'function') renderThinkTeacher();
  toast('第 ' + g + ' 组的回答已保存');
}
function migrateThinkGroups() {
  if (!S.thinkGroup) S.thinkGroup = {};
  if (Object.keys(S.thinkGroup).length || !S.think) return;
  var changed = false;
  S.students.forEach(function (s) {
    var old = S.think[s.id]; if (!old) return;
    var g = String(s.group), dst = S.thinkGroup[g] || {};
    THINK.forEach(function (q) { if (!dst[q.no] && old[q.no]) { dst[q.no] = old[q.no]; changed = true; } });
    if (Object.keys(dst).length) S.thinkGroup[g] = dst;
  });
  if (changed) saveState(false);
}
'''

TEACHER_THINK = '''function renderThinkTeacher() {
  var box = $('#th-inline') || $('#th-teacher'); if (!box) return;
  var gs = {}; S.students.forEach(function (s) { gs[s.group] = 1; });
  var keys = Object.keys(gs).sort(function (a, b) { return a - b; });
  if (!S.thinkGroup) S.thinkGroup = {};
  box.innerHTML = '<div class="think-group-head">🤔 任务一的三个思考问题 · <b>按组共同作答</b>（共 ' + keys.length + ' 组，不再是每人一份）</div>' +
    THINK.map(function (q) {
      return '<div class="think-card"><b>问题 ' + q.no + '：' + esc(q.q) + '</b><div class="hint">' + esc(q.hint) + '</div>' +
        '<div class="tbl-wrap"><table><tr><th style="width:96px">组别</th><th>本组回答</th></tr>' +
        (keys.length ? keys.map(function (g) {
          var a = (S.thinkGroup[g] || {})[q.no] || '';
          return '<tr><td>第 ' + g + ' 组</td><td>' + (a ? nl(a) : '<span class="muted">未作答</span>') + '</td></tr>';
        }).join('') : '<tr><td colspan="2"><span class="muted">尚未导入名单</span></td></tr>') +
        '</table></div></div>';
    }).join('') +
    '<div class="row no-print"><button class="btn ghost sm" onclick="exportThink()">⬇️ 导出各组作答（CSV）</button>' +
    '<span class="muted">学生在「今日任务 · 任务一」卡片内点开作答，输入后自动保存并同步到各组。</span></div>';
}
function exportThink() {
  if (!S.thinkGroup) S.thinkGroup = {};
  var gs = {}; S.students.forEach(function (s) { gs[s.group] = (gs[s.group] || 0) + 1; });
  var keys = Object.keys(gs).sort(function (a, b) { return a - b; });
  var rows = [['组别', '本组人数'].concat(THINK.map(function (q) { return '问题' + q.no; }))];
  keys.forEach(function (g) {
    var m = S.thinkGroup[g] || {};
    rows.push(['第' + g + '组', gs[g]].concat(THINK.map(function (q) { return m[q.no] || ''; })));
  });
  var csv = rows.map(function (r) { return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\\r\\n');
  download(new Blob(['\\ufeff', csv], { type: 'text/csv;charset=utf-8' }), '移动垫球_思考问题各组作答.csv');
  toast('各组作答已导出 CSV');
}
'''

OLD_TEACHER_THINK = '''function renderThinkTeacher() {
  $('#th-teacher').innerHTML = THINK.map(function (q) {
    var ans = S.students.filter(function (s) { var m = S.think[s.id]; return m && m[q.no]; });
    return '<div class="think-card"><b>问题 ' + q.no + '：' + esc(q.q) + '</b><div class="hint">' + esc(q.hint) + '</div>' +
      '<div class="muted">已作答 ' + ans.length + ' / ' + S.students.length + ' 人</div>' +
      (ans.length ? '<div class="tbl-wrap" style="margin-top:8px;"><table><tr><th style="width:100px">学生</th><th>回答</th></tr>' + ans.map(function (s) {
        return '<tr><td>' + esc(s.name) + '</td><td>' + nl(S.think[s.id][q.no]) + '</td></tr>';
      }).join('') + '</table></div>' : '') + '</div>';
  }).join('');
}
function exportThink() {
  var rows = [['姓名','组别'].concat(THINK.map(function (q) { return '问题' + q.no; }))];
  S.students.forEach(function (s) { rows.push([s.name, '第' + s.group + '组'].concat(THINK.map(function (q) { return (S.think[s.id] || {})[q.no] || ''; }))); });
  var csv = rows.map(function (r) { return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\\r\\n');
  download(new Blob(['\\ufeff', csv], { type: 'text/csv;charset=utf-8' }), '移动垫球_思考问题作答汇总.csv'); toast('作答汇总已导出 CSV');
}
'''

APP_ITEMS = [
    ('导航去掉两个独立思考问题栏',
     "    ['board','📈 数据看板'], ['focus','🎯 待指导队列'], ['homework','📝 作业布置'], ['think','🤔 思考问题']",
     "    ['board','📈 数据看板'], ['focus','🎯 待指导队列'], ['homework','📝 作业布置']"),
    ('学生端导航去掉思考问题',
     "    ['s-today','🏐 今日任务'], ['s-think','🤔 思考问题'], ['s-upload','📹 上传我的视频'],",
     "    ['s-today','🏐 今日任务'], ['s-upload','📹 上传我的视频'],"),
    ('defaults 增加按组作答',
     "rosterView: 'row', kbImage: '', students: [], scores: {}, observe: {}, selfText: {}, think: {},",
     "rosterView: 'row', kbImage: '', students: [], scores: {}, observe: {}, selfText: {}, think: {}, thinkGroup: {},"),
    ('教师端任务一卡片内嵌按组作答汇总',
     "      '<div class=\"muted\">🎬 ' + esc(t.demoHint) + '</div></div>';",
     "      '<div class=\"muted\">🎬 ' + esc(t.demoHint) + '</div>' +\n      (t.no === 1 ? '<div id=\"th-inline\"></div>' : '') + '</div>';"),
    ('替换教师端思考问题渲染与导出', OLD_TEACHER_THINK, TEACHER_THINK),
    ('事件委托加入展开思考问题',
     "  else if (a === 'qpPick') { setCurrentStudentId(el.dataset.id); renderAll(); toast('已选择：' + ((studentById(el.dataset.id) || {}).name || '')); }",
     "  else if (a === 'qpPick') { setCurrentStudentId(el.dataset.id); renderAll(); toast('已选择：' + ((studentById(el.dataset.id) || {}).name || '')); }\n  else if (a === 'thinkToggle') { if (typeof thinkToggle === 'function') thinkToggle(); }"),
    ('启动兼容旧按人作答数据',
     '  S = loadState(); recalcGroups(); renderNav();',
     '  S = loadState(); recalcGroups(); if (typeof migrateThinkGroups === \'function\') migrateThinkGroups(); renderNav();'),
]

STU_ITEMS = [
    ('替换学生端思考问题为按组作答',
     '''/* ===== 思考问题 ===== */
function renderThink() {
  var sid = currentStudentId();
  if (!sid) { $('#s-think').innerHTML = noPickHTML(); return; }
  var m = S.think[sid] || {};
  $('#s-think').innerHTML = THINK.map(function (q) {
    return '<div class="think-card"><b>问题 ' + q.no + '：' + esc(q.q) + '</b><div class="hint">' + esc(q.hint) + '</div>' +
      '<textarea rows="3" data-think-no="' + q.no + '" placeholder="写下你的回答……">' + esc(m[q.no] || '') + '</textarea></div>';
  }).join('') + '<div class="card"><button class="btn" onclick="saveThink()">💾 保存我的回答</button> <span class="muted">保存后教师端「思考问题」可查看并导出。</span></div>';
}
function saveThink() {
  var sid = currentStudentId(); if (!sid) { toast('请先选择姓名'); return; }
  var m = {};
  $$('[data-think-no]').forEach(function (el) { m[el.dataset.thinkNo] = el.value.trim(); });
  S.think[sid] = m; saveState(); toast('思考问题已保存'); renderThinkTeacher();
}''',
     GROUP_THINK),
    ('任务一卡片内加入思考问题入口',
     "      '<div class=\"tq-box\" id=\"tq-' + t.no + '\">' + tqHTML(t) + '</div>' +",
     "      '<div class=\"tq-box\" id=\"tq-' + t.no + '\">' + tqHTML(t) + '</div>' +\n      (t.no === 1 ? thinkInlineHTML() : '') +"),
]

CSS10 = '''

/* ===== 第 10 轮：任务一卡内的本组思考问题 ===== */
.think-inline{border-top:1px dashed var(--line);margin-top:10px;padding-top:10px;}
.think-inline>button.think-open{background:#EDF4FC;border:1px solid #C6DDF5;color:var(--b);font-weight:600;}
.think-inline>.muted{display:block;font-size:11.5px;margin-top:6px;line-height:1.7;}
.think-body{margin-top:10px;}
.think-group-head{font-size:13px;color:var(--ink);background:#EDF4FC;border-radius:9px;padding:9px 12px;margin:12px 0 10px;}
.think-body .think-card,#th-inline .think-card{margin-bottom:9px;}
#th-inline{margin-top:10px;border-top:1px dashed var(--line);padding-top:8px;}
'''


def main():
    patch('_source.html', HTML_ITEMS)
    patch('assets/app.js', APP_ITEMS)
    patch('assets/student.js', STU_ITEMS)
    c = ROOT / 'assets' / 'style.css'
    s = c.read_text(encoding='utf-8')
    if '.think-inline{' not in s:
        c.write_text(s + CSS10, encoding='utf-8')
        print('OK   : 追加第 10 轮样式')
    else:
        print('SKIP : 第 10 轮样式已存在')
    print('\nPATCH10 DONE -> rebuilding')
    subprocess.check_call([sys.executable, str(ROOT / '_build.py')])


if __name__ == '__main__':
    main()
