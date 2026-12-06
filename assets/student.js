/* 排球·移动＋垫球 学练平台 —— 学生端 */
function renderStudentAll() {
  if (ROLE !== 'student') return;
  renderQuickScore();
  renderToday(); renderUpload(); renderSelfCompare(); renderReport(); renderStudentHomework();
}
function noPickHTML() {
  var cur = currentStudentId();
  return '<div class="card"><div class="empty">👤 选好自己的名字，才能看「我的成绩与分析」「我的作业」和上传视频；<b>记分不依赖这一步</b>，直接到下方各任务卡里的「按号快速记分」表格选号填次数即可。<br><br>' +
    (S.students.length ? '<div class="stu-pick" style="justify-content:center;">' + S.students.map(function (s) {
      return '<button class="' + (s.id === cur ? 'on' : '') + '" data-act="pickStu" data-sid="' + s.id + '">' + esc(s.name) + '</button>';
    }).join('') + '</div>' : '教师端尚未导入名单，请先在教师端「名单与分组」导入。') + '</div></div>';
}
function studentStar(no, cur) {
  return [5,4,3].map(function (v) {
    return '<button class="score-btn ' + (cur === v ? 'on ' + (v === 5 ? '' : v === 4 ? 'mid' : 'low') : '') + '" data-act="sScore" data-no="' + no + '" data-v="' + v + '">' + v + '分</button>';
  }).join('');
}
function renderToday() {
  var sid = currentStudentId(), s = studentById(sid);
  $('#s-nopick').innerHTML = s ? '' : noPickHTML();
  $('#s-today-body').classList.remove('hide');
  var c = calc(sid);
  $('#s-today-sub').textContent = gradeLabel() + ' · ' + S.className + ' ｜ 关键问题：' + LESSON.keyQuestion;
  $('#s-hello').textContent = s ? '你好，' + s.name + '（第 ' + s.group + ' 组 · 组员 ' + noInGroup(s) + ' 号）' : '尚未选择身份 · 下方任务卡可直接按号互评记分';
  $('#s-level').textContent = s ? c.total + ' / 25 分 · ' + c.level.name : '—';
  $('#s-progress').style.width = Math.round(c.rated / 5 * 100) + '%';
  $('#s-progress-text').textContent = s ? ('已完成 ' + c.rated + ' / 5 项任务评价' + (c.rated === 5 ? '　✅ 全部完成，去「我的成绩与分析」查看优点、缺点与加强练习' : '　按任务单档位 5／4／3 分')) : '选好身份后这里显示个人进度；不影响下方按号记分';
  $('#s-tasks').innerHTML = TASKS.map(function (t) {
    var v = scoreOfSid(sid, t.no);
    return '<div class="score-card" style="margin-bottom:14px;">' +
      '<div class="sh"><b>任务' + t.no + '：' + esc(t.name) + '</b><span class="tag ' + (t.stage === '比赛运用' ? 'y' : '') + '">' + esc(t.stage) + '</span><span class="spacer"></span>' + (v ? '<span class="chip">✓ 我已记 ' + v + ' 分</span>' : '<span class="chip gray">我未评</span>') + '</div>' +
      '<div class="method"><b>练习方法：</b>' + esc(t.method) + '</div>' +
      '<div><b style="font-size:12.5px">学练标准</b><ol>' + t.standards.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>' +
      '<div class="metric"><b>考核记分：</b>' + esc(t.scoring) + '</div>' +
      '<div class="muted">🛡 ' + esc(t.safety) + '</div>' +
      '<div class="divider"></div>' +
      '<div class="tq-box" id="tq-' + t.no + '">' + tqHTML(t) + '</div>' +
      (t.no === 1 ? thinkInlineHTML() : '') +
      '<div class="row no-print" style="margin-top:8px;"><button class="btn ghost sm" data-act="play" data-key="' + demoKey(t.no) + '" data-label="任务' + t.no + ' ' + esc(t.name) + '（标准示范）">🎬 看标准示范</button>' +
        (v ? '<span class="chip">我的成绩：' + v + ' 分</span>' : '') + '</div>' +
      '</div>';
  }).join('');
}
function setStudentScore(no, v) {
  var sid = currentStudentId();
  if (!sid) { toast('请先选择姓名'); return; }
  setScore(sid, no, v);
}
function sCountGo(no) {
  var sid = currentStudentId(), el = document.querySelector('[data-scnt-no="' + no + '"]');
  if (!sid) { toast('请先选择姓名'); return; }
  var n = el ? Number(el.value) : NaN;
  if (isNaN(n) || el.value === '') { toast('请填写实测次数'); return; }
  setScoreByCount(sid, no, n);
}

