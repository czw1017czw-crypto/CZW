/* 排球·移动＋垫球 学练平台 —— 教师端核心（纯前端 / localStorage + IndexedDB） */
var KEY = 'vbd_state_v1';
var ROLE = '', S = null, CHANNEL = null, QR_CACHE = {};
var NAV = {
  teacher: [
    ['overview','🏠 课时概览'], ['tasks','📋 任务与打分'], ['kb','🗺️ 知识结构图'], ['roster','👥 名单与分组'],
    ['scores','📝 评分明细'], ['video','🎞️ 示范视频库'], ['compare','🔍 视频对比分析'],
    ['board','📈 数据看板'], ['focus','🎯 待指导队列'], ['homework','📝 作业布置']
  ],
  student: [
    ['s-today','🏐 今日任务'], ['s-upload','📹 上传我的视频'],
    ['s-self','🔍 视频对照自查'], ['s-report','📊 我的成绩与分析'], ['s-homework','📝 我的作业']
  ]
};
var SEC_TITLE = {};
for (var _r in NAV) for (var _i = 0; _i < NAV[_r].length; _i++) SEC_TITLE[NAV[_r][_i][0]] = NAV[_r][_i][1].replace(/^\S+\s/, '');
var VS = { a: null, b: null, tick: null };
var VST = { cp: { demo: null, mine: null }, ss: { demo: null, mine: null } };

function $(s) { return document.querySelector(s); }
function $$(s) { return Array.prototype.slice.call(document.querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]; }); }
function nl(s) { return esc(s).replace(/\n/g, '<br>'); }
function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); }
function toast(m) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._tm); t._tm = setTimeout(function(){ t.classList.remove('show'); }, 2200); }
function setVal(id, v) { var el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v == null ? '' : v; }
function download(blob, name) { var a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); }, 800); }

function defaults() {
  return { stage: '初中', grade: '八年级', className: '八年级（3）班', size: 32, groupSize: 8, groups: 4, perRow: 8, rows: 4, rosterView: 'row', kbImage: '', students: [], scores: {}, observe: {}, selfText: {}, think: {}, thinkGroup: {}, feedback: [], homeworkExtra: '', videoRefs: {}, mediaMeta: {} };
}
function gradeLabel() { return (S.stage ? S.stage + '·' : '') + (S.grade || ''); }
function classMeta() { return gradeLabel() + ' · ' + S.size + ' 人'; }
function updateRoleMeta() {
  var el = document.getElementById('role-meta');
  if (el) el.textContent = gradeLabel() + ' ' + S.size + ' 人';
}
/* ===== 班级信息：人数是唯一基准；一组几人 / 一共几组 / 每排几人 / 一共几排 各填各的，互不改写 ===== */
function classSize() { return Math.max(1, Number(S.size) || 32); }
function shapeText() {
  var n = S.students.length || classSize(), per = Math.max(1, Number(S.perRow) || 8);
  var rows = Math.max(1, Number(S.rows) || 4), last = n % per || per;
  return rows + ' 排 × 每排 ' + per + ' 人，共 ' + n + ' 人' + (last < per ? '（末排 ' + last + ' 人）' : '');
}
function recalcRows() {
  var per = Math.max(1, Number(S.perRow) || 8);
  S.students.forEach(function (s, i) { s.row = Math.floor(i / per) + 1; s.pos = i % per + 1; });
  /* 只按「每排几人」排学生位置；「一共几排」由教师自己填，绝不覆盖 */
}
function onRowChange(which) {
  var el = which === 'per' ? $('#ro-perrow') : $('#ro-rows');
  var v = Math.max(1, Number(el && el.value) || 1);
  if (which === 'per') S.perRow = v; else S.rows = v;
  /* 只存自己填的那一个数字，不回写另一个框、不重算、不改人数 */
  recalcRows(); saveState(); renderAll();
}
function groupSizeOf() { return Math.max(1, Number(S.groupSize) || 8); }
function groupText() {
  var n = S.students.length || classSize(), per = groupSizeOf();
  var g = Math.max(1, Number(S.groups) || 4), last = n % per || per;
  return g + ' 组 × 每组 ' + per + ' 人，共 ' + n + ' 人' + (last < per ? '（末组 ' + last + ' 人）' : '');
}
function recalcGroups() {
  var per = groupSizeOf();
  S.students.forEach(function (s, i) { s.group = Math.floor(i / per) + 1; });
  /* 只按「一组几人」分学生归属；「一共几组」由教师自己填，绝不覆盖 */
}
function onGroupChange(which) {
  var el = which === 'size' ? $('#ro-groupsize') : $('#ro-groups');
  var v = Math.max(1, Number(el && el.value) || 1);
  if (which === 'size') S.groupSize = v; else S.groups = v;
  /* 只存自己填的那一个数字，不回写另一个框、不重算、不改人数 */
  recalcGroups(); saveState(); renderAll();
}
function onSizeChange() {
  var el = $('#ro-size');
  S.size = Math.max(1, Number(el && el.value) || 32);
  /* 人数为主：改人数不会去改下面四个数字 */
  recalcGroups(); recalcRows(); saveState(); renderAll();
}
/* 可选的一键对齐：只有教师主动点按钮才改，且只按人数找整齐的分法 */
function nearestFactor(n, want) {
  var best = 1, diff = Infinity;
  for (var g = 1; g <= n; g++) {
    if (n % g) continue;
    var d = Math.abs(g - want);
    if (d < diff) { diff = d; best = g; }
  }
  return best;
}
function alignClassBySize() {
  var n = classSize();
  var g = nearestFactor(n, Math.max(1, Number(S.groups) || 4));
  var r = nearestFactor(n, Math.max(1, Number(S.rows) || 4));
  S.groupSize = n / g; S.groups = g;
  S.perRow = n / r; S.rows = r;
  recalcGroups(); recalcRows(); saveState(); renderAll();
  toast('已按 ' + n + ' 人排好：' + S.groupSize + ' 人/组 × ' + g + ' 组，' + S.perRow + ' 人/排 × ' + r + ' 排');
}
/* ===== 人数核对：只提示，绝不自动改任何输入框 ===== */
function classCheckHTML() {
  var n = classSize();
  var gs = groupSizeOf(), g = Math.max(1, Number(S.groups) || 1);
  var pr = Math.max(1, Number(S.perRow) || 1), r = Math.max(1, Number(S.rows) || 1);
  function line(label, expr, product) {
    var ok = product === n;
    return '<div class="ck-row ' + (ok ? 'ok' : 'warn') + '">' +
      '<span>' + (ok ? '✓' : '⚠') + ' ' + label + '：' + expr + ' = <b>' + product + '</b> 人</span>' +
      '<span>班级人数 <b>' + n + '</b> 人' + (ok ? ' · 对得上' : ' · 差 ' + Math.abs(product - n) + ' 人，请核对') + '</span></div>';
  }
  return '<div class="ck-head">📐 人数核对（只提示，不会自动改你填的数字）</div>' +
    line('分组', gs + ' 人/组 × ' + g + ' 组', gs * g) +
    line('队形', pr + ' 人/排 × ' + r + ' 排', pr * r);
}
function renderClassCheck() {
  var el = $('#ro-check'); if (el) el.innerHTML = classCheckHTML();
}
function loadState() { try { var o = JSON.parse(localStorage.getItem(KEY)); if (o && o.scores) return Object.assign(defaults(), o); } catch (e) {} return defaults(); }
function saveState(broadcast) {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('本地存储写入失败：' + e.message); }
  if (broadcast !== false && CHANNEL) { try { CHANNEL.postMessage('sync'); } catch (e) {} }
  /* 先标记「本端尚未上传的字段」，再排云推送：拉取时这些字段不会被远端旧值覆盖 */
  if (typeof cloudMarkDirty === 'function') cloudMarkDirty();
  if (typeof cloudSchedulePush === 'function') cloudSchedulePush();
}
function currentStudentId() { return sessionStorage.getItem('vbd_sid') || ''; }
function setCurrentStudentId(id) { sessionStorage.setItem('vbd_sid', id || ''); }
function studentById(id) { for (var i = 0; i < S.students.length; i++) if (S.students[i].id === id) return S.students[i]; return null; }
function taskKey(no) { return 'T' + no; }
function obsKey(sid, no) { return sid + '|' + no; }
function scoreOfSid(sid, no) { var m = S.scores[sid]; return (m && m[taskKey(no)]) ? Number(m[taskKey(no)].score) || 0 : 0; }
function calc(sid) {
  var total = 0, rated = 0, missing = 0, per = [];
  for (var i = 1; i <= 5; i++) {
    var v = scoreOfSid(sid, i); if (v) { total += v; rated++; } else missing++;
    per.push(v);
  }
  return { total: total, rated: rated, missing: missing, per: per, level: levelOf(total) };
}
function focusStudents() {
  return S.students.filter(function (s) {
    var c = calc(s.id); if (c.total < 19 || c.missing > 0) return true;
    var o = collectObs(s.id, 0);
    for (var k in o) if (o[k] === 'bad') return true;
    return false;
  });
}
function collectObs(sid, taskNo) {
  var res = {};
  OBSERVE.forEach(function (o) {
    var states = [], t;
    if (taskNo > 0) { var m = S.observe[obsKey(sid, taskNo)]; if (m && m[o.id]) states.push(m[o.id]); }
    else for (t = 1; t <= 5; t++) { var x = S.observe[obsKey(sid, t)]; if (x && x[o.id]) states.push(x[o.id]); }
    if (states.length) res[o.id] = states.indexOf('bad') >= 0 ? 'bad' : (states.indexOf('mid') >= 0 ? 'mid' : 'good');
  });
  return res;
}

/* ================= 教师端管理门禁 =================
   前端页面门禁：遮挡教师工作台，防止课堂现场学生误入。
   注意：口令写在公开源码里，不是后台鉴权，不保护云端数据。 */
var TEACHER_PWD = '123';
function teacherUnlocked() {
  try { return sessionStorage.getItem('vbd_teacher_ok') === '1'; } catch (e) { return false; }
}
function showTeacherGate() {
  var g = $('#teacher-gate'); if (!g) return;
  g.style.display = 'flex';
  var p = $('#gate-pwd'); if (p) { p.value = ''; setTimeout(function () { try { p.focus(); } catch (e) {} }, 60); }
  var m = $('#gate-msg'); if (m) { m.textContent = ''; m.className = 'gate-msg'; }
}
function hideTeacherGate() { var g = $('#teacher-gate'); if (g) g.style.display = 'none'; }
function gateKey(e) { if (e.key === 'Enter') { e.preventDefault(); unlockTeacher(); } }
function unlockTeacher() {
  var p = $('#gate-pwd'), m = $('#gate-msg');
  var v = p ? String(p.value || '').trim() : '';
  if (v !== TEACHER_PWD) {
    if (m) { m.textContent = '密码不正确，请重新输入'; m.className = 'gate-msg err'; }
    if (p) { p.value = ''; p.focus(); }
    var box = document.querySelector('.gate-box');
    if (box) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
    return;
  }
  try { sessionStorage.setItem('vbd_teacher_ok', '1'); } catch (e) {}
  hideTeacherGate();
  applyRole();
  toast('教师端已解锁');
}
function lockTeacher() {
  try { sessionStorage.removeItem('vbd_teacher_ok'); } catch (e) {}
  ROLE = '';
  try { sessionStorage.removeItem('vbd_role'); } catch (e) {}
  var app = $('#app'); if (app) app.classList.remove('show');
  var rs = $('#role-screen'); if (rs) rs.style.display = 'none';
  showTeacherGate();
  toast('教师端已锁定，需重新输入管理密码');
}
function backToRoles() {
  hideTeacherGate();
  ROLE = '';
  try { sessionStorage.removeItem('vbd_role'); } catch (e) {}
  var app = $('#app'); if (app) app.classList.remove('show');
  var rs = $('#role-screen'); if (rs) rs.style.display = 'flex';
  if (location.hash) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
  applyRole();
}