/* ===== 思考问题：按组共同作答，入口放在任务一卡片内 ===== */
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


/* ===== 快速进入：按名单选名字 / 按组选组员号 + 输入个数自动出分 ===== */
function rangeN(n) { var a = []; for (var i = 1; i <= n; i++) a.push(i); return a; }
function noInGroup(s) {
  var n = 0;
  for (var i = 0; i < S.students.length; i++) {
    if (S.students[i].group === s.group) { n++; if (S.students[i].id === s.id) return n; }
  }
  return 0;
}
function groupKeys() {
  var gs = {}; S.students.forEach(function (x) { gs[x.group] = 1; });
  return Object.keys(gs).sort(function (a, b) { return a - b; });
}
/* ===== 我的身份：姓名可筛选全员下拉，与「组 / 组员号」三方联动 ===== */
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
function qpPickByName() {
  var v = ($('#qp-name') && $('#qp-name').value || '').trim(); if (!v) return;
  var hit = null, dup = 0;
  S.students.forEach(function (x) { if (x.name === v) { if (!hit) hit = x; dup++; } });
  if (!hit) { toast('名单里没有「' + v + '」，请检查名字或用组 / 号选择'); return; }
  if (dup > 1) { toast('名单中有重名，请用「或按组选 + 组员几号」定位'); return; }
  setCurrentStudentId(hit.id); renderAll();
  toast('已选择：' + hit.name + '（第 ' + hit.group + ' 组 · 组员 ' + noInGroup(hit) + ' 号）');
}
function qpPickByNo() {
  var g = Number($('#qp-group') && $('#qp-group').value) || 1;
  var n = Number($('#qp-no') && $('#qp-no').value) || 1;
  var list = S.students.filter(function (x) { return x.group === g; }), s = list[n - 1];
  if (!s) { toast('第 ' + g + ' 组 ' + n + ' 号位暂无名单'); return; }
  setCurrentStudentId(s.id); renderAll();
  toast('已选择：' + s.name + '（第 ' + g + ' 组 · 组员 ' + n + ' 号）');
}
function qpReset() { setCurrentStudentId(''); renderAll(); toast('已清除当前身份，可重新选择'); }
/* 快速记分已下沉到各任务卡内的「按号快速记分」表格 */