/* ================= 角色与导航 ================= */
function enterRole(r) { if (location.hash === '#' + r) applyRole(); else location.hash = '#' + r; }
function switchRole() { enterRole(ROLE === 'teacher' ? 'student' : 'teacher'); }
function applyRole() {
  var h = location.hash.replace('#', '');
  if (h === 'teacher' && !teacherUnlocked()) {
    ROLE = ''; try { sessionStorage.removeItem('vbd_role'); } catch (e) {}
    var ap = $('#app'); if (ap) ap.classList.remove('show');
    var rsc = $('#role-screen'); if (rsc) rsc.style.display = 'none';
    showTeacherGate();
    return;
  }
  hideTeacherGate();
  if (h !== 'teacher' && h !== 'student') {
    ROLE = ''; sessionStorage.removeItem('vbd_role');
    $('#app').classList.remove('show'); $('#role-screen').style.display = 'flex'; return;
  }
  ROLE = h; sessionStorage.setItem('vbd_role', h);
  $('#role-screen').style.display = 'none'; $('#app').classList.add('show');
  $('#nav-group').textContent = h === 'teacher' ? '教师工作台' : '学生任务台';
  $('#top-role').textContent = h === 'teacher' ? '教师端' : '学生端';
  $('#top-role').className = 'chip' + (h === 'teacher' ? '' : ' y');
  var lk = $('#btn-lock'); if (lk) lk.style.display = h === 'teacher' ? '' : 'none';
  renderNav(); renderAll();
  var saved = sessionStorage.getItem('vbd_sec_' + h);
  go(saved && document.getElementById('sec-' + saved) ? saved : NAV[h][0][0]);
}
function renderNav() {
  if (!ROLE || !NAV[ROLE]) return;
  $('#nav').innerHTML = NAV[ROLE].map(function (n) { return '<button data-act="go" data-sec="' + n[0] + '">' + n[1] + '</button>'; }).join('');
}
function go(sec) {
  $$('section.sec').forEach(function (e) { e.classList.remove('active'); });
  var el = document.getElementById('sec-' + sec); if (!el) return;
  el.classList.add('active');
  $$('#nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.sec === sec); });
  $('#top-title').textContent = SEC_TITLE[sec] || '';
  sessionStorage.setItem('vbd_sec_' + ROLE, sec);
  window.scrollTo(0, 0);
  if (sec === 'compare' || sec === 's-self') { bindVS(); refreshAIForActive(); }
  else if (sec === 'board' || sec === 'focus' || sec === 'homework' || sec === 's-report' || sec === 's-homework') renderAll();
}
function renderTop() {
  $('#top-class').textContent = gradeLabel() + ' · ' + S.className + ' · ' + S.students.length + '/' + S.size + ' 人';
  $('#top-sub').textContent = LESSON.title + ' ｜ 关键问题：' + LESSON.keyQuestion + ' ｜ ' + (ROLE === 'teacher' ? '教师工作台' : '学生任务台');
  $('#side-meta').innerHTML = esc(S.className) + '<br>' + esc(gradeLabel()) + ' · ' + S.size + ' 人 · 单元课次 ' + esc(LESSON.unit) + '<br>' + S.students.length + ' 名学生 · ' + S.students.filter(function (s) { return calc(s.id).rated > 0; }).length + ' 人已评';
}
function renderAll() {
  if (!ROLE) return;
  updateRoleMeta();
  renderTop(); renderQr(); renderKpis(); renderOverview(); renderTaskCards(); renderRoster();
  renderScores(); renderScoreLevels(); renderBatchScore(); renderKnowledge(); renderVideoLib(); renderVideoStat(); renderCompare();
  renderBoard(); renderFocus(); renderHomework(); renderThinkTeacher();
  if (typeof renderStudentAll === 'function') renderStudentAll();
}

/* ================= 二维码 / 地址 ================= */
function baseUrl() {
  var el = document.getElementById('lan-addr'), v = el && el.value.trim();
  if (v) { var b = v.split('#')[0]; if (/^https?:\/\//i.test(b)) return b; }
  return location.href.split('#')[0];
}
function addrOf(r) { return baseUrl() + '#' + r; }
function onLanAddrInput() { QR_CACHE.student = ''; renderQr(); }
function resetLanAddr() { var el = $('#lan-addr'); if (el) el.value = ''; QR_CACHE.student = ''; renderQr(); toast('已恢复为当前地址'); }
function makeQR(el, text, size) {
  if (typeof QRCode === 'undefined') { el.innerHTML = '<div class="muted" style="text-align:center;">二维码组件未加载<br>请复制地址</div>'; return; }
  el.innerHTML = '';
  try { new QRCode(el, { text: text, width: size || 112, height: size || 112, colorDark: '#0E2F57', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M }); }
  catch (e) { el.innerHTML = '<div class="muted">二维码生成失败</div>'; }
}
function renderQr() {
  var url = addrOf('student'), box = $('#qr-student');
  if (QR_CACHE.student !== url || !box.firstChild) { makeQR(box, url, 112); QR_CACHE.student = url; }
  $('#addr-student').textContent = url;
  $('#addr-teacher').textContent = addrOf('teacher');
}
function copyAddr(r) {
  var t = addrOf(r);
  if (navigator.clipboard && location.protocol !== 'file:') navigator.clipboard.writeText(t).then(function(){ toast('地址已复制'); }, function(){ fallbackCopy(t); });
  else fallbackCopy(t);
}
function fallbackCopy(t) { var i = document.createElement('textarea'); i.value = t; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); toast('地址已复制'); } catch (e) { window.prompt('请手动复制：', t); } i.remove(); }
function openAddr(r) { window.open(addrOf(r), '_blank'); }
function openModal(html) { $('#modal-root').innerHTML = '<div class="modal-mask" onclick="if(event.target===this)closeModal()"><div class="modal">' + html + '</div></div>'; }
function closeModal() { if (typeof stopRecorder === 'function') stopRecorder(); $('#modal-root').innerHTML = ''; }
/* 页面内确认弹窗：不依赖浏览器原生 confirm（预览面板/iframe 会拦截原生弹窗） */
function askConfirm(msg, onYes) {
  window.__confirmYes = onYes;
  openModal('<h3>⚠️ 请确认</h3><p style="font-size:13px;line-height:1.9;color:#6B7A8C;max-width:420px;">' + esc(msg) + '</p>' +
    '<div class="row" style="justify-content:flex-end;margin-top:18px;">' +
    '<button class="btn gray sm" data-act="closeModal">取消</button>' +
    '<button class="btn red sm" data-act="confirmYes">✔ 确认</button></div>');
}

/* ================= 概览 ================= */
function renderKpis() {
  var rated = 0, sum = 0;
  S.students.forEach(function (s) { var c = calc(s.id); if (c.rated > 0) { rated++; sum += c.total; } });
  var avg = rated ? (sum / rated).toFixed(1) : '—';
  var obs = 0; for (var k in S.observe) obs++;
  function kpi(v, l, c) { return '<div class="kpi"><div class="n ' + (c || '') + '">' + v + '</div><div class="l">' + l + '</div></div>'; }
  $('#kpis').innerHTML = kpi(S.students.length + '/' + S.size, '应到 / 实到', '') + kpi(rated, '已参与评价', 'b') + kpi(avg, '人均合计分（/25）', 'y') + kpi(focusStudents().length, '需重点指导', 'r');
}
function bars(items, max, cls, unit) {
  if (!items.length) return '<div class="empty">暂无数据，导入名单并完成评分后自动生成。</div>';
  return items.map(function (it) {
    var w = max ? Math.max(2, Math.round(it.v / max * 100)) : 0;
    return '<div class="bar-row"><span class="nm" title="' + esc(it.n) + '">' + esc(it.n) + '</span><span class="bar-track"><span class="bar-fill ' + (cls || '') + '" style="width:' + w + '%"></span></span><span class="vl">' + it.v + (unit || '') + '</span></div>';
  }).join('');
}
function renderOverview() {
  $('#ov-info').innerHTML = '<div class="tbl-wrap"><table>' +
    '<tr><th style="width:120px">课题</th><td>' + esc(LESSON.docTitle) + '</td></tr>' +
    '<tr><th>学段 / 年级 / 人数</th><td>' + esc(gradeLabel()) + ' · ' + S.size + ' 人 · ' + esc(S.className) + '（单元课次 ' + esc(LESSON.unit) + '）</td></tr>' +
    '<tr><th>上课时间</th><td>' + esc(LESSON.date) + '</td></tr>' +
    '<tr><th>关键问题</th><td><b>' + esc(LESSON.keyQuestion) + '</b></td></tr>' +
    '<tr><th>课堂转型</th><td>' + esc(LESSON.structure) + '</td></tr>' +
    '<tr><th>安全提示</th><td>' + esc(LESSON.safety) + '</td></tr>' +
    '</table></div>';
  var flow = '<div class="step-flow">准备部分（课堂常规／队列／热身跑／移动步伐与专项激活）→ 基本部分：' +
    TASKS.map(function (t) { return '任务' + t.no + ' ' + esc(t.name); }).join(' → ') + ' → 体能四站循环 → 结束部分（放松、小结、作业）</div>';
  flow += '<div class="tbl-wrap" style="margin-top:12px;"><table><tr><th>环节</th><th>内容</th><th>练习次数</th><th>时间</th></tr>' +
    '<tr><td>准备部分</td><td>课堂常规、队列练习、热身跑、热身操（并步／滑步／交叉步／跨步；自垫、拍手自垫、击地垫球、摸膝垫球）</td><td>≥1 / ≥10 / ≥10</td><td>2′ / 2′ / 3′</td></tr>' +
    TASKS.map(function (t) { return '<tr><td>' + esc(t.stage) + '</td><td>任务' + t.no + '：' + esc(t.name) + '</td><td>' + esc(t.count) + '</td><td>' + esc(t.time) + '</td></tr>'; }).join('') +
    '<tr><td>体能</td><td>综合素质四站循环：' + FITNESS.map(function (f) { return esc(f.name); }).join('、') + '</td><td>≥4</td><td>3′30″</td></tr>' +
    '<tr><td>结束部分</td><td>静力拉伸放松、课堂小结与布置作业、整理器材</td><td>1 / 1</td><td>4′</td></tr></table></div>';
  $('#ov-flow').innerHTML = flow;
  $('#ov-goal').innerHTML = '<div class="notice b"><b>关键问题：' + esc(LESSON.keyQuestion) + '</b></div>' +
    LESSON.objectives.map(function (o, i) { return '<div class="hw-item"><b>目标 ' + (i+1) + '</b><p>' + esc(o) + '</p></div>'; }).join('');
  $('#ov-load').innerHTML = '<h4>🏃 体能四站循环</h4>' + FITNESS.map(function (f) { return '<div class="hw-item"><b>' + esc(f.name) + '</b><p>' + esc(f.point) + '</p></div>'; }).join('') +
    '<div class="divider"></div><h4>📈 预计运动负荷</h4><p class="muted">' + esc(LESSON.load) + '</p>' +
    '<h4>🏟 场地器材</h4><p class="muted">' + esc(LESSON.equip) + '</p>';
  $('#ov-reflect').innerHTML = '<p class="muted">' + esc(LESSON.reflection) + '</p><h4>提升空间</h4><ul style="padding-left:20px;font-size:12.8px;line-height:1.9;color:var(--gray)">' +
    LESSON.improve.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
}

/* ================= 任务与打分体系 ================= */
function renderTaskCards() {
  $('#tk-cards').innerHTML = TASKS.map(function (t) {
    return '<div class="score-card">' +
      '<div class="sh"><b>任务' + t.no + '：' + esc(t.name) + '</b><span class="tag ' + (t.stage === '比赛运用' ? 'y' : '') + '">' + esc(t.stage) + '</span></div>' +
      '<div class="muted"><span class="group-tag">' + esc(t.scope) + '</span>　⏱ ' + esc(t.time) + '　🔁 ' + esc(t.count) + '</div>' +
      '<div class="method"><b>练习方法·组织·次数：</b>' + esc(t.method) + '</div>' +
      '<div><b style="font-size:12.5px">学练标准</b><ol>' + t.standards.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="metric"><b>考核指标·记分：</b>' + esc(t.scoring) + '</div>' +
      '<div class="muted">🛡 安全：' + esc(t.safety) + '</div>' +
      '<div class="muted">🎬 ' + esc(t.demoHint) + '</div>' +
      (t.no === 1 ? '<div id="th-inline"></div>' : '') + '</div>';
  }).join('');
}

/* ================= 名单与分组 ================= */
function saveClass() {
  S.stage = $('#ro-stage').value || '初中';
  S.grade = $('#ro-grade').value.trim() || '八年级';
  S.className = $('#ro-classname').value.trim() || '八年级（3）班';
  S.size = Math.max(1, Number($('#ro-size').value) || 32);
  S.groupSize = Math.max(1, Number(($('#ro-groupsize') && $('#ro-groupsize').value) || 8));
  S.groups = Math.max(1, Number(($('#ro-groups') && $('#ro-groups').value) || 4));
  S.perRow = Math.max(1, Number($('#ro-perrow').value) || 8);
  S.rows = Math.max(1, Number($('#ro-rows').value) || 4);
  recalcGroups(); recalcRows();
  saveState(); renderAll(); toast('班级信息已保存 · ' + classMeta() + '（下方「人数核对」可查看是否对得上）');
}
function importRoster() {
  var txt = $('#ro-text').value.trim(); if (!txt) { toast('请先粘贴名单'); return; }
  var exist = {}; S.students.forEach(function (s) { exist[s.name] = 1; });
  var added = 0, dup = 0;
  txt.split(/\r?\n/).forEach(function (line) {
    var s = line.trim().replace(/^[\d]+[.、\s]+/, ''); if (!s) return;
    var sex = '', m = s.match(/^(.+?)[\/／,，\s]+(男|女)$/);
    if (m) { s = m[1].trim(); sex = m[2]; }
    if (!s) return;
    if (exist[s]) { dup++; return; }
    exist[s] = 1;
    S.students.push({ id: uid(), name: s, sex: sex, group: 1 });
    added++;
  });
  recalcGroups(); recalcRows();
  var over = S.students.length - S.size;
  saveState(); $('#ro-text').value = ''; renderAll();
  $('#ro-hint').textContent = '本次新增 ' + added + ' 人' + (dup ? '，跳过重名 ' + dup + ' 人' : '') + '。当前 ' + S.students.length + ' 人 / 设定 ' + S.size + ' 人 · ' + shapeText() + (over > 0 ? '（超出 ' + over + ' 人，请核对）' : '') + '。';
  toast('名单导入完成，新增 ' + added + ' 人' + (over > 0 ? '；比设定人数多 ' + over + ' 人' : ''));
}
function clearRoster() {
  if (!S.students.length) { toast('名单已经是空的'); return; }
  var n = S.students.length;
  askConfirm('确认清空全部 ' + n + ' 名学生？此操作不可撤销；评分与量表记录将保留但无法对应姓名。', function () {
    S.students = []; recalcRows(); saveState(); renderAll(); toast('名单已清空（移除 ' + n + ' 人）');
  });
}
function renderRoster() {
  setVal('ro-stage', S.stage || '初中'); setVal('ro-grade', S.grade || '八年级');
  setVal('ro-classname', S.className); setVal('ro-size', S.size);
  setVal('ro-groupsize', S.groupSize || 8); setVal('ro-groups', S.groups || 4);
  setVal('ro-perrow', S.perRow || 8); setVal('ro-rows', S.rows || 4);
  var sh = $('#ro-shape'); if (sh) sh.textContent = '当前分组：' + groupText() + ' ｜ 当前队形：' + shapeText() + '（名单按导入顺序从第 1 组、第 1 排起依次排列）';
  renderClassCheck();
  var roSub = $('#ro-sub');
  if (roSub) roSub.textContent = gradeLabel() + ' ' + S.size + ' 人 · ' + groupText() + ' · ' + shapeText() + ' · 按组内号记分';
  $('#ro-count').textContent = S.students.length + ' 人 · ' + (S.students.length ? S.groups + ' 个组 / 每组 ' + groupSizeOf() + ' 人' : '未导入');
  recalcRows();
  var gs = {}, rs = {};
  S.students.forEach(function (s) { (gs[s.group] = gs[s.group] || []).push(s); (rs[s.row] = rs[s.row] || []).push(s); });
  var view = S.rosterView || 'row';
  var nav = '<div class="pill-nav"><button class="pill ' + (view === 'row' ? 'on' : '') + '" data-act="roView" data-v="row">按队形排显示</button>' +
    '<button class="pill ' + (view === 'group' ? 'on' : '') + '" data-act="roView" data-v="group">按评分组显示（每组 ' + groupSizeOf() + ' 人）</button>' +
    '<span class="muted" style="align-self:center;">' + esc(shapeText()) + '</span></div>';
  var body;
  if (!S.students.length) body = '<div class="empty">尚未导入名单。导入后按上方「一组几人」自动分评分组，并按「每排几人」排出队形；学生端「快速进入」即可选自己的名字。</div>';
  else if (view === 'row') body = Object.keys(rs).sort(function (a, b) { return a - b; }).map(function (r) {
    return '<h4>第 ' + r + ' 排（' + rs[r].length + ' 人）<span class="group-tag">横排 ' + rs[r].length + ' 人</span></h4>' +
      '<div class="name-list row-line">' + rs[r].map(function (s) {
        return '<span class="name-chip">' + s.pos + '. ' + esc(s.name) + (s.sex ? '<span class="tag gray">' + s.sex + '</span>' : '') +
          '<span class="tag">第' + s.group + '组</span><button data-act="delStu" data-id="' + s.id + '">×</button></span>';
      }).join('') + '</div>';
  }).join('');
  else body = Object.keys(gs).sort(function (a, b) { return a - b; }).map(function (g) {
    return '<h4>第 ' + g + ' 组（' + gs[g].length + ' 人）<span class="group-tag">组格 ' + String.fromCharCode(64 + Number(g) % 26) + g + ' / B' + g + '</span></h4>' +
      '<div class="name-list">' + gs[g].map(function (s, i) {
        return '<span class="name-chip">' + (i + 1) + '. ' + esc(s.name) + (s.sex ? '<span class="tag gray">' + s.sex + '</span>' : '') +
          '<span class="tag gray">第' + s.row + '排</span><button data-act="delStu" data-id="' + s.id + '">×</button></span>';
      }).join('') + '</div>';
  }).join('');
  $('#ro-list').innerHTML = nav + body;
  var sel = $('#sc-group'), keep = sel.value;
  sel.innerHTML = '<option value="0">全部分组</option>' + Object.keys(gs).sort(function(a,b){return a-b;}).map(function (g) { return '<option value="' + g + '">第 ' + g + ' 组</option>'; }).join('');
  sel.value = keep || '0';
}

/* ================= 评分明细 ================= */
function setScore(sid, no, v) {
  if (!S.scores[sid]) S.scores[sid] = {};
  var k = taskKey(no), cur = S.scores[sid][k];
  if (cur && Number(cur.score) === v) { delete S.scores[sid][k]; toast('已取消任务' + no + '评分'); }
  else { S.scores[sid][k] = Object.assign({}, cur, { score: v, ts: Date.now() }); toast('任务' + no + ' 记为 ' + v + ' 分'); }
  saveState(); renderAll();
}
function setScoreByCount(sid, no, n) {
  var t = TASKS[no - 1], v = scoreOf(t, n);
  if (!S.scores[sid]) S.scores[sid] = {};
  S.scores[sid][taskKey(no)] = { score: v, count: n, ts: Date.now() };
  saveState(); renderAll(); toast(t.name + '：' + n + ' ' + t.unit + ' → ' + v + ' 分');
}
function fillGroupScore(no, v) {
  var sel = $('#sc-group'), g = Number(sel.value || 0);
  if (!g) { toast('请先在上方选择分组'); return; }
  var n = 0;
  S.students.forEach(function (s) { if (s.group === g) { if (!S.scores[s.id]) S.scores[s.id] = {}; S.scores[s.id][taskKey(no)] = { score: v, ts: Date.now() }; n++; } });
  saveState(); renderAll(); toast('第 ' + g + ' 组 ' + n + ' 人任务' + no + '统一记为 ' + v + ' 分');
}
function scoreBtns(sid, no, cur) {
  return [5,4,3].map(function (v) {
    return '<button class="score-btn ' + (cur === v ? 'on ' + (v === 5 ? '' : v === 4 ? 'mid' : 'low') : '') + '" data-act="score" data-sid="' + sid + '" data-no="' + no + '" data-v="' + v + '">' + v + '分</button>';
  }).join('');
}
function renderScores() {
  if (!S.students.length) { $('#sc-table').innerHTML = '<tr><td><div class="empty">尚未导入名单，请先到「名单与分组」导入。</div></td></tr>'; $('#sc-total').textContent = '—'; return; }
  var g = Number($('#sc-group').value || 0), list = S.students.filter(function (s) { return !g || s.group === g; });
  var h = '<tr><th>姓名</th><th>组</th>' + TASKS.map(function (t) { return '<th>任务' + t.no + '<br><span class="muted">' + esc(t.name) + '</span></th>'; }).join('') + '<th>次数录入</th><th>合计</th><th>等级</th></tr>';
  var sum = 0;
  list.forEach(function (s) {
    var c = calc(s.id); sum += c.total;
    h += '<tr><td><b>' + esc(s.name) + '</b></td><td>第 ' + s.group + ' 组</td>';
    TASKS.forEach(function (t) { h += '<td style="white-space:nowrap;">' + scoreBtns(s.id, t.no, scoreOfSid(s.id, t.no)) + '</td>'; });
    h += '<td><select data-act="countTask" data-sid="' + s.id + '" style="width:88px;"><option value="">选任务</option>' +
      TASKS.map(function (t) { return '<option value="' + t.no + '">任务' + t.no + '</option>'; }).join('') + '</select>' +
      ' <input type="number" class="score-input" data-cnt-sid="' + s.id + '" placeholder="次数" min="0"> <button class="btn gray sm" data-act="countGo" data-sid="' + s.id + '">换算</button></td>' +
      '<td><b>' + c.total + ' / 25</b></td><td><span class="tag ' + (c.total >= 19 ? '' : 'r') + '">' + esc(c.level.name) + '</span></td></tr>';
  });
  $('#sc-table').innerHTML = h;
  $('#sc-total').textContent = '合计 ' + sum + ' 分 · 人均 ' + (list.length ? (sum / list.length).toFixed(1) : '0') + ' 分';
  var extra = '<div class="row" style="margin-top:10px;"><span class="muted">任务四 / 任务五按组统一记分：</span>' +
    [4,5].map(function (no) { return '<span class="muted">任务' + no + '</span>' + [5,4,3].map(function (v) { return '<button class="btn gray sm" data-act="groupScore" data-no="' + no + '" data-v="' + v + '">' + v + '分</button>'; }).join(''); }).join(' ') + '</div>';
  var box = $('#sc-table').parentElement;
  var old = document.getElementById('sc-group-tools'); if (old) old.remove();
  var d = document.createElement('div'); d.id = 'sc-group-tools'; d.innerHTML = extra; box.parentElement.insertBefore(d, box.nextSibling);
}
function renderScoreLevels() {
  $('#sc-levels').innerHTML = '<div class="tbl-wrap"><table><tr><th>合计（/25）</th><th>等级</th><th>说明</th></tr>' +
    LEVELS.map(function (l) { return '<tr><td>' + (l.min ? '≥ ' + l.min + ' 分' : '< 15 分') + '</td><td><b>' + esc(l.name) + '</b></td><td>' + esc(l.desc) + '</td></tr>'; }).join('') + '</table></div>' +
    '<div class="rule-note">五个任务每档分数来自任务单原文：成功 / 进圈 / 连续 / 接龙次数达标记 5 分或 4 分，参与即记 3 分；五项全参与＝15 分。</div>';
}
function exportCSV() {
  var rows = [['姓名','性别','组别'].concat(TASKS.map(function (t) { return '任务' + t.no + ' ' + t.name + '(分)'; })).concat(TASKS.map(function (t) { return '任务' + t.no + '实测次数'; })).concat(['合计','等级','薄弱观察点'])];
  S.students.forEach(function (s) {
    var c = calc(s.id), r = [s.name, s.sex || '', '第' + s.group + '组'];
    TASKS.forEach(function (t) { r.push(scoreOfSid(s.id, t.no) || ''); });
    TASKS.forEach(function (t) { var m = S.scores[s.id] && S.scores[s.id][taskKey(t.no)]; r.push(m && m.count != null ? m.count : ''); });
    var o = collectObs(s.id, 0), bad = [];
    OBSERVE.forEach(function (x) { if (o[x.id] === 'bad') bad.push(x.name); });
    r.push(c.total, c.level.name, bad.join('、')); rows.push(r);
  });
  var csv = rows.map(function (r) { return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  download(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), '移动垫球_五任务评分明细.csv'); toast('评分明细已导出 CSV');
}
function clearRatings() {
  askConfirm('确认清空全部任务评分？此操作不可撤销。', function () {
    S.scores = {}; saveState(); renderAll(); toast('评分已清空');
  });
}

/* ================= 视频存储（IndexedDB） ================= */
var VID_DB = null, VID_FAIL = false, VID_MEM = {};
function openVideoDB(cb) {
  if (VID_FAIL || !window.indexedDB) { cb(null); return; }
  if (VID_DB) { cb(VID_DB); return; }
  var done = false;
  var timer = setTimeout(function () {
    if (done) return;
    done = true; VID_FAIL = true; cb(null);
  }, 3000);
  function finish(db) { if (done) return; done = true; clearTimeout(timer); cb(db); }
  try {
    var r = indexedDB.open('vbd_video', 1);
    r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains('v')) r.result.createObjectStore('v', { keyPath: 'id' }); };
    r.onsuccess = function () { VID_DB = r.result; finish(VID_DB); };
    r.onerror = function () { VID_FAIL = true; finish(null); };
  } catch (e) { VID_FAIL = true; finish(null); }
}
function localPutVideo(id, file, cb) {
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
}
function videoIds(cb) {
  var extra = typeof cloudVideoIds === 'function' ? cloudVideoIds() : [];
  /* mediaMeta 随云端状态同步：即使文件本体未登录上云，其他设备也能看到「谁传了什么」 */
  var meta = (S && S.mediaMeta) ? Object.keys(S.mediaMeta) : [];
  openVideoDB(function (db) {
    var ids = Object.keys(VID_MEM);
    if (!db) { cb(ids.concat(meta).concat(extra)); return; }
    try { var req = db.transaction('v', 'readonly').objectStore('v').getAllKeys(); req.onsuccess = function () { cb(req.result.concat(ids).concat(meta).concat(extra)); }; req.onerror = function () { cb(ids.concat(meta).concat(extra)); }; }
    catch (e) { cb(ids.concat(meta).concat(extra)); }
  });
}
function getVideoURL(id, cb) {
  if (typeof cloudVideoRef === 'function' && cloudVideoRef(id)) { cloudGetVideoURL(id, cb); return; }
  if (VID_MEM[id]) { cb(VID_MEM[id]); return; }
  openVideoDB(function (db) {
    if (!db) { cb(null); return; }
    try { var req = db.transaction('v', 'readonly').objectStore('v').get(id); req.onsuccess = function () { cb(req.result ? URL.createObjectURL(req.result.blob) : null); }; req.onerror = function () { cb(null); }; }
    catch (e) { cb(null); }
  });
}
function delVideo(id) {
  if (VID_MEM[id]) { URL.revokeObjectURL(VID_MEM[id]); delete VID_MEM[id]; }
  openVideoDB(function (db) { if (db) { try { db.transaction('v', 'readwrite').objectStore('v').delete(id); } catch (e) {} } });
  if (typeof cloudDelVideo === 'function') cloudDelVideo(id);
  if (S && S.mediaMeta) { delete S.mediaMeta[id]; if (typeof saveState === 'function') saveState(); }
}
function demoKey(no) { return 'demo:T' + no; }
function stuKey(sid, no) { return 'stu:' + sid + ':T' + no; }
function broadcastVideo(key) {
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
function uploadVideo(key, label, mode) {
  if (mode === 'record') { openRecorder(key, label); return; }
  if (mode === 'picker' || !mode) { openMediaPicker(key, label); return; }
  var inp = document.createElement('input');
  inp.type = 'file';
  if (mode === 'photo') { inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); }
  else if (mode === 'camera') { inp.accept = 'video/*'; inp.setAttribute('capture', 'environment'); }
  else { inp.accept = 'video/*,image/*'; }
  inp.onchange = function () {
    var f = inp.files && inp.files[0]; if (!f) return;
    saveMedia(key, f, mode === 'photo' ? '现场拍照' : mode === 'camera' ? '现场录像' : '本地文件');
  };
  try { inp.click(); } catch (e) { toast('无法打开文件选择，请换用其他方式'); }
}

/* ===== 素材类型与来源：随课堂状态同步，跨设备也能看到「是谁、什么时候、用什么方式传的」 ===== */
function mediaTypeOf(key) {
  var m = S && S.mediaMeta && S.mediaMeta[key];
  if (m && m.type) return m.type;
  var r = S && S.videoRefs && S.videoRefs[key];
  return (r && r.type) || 'video';
}
function mediaLabelOf(key) {
  var m = S && S.mediaMeta && S.mediaMeta[key];
  if (!m) return '已上传';
  var d = m.ts ? new Date(m.ts).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  return (m.type === 'image' ? '照片' : '视频') +
    (m.src ? ' · ' + esc(m.src) : '') + (m.by ? ' · ' + esc(m.by) : '') + (d ? ' · ' + d : '');
}
function saveMedia(key, file, srcLabel) {
  if (!file) return;
  var isImg = /^image\//i.test(file.type || ''), isVid = /^video\//i.test(file.type || '');
  if (!isImg && !isVid) {
    var ext = String(file.name || '').toLowerCase();
    if (/\.(jpg|jpeg|png|webp|gif|bmp|heic)$/.test(ext)) isImg = true;
    else if (/\.(mp4|webm|mov|m4v|avi|3gp|mkv)$/.test(ext)) isVid = true;
  }
  if (!isImg && !isVid) { toast('请选择视频或图片文件'); return; }
  var limit = isImg ? 20 * 1024 * 1024 : 100 * 1024 * 1024;
  if (file.size > limit) { toast((isImg ? '图片超过 20 MB' : '视频超过 100 MB') + '，请压缩后再上传'); return; }
  if (!S.mediaMeta) S.mediaMeta = {};
  S.mediaMeta[key] = {
    type: isImg ? 'image' : 'video', name: String(file.name || '素材'),
    size: file.size, ts: Date.now(),
    by: ROLE === 'teacher' ? '教师' : '学生', src: srcLabel || '本地文件'
  };
  /* 先落状态，让教师端 / 其他设备立刻看到「已上传」；文件本体随后异步写入本机或云端 */
  saveState();
  putVideo(key, file, function (msg) {
    toast(msg); renderAll(); broadcastVideo(key);
    if (typeof refreshAIForActive === 'function') refreshAIForActive();
  });
}
function openMediaPicker(key, label) {
  var secure = !!window.isSecureContext;
  openModal('<h3>📹 添加「' + esc(label || '对照素材') + '」</h3>' +
    '<div class="mp-note">手机 / Pad / 电脑都能用：可<b>现场拍照或录像</b>、<b>网页内直接录制</b>，也可选<b>本地视频或照片</b>。视频与照片都能作为对照素材，同一任务下 AI 会给出结论、优点、缺点与改进建议。</div>' +
    '<div class="mp-grid">' +
      '<button class="mp-item" data-act="mpPhoto" data-key="' + esc(key) + '"><span>📷</span><b>现场拍照</b><small>调起设备相机 · 手机 / Pad / 电脑</small></button>' +
      '<button class="mp-item" data-act="mpCamera" data-key="' + esc(key) + '"><span>🎥</span><b>现场录像</b><small>调起设备相机 App 录一段</small></button>' +
      '<button class="mp-item" data-act="mpRecord" data-key="' + esc(key) + '"><span>🖥️</span><b>网页内录制</b><small>用本机摄像头在页面里录</small></button>' +
      '<button class="mp-item" data-act="mpLocal" data-key="' + esc(key) + '"><span>📁</span><b>本地文件</b><small>相册 / 文件夹里的视频或照片</small></button>' +
    '</div>' +
    (secure ? '' : '<div class="mp-warn">⚠ 当前是局域网 http 地址，浏览器不允许网页调用摄像头（非安全上下文）。请改用「现场拍照 / 现场录像 / 本地文件」，或从 https 正式网址、127.0.0.1 打开。</div>') +
    '<div class="row no-print" style="justify-content:flex-end;margin-top:14px;"><button class="btn gray sm" data-act="closeModal">取消</button></div>');
}