/* ===== 任务卡内：按号快速记分（按本组人数生成表格 + 选号提交） ===== */
function tqGroupList() {
  var gs = {}; S.students.forEach(function (x) { gs[x.group] = 1; });
  return Object.keys(gs).sort(function (a, b) { return a - b; });
}
function tqMembers(g) {
  return S.students.filter(function (x) { return String(x.group) === String(g); });
}
function tqDefaultGroup() {
  var s = studentById(currentStudentId());
  return s ? s.group : (tqGroupList()[0] || 1);
}
function tqHTML(t, g) {
  var groups = tqGroupList();
  if (g == null) g = tqDefaultGroup();
  if (!groups.length) return '<div class="empty">教师端尚未导入名单。导入后这里按「本组 1—N 号」列出组内同学，填实测次数即自动出分。</div>';
  var list = tqMembers(g);
  var head = '<tr><th>号 / 姓名</th>' + list.map(function (x, i) {
    return '<th>' + (i + 1) + ' 号<br><span class="tq-name">' + esc(x.name) + '</span></th>';
  }).join('') + '</tr>';
  var cntRow = '<tr><th>实测次数</th>' + list.map(function (x, i) {
    var m = S.scores[x.id] && S.scores[x.id][taskKey(t.no)];
    return '<td><input type="number" min="0" class="tq-input" data-tq-no="' + t.no + '" data-tq-m="' + (i + 1) + '" value="' + (m && m.count != null ? m.count : '') + '" placeholder="次数" oninput="tqInput(this)" onkeydown="tqKey(event,this)"></td>';
  }).join('') + '</tr>';
  var scoreRow = '<tr><th>得分</th>' + list.map(function (x, i) {
    var v = scoreOfSid(x.id, t.no);
    return '<td><span class="tq-score' + (v ? ' s' + v : '') + '" id="tq-sc-' + t.no + '-' + (i + 1) + '">' + (v ? v + '分' : '—') + '</span></td>';
  }).join('') + '</tr>';
  return '<div class="tq-title"><b>⚡ 按号快速记分</b><span class="tag b">第 ' + g + ' 组 · ' + list.length + ' 人 · 名单来自教师端</span></div>' +
    '<div class="row tq-tools">' +
      '<label class="f">分组<select id="tq-group-' + t.no + '" onchange="tqGroupChange(' + t.no + ')">' +
        groups.map(function (k) { return '<option value="' + k + '"' + (String(k) === String(g) ? ' selected' : '') + '>第 ' + k + ' 组</option>'; }).join('') + '</select></label>' +
      '<label class="f">选号 / 姓名<select id="tq-pick-' + t.no + '" onchange="tqPickChange(' + t.no + ')">' +
        list.map(function (x, i) { return '<option value="' + x.id + '">' + (i + 1) + ' 号 · ' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="f">实测次数<input type="number" min="0" id="tq-count-' + t.no + '" placeholder="如：12" onkeydown="tqSubmitKey(event,' + t.no + ')"></label>' +
      '<button class="btn sm" onclick="tqSubmit(' + t.no + ')">✔ 提交</button>' +
      '<span class="spacer"></span><span class="muted" id="tq-msg-' + t.no + '">换一个号再填次数再提交，可连续录入</span>' +
    '</div>' +
    '<div class="tq-wrap"><table class="tq-table"><thead>' + head + '</thead><tbody>' + cntRow + scoreRow + '</tbody></table></div>' +
    '<div class="muted">记分口径：' + esc(t.scoring) + ' ｜ 表格里填次数即自动换算保存；也可上方选号后点「提交」，提交后自动切到下一号。</div>';
}
function tqSave(sid, no, cnt, m) {
  var v = scoreOf(TASKS[no - 1], cnt);
  if (!S.scores[sid]) S.scores[sid] = {};
  S.scores[sid][taskKey(no)] = { score: v, count: cnt, ts: Date.now() };
  saveState();
  var cell = document.getElementById('tq-sc-' + no + '-' + m);
  if (cell) { cell.textContent = v + '分'; cell.className = 'tq-score s' + v; }
  renderTop(); renderKpis();
  return v;
}
function tqInput(el) {
  var no = Number(el.dataset.tqNo), m = Number(el.dataset.tqM);
  var gEl = document.getElementById('tq-group-' + no), g = gEl ? Number(gEl.value) : tqDefaultGroup();
  var list = tqMembers(g), x = list[m - 1], msg = document.getElementById('tq-msg-' + no);
  if (!x) return;
  if (el.value === '' || isNaN(Number(el.value))) { if (msg) msg.textContent = '请填写 0 以上的次数'; return; }
  var cnt = Math.max(0, Number(el.value)), v = tqSave(x.id, no, cnt, m);
  if (msg) msg.textContent = m + ' 号 ' + x.name + '：' + cnt + ' ' + TASKS[no - 1].unit + ' → ' + v + ' 分，已保存';
}
function tqKey(e, el) {
  if (e.key !== 'Enter') return;
  e.preventDefault();
  var no = Number(el.dataset.tqNo), m = Number(el.dataset.tqM) + 1;
  var next = document.querySelector('[data-tq-no="' + no + '"][data-tq-m="' + m + '"]');
  if (next) { next.focus(); next.select(); }
}
function tqSubmitKey(e, no) { if (e.key === 'Enter') { e.preventDefault(); tqSubmit(no); } }
function tqPickChange(no) { var el = document.getElementById('tq-count-' + no); if (el) el.focus(); }
function tqGroupChange(no) {
  var gEl = document.getElementById('tq-group-' + no), box = document.getElementById('tq-' + no);
  if (box) box.innerHTML = tqHTML(TASKS[no - 1], gEl ? Number(gEl.value) : tqDefaultGroup());
}
function tqSubmit(no) {
  var gEl = document.getElementById('tq-group-' + no), sel = document.getElementById('tq-pick-' + no), cntEl = document.getElementById('tq-count-' + no);
  if (!sel || !cntEl) return;
  if (!sel.value || cntEl.value === '' || isNaN(Number(cntEl.value))) { toast('请先选号并填写实测次数'); return; }
  var g = gEl ? Number(gEl.value) : tqDefaultGroup(), list = tqMembers(g), idx = -1;
  for (var i = 0; i < list.length; i++) if (list[i].id === sel.value) { idx = i; break; }
  if (idx < 0) { toast('该号位暂无名单'); return; }
  var cnt = Math.max(0, Number(cntEl.value)), v = tqSave(list[idx].id, no, cnt, idx + 1);
  var rowInp = document.querySelector('[data-tq-no="' + no + '"][data-tq-m="' + (idx + 1) + '"]');
  if (rowInp) rowInp.value = cnt;
  var msg = document.getElementById('tq-msg-' + no);
  if (msg) msg.textContent = (idx + 1) + ' 号 ' + list[idx].name + '：' + cnt + ' ' + TASKS[no - 1].unit + ' → ' + v + ' 分，已保存；已自动切到下一号';
  cntEl.value = '';
  if (sel.selectedIndex < sel.options.length - 1) sel.selectedIndex++;
  cntEl.focus();
  toast('已记 ' + v + ' 分');
}

/* ===== 上传我的练习视频 ===== */
function renderUpload() {
  var sid = currentStudentId(), s = studentById(sid);
  if (!s) { $('#s-upload').innerHTML = noPickHTML(); return; }
  $('#s-upload').innerHTML = '<p class="muted"><b>📱 手机 / 📲 Pad / 💻 电脑都可以</b>：点「➕ 添加素材」选择 <b>📷 现场拍照、🎥 现场录像、🖥️ 网页内录制（用本机摄像头直接录）、📁 本地文件</b>；<b>视频和照片都能用于对照</b>。建议 30 秒左右、视频 ≤ 100 MB、图片 ≤ 20 MB。上传后可在「视频对照自查」与教师端「视频对比分析」单独 / 同步播放，AI 会给出结论与建议。<br><b>☁ 同步口径：</b>上传记录、评分、自评与观察量表会立刻同步给教师端；视频文件点右上角「班级登录」后存<b>云端</b>，教师端、Pad、手机打开同一正式网址并登录同一班级账号都能看到；未登录时文件只存本机，换设备看不到（但「谁传了什么」的记录仍会同步）。<br><b>⚠ 网页内录制需 https 正式网址或 127.0.0.1</b>；用局域网 http 地址时请改用现场拍摄或本地文件。</p>' +
    '<div class="tbl-wrap" style="margin-top:12px;"><table><tr><th>任务</th><th>建议拍摄内容</th><th>状态</th><th>操作</th></tr>' +
    TASKS.map(function (t) {
      return '<tr><td><b>任务' + t.no + ' ' + esc(t.name) + '</b></td><td class="muted">' + esc(t.demoHint) + '</td>' +
        '<td class="vstatus" data-key="' + stuKey(sid, t.no) + '"><span class="tag gray">未上传</span></td>' +
        '<td style="white-space:nowrap;"><button class="btn sm" data-act="sUpload" data-no="' + t.no + '">➕ 添加素材</button> ' +
        '<button class="btn ghost sm" data-act="sUploadCam" data-no="' + t.no + '">🎥 录像</button> ' +
        '<button class="btn ghost sm" data-act="sUploadPhoto" data-no="' + t.no + '">📷 拍照</button> ' +
        '<button class="btn ghost sm" data-act="sPlay" data-no="' + t.no + '" data-label="' + esc(s.name) + ' · 任务' + t.no + ' ' + esc(t.name) + '">▶ 查看</button> ' +
        '<button class="btn gray sm" data-act="sDelVid" data-no="' + t.no + '">🗑</button></td></tr>';
    }).join('') + '</table></div>';
  markVideos();
}
function uploadStudentVideo(no, mode) {
  var sid = currentStudentId(); if (!sid) { toast('请先选择姓名'); return; }
  uploadVideo(stuKey(sid, no), '任务' + no + ' 我的练习', mode || 'picker');
}
function playStudentVideo(no, label) {
  var sid = currentStudentId(); if (!sid) { toast('请先选择姓名'); return; }
  playVideo(stuKey(sid, no), label);
}
function delStudentVideo(no) {
  var sid = currentStudentId(); if (!sid) return;
  askConfirm('删除任务' + no + '的练习视频？', function () {
    delVideo(stuKey(sid, no)); toast('已删除'); renderAll();
  });
}

/* ===== 视频对照自查 ===== */
function renderSelfCompare() {
  var sel = $('#ss-task'); if (!sel) return;
  var keep = sel.value;
  sel.innerHTML = TASKS.map(function (t) { return '<option value="' + t.no + '">任务' + t.no + ' · ' + esc(t.name) + '</option>'; }).join('');
  sel.value = keep || '1';
  var sid = currentStudentId(), s = studentById(sid), no = Number(sel.value) || 1;
  var dNo = aiTaskOf('ss', 'demo'), mNo = aiTaskOf('ss', 'mine');
  syncSlotSelects('ss');
  if (!s) {
    $('#ss-observe').innerHTML = noPickHTML();
    videoSlot('ss-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
    videoSlot('ss-mine-slot', '', '请先在「今日任务」选择自己的姓名，再点视频框上传练习');
    bindVS(); renderAIPanel('ss');
    return;
  }
  videoSlot('ss-demo-slot', demoKey(dNo), '教师尚未上传任务' + dNo + ' 的标准示范视频');
  videoSlot('ss-mine-slot', stuKey(sid, mNo), '你尚未上传任务' + mNo + ' 的练习视频，点此框上传');
  $('#ss-observe').innerHTML = obsRowsHTML(sid, no, 'ss');
  var st = S.selfText[obsKey(sid, no)] || {};
  setVal('ss-good', st.good || ''); setVal('ss-bad', st.bad || '');
  if (st.good || st.bad) {
    var d = analysisData(sid, no);
    $('#ss-result').innerHTML = '<div class="report-box conclusion"><h4>📌 自查结论</h4><p>' + d.conclusion + '</p></div>' +
      '<div class="muted">✅ 我写的一条优点：' + esc(st.good || '—') + '<br>🔧 我写的一条不足：' + esc(st.bad || '—') + '</div>';
  } else $('#ss-result').innerHTML = '';
  bindVS(); renderAIPanel('ss');
}
function readSelfObs() { readObsFromDom('ss'); }
function autoFillSelf() {
  var sid = currentStudentId(); if (!sid) { toast('请先选择姓名'); return; }
  var no = Number($('#ss-task').value) || 1;
  readSelfObs();
  var m = S.observe[obsKey(sid, no)] || {}, good = null, bad = null;
  OBSERVE.forEach(function (o) { if (m[o.id] === 'good' && !good) good = o; if (m[o.id] === 'bad' && !bad) bad = o; });
  var g = good ? good.good : '我能按任务单要求完成练习，' + (TASKS[no-1].standards[0]) + '。';
  var b = bad ? bad.bad : '暂未发现明显短板，可继续提高连续垫球次数与落点稳定性。';
  $('#ss-good').value = g; $('#ss-bad').value = b;
  toast('已按量表填入参考表述，可自行修改');
}
function saveSelfCheck() {
  var sid = currentStudentId(); if (!sid) { toast('请先选择姓名'); return; }
  var no = Number($('#ss-task').value) || 1;
  readSelfObs();
  S.selfText[obsKey(sid, no)] = { good: $('#ss-good').value.trim(), bad: $('#ss-bad').value.trim(), ts: today() };
  saveState();
  var d = analysisData(sid, no), st = S.selfText[obsKey(sid, no)];
  $('#ss-result').innerHTML = '<div class="rule-note">由任务得分与六项观察量表按固定规则生成，不自动识别视频动作。</div>' +
    '<div class="report-box conclusion"><h4>📌 自查结论</h4><p>' + d.conclusion + '</p></div>' +
    '<div class="report-box act"><h4>🏋️ 建议加强的练习</h4><ul>' + d.drills.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
    '<div class="muted">✅ 我写的一条优点：' + esc(st.good || '—') + '<br>🔧 我写的一条不足：' + esc(st.bad || '—') + '</div>';
  toast('自查记录已保存，教师端可查看');
  renderAIPanel('ss'); renderStudentHomework(); renderReport();
}

/* ===== 我的成绩与分析 ===== */
function renderReport() {
  var sid = currentStudentId(), s = studentById(sid);
  if (!s) { $('#s-report').innerHTML = noPickHTML(); return; }
  var c = calc(sid), d = analysisData(sid, 0);
  var h = '<div class="card"><div class="row"><h3 style="margin:0">🏅 我的等级：' + esc(c.level.name) + '</h3><span class="chip y">' + c.total + ' / 25 分</span><span class="spacer"></span><span class="muted">' + esc(c.level.desc) + '</span></div>' +
    '<div class="progress"><div style="width:' + Math.round(c.total / 25 * 100) + '%"></div></div>' +
    '<div class="muted">五个任务每档分数按任务单原文：' + esc(LESSON.keyQuestion) + '。' + (c.missing ? '你还有 ' + c.missing + ' 项任务未评。' : '') + '</div></div>';
  h += '<div class="card"><h3>📋 五个任务得分</h3><div class="tbl-wrap"><table><tr><th>任务</th><th>名称</th><th>环节</th><th>得分</th><th>考核记分</th></tr>' +
    TASKS.map(function (t) {
      var v = scoreOfSid(sid, t.no);
      return '<tr><td>任务' + t.no + '</td><td><b>' + esc(t.name) + '</b></td><td>' + esc(t.stage) + '</td><td class="star-cell"><b>' + (v || '—') + (v ? ' 分' : '') + '</b></td><td class="muted">' + esc(t.scoring) + '</td></tr>';
    }).join('') + '</table></div></div>';
  var fb = S.feedback.filter(function (x) { return x.sid === sid; });
  if (fb.length) h += '<div class="card"><h3>💬 老师给我的反馈</h3>' + fb.slice().reverse().map(function (x) { return '<div class="hw-item"><p style="margin:0">' + esc(x.text) + '</p><span class="muted">' + esc(x.ts) + '</span></div>'; }).join('') + '</div>';
  h += '<div class="card"><h3>📄 综合分析 <span class="tag b">结论 · 优点 · 缺点 · 加强练习 · 作业</span></h3>' + analysisHTML(d) +
    '<div class="row no-print"><button class="btn ghost sm" onclick="printSection(\'s-report\')">🖨️ 打印我的分析</button></div></div>';
  $('#s-report').innerHTML = h;
}

/* ===== 我的作业 ===== */
function renderStudentHomework() {
  var sid = currentStudentId(), s = studentById(sid);
  if (!s) { $('#s-homework').innerHTML = noPickHTML(); return; }
  var d = analysisData(sid, 0), obs = collectObs(sid, 0);
  var bad = OBSERVE.filter(function (o) { return obs[o.id] === 'bad'; });
  var h = '<div class="card"><h3>📝 本课作业（课时设计原文）</h3>' +
    LESSON.homework.map(function (x, i) { return '<div class="hw-item"><b>作业 ' + (i+1) + '</b><p>' + esc(x) + '</p></div>'; }).join('') +
    (S.homeworkExtra ? '<div class="hw-item" style="border-left-color:var(--b)"><b>老师追加提示</b><p>' + nl(S.homeworkExtra) + '</p></div>' : '') + '</div>';
  h += '<div class="card"><h3>🧩 按我的薄弱点追加</h3>' +
    (bad.length ? bad.map(function (o) {
      return '<div class="hw-item" style="border-left-color:var(--r)"><b>' + esc(o.name) + '</b><p>作业：' + esc(o.homework) + '<br>加强练习：' + esc(o.drills[0]) + '</p></div>';
    }).join('') : '<div class="empty">完成「视频对照自查」并填写观察量表后，此处按你的薄弱点生成个性化作业。</div>') + '</div>';
  var checks = [];
  for (var k in S.selfText) if (k.indexOf(sid + '|') === 0) {
    var st = S.selfText[k], no = Number(k.split('|')[1]);
    if (st.good || st.bad) checks.push({ no: no, good: st.good, bad: st.bad, ts: st.ts });
  }
  h += '<div class="card"><h3>✍️ 我的视频自查记录（一条优点 · 一条不足）</h3>' +
    (checks.length ? checks.map(function (x) {
      return '<div class="hw-item"><b>任务' + x.no + ' ' + esc(TASKS[x.no-1].name) + '</b><p>✅ 优点：' + esc(x.good || '—') + '<br>🔧 不足：' + esc(x.bad || '—') + '<br><span class="muted">' + esc(x.ts || '') + '</span></p></div>';
    }).join('') : '<div class="empty">还没有自查记录。到「视频对照自查」对照标准示范写下一条优点、一条不足。</div>') + '</div>';
  h += '<div class="card no-print"><div class="row"><button class="btn ghost sm" onclick="printSection(\'s-homework\')">🖨️ 打印我的作业单</button>' +
    '<span class="muted">作业要求拍 30 秒练习视频，下节课交流。</span></div></div>';
  $('#s-homework').innerHTML = h;
}

/* 启动 */
boot();