/* ===== 网页内录制：getUserMedia + MediaRecorder（需 https 或 127.0.0.1） ===== */
var REC = { stream: null, recorder: null, chunks: [], key: '', active: false, timer: null };
function stopRecorder() {
  if (REC.timer) { clearInterval(REC.timer); REC.timer = null; }
  if (REC.recorder && REC.active) { try { REC.recorder.stop(); } catch (e) {} }
  REC.active = false;
  if (REC.stream) { try { REC.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
  REC.stream = null; REC.recorder = null; REC.chunks = [];
}
function openRecorder(key, label) {
  if (!window.isSecureContext || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    toast('当前网址／浏览器不支持网页内录制，请用「现场拍摄」或「本地文件」');
    openMediaPicker(key, label); return;
  }
  stopRecorder(); REC.key = key;
  openModal('<h3>🖥️ 网页内录制 · ' + esc(label || '对照素材') + '</h3>' +
    '<div class="mp-note">用这台设备的摄像头直接录一段（手机 / Pad / 电脑均可）。点「开始录制」→ 练完点「停止并保存」，保存后自动进入对照框并触发 AI 分析。</div>' +
    '<video id="rec-view" class="rec-view" playsinline muted autoplay></video>' +
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px;">' +
      '<button class="btn sm" id="rec-start" onclick="recStart()">● 开始录制</button>' +
      '<button class="btn ghost sm" id="rec-stop" onclick="recStop()" disabled>⏹ 停止并保存</button>' +
      '<span class="chip y" id="rec-time">00:00</span><span class="spacer"></span>' +
      '<button class="btn gray sm" data-act="closeModal">取消</button>' +
    '</div><div id="rec-msg" class="mp-warn" style="display:none"></div>');
  navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: true
  }).then(function (stream) {
    var v = document.getElementById('rec-view');
    if (!v) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
    REC.stream = stream; v.srcObject = stream;
    try { v.play(); } catch (e) {}
    var m = document.getElementById('rec-msg');
    if (m) { m.style.display = 'block'; m.textContent = '摄像头已就绪，点「开始录制」即可。'; }
  }).catch(function (err) {
    var m = document.getElementById('rec-msg');
    if (m) { m.style.display = 'block'; m.textContent = '无法打开摄像头：' + ((err && err.message) || '权限被拒绝') + '。请检查浏览器权限，或改用「现场拍摄 / 本地文件」。'; }
    toast('摄像头未就绪，可改用其他方式');
  });
}
function recStart() {
  if (!REC.stream) { toast('摄像头尚未就绪'); return; }
  try {
    var mime = '';
    ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].some(function (m) {
      if (window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) { mime = m; return true; }
      return false;
    });
    REC.recorder = mime ? new MediaRecorder(REC.stream, { mimeType: mime }) : new MediaRecorder(REC.stream);
  } catch (e) { toast('录制启动失败：' + e.message); return; }
  REC.chunks = []; REC.active = true;
  REC.recorder.ondataavailable = function (e) { if (e.data && e.data.size) REC.chunks.push(e.data); };
  REC.recorder.onstop = function () {
    if (!REC.chunks.length) { stopRecorder(); return; }
    var type = (REC.recorder && REC.recorder.mimeType) || 'video/webm';
    var blob = new Blob(REC.chunks, { type: type });
    var ext = /mp4/i.test(type) ? 'mp4' : 'webm';
    var f = new File([blob], '网页录制_' + Date.now() + '.' + ext, { type: type });
    var key = REC.key;
    stopRecorder(); closeModal();
    if (blob.size) saveMedia(key, f, '网页内录制');
  };
  REC.recorder.start(250);
  var b1 = document.getElementById('rec-start'), b2 = document.getElementById('rec-stop');
  if (b1) b1.disabled = true; if (b2) b2.disabled = false;
  var sec = 0, t = document.getElementById('rec-time');
  if (REC.timer) clearInterval(REC.timer);
  REC.timer = setInterval(function () { sec++; if (t) t.textContent = String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }, 1000);
  toast('开始录制，练完点「停止并保存」');
}
function recStop() {
  if (!REC.recorder || !REC.active) { toast('请先开始录制'); return; }
  REC.active = false;
  try { REC.recorder.stop(); } catch (e) { toast('停止失败：' + e.message); }
  var b2 = document.getElementById('rec-stop'); if (b2) b2.disabled = true;
}
function playVideo(key, label) {
  getVideoURL(key, function (url, note) {
    if (!url) { toast(note || '该素材尚未上传'); return; }
    var isImg = mediaTypeOf(key) === 'image';
    openModal('<h3>🎞️ ' + esc(label || '对照素材') + ' <span class="tag">' + (isImg ? '照片' : '视频') + '</span></h3>' +
      (isImg ? '<img class="modal-still" src="' + esc(url) + '" alt="对照照片">' :
               '<video controls autoplay playsinline src="' + esc(url) + '"></video>') +
      '<div class="muted" style="margin-top:8px;">' + mediaLabelOf(key) + '</div>' +
      '<div class="row" style="justify-content:center;margin-top:12px;"><button class="btn sm" data-act="closeModal">关闭</button></div>');
  });
}
function renderVideoLib() {
  var h = '<tr><th>任务</th><th>标准示范要点</th><th>状态</th><th>操作</th></tr>';
  TASKS.forEach(function (t) {
    h += '<tr><td><b>任务' + t.no + ' ' + esc(t.name) + '</b><br><span class="muted">' + esc(t.stage) + '</span></td>' +
      '<td class="muted">' + esc(t.demoHint) + '</td>' +
      '<td class="vstatus" data-key="' + demoKey(t.no) + '"><span class="tag gray">未上传</span></td>' +
      '<td style="white-space:nowrap;"><button class="btn sm" data-act="upload" data-key="' + demoKey(t.no) + '">➕ 添加素材</button> ' +
      '<button class="btn ghost sm" data-act="upload" data-capture="1" data-key="' + demoKey(t.no) + '">🎥 现场录像</button> ' +
      '<button class="btn ghost sm" data-act="upload" data-capture="photo" data-key="' + demoKey(t.no) + '">📷 现场拍照</button> ' +
      '<button class="btn ghost sm" data-act="play" data-key="' + demoKey(t.no) + '" data-label="任务' + t.no + ' ' + esc(t.name) + '（标准示范）">▶ 查看</button> ' +
      '<button class="btn gray sm" data-act="delvid" data-key="' + demoKey(t.no) + '">🗑</button></td></tr>';
  });
  $('#video-table').innerHTML = h; markVideos();
}
function markVideos() {
  videoIds(function (ids) {
    ids.forEach(function (id) {
      $$('.vstatus[data-key="' + id + '"]').forEach(function (td) {
        td.innerHTML = '<span class="tag">' + (mediaTypeOf(id) === 'image' ? '✓ 照片' : '✓ 视频') + '</span>';
      });
    });
  });
}
function renderVideoStat() {
  if (!S.students.length) { $('#video-student-stat').innerHTML = '<div class="empty">尚未导入名单。</div>'; return; }
  $('#video-student-stat').innerHTML = '<p class="muted">按学生 × 任务统计已上传的练习视频（共 ' + (S.students.length * 5) + ' 个位置）。</p><div class="tbl-wrap"><table><tr><th>学生</th>' + TASKS.map(function (t) { return '<th>任务' + t.no + '</th>'; }).join('') + '</tr>' +
    S.students.map(function (s) { return '<tr><td>' + esc(s.name) + '</td>' + TASKS.map(function (t) { return '<td class="vstatus" data-key="' + stuKey(s.id, t.no) + '"><span class="tag gray">—</span></td>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
  markVideos();
}

/* ================= 视频并排对照 ================= */
function videoSlot(containerId, key, emptyText) {
  var box = document.getElementById(containerId); if (!box) return;
  box.dataset.key = key;
  var paintEmpty = function (note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    cur.innerHTML = '<div class="vs-drop" data-act="slotUpload" data-key="' + esc(key) + '">' +
      '<div class="vs-drop-ico">➕</div><b>点此添加对照素材</b>' +
      '<div class="vs-drop-sub">' + esc(note || emptyText) + '</div>' +
      '<div class="vs-drop-btns">' +
        '<button class="btn sm" data-act="mpLocal" data-key="' + esc(key) + '">📁 选文件</button>' +
        '<button class="btn ghost sm" data-act="mpPhoto" data-key="' + esc(key) + '">📷 拍照</button>' +
        '<button class="btn ghost sm" data-act="mpCamera" data-key="' + esc(key) + '">🎥 录像</button>' +
        '<button class="btn ghost sm" data-act="mpRecord" data-key="' + esc(key) + '">🖥️ 网页录制</button>' +
      '</div></div>';
  };
  paintEmpty(emptyText);
  if (!key || key === 'none') return;
  getVideoURL(key, function (url, note) {
    var cur = document.getElementById(containerId);
    if (!cur || cur.dataset.key !== key) return;
    if (!url) { paintEmpty(note || emptyText); return; }
    var isImg = mediaTypeOf(key) === 'image';
    cur.innerHTML = '<div class="vs-holder">' +
      (isImg
        ? '<img class="vs-still" src="' + esc(url) + '" alt="对照照片">'
        : '<video id="' + containerId + '-v" src="' + esc(url) + '" playsinline controls preload="metadata"></video>') +
      '<div class="vs-tools"><span class="chip">' + mediaLabelOf(key) + '</span> ' +
        '<button class="btn ghost sm" data-act="slotUpload" data-key="' + esc(key) + '">🔄 更换</button>' +
        '<button class="btn gray sm" data-act="slotDel" data-key="' + esc(key) + '">🗑 删除</button>' +
      '</div></div>';
    bindVS();
  });
}

function bindVS() {
  var sec = document.querySelector('section.sec.active');
  if (!sec) return;
  var vids = sec.querySelectorAll('.vs-pane video');
  VS.a = vids[0] || null; VS.b = vids[1] || null;
  var timeEl = document.getElementById(sec.id === 'sec-s-self' ? 'ss-time' : 'cp-time');
  if (VS.tick) clearInterval(VS.tick);
  VS.tick = setInterval(function () {
    var a = VS.a ? VS.a.currentTime : 0, b = VS.b ? VS.b.currentTime : 0;
    if (timeEl) timeEl.textContent = a.toFixed(1).padStart(4, '0') + 's / ' + b.toFixed(1).padStart(4, '0') + 's';
    updateAINow(Math.max(a, b));
  }, 200);
}
function vsAction(act) {
  if (act === 'soloA' || act === 'soloB') {
    var only = act === 'soloA' ? VS.a : VS.b, other = act === 'soloA' ? VS.b : VS.a;
    if (!only) { toast(act === 'soloA' ? '请先上传标准示范视频' : '请先上传练习视频'); return; }
    try { if (other) { other.pause(); other.currentTime = 0; } only.pause(); only.currentTime = 0; only.play(); } catch (e) {}
    refreshAIForActive(); return;
  }
  var vids = [VS.a, VS.b].filter(Boolean);
  if (!vids.length) { toast('请先上传两段视频'); return; }
  vids.forEach(function (v) {
    try {
      if (act === 'play') v.play();
      else if (act === 'pause') v.pause();
      else if (act === 'reset') { v.pause(); v.currentTime = 0; }
      else if (act === 'back') { v.pause(); v.currentTime = Math.max(0, v.currentTime - 0.2); }
      else if (act === 'fwd') { v.pause(); v.currentTime = v.currentTime + 0.2; }
    } catch (e) {}
  });
  if (act === 'play') refreshAIForActive();
}

/* ================= 观察量表 + 分析引擎 ================= */
function obsRowsHTML(sid, taskNo, prefix) {
  var m = S.observe[obsKey(sid, taskNo)] || {};
  return OBSERVE.map(function (o) {
    var cur = m[o.id] || '';
    return '<div class="obs-row" data-oid="' + o.id + '"><div class="oh"><b>' + esc(o.name) + '</b><span class="of">' + esc(o.focus) + '</span></div>' +
      '<div class="obs-pick">' +
      ['good','mid','bad'].map(function (st, i) {
        var label = ['达标（优点）','基本达标','需加强（缺点）'][i];
        return '<button data-act="obs" data-prefix="' + prefix + '" data-oid="' + o.id + '" data-v="' + st + '" class="' + (cur === st ? 'on-' + st : '') + '">' + label + '</button>';
      }).join('') + '</div></div>';
  }).join('');
}
function setObs(sid, taskNo, oid, v, prefix) {
  var k = obsKey(sid, taskNo); if (!S.observe[k]) S.observe[k] = {};
  if (S.observe[k][oid] === v) delete S.observe[k][oid]; else S.observe[k][oid] = v;
  saveState();
  var box = document.getElementById(prefix === 'ss' ? 'ss-observe' : 'cp-observe');
  if (box) box.innerHTML = obsRowsHTML(sid, taskNo, prefix);
  refreshAIForActive();
  toast('观察量表已更新');
}
function readObsFromDom(prefix) {
  var box = document.getElementById(prefix === 'ss' ? 'ss-observe' : 'cp-observe');
  if (!box) return;
  var sid = currentStudentId();
  if (prefix === 'cp') { var sel = $('#cp-student'); sid = sel ? sel.value : ''; }
  if (!sid) return;
  var no = Number(prefix === 'ss' ? $('#ss-task').value : $('#cp-task').value) || 1;
  var k = obsKey(sid, no), m = {};
  box.querySelectorAll('.obs-row').forEach(function (row) {
    var btn = row.querySelector('.obs-pick button[class^="on-"]');
    if (btn) m[row.dataset.oid] = btn.dataset.v;
  });
  S.observe[k] = m; saveState();
}
function saveObserve() {
  readObsFromDom('cp'); genReport(); toast('观察量表已保存并同步到学生端');
}
function analysisData(sid, taskNo) {
  var s = studentById(sid) || { name: '该生' }, c = calc(sid), obs = collectObs(sid, taskNo);
  var goods = [], bads = [], mids = [], drills = [], homeworks = [];
  OBSERVE.forEach(function (o) {
    var st = obs[o.id];
    if (st === 'good') goods.push('【' + o.name + '】' + o.good);
    else if (st === 'bad') { bads.push('【' + o.name + '】' + o.bad); drills.push(o.drills[0]); homeworks.push(o.homework); }
    else if (st === 'mid') { mids.push('【' + o.name + '】基本达标，需巩固：' + o.focus); drills.push(o.drills[0]); }
  });
  TASKS.forEach(function (t) {
    var v = scoreOfSid(sid, t.no);
    if (v === 5) goods.push('任务' + t.no + '「' + t.name + '」达到 5 分档（' + t.scoring.split('；')[0] + '）。');
    else if (v === 3) { bads.push('任务' + t.no + '「' + t.name + '」仅达参与档（3 分），' + t.metric + '尚未达标。'); drills.push(t.standards[0]); }
    else if (!v) bads.push('任务' + t.no + '「' + t.name + '」尚未记录成绩，需补齐评价。');
  });
  if (!goods.length) goods.push('已完成 ' + c.rated + ' / 5 项任务评价，具备继续提升的基础。');
  if (!bads.length) bads.push('观察量表与任务得分未发现明显短板，可向比赛情境与梯度难度迁移。');
  if (!drills.length) drills = ['增设场区与路线变化，贴近真实赛场情境（课后反思提升空间）', '练习任务增加梯度选择，适配不同学情'];
  drills = drills.slice(0, 4);
  var rated = Object.keys(obs).length, goodN = 0, badN = 0;
  for (var k in obs) { if (obs[k] === 'good') goodN++; if (obs[k] === 'bad') badN++; }
  var weak = [];
  OBSERVE.forEach(function (o) { if (obs[o.id] === 'bad') weak.push(o.name); });
  var conclusion = esc(s.name) + ' 本课五项合计 <b>' + c.total + ' / 25 分</b>，等级「<b>' + esc(c.level.name) + '</b>」；观察量表已评 ' + rated + ' 项，其中达标 ' + goodN + ' 项、需加强 ' + badN + ' 项。' +
    (weak.length ? '主要短板集中在 <b>' + esc(weak.slice(0, 3).join('、')) + '</b>，建议下节课优先安排「' + esc(drills[0]) + '」，并在分组练习中增加一次个别指导与即时纠错。'
                : '各环节均已达标，建议增加比赛情境与梯度选择，向「常赛」与真实赛场迁移。') +
    ' 课后请按作业要求拍 30 秒练习视频，对照「移动到位、击球点稳」写一条优点、一条不足。';
  return { name: s.name, c: c, goods: goods, bads: bads, mids: mids, drills: drills, homeworks: homeworks, conclusion: conclusion, weak: weak, obs: obs };
}
function analysisHTML(d) {
  return '<div class="rule-note">生成口径：任务单 5／4／3 分记分 + 六项观察量表 → 按固定规则映射；<b>不自动识别视频动作</b>，每条结论均可回溯到量表选项或任务得分。</div>' +
    '<div class="report-box conclusion"><h4>📌 结论</h4><p>' + d.conclusion + '</p></div>' +
    '<div class="report-box good"><h4>✅ 优点（' + d.goods.length + ' 条）</h4><ul>' + d.goods.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="report-box bad"><h4>🔧 缺点与不足（' + d.bads.length + ' 条）</h4><ul>' + d.bads.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    (d.mids.length ? '<div class="report-box"><h4>◽ 基本达标、需巩固</h4><ul>' + d.mids.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
    '<div class="report-box act"><h4>🏋️ 需要加强的动作练习方法</h4><ul>' + d.drills.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="report-box"><h4>📝 作业布置提示</h4><ul>' + LESSON.homework.map(function (x) { return '<li>' + esc(x) + '（课时设计原文）</li>'; }).join('') +
      d.homeworks.slice(0, 2).map(function (x) { return '<li>' + esc(x) + '（按薄弱点追加）</li>'; }).join('') + '</ul></div>';
}
/* ===== AI 动作对照分析：任务一致才分析，逐点可回溯 ===== */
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
/* 本次对照用到的素材：把「谁、什么时候、用什么方式传的」摆出来，便于核验 */
function aiMediaHTML(prefix, no) {
  var d = aiTaskOf(prefix, 'demo'), m = aiTaskOf(prefix, 'mine');
  var sid = prefix === 'ss' ? currentStudentId() : ($('#cp-student') ? $('#cp-student').value : '');
  function one(label, key, taskNo) {
    var meta = S && S.mediaMeta && S.mediaMeta[key];
    var ref = S && S.videoRefs && S.videoRefs[key];
    var has = !!(meta || ref);
    var src = meta ? ((meta.src || '') + (meta.by ? ' · ' + meta.by : '')) : (ref ? '云端素材' : '');
    return '<div>' + label + '（任务' + taskNo + '）：' +
      (has ? '<b>' + (mediaTypeOf(key) === 'image' ? '照片' : '视频') + ' 已就绪</b>' + (src ? ' · ' + esc(src) : '')
           : '<span class="muted">尚未添加</span>') + '</div>';
  }
  return '<div class="ai-media"><b>📎 本次对照素材</b>' +
    one('🎬 标准示范', demoKey(d), d) +
    one('📹 练习素材', sid ? stuKey(sid, m) : '', m) +
    '<div class="muted">素材只是对照参照；结论依据标准示范要点、任务得分与六项观察量表生成，<b>不识别视频画面里的人体动作</b>。</div></div>';
}
/* 明确结论：得分档位 + 量表统计 + 主要短板 + 下一步重点 */
function aiConclusionHTML(sid, no, st) {
  var s = studentById(sid), name = s ? s.name : '该生';
  var t = TASKS[no - 1], v = scoreOfSid(sid, no), c = calc(sid);
  var grade = v === 5 ? '达到 <b>5 分档</b>' : v === 4 ? '达到 <b>4 分档</b>' :
              v === 3 ? '仅为<b>参与档（3 分）</b>' : '<b>尚未记录成绩</b>';
  var txt = '<b>' + esc(name) + '</b>在「任务' + no + ' ' + esc(t.name) + '」' + grade +
    '；六项观察已评 <b>' + st.rated + '/6</b> 项（达标 ' + st.goodN + ' 项、需加强 ' + st.badN + ' 项）' +
    '，本课五项合计 <b>' + c.total + '/25</b> 分，等级「<b>' + esc(c.level.name) + '</b>」。';
  if (st.weak.length) {
    txt += ' 综合判断：<b>' + esc(st.weak.slice(0, 3).join('、')) + '</b>是当前主要短板，' +
      '与标准示范「' + esc(t.standards[0]) + '」的要求差距最明显，' +
      '建议按下方「改进建议」优先补这一项。';
  } else if (st.rated === 0) {
    txt += ' 目前尚未勾选观察量表，本结论只依据任务得分；建议对照左侧标准示范逐项勾选六项观察后重新分析。';
  } else {
    txt += ' 各环节均已达标，动作表现与标准要点基本一致，可向比赛情境与梯度难度迁移。';
  }
  var next = st.weak.length
    ? '下节课优先安排「' + st.firstDrill + '」，分组练习中增加一次个别指导与即时纠错，并复评该观察项。'
    : '保持现有节奏，增加隔网接龙等比赛情境，提高连续垫球的稳定性与落点控制。';
  return '<div class="ai-block concl"><b>📌 分析结论</b><div>' + txt + '</div>' +
    '<div style="margin-top:7px;"><b>下一步：</b>' + esc(next) + '</div></div>';
}
function aiPanelHTML(sid, no, prefix) {
  var t = TASKS[no - 1], s = studentById(sid), c = calc(sid);
  var obs = s ? collectObs(sid, no) : {}, rated = Object.keys(obs).length;
  var v = scoreOfSid(sid, no);
  var rows = [], goods = [], bads = [], drills = [], weak = [], goodN = 0, badN = 0;
  OBSERVE.forEach(function (o) {
    var st = obs[o.id], txt = '尚未勾选，暂无法判断这一项的动作表现', cls = 'none';
    if (st === 'good') { txt = o.good; cls = 'good'; goodN++; goods.push('【' + o.name + '】' + o.good); }
    else if (st === 'bad') { txt = o.bad; cls = 'bad'; badN++; weak.push(o.name); bads.push('【' + o.name + '】' + o.bad); drills.push('针对【' + o.name + '】：' + o.drills[0]); }
    else if (st === 'mid') { txt = '基本达标，需巩固：' + o.focus; cls = 'mid'; badN++; weak.push(o.name); bads.push('【' + o.name + '】基本达标，' + o.focus + '仍需巩固'); drills.push('针对【' + o.name + '】：' + o.drills[0]); }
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
  var firstDrill = drills[0].replace(/^针对【[^】]+】：/, '');
  var st = { rated: rated, goodN: goodN, badN: badN, weak: weak, firstDrill: firstDrill };
  /* 三段式建议：课堂即时纠错 / 课后加强 / 下节课重点 */
  var nowList = [], afterList = [];
  OBSERVE.forEach(function (o) {
    var q = obs[o.id];
    if (q === 'bad' || q === 'mid') {
      nowList.push('【' + o.name + '】' + o.drills[0]);
      afterList.push('【' + o.name + '】' + o.homework);
    }
  });
  if (!nowList.length) nowList.push('按「' + t.name + '」标准再练 3 组×20 次，保持 ' + t.demoHint);
  if (!afterList.length) afterList.push(LESSON.homework[0]);
  var advice = '<div class="ai-block act"><b>💡 改进建议（课堂即时 / 课后 / 下节课）</b>' +
    '<div style="margin:5px 0 2px;"><b>① 课堂即时纠错</b></div><ul>' + nowList.slice(0, 3).map(liHTML).join('') + '</ul>' +
    '<div style="margin:5px 0 2px;"><b>② 课后加强练习</b></div><ul>' + afterList.slice(0, 3).map(liHTML).join('') +
      '<li>' + esc(LESSON.homework[1]) + '（课时设计原文作业）</li></ul>' +
    '<div style="margin:5px 0 2px;"><b>③ 下节课重点</b></div><ul>' +
      '<li>' + esc(weak.length ? '优先补「' + weak.slice(0, 2).join('、') + '」：' + firstDrill : '增加比赛情境与梯度选择，向「常赛」与真实赛场迁移') + '</li>' +
      '<li>对照标准示范逐帧回看，先核这一条：' + esc(t.standards[0]) + '</li></ul></div>';
  return '<div class="ai-head"><b>🤖 动作对照分析</b><span class="tag b">✅ 同一练习 · 可对照</span></div>' +
    '<div class="ai-note">依据：本任务标准示范要点 ＋ 本任务得分 ＋ 六项观察量表 ＋ 学生自评，逐点生成；<b>不识别视频画面里的人体动作</b>，每条都能回溯到量表选项或任务得分。</div>' +
    '<div class="ai-now" id="' + prefix + '-ai-now">播放后这里显示当前对照要点</div>' +
    aiMediaHTML(prefix, no) +
    '<div class="ai-base"><b>🎬 标准示范基准 · 任务' + no + ' ' + esc(t.name) + '</b><ol>' + t.standards.map(liHTML).join('') + '</ol>' +
      '<div class="muted">' + esc(t.demoHint) + '</div></div>' +
    '<div class="ai-sum">' + esc(s ? s.name : '该生') + '：本课合计 <b>' + c.total + '/25</b> 分 · 本任务 <b>' + (v || '—') + '</b> 分 · 已观察 <b>' + rated + '/6</b> 项</div>' +
    aiConclusionHTML(sid, no, st) +
    '<div class="ai-block"><b>🔍 逐点对照（标准要点 × 该生动作表现）</b><div class="ai-cmp-wrap"><table class="ai-cmp">' +
      '<tr><th>观察项</th><th>对应标准要点</th><th>该生动作表现</th></tr>' + rows.join('') + '</table></div></div>' +
    '<div class="ai-block good"><b>✅ 优点</b><ul>' + goods.slice(0, 5).map(liHTML).join('') + '</ul></div>' +
    '<div class="ai-block bad"><b>🔧 缺点</b><ul>' + bads.slice(0, 5).map(liHTML).join('') + '</ul></div>' +
    advice +
    (self.good || self.bad ? '<div class="ai-block"><b>✍️ 学生自评补充</b><ul><li>我写的一条优点：' + esc(self.good || '—') + '</li><li>我写的一条不足：' + esc(self.bad || '—') + '</li></ul></div>' : '') +
    '<div class="row no-print"><button class="btn ghost sm" data-act="aiRun" data-prefix="' + prefix + '">✨ 重新分析</button></div>';
}
function renderAIPanel(prefix) {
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
function refreshAIForActive() {
  var sec = document.querySelector('section.sec.active'); if (!sec) return;
  if (sec.id === 'sec-compare') renderAIPanel('cp');
  else if (sec.id === 'sec-s-self') renderAIPanel('ss');
}
function updateAINow(t) {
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

/* ===== 按任务批量评分（一屏本组学生） ===== */
function batchStudents() {
  var g = Number(($('#bs-group') && $('#bs-group').value) || 0);
  return S.students.filter(function (s) { return !g || s.group === g; });
}
function renderBatchSelects() {
  var t = $('#bs-task'), g = $('#bs-group'); if (!t || !g) return;
  var kt = t.value, kg = g.value;
  t.innerHTML = TASKS.map(function (x) { return '<option value="' + x.no + '">任务' + x.no + ' · ' + esc(x.name) + '</option>'; }).join('');
  t.value = kt || '1';
  var gs = {}; S.students.forEach(function (s) { gs[s.group] = 1; });
  var keys = Object.keys(gs).sort(function (a, b) { return a - b; });
  g.innerHTML = keys.length ? keys.map(function (k) { return '<option value="' + k + '">第 ' + k + ' 组（' + S.students.filter(function (s) { return String(s.group) === k; }).length + ' 人）</option>'; }).join('') : '<option value="0">（请先导入名单）</option>';
  g.value = (kg && keys.indexOf(kg) >= 0) ? kg : (keys[0] || '0');
}
function renderBatchScore() {
  var box = $('#bs-grid'); if (!box) return;
  renderBatchSelects();
  var no = Number($('#bs-task').value) || 1, t = TASKS[no - 1], list = batchStudents();
  if (!S.students.length) { box.innerHTML = '<div class="empty">尚未导入名单，请先到「名单与分组」导入。</div>'; $('#bs-sum').textContent = '—'; return; }
  var done = 0, sum = 0;
  box.innerHTML = '<div class="batch-grid">' + list.map(function (s, i) {
    var v = scoreOfSid(s.id, no), m = S.scores[s.id] && S.scores[s.id][taskKey(no)];
    if (v) { done++; sum += v; }
    return '<div class="batch-cell"><div class="bc-top"><span class="bc-no">' + (i + 1) + '</span><b>' + esc(s.name) + '</b>' +
      '<span class="spacer"></span><span class="bc-now ' + (v ? 'on' : '') + '">' + (v ? v + ' 分' : '未评') + '</span></div>' +
      '<div class="bc-btns">' + [5, 4, 3].map(function (x) {
        return '<button class="score-btn ' + (v === x ? 'on ' + (x === 5 ? '' : x === 4 ? 'mid' : 'low') : '') + '" data-act="bsScore" data-sid="' + s.id + '" data-no="' + no + '" data-v="' + x + '">' + x + '分</button>';
      }).join('') + '</div>' +
      '<div class="bc-count"><input type="number" min="0" class="score-input" data-bs-sid="' + s.id + '" data-bs-no="' + no + '" placeholder="实测' + esc(t.unit) + '" value="' + (m && m.count != null ? m.count : '') + '"><span>回车换算</span></div></div>';
  }).join('') + '</div>';
  $('#bs-sum').textContent = '任务' + no + ' · 第 ' + ($('#bs-group').value || 1) + ' 组 ' + list.length + ' 人 ｜ 已评 ' + done + '/' + list.length + ' ｜ 平均 ' + (done ? (sum / done).toFixed(1) : '0') + ' 分';
}
function batchRefresh() { renderBatchScore(); renderTop(); renderKpis(); }
function batchSetScore(sid, no, v) {
  if (!S.scores[sid]) S.scores[sid] = {};
  var k = taskKey(no), cur = S.scores[sid][k];
  if (cur && Number(cur.score) === v) delete S.scores[sid][k];
  else S.scores[sid][k] = Object.assign({}, cur, { score: v, ts: Date.now() });
  saveState(); batchRefresh(); toast('已记 ' + v + ' 分');
}
function batchCountGo(sid, no, n) {
  var t = TASKS[no - 1], v = scoreOf(t, n);
  if (!S.scores[sid]) S.scores[sid] = {};
  S.scores[sid][taskKey(no)] = { score: v, count: n, ts: Date.now() };
  saveState(); batchRefresh(); toast(t.name + '：' + n + ' ' + t.unit + ' → ' + v + ' 分');
  focusNextBatchInput(sid, no);
}
function focusNextBatchInput(sid, no) {
  var list = batchStudents(), idx = -1;
  for (var i = 0; i < list.length; i++) if (list[i].id === sid) { idx = i; break; }
  var next = list[idx + 1]; if (!next) return;
  var el = document.querySelector('[data-bs-sid="' + next.id + '"][data-bs-no="' + no + '"]');
  if (el) { el.focus(); el.select(); }
}
function batchGroupScore(v) {
  var no = Number($('#bs-task').value) || 1, list = batchStudents();
  if (!list.length) { toast('请先导入名单'); return; }
  list.forEach(function (s) { if (!S.scores[s.id]) S.scores[s.id] = {}; S.scores[s.id][taskKey(no)] = { score: v, ts: Date.now() }; });
  saveState(); batchRefresh(); toast('本组 ' + list.length + ' 人任务' + no + '统一记为 ' + v + ' 分');
}
function batchClear() {
  var no = Number($('#bs-task').value) || 1, list = batchStudents();
  if (!list.length) { toast('本组暂无学生'); return; }
  askConfirm('清空本组任务' + no + '的评分？', function () {
    list.forEach(function (s) { if (S.scores[s.id]) delete S.scores[s.id][taskKey(no)]; });
    saveState(); batchRefresh(); toast('已清空本组本任务评分');
  });
}

/* ===== 视频槽位：各自所练任务 + 一致性判定 ===== */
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
function renderCompare() {
  var ss = $('#cp-student'), ts = $('#cp-task');
  if (!ss || !ts) return;
  var keepS = ss.value, keepT = ts.value;
  ss.innerHTML = S.students.length ? S.students.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '（第 ' + s.group + ' 组）</option>'; }).join('') : '<option value="">（请先导入名单）</option>';
  ts.innerHTML = TASKS.map(function (t) { return '<option value="' + t.no + '">任务' + t.no + ' · ' + esc(t.name) + '</option>'; }).join('');
  ss.value = keepS || (S.students[0] ? S.students[0].id : '');
  ts.value = keepT || '1';
  var sid = ss.value, no = Number(ts.value) || 1;
  var dNo = aiTaskOf('cp', 'demo'), mNo = aiTaskOf('cp', 'mine');
  syncSlotSelects('cp');
  var s = studentById(sid);
  $('#cp-stu-name').textContent = (s ? s.name : '未选择学生') + (dNo !== mNo ? '（两边练习不同）' : '');
  videoSlot('cp-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
  videoSlot('cp-mine-slot', sid ? stuKey(sid, mNo) : 'none', s ? '该生尚未上传任务' + mNo + ' 的练习视频' : '请先导入名单并选择学生');
  $('#cp-observe').innerHTML = sid ? obsRowsHTML(sid, no, 'cp') : '<div class="empty">请先导入名单。</div>';
  bindVS(); renderAIPanel('cp');
}
function genReport() {
  readObsFromDom('cp'); renderAIPanel('cp');
  var sid = $('#cp-student').value, no = Number($('#cp-task').value) || 1;
  if (!sid) { $('#cp-report').innerHTML = '<div class="empty">请先导入名单并选择学生。</div>'; return; }
  var d = analysisData(sid, no);
  $('#cp-report').innerHTML = analysisHTML(d) +
    '<div class="row no-print"><button class="btn ghost sm" onclick="printSection(\'compare\')">🖨️ 打印本报告</button>' +
    '<button class="btn ghost sm" data-act="exportReport">⬇️ 导出报告（.doc）</button></div>';
  toast('分析报告已生成');
}
function exportReport() {
  var sid = $('#cp-student').value, no = Number($('#cp-task').value) || 1;
  if (!sid) { toast('请先选择学生'); return; }
  var s = studentById(sid), t = TASKS[no - 1], d = analysisData(sid, no);
  var body = '<h2 style="text-align:center">' + esc(LESSON.title) + '　视频对比分析报告</h2>' +
    '<p>学生：' + esc(s.name) + '　组别：第 ' + s.group + ' 组　任务：任务' + no + ' ' + esc(t.name) + '　日期：' + today() + '</p>' +
    '<h3>一、结论</h3><p>' + d.conclusion + '</p>' +
    '<h3>二、优点</h3><ul>' + d.goods.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
    '<h3>三、缺点与不足</h3><ul>' + d.bads.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
    '<h3>四、需要加强的动作练习方法</h3><ul>' + d.drills.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
    '<h3>五、作业布置</h3><ul>' + LESSON.homework.concat(d.homeworks.slice(0,2)).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
    '<p style="font-size:10pt;color:#666">说明：本报告由任务单评分与六项观察量表按固定规则生成，不是 AI 自动识别视频动作，可逐项复核。教师签名：__________</p>';
  var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:"Microsoft YaHei";font-size:11pt}li{margin:4px 0}@page{size:A4;margin:2cm}</style></head><body>' + body + '</body></html>';
  download(new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' }), '移动垫球_视频对比分析_' + esc(s.name) + '.doc');
  toast('分析报告已导出 Word');
}

/* ================= 数据看板 / 待指导 / 作业 / 思考 ================= */
function renderBoard() {
  var items = TASKS.map(function (t) {
    var sum = 0, cnt = 0;
    S.students.forEach(function (s) { var v = scoreOfSid(s.id, t.no); if (v) { sum += v; cnt++; } });
    return { n: '任务' + t.no + ' ' + t.name, v: cnt ? Number((sum / cnt).toFixed(1)) : 0, no: t.no };
  });
  $('#bd-task').innerHTML = bars(items, 5, 'y', ' 分');
  var lv = {}; LEVELS.forEach(function (l) { lv[l.name] = 0; });
  S.students.forEach(function (s) { if (calc(s.id).rated > 0) lv[calc(s.id).level.name]++; });
  $('#bd-level').innerHTML = bars(LEVELS.map(function (l) { return { n: l.name, v: lv[l.name] }; }), Math.max(1, S.students.length), 'b', ' 人');
  var cnt = {}; OBSERVE.forEach(function (o) { cnt[o.id] = 0; });
  S.students.forEach(function (s) { var m = collectObs(s.id, 0); for (var k in m) if (m[k] === 'bad' && cnt[k] != null) cnt[k]++; });
  var weak = OBSERVE.map(function (o) { return { n: o.name, v: cnt[o.id], o: o }; }).sort(function (a, b) { return b.v - a.v; });
  $('#bd-observe').innerHTML = bars(weak.filter(function (x) { return x.v > 0; }).slice(0, 6), Math.max.apply(null, weak.map(function (x) { return x.v; }).concat([1])), '', ' 人') +
    (weak[0].v ? '<div class="notice">全班最需加强：<strong>' + esc(weak[0].n) + '</strong>（' + weak[0].v + ' 人）。建议练习：' + esc(weak[0].o.drills[0]) + '</div>' : '<div class="muted">尚无观察量表数据。</div>');
  var low = items.slice().sort(function (a, b) { return a.v - b.v; })[0];
  var out = [];
  if (!S.students.length) out.push('先在「名单与分组」导入名单，完成评分后此处自动给出下节课重点。');
  else {
    out.push('得分最低的任务是<strong>任务' + low.no + '「' + esc(TASKS[low.no-1].name) + '」</strong>（人均 ' + low.v.toFixed(1) + ' 分），下节课应优先安排该任务的示范讲解与分组强化。');
    if (weak[0].v) out.push('观察量表显示全班最薄弱的是<strong>' + esc(weak[0].n) + '</strong>，对应加强练习：' + esc(weak[0].o.drills[0]) + '。');
    out.push('需重点指导 <strong>' + focusStudents().length + ' 人</strong>，建议课中安排一次集中讲解＋个别指导，并在「作业布置」中为其追加补弱提示。');
    out.push('课后反思提示：' + esc(LESSON.improve[0]));
  }
  $('#bd-advice').innerHTML = out.map(function (x) { return '<div class="hw-item"><p style="margin:0;color:var(--ink)">' + x + '</p></div>'; }).join('') +
    '<div class="muted" style="margin-top:8px;">提示由本机评分与量表按固定规则生成，不调用外部 AI 服务。</div>';
}
function renderFocus() {
  var f = focusStudents();
  $('#fc-count').textContent = f.length + ' 人';
  if (!S.students.length) $('#fc-list').innerHTML = '<div class="empty">尚未导入名单。</div>';
  else if (!f.length) $('#fc-list').innerHTML = '<div class="empty">全班均已达标且完成评价，暂无重点关注对象。</div>';
  else $('#fc-list').innerHTML = '<div class="tbl-wrap"><table><tr><th>姓名</th><th>组</th><th>合计</th><th>触发规则</th><th>薄弱观察点 / 建议练习</th></tr>' + f.map(function (s) {
    var c = calc(s.id), why = [], o = collectObs(s.id, 0), weak = [];
    if (c.total < 19) why.push('合计 <19 分');
    if (c.missing > 0) why.push(c.missing + ' 项未评');
    OBSERVE.forEach(function (x) { if (o[x.id] === 'bad') weak.push(x.name); });
    if (weak.length) why.push('量表有需加强项');
    var drill = weak.length ? observeById(OBSERVE.filter(function (x) { return o[x.id] === 'bad'; })[0].id).drills[0] : '先补齐五项任务评价与视频自查';
    return '<tr><td><b>' + esc(s.name) + '</b></td><td>第 ' + s.group + ' 组</td><td><b>' + c.total + '/25</b></td>' +
      '<td>' + why.map(function (w) { return '<span class="tag r">' + esc(w) + '</span>'; }).join(' ') + '</td>' +
      '<td class="muted">' + (weak.length ? esc(weak.join('、')) + '<br>建议：' + esc(drill) : '—') + '</td></tr>';
  }).join('') + '</table></div>';
  var fs = $('#fb-student'), keep = fs.value;
  fs.innerHTML = '<option value="">选择学生</option>' + S.students.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + '</option>'; }).join('');
  fs.value = keep;
  $('#fb-list').innerHTML = S.feedback.length ? S.feedback.slice().reverse().map(function (x) {
    var st = studentById(x.sid);
    return '<div class="hw-item"><b>' + esc(st ? st.name : '已移除学生') + '</b> <span class="muted">' + esc(x.ts) + '</span><button class="btn gray sm" style="float:right;" data-act="delFb" data-id="' + x.id + '">删除</button><p>' + esc(x.text) + '</p></div>';
  }).join('') : '<div class="empty">暂无反馈记录。</div>';
}
function addFeedback() {
  var sid = $('#fb-student').value, t = $('#fb-text').value.trim();
  if (!sid || !t) { toast('请选择学生并填写反馈'); return; }
  S.feedback.push({ id: uid(), sid: sid, text: t, ts: new Date().toLocaleString('zh-CN') });
  $('#fb-text').value = ''; saveState(); renderFocus(); toast('反馈已记录');
}
function delFb(id) { S.feedback = S.feedback.filter(function (x) { return x.id !== id; }); saveState(); renderFocus(); }
function renderHomework() {
  $('#hw-base').innerHTML = LESSON.homework.map(function (x, i) { return '<div class="hw-item"><b>作业 ' + (i+1) + '（原文）</b><p>' + esc(x) + '</p></div>'; }).join('') +
    '<label class="f" style="margin-top:10px;">教师追加的共性作业提示<textarea id="hw-extra" rows="2" placeholder="可补充本班共性要求，保存后学生端可见">' + esc(S.homeworkExtra) + '</textarea></label>' +
    '<div class="row" style="margin-top:8px;"><button class="btn sm" onclick="saveHomeworkExtra()">💾 保存追加提示</button></div>';
  var cnt = {}; OBSERVE.forEach(function (o) { cnt[o.id] = 0; });
  S.students.forEach(function (s) { var m = collectObs(s.id, 0); for (var k in m) if (m[k] === 'bad' && cnt[k] != null) cnt[k]++; });
  var weak = OBSERVE.map(function (o) { return { o: o, v: cnt[o.id] }; }).filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 3);
  $('#hw-common').innerHTML = weak.length ? weak.map(function (x) {
    return '<div class="hw-item"><b>针对「' + esc(x.o.name) + '」（' + x.v + ' 人需加强）</b><p>练习：' + esc(x.o.drills[0]) + '<br>作业提示：' + esc(x.o.homework) + '</p></div>';
  }).join('') : '<div class="empty">完成视频对照自查并填写观察量表后，此处自动生成全班共性补弱作业。</div>';
  $('#hw-personal').innerHTML = S.students.length ? '<div class="tbl-wrap"><table><tr><th>学生</th><th>合计</th><th>薄弱观察点</th><th>个性化作业提示</th></tr>' + S.students.map(function (s) {
    var o = collectObs(s.id, 0), bad = OBSERVE.filter(function (x) { return o[x.id] === 'bad'; }), c = calc(s.id);
    return '<tr><td><b>' + esc(s.name) + '</b></td><td>' + c.total + '/25</td><td>' + (bad.length ? esc(bad.map(function (x) { return x.name; }).join('、')) : '—') + '</td>' +
      '<td class="muted">' + (bad.length ? esc(bad[0].homework) + '<br>加强：' + esc(bad[0].drills[0]) : '按课时设计原文两项作业完成即可') + '</td></tr>';
  }).join('') + '</table></div>' : '<div class="empty">尚未导入名单。</div>';
}
function saveHomeworkExtra() { S.homeworkExtra = $('#hw-extra').value; saveState(); toast('追加提示已保存并同步到学生端'); }
function exportHomework() {
  var lines = ['<h2 style="text-align:center">' + esc(LESSON.title) + '　课后作业单</h2>'];
  lines.push('<h3>一、本课作业（课时设计原文）</h3><ol>' + LESSON.homework.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>');
  if (S.homeworkExtra) lines.push('<h3>二、教师追加提示</h3><p>' + nl(S.homeworkExtra) + '</p>');
  lines.push('<h3>三、按观察量表生成的补弱提示</h3><ul>' + OBSERVE.map(function (o) { return '<li>' + esc(o.name) + '：' + esc(o.homework) + '</li>'; }).join('') + '</ul>');
  lines.push('<p>班级：__________　姓名：__________　完成情况自评：__________　家长／同伴签字：__________</p>');
  var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><style>body{font-family:"Microsoft YaHei";font-size:11pt}li{margin:5px 0}@page{size:A4;margin:2cm}</style></head><body>' + lines.join('') + '</body></html>';
  download(new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' }), '移动垫球_课后作业单.doc');
  toast('作业单已导出 Word');
}
function renderThinkTeacher() {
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
  var csv = rows.map(function (r) { return r.map(function (x) { return '"' + String(x).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
  download(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }), '移动垫球_思考问题各组作答.csv');
  toast('各组作答已导出 CSV');
}

/* ================= 备份 / 演示 / 打印 ================= */
function exportState() { download(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json;charset=utf-8' }), '移动垫球_数据备份_' + today() + '.json'); toast('数据备份已导出'); }
function importState() {
  var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = function () {
    var f = inp.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () { try { var o = JSON.parse(r.result); if (!o.scores || !o.students) throw new Error('格式不符'); S = Object.assign(defaults(), o); saveState(); renderAll(); toast('数据备份已导入'); } catch (e) { toast('导入失败：' + e.message); } };
    r.readAsText(f);
  };
  inp.click();
}
function loadDemo() {
  askConfirm('载入演示班级会覆盖当前名单与评分数据，是否继续？', function () { loadDemoNow(); });
}
function loadDemoNow() {
  var names = ['陈一凡/男','林子涵/女','王一诺/男','张可欣/女','李承泽/男','周雨桐/女','吴嘉树/男','郑舒窈/女',
               '黄子墨/男','赵语彤/女','孙浩然/男','何思远/女','徐亦辰/男','朱若曦/女','高梓轩/男','郭语茉/女',
               '马思齐/男','唐悦宁/女','董泽宇/男','蒋欣妍/女','萧景行/男','袁知夏/女','曾昱辰/男','彭若楠/女',
               '邵明轩/男','沈清禾/女','许嘉言/男','韩沐阳/女','曹亦舟/男','谢婉宁/女','邹子墨/男','苏念安/女'];
  var n = Math.max(1, Number(S.size) || 32), per = Math.max(1, Number(S.perRow) || 8);
  S.students = [];
  for (var i = 0; i < n; i++) {
    var p = names[i % names.length].split('/');
    S.students.push({ id: 'demo' + i, name: p[0] + (i >= names.length ? (Math.floor(i / names.length) + 1) : ''),
      sex: p[1], group: Math.floor(i / groupSizeOf()) + 1, row: Math.floor(i / per) + 1, pos: i % per + 1 });
  }
  S.scores = {}; S.observe = {}; S.think = {}; S.selfText = {};
  var pat = [5,5,4,5,4, 5,4,5,4,5, 4,5,4,4,5, 5,4,4,5,4, 4,4,3,4,4, 4,3,4,4,3, 3,4,4,3,3, 4,3,3,4,3, 5,5,5,4,5, 5,4,5,5,4, 4,5,4,5,4, 5,4,4,4,5, 4,4,3,4,4, 3,3,3,4,3, 4,3,4,3,3, 3,3,4,3,3, 5,4,4,5,4, 4,4,4,4,5, 5,5,4,5,5, 4,4,5,4,4, 4,3,4,4,3, 3,3,3,3,3, 4,3,3,3,4, 3,3,3,3,3, 4,4,3,4,4, 3,3,4,3,3, 4,3,3,4,3, 3,3,3,3,3];
  var obsPat = ['good','good','mid','good','bad','mid'];
  S.students.forEach(function (s, i) {
    var m = {};
    for (var n = 1; n <= 5; n++) m[taskKey(n)] = { score: pat[(i * 5 + n - 1) % pat.length], count: 10 + ((i * 7 + n * 3) % 20), ts: Date.now() };
    S.scores[s.id] = m;
    for (var t = 1; t <= 3; t++) {
      var om = {};
      OBSERVE.forEach(function (o, j) { om[o.id] = obsPat[(i + j + t) % obsPat.length]; });
      S.observe[obsKey(s.id, t)] = om;
    }
    S.think[s.id] = { 1: '先看球的落点，屈膝降重心，先迈步再出手。', 2: '用并步滑步到位，击球点保持在腹前，手臂伸直、手腕下压。', 3: '球过网就启动，主动呼喊、绕开队友、垫完回位。' };
  });
  S.selfText[obsKey(S.students[0].id, 1)] = { good: '低重心保持得比较好，起动及时。', bad: '出球方向偏，垫准呼啦圈进圈少。', ts: today() };
  recalcGroups(); recalcRows(); saveState(); renderAll(); toast('演示班级已载入（' + S.students.length + ' 人 · ' + groupText() + ' · ' + shapeText() + ' · 虚构姓名）');
}
/* ===== 知识结构图：内置结构图 / 导入图片 / 图片链接 ===== */
function kbBuiltinHTML() {
  var leaf = function (t, d) { return '<div class="kb-leaf"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></div>'; };
  var col = function (cls, title, arr) {
    return '<div class="kb-branch ' + cls + '"><div class="kb-bhead">' + esc(title) + '</div>' +
      '<div class="kb-leaves">' + arr.map(function (x) { return leaf(x[0], x[1]); }).join('') + '</div></div>';
  };
  return '<div class="kb-tree">' +
    '<div class="kb-root">排球 · 移动＋垫球<small>关键问题：重心低 · 移动快 · 垫得准｜单元课次 ' + esc(LESSON.unit) + '</small></div>' +
    '<div class="kb-stem"></div><div class="kb-bar"></div>' +
    '<div class="kb-branches">' +
      col('kb-b1', '① 技术要点', [
        ['准备姿势', '屈膝降重心、上体前倾，随时能起动'],
        ['移动步法', '并步 / 滑步 / 交叉步，先到位再出手'],
        ['击球点与臂形', '腹前击球、手臂夹紧伸直、手腕下压'],
        ['随前与回位', '垫完即回位，主动呼喊、绕开队友']
      ]) +
      col('kb-b2', '② 学练进阶', [
        ['任务一 一抛一垫', '单一练习：建立稳定击球点'],
        ['任务二 垫球呼啦圈', '单一练习：垫准、控制出球方向'],
        ['任务三 移动对垫', '组合练习：移动到位＋连续垫球'],
        ['任务四 / 任务五', '圆圈垫球与隔网接力：岗位、配合、运用']
      ]) +
      col('kb-b3', '③ 评价保障', [
        ['5 / 4 / 3 分档位', '按成功、进圈、连续、接龙次数换算'],
        ['六项观察量表', '重心、移动、击球点、臂形、呼应、回位'],
        ['三问驱动', '重心低了没？移动到位没？垫进圈没？'],
        ['岗位与安全', '裁判 / 计数员互评，场地间距与来球提醒']
      ]) +
    '</div>' +
    '<div class="kb-flow"><b>单一练习</b><i>→</i><b>组合练习</b><i>→</i><b>比赛运用</b>' +
      '<i>｜</i><b>一抛一垫</b><i>→</i><b>垫球呼啦圈</b><i>→</i><b>移动对垫</b><i>→</i><b>圆圈垫球</b><i>→</i><b>隔网接力</b></div>' +
    '<div class="kb-foot">结构依据：本课课时教学设计「四化课堂转型」——内容结构化 / 学法问题化 / 组织小组化 / 评价精准化。' +
      '如学校另有自备的知识结构图，点上方「🖼️ 导入图片」即可替换，替换后随云端同步到各设备。</div>' +
  '</div>';
}
function renderKnowledge() {
  var box = $('#kb-view'); if (!box || (ROLE && ROLE !== 'teacher')) return;
  var mode = $('#kb-mode');
  if (S.kbImage) {
    if (mode) mode.textContent = '已导入图片';
    box.innerHTML = '<img class="kb-img" src="' + esc(S.kbImage) + '" alt="教师导入的知识结构图">';
  } else {
    if (mode) mode.textContent = '内置结构图';
    box.innerHTML = kbBuiltinHTML();
  }
}
function kbCompress(img, max, q) {
  var w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
  var c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * sc)); c.height = Math.max(1, Math.round(h * sc));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
function kbPickImage() {
  var inp = document.createElement('input');
  inp.type = 'file'; inp.accept = 'image/png,image/jpeg,image/webp,image/gif,image/bmp';
  inp.onchange = function () {
    var f = inp.files && inp.files[0]; if (!f) return;
    if (!/^image\//.test(f.type)) { toast('请选择图片文件'); return; }
    var fr = new FileReader();
    fr.onerror = function () { toast('图片读取失败，请换一张'); };
    fr.onload = function () {
      var img = new Image();
      img.onerror = function () { toast('图片解析失败，请换一张'); };
      img.onload = function () {
        var url;
        try { url = kbCompress(img, 1600, 0.8); } catch (e) { toast('图片处理失败：' + e.message); return; }
        if (url.length > 1200000) { try { url = kbCompress(img, 1100, 0.65); } catch (e2) {} }
        if (url.length > 2400000) { toast('图片过大，请先压缩或改用图片链接'); return; }
        S.kbImage = url; saveState(); renderKnowledge();
        toast('知识结构图已导入（约 ' + Math.round(url.length / 1024) + ' KB，已同步到云端）');
      };
      img.src = fr.result;
    };
    fr.readAsDataURL(f);
  };
  inp.click();
}
function kbUseUrl() {
  var el = $('#kb-url'), u = (el && el.value || '').trim();
  if (!/^https?:\/\//i.test(u) && !/^data:image\//i.test(u)) { toast('请填写 http/https 开头的图片网址'); return; }
  S.kbImage = u; saveState(); renderKnowledge(); toast('已改用图片链接，同步到云端');
}
function kbUseBuiltin() { S.kbImage = ''; saveState(); renderKnowledge(); toast('已恢复内置知识结构图'); }
function printSection(id) {
  var active = document.querySelector('section.sec.active');
  $$('section.sec').forEach(function (e) { e.classList.remove('active'); });
  var t = document.getElementById(id.indexOf('sec-') === 0 ? id : 'sec-' + id); if (!t) return;
  t.classList.add('printing'); window.print();
  setTimeout(function () { t.classList.remove('printing'); if (active) active.classList.add('active'); }, 300);
}

/* ================= 事件委托 ================= */
document.addEventListener('click', function (e) {
  if (e.target.closest && !e.target.closest('.qp-combo')) {
    var qc = document.querySelector('.qp-combo.open'); if (qc) qc.classList.remove('open');
  }
  var el = e.target.closest ? e.target.closest('[data-act]') : null; if (!el) return;
  var a = el.dataset.act, sid = el.dataset.sid, no = Number(el.dataset.no) || 0, v = el.dataset.v;
  if (a === 'go') go(el.dataset.sec);
  else if (a === 'roView') { S.rosterView = el.dataset.v; saveState(); renderRoster(); }
  else if (a === 'closeModal') closeModal();
  else if (a === 'confirmYes') { var cfn = window.__confirmYes; window.__confirmYes = null; closeModal(); if (cfn) cfn(); }
  else if (a === 'delStu') { var did = el.dataset.id; askConfirm('移除该学生？', function () { S.students = S.students.filter(function (x) { return x.id !== did; }); recalcRows(); saveState(); renderAll(); }); }
  else if (a === 'score') setScore(sid, no, Number(v));
  else if (a === 'countGo') {
    var sel = document.querySelector('[data-act="countTask"][data-sid="' + sid + '"]');
    var inp = document.querySelector('[data-cnt-sid="' + sid + '"]');
    var n = sel && sel.value ? Number(sel.value) : 0, cnt = inp ? Number(inp.value) : NaN;
    if (!n || isNaN(cnt)) { toast('请先选择任务并填写实测次数'); return; }
    setScoreByCount(sid, n, cnt);
  }
  else if (a === 'groupScore') fillGroupScore(no, Number(v));
  else if (a === 'upload') uploadVideo(el.dataset.key, '对照素材', el.dataset.capture === '1' ? 'camera' : (el.dataset.capture === 'photo' ? 'photo' : 'picker'));
  else if (a === 'slotUpload') uploadVideo(el.dataset.key, '对照素材', 'picker');
  else if (a === 'slotCapture') uploadVideo(el.dataset.key, '对照素材', 'camera');
  else if (a === 'mpPhoto') { closeModal(); uploadVideo(el.dataset.key, '对照素材', 'photo'); }
  else if (a === 'mpCamera') { closeModal(); uploadVideo(el.dataset.key, '对照素材', 'camera'); }
  else if (a === 'mpLocal') { closeModal(); uploadVideo(el.dataset.key, '对照素材', 'local'); }
  else if (a === 'mpRecord') { closeModal(); openRecorder(el.dataset.key, '对照素材'); }
  else if (a === 'slotDel') { var skey = el.dataset.key; askConfirm('删除该视频？', function () { delVideo(skey); toast('已删除'); renderAll(); }); }
  else if (a === 'qpToggle') { if (typeof qpToggle === 'function') qpToggle(); }
  else if (a === 'qpPick') { setCurrentStudentId(el.dataset.id); renderAll(); toast('已选择：' + ((studentById(el.dataset.id) || {}).name || '')); }
  else if (a === 'thinkToggle') { if (typeof thinkToggle === 'function') thinkToggle(); }
  else if (a === 'play') playVideo(el.dataset.key, el.dataset.label);
  else if (a === 'delvid') { var dkey = el.dataset.key; askConfirm('删除该视频？', function () { delVideo(dkey); toast('已删除'); renderAll(); }); }
  else if (a === 'soloA') vsAction('soloA');
  else if (a === 'soloB') vsAction('soloB');
  else if (a === 'aiRun') renderAIPanel(el.dataset.prefix);
  else if (a === 'bsScore') batchSetScore(sid, no, Number(v));
  else if (a === 'bsGroup') batchGroupScore(Number(v));
  else if (a === 'bsClear') batchClear();
  else if (a === 'vsPlay') vsAction('play');
  else if (a === 'vsPause') vsAction('pause');
  else if (a === 'vsReset') vsAction('reset');
  else if (a === 'vsBack') vsAction('back');
  else if (a === 'vsFwd') vsAction('fwd');
  else if (a === 'obs') {
    var prefix = el.dataset.prefix;
    var tSid = prefix === 'ss' ? currentStudentId() : $('#cp-student').value;
    var tNo = Number(prefix === 'ss' ? $('#ss-task').value : $('#cp-task').value) || 1;
    if (!tSid) { toast('请先选择姓名'); return; }
    setObs(tSid, tNo, el.dataset.oid, v, prefix);
  }
  else if (a === 'exportReport') exportReport();
  else if (a === 'delFb') delFb(el.dataset.id);
  else if (a === 'sScore') { if (typeof setStudentScore === 'function') setStudentScore(no, Number(v)); }
  else if (a === 'sUpload') { if (typeof uploadStudentVideo === 'function') uploadStudentVideo(no, el.dataset.mode || 'picker'); }
  else if (a === 'sUploadCam') { if (typeof uploadStudentVideo === 'function') uploadStudentVideo(no, 'camera'); }
  else if (a === 'sUploadPhoto') { if (typeof uploadStudentVideo === 'function') uploadStudentVideo(no, 'photo'); }
  else if (a === 'sPlay') { if (typeof playStudentVideo === 'function') playStudentVideo(no, el.dataset.label); }
  else if (a === 'sDelVid') { if (typeof delStudentVideo === 'function') delStudentVideo(no); }
  else if (a === 'pickStu') { setCurrentStudentId(sid); renderAll(); toast('已选择：' + (studentById(sid) || {}).name); }
  else if (a === 'goPick') go('s-today');
  else if (a === 'sSelfSave') { if (typeof saveSelfCheck === 'function') saveSelfCheck(); }
});

function boot() {
  S = loadState(); recalcGroups(); if (typeof migrateThinkGroups === 'function') migrateThinkGroups(); renderNav();
  window.addEventListener('hashchange', applyRole);
  window.addEventListener('storage', function (e) { if (e.key === KEY) { S = loadState(); if (ROLE) renderAll(); } });
  try { CHANNEL = new BroadcastChannel('vbd_sync'); CHANNEL.onmessage = function (e) {
    var d = e && e.data;
    if (d && typeof d === 'object' && d.t === 'video') { if (typeof videoSyncRefresh === 'function') videoSyncRefresh(); return; }
    S = loadState(); if (ROLE) renderAll();
  }; } catch (e) {}
  var h = location.hash.replace('#', '');
  if (h !== 'teacher' && h !== 'student') {
    var saved = sessionStorage.getItem('vbd_role');
    if (saved && !location.hash) { location.hash = '#' + saved; return; }
  }
  applyRole();
}

/* ===== 批量评分：次数输入后回车 / Tab 自动换算并跳到下一位 ===== */
document.addEventListener('keydown', function (e) {
  var el = e.target;
  if (!el || !el.dataset || !el.dataset.bsSid) return;
  if (e.key !== 'Enter' && e.key !== 'Tab') return;
  if (el.value === '') return;
  var n = Number(el.value);
  if (isNaN(n)) { toast('请填写数字次数'); return; }
  e.preventDefault();
  batchCountGo(el.dataset.bsSid, Number(el.dataset.bsNo), n);
});
