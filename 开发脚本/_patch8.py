# -*- coding: utf-8 -*-
"""第 8 轮：① 人数/几组/一组几人可填并联动  ② 教师端知识结构图（内置图 + 可导入图片）"""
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


KB_SECTION = '''    <!-- ========== 教师端：知识结构图 ========== -->
    <section class="sec" id="sec-kb">
      <div class="sec-head"><h2>知识结构图</h2><p>本课知识结构一图看清 · 可导入自备图片，也可直接用内置结构图</p></div>
      <div class="card">
        <h3>🗺️ 本课知识结构 <span class="tag b" id="kb-mode">内置结构图</span></h3>
        <div class="row">
          <button class="btn sm" onclick="kbPickImage()">🖼️ 导入图片</button>
          <label class="f">或用图片链接<input type="text" id="kb-url" placeholder="https://… 图片网址" style="min-width:210px"></label>
          <button class="btn ghost sm" onclick="kbUseUrl()">✔ 用这个链接</button>
          <span class="spacer"></span>
          <button class="btn gray sm" onclick="kbUseBuiltin()">↩ 恢复内置图</button>
          <button class="btn ghost sm" onclick="printSection('kb')">🖨️ 打印</button>
        </div>
        <div class="muted" style="margin-top:8px;">支持 PNG / JPG / WebP 等常见图片；导入后自动压缩并随课堂数据同步到云端，教师端、Pad、手机打开同一网址都能看到。也可用图片网址，不占课堂数据空间。</div>
        <div id="kb-view" class="kb-view"></div>
      </div>
    </section>

'''

HTML_ITEMS = [
    ('云同步口径文案',
     '同一浏览器多标签页数据实时同步；<b>不同设备不共享评分与视频</b>，手机拍的视频存在该手机浏览器本机。',
     '☁ 课堂数据已接入云端：教师端、Pad、手机打开同一网址即实时同步名单、评分与量表；视频登录后亦存云端，未登录班级账号时仅本机可播放。'),
    ('演示按钮文案',
     '<button class="btn sm" onclick="loadDemo()">🧪 载入演示班级（按当前人数）</button>',
     '<button class="btn sm" onclick="loadDemo()">🧪 载入演示班级（按当前人数与分组）</button>'),
    ('任务记分口径',
     '任务四、任务五按任务单以「组」为单位记录（每组 8 人）。',
     '任务四、任务五按任务单以「组」为单位记录（每组人数随班级设置变化）。'),
    ('新增分组输入',
     '''          <label class="f">人数（自己填）<input type="number" id="ro-size" min="1" value="32"></label>
          <label class="f">每排几人（横排）<input type="number" id="ro-perrow" min="1" value="8" oninput="onRowChange('per')"></label>
          <label class="f">一共几排<input type="number" id="ro-rows" min="1" value="4" oninput="onRowChange('rows')"></label>''',
     '''          <label class="f">人数（自己填）<input type="number" id="ro-size" min="1" value="32"></label>
          <label class="f">一组几人（自己填）<input type="number" id="ro-groupsize" min="1" value="8" oninput="onGroupChange('size')"></label>
          <label class="f">一共几组（自己填）<input type="number" id="ro-groups" min="1" value="4" oninput="onGroupChange('count')"></label>
          <label class="f">每排几人（横排）<input type="number" id="ro-perrow" min="1" value="8" oninput="onRowChange('per')"></label>
          <label class="f">一共几排<input type="number" id="ro-rows" min="1" value="4" oninput="onRowChange('rows')"></label>'''),
    ('班级信息说明',
     '学段、年级、班级名称、人数均可自行填写；「每排几人」与「一共几排」互相联动（按人数自动换算另一项），改动后下方「当前名单」立即按排重排。评分分组仍按任务单「组员 1—8」以 8 人一组划分，末组不足 8 人按实际人数显示；名单卡片可切换「按队形排 / 按评分组」两种视图。',
     '学段、年级、班级名称、人数均可自行填写。<b>「一组几人」与「一共几组」互相联动</b>（按人数自动换算另一项），改动后全班按导入顺序立即重新分组，评分明细、批量评分、学生端按号记分表格都跟着变；「每排几人 / 一共几排」同理管队形，两者各自独立。例：32 人、每组 8 人 → 4 组；改成每组 4 人 → 8 组；末组不足按实际人数显示。名单卡片可切换「按队形排 / 按评分组」两种视图。'),
    ('导入名单说明',
     '导入后：评分按 8 人一组分组；队形按上方「每排几人」自动排成若干排，下方「当前名单」同步变化。',
     '导入后：评分按上方「一组几人」自动分组；队形按「每排几人」自动排成若干排，下方「当前名单」同步变化。'),
    ('插入知识结构图 section',
     '    <!-- ========== 教师端：名单与分组 ========== -->',
     KB_SECTION + '    <!-- ========== 教师端：名单与分组 ========== -->'),
    ('评分明细副标题',
     '<div class="sec-head"><h2>评分明细</h2><p>按任务一屏评价 8 人 · 点 5／4／3 分或输入次数自动换算 · 与学生端实时同步</p></div>',
     '<div class="sec-head"><h2>评分明细</h2><p>按任务一屏评价本组学生 · 点 5／4／3 分或输入次数自动换算 · 与学生端实时同步</p></div>'),
    ('批量评分标签',
     '<span class="tag b">一个任务 · 一组 8 人同屏</span>',
     '<span class="tag b">一个任务 · 一组同屏</span>'),
    ('批量评分说明',
     '同一界面一次给本组 8 人输分：',
     '同一界面一次给本组全部学生输分：'),
]

KB_FUNCS = '''/* ===== 知识结构图：内置结构图 / 导入图片 / 图片链接 ===== */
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
    if (!/^image\\//.test(f.type)) { toast('请选择图片文件'); return; }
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
  if (!/^https?:\\/\\//i.test(u) && !/^data:image\\//i.test(u)) { toast('请填写 http/https 开头的图片网址'); return; }
  S.kbImage = u; saveState(); renderKnowledge(); toast('已改用图片链接，同步到云端');
}
function kbUseBuiltin() { S.kbImage = ''; saveState(); renderKnowledge(); toast('已恢复内置知识结构图'); }
'''

GROUP_FUNCS = '''/* ===== 分组：人数 / 一组几人 / 一共几组，三者联动 ===== */
function groupSizeOf() { return Math.max(1, Number(S.groupSize) || 8); }
function groupText() {
  var n = S.students.length || S.size, per = groupSizeOf();
  var g = Math.ceil(n / per), last = n % per || per;
  return g + ' 组 × 每组 ' + per + ' 人' + (last < per ? '（末组 ' + last + ' 人）' : '') + '，共 ' + n + ' 人';
}
function recalcGroups() {
  var per = groupSizeOf();
  S.students.forEach(function (s, i) { s.group = Math.floor(i / per) + 1; });
  S.groups = Math.max(1, Math.ceil((S.students.length || S.size) / per));
}
function onGroupChange(which) {
  var elS = $('#ro-groupsize'), elG = $('#ro-groups');
  var per = Math.max(1, Number(elS && elS.value) || 1), g = Math.max(1, Number(elG && elG.value) || 1);
  var n = S.students.length || S.size;
  if (which === 'size') { S.groupSize = per; S.groups = Math.max(1, Math.ceil(n / per)); setVal('ro-groups', S.groups); }
  else { S.groups = g; S.groupSize = Math.max(1, Math.ceil(n / g)); setVal('ro-groupsize', S.groupSize); }
  recalcGroups(); saveState(); renderAll(); toast('分组已更新：' + groupText());
}
'''

APP_ITEMS = [
    ('导航新增知识结构图',
     "    ['overview','🏠 课时概览'], ['tasks','📋 任务与打分'], ['roster','👥 名单与分组'],",
     "    ['overview','🏠 课时概览'], ['tasks','📋 任务与打分'], ['kb','🗺️ 知识结构图'], ['roster','👥 名单与分组'],"),
    ('defaults 增加分组字段与图片',
     "size: 32, perRow: 8, rows: 4, rosterView: 'row', students: [], scores: {}, observe: {}, selfText: {}, think: {}, feedback: [], homeworkExtra: '', videoRefs: {} };",
     "size: 32, groupSize: 8, groups: 4, perRow: 8, rows: 4, rosterView: 'row', kbImage: '', students: [], scores: {}, observe: {}, selfText: {}, think: {}, feedback: [], homeworkExtra: '', videoRefs: {} };"),
    ('插入分组联动函数',
     'function loadState() {',
     GROUP_FUNCS + 'function loadState() {'),
    ('saveClass 读取分组',
     '''  S.size = Math.max(1, Number($('#ro-size').value) || 32);
  S.perRow = Math.max(1, Number($('#ro-perrow').value) || 8);
  S.rows = Math.max(1, Number($('#ro-rows').value) || 4);
  recalcRows();
  saveState(); renderAll(); toast('班级信息已保存：' + classMeta() + ' · ' + shapeText());''',
     '''  S.size = Math.max(1, Number($('#ro-size').value) || 32);
  S.groupSize = Math.max(1, Number(($('#ro-groupsize') && $('#ro-groupsize').value) || 8));
  S.groups = Math.max(1, Number(($('#ro-groups') && $('#ro-groups').value) || 4));
  S.perRow = Math.max(1, Number($('#ro-perrow').value) || 8);
  S.rows = Math.max(1, Number($('#ro-rows').value) || 4);
  recalcGroups(); recalcRows();
  saveState(); renderAll(); toast('班级信息已保存：' + classMeta() + ' · ' + groupText() + ' · ' + shapeText());'''),
    ('导入名单 group 改为重算',
     "S.students.push({ id: uid(), name: s, sex: sex, group: Math.floor(S.students.length / 8) + 1 });",
     "S.students.push({ id: uid(), name: s, sex: sex, group: 1 });"),
    ('导入名单后重算分组',
     '  recalcRows();\n  var over = S.students.length - S.size;',
     '  recalcGroups(); recalcRows();\n  var over = S.students.length - S.size;'),
    ('renderRoster 回显分组',
     "  setVal('ro-perrow', S.perRow || 8); setVal('ro-rows', S.rows || 4);",
     "  setVal('ro-groupsize', S.groupSize || 8); setVal('ro-groups', S.groups || 4);\n  setVal('ro-perrow', S.perRow || 8); setVal('ro-rows', S.rows || 4);"),
    ('队形提示增加分组',
     "  var sh = $('#ro-shape'); if (sh) sh.textContent = '当前队形：' + shapeText() + '（名单按导入顺序从左到右、从第 1 排起依次排列）';",
     "  var sh = $('#ro-shape'); if (sh) sh.textContent = '当前分组：' + groupText() + ' ｜ 当前队形：' + shapeText() + '（名单按导入顺序从第 1 组、第 1 排起依次排列）';"),
    ('名单副标题与计数',
     '''  if (roSub) roSub.textContent = gradeLabel() + ' ' + S.size + ' 人 · ' + (S.students.length ? Math.ceil(S.students.length / 8) + ' 个评分组（8 人/组）' : '未分组') + ' · ' + shapeText() + ' · 任务单「组员 1—8」记分';
  $('#ro-count').textContent = S.students.length + ' 人 · ' + (S.students.length ? Math.ceil(S.students.length / 8) + ' 个组' : '未导入');''',
     '''  if (roSub) roSub.textContent = gradeLabel() + ' ' + S.size + ' 人 · ' + groupText() + ' · ' + shapeText() + ' · 按组内号记分';
  $('#ro-count').textContent = S.students.length + ' 人 · ' + (S.students.length ? S.groups + ' 个组 / 每组 ' + groupSizeOf() + ' 人' : '未导入');'''),
    ('视图按钮文案',
     '''    '<button class="pill ' + (view === 'group' ? 'on' : '') + '" data-act="roView" data-v="group">按评分组显示（8 人/组）</button>' +''',
     '''    '<button class="pill ' + (view === 'group' ? 'on' : '') + '" data-act="roView" data-v="group">按评分组显示（每组 ' + groupSizeOf() + ' 人）</button>' +'''),
    ('空名单提示',
     '''  if (!S.students.length) body = '<div class="empty">尚未导入名单。导入后按 8 人一组分评分组，并按「每排几人」排出队形；学生端「快速进入」即可选自己的名字。</div>';''',
     '''  if (!S.students.length) body = '<div class="empty">尚未导入名单。导入后按上方「一组几人」自动分评分组，并按「每排几人」排出队形；学生端「快速进入」即可选自己的名字。</div>';'''),
    ('批量评分注释',
     '/* ===== 按任务批量评分（一屏 8 人） ===== */',
     '/* ===== 按任务批量评分（一屏本组学生） ===== */'),
    ('演示数据按组大小分组',
     "      sex: p[1], group: Math.floor(i / 8) + 1, row: Math.floor(i / per) + 1, pos: i % per + 1 });",
     "      sex: p[1], group: Math.floor(i / groupSizeOf()) + 1, row: Math.floor(i / per) + 1, pos: i % per + 1 });"),
    ('演示数据重算分组',
     "  recalcRows(); saveState(); renderAll(); toast('演示班级已载入（' + S.students.length + ' 人 · ' + shapeText() + ' · 虚构姓名）');",
     "  recalcGroups(); recalcRows(); saveState(); renderAll(); toast('演示班级已载入（' + S.students.length + ' 人 · ' + groupText() + ' · ' + shapeText() + ' · 虚构姓名）');"),
    ('插入知识结构图函数',
     'function printSection(id) {',
     KB_FUNCS + 'function printSection(id) {'),
    ('renderAll 调用结构图',
     '  renderScores(); renderScoreLevels(); renderBatchScore(); renderVideoLib(); renderVideoStat(); renderCompare();',
     '  renderScores(); renderScoreLevels(); renderBatchScore(); renderKnowledge(); renderVideoLib(); renderVideoStat(); renderCompare();'),
    ('boot 兼容旧数据',
     '  S = loadState(); renderNav();',
     '  S = loadState(); recalcGroups(); renderNav();'),
]

STU_ITEMS = [
    ('插入 rangeN',
     'function noInGroup(s) {',
     'function rangeN(n) { var a = []; for (var i = 1; i <= n; i++) a.push(i); return a; }\nfunction noInGroup(s) {'),
    ('按组大小生成组员号',
     "        [1,2,3,4,5,6,7,8].map(function (n) { return '<option value=\"' + n + '\"' + (s && noInGroup(s) === n ? ' selected' : '') + '>' + n + ' 号</option>'; }).join('') +",
     "        rangeN(Math.max(1, Number(S.groupSize) || 8)).map(function (n) { return '<option value=\"' + n + '\"' + (s && noInGroup(s) === n ? ' selected' : '') + '>' + n + ' 号</option>'; }).join('') +"),
    ('快速记分提示文案',
     "  h += '<div class=\"qp-tip\">记分请直接用下方<b>各任务卡里的「⚡ 按号快速记分」表格</b>：按名单选号或名字、填实测次数，自动按档位出分；换一个号再填次数再提交，可连续录入，一屏看清 1—8 号。</div>';",
     "  h += '<div class=\"qp-tip\">记分请直接用下方<b>各任务卡里的「⚡ 按号快速记分」表格</b>：按名单选号或名字、填实测次数，自动按档位出分；换一个号再填次数再提交，可连续录入，一屏看清本组 1—' + (Math.max(1, Number(S.groupSize) || 8)) + ' 号。</div>';"),
    ('任务卡注释',
     '/* ===== 任务卡内：按号快速记分（1—8 号表格 + 选号提交） ===== */',
     '/* ===== 任务卡内：按号快速记分（按本组人数生成表格 + 选号提交） ===== */'),
    ('任务卡空态文案',
     '导入后这里按「1—8 号」列出本组同学，填实测次数即自动出分。',
     '导入后这里按「本组 1—N 号」列出组内同学，填实测次数即自动出分。'),
]

DATA_ITEMS = [
    ('任务记分范围标签通用化', "scope: '个人记分（组员 1—8）'", "scope: '个人记分（按组内号）'", 3),
    ('任务四范围标签通用化', "scope: '以「组」为单位记录（每组 8 人）'", "scope: '以「组」为单位记录（按当前分组人数）'", 1),
]

KB_CSS = '''

/* ===== 知识结构图（内置结构图 / 导入图片） ===== */
.kb-view{margin-top:12px;border:1px solid var(--line);border-radius:12px;background:#FBFDFF;padding:16px;overflow-x:auto;}
.kb-img{display:block;max-width:100%;height:auto;margin:0 auto;border-radius:8px;}
.kb-tree{min-width:760px;text-align:center;}
.kb-root{display:inline-block;background:var(--b);color:#fff;border-radius:14px;padding:12px 28px;font-size:17px;font-weight:bold;box-shadow:0 6px 16px rgba(30,91,158,.18);}
.kb-root small{display:block;font-size:11.5px;font-weight:normal;opacity:.92;margin-top:5px;}
.kb-stem{width:2px;height:20px;background:var(--line);margin:0 auto;}
.kb-bar{height:2px;background:var(--line);margin:0 12%;}
.kb-branches{display:flex;gap:12px;}
.kb-branch{flex:1;min-width:0;padding-top:20px;position:relative;}
.kb-branch:before{content:"";position:absolute;top:0;left:50%;width:2px;height:20px;background:var(--line);}
.kb-bhead{border-radius:10px;padding:9px 8px;font-size:13.5px;font-weight:bold;color:#fff;}
.kb-b1 .kb-bhead{background:#1E5B9E;} .kb-b2 .kb-bhead{background:#C2720A;} .kb-b3 .kb-bhead{background:#1E8A5A;}
.kb-leaves{display:flex;flex-direction:column;gap:7px;margin-top:10px;}
.kb-leaf{background:#fff;border:1px solid var(--line);border-left:3px solid var(--b);border-radius:8px;padding:7px 9px;font-size:12px;line-height:1.5;text-align:left;color:var(--ink);}
.kb-b2 .kb-leaf{border-left-color:#C2720A;} .kb-b3 .kb-leaf{border-left-color:#1E8A5A;}
.kb-leaf b{display:block;font-size:12.5px;margin-bottom:2px;}
.kb-leaf span{color:var(--gray);font-size:11.5px;}
.kb-flow{margin-top:14px;background:#fff;border:1px dashed var(--line);border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;font-size:12px;}
.kb-flow b{background:#EDF4FC;color:var(--b);border-radius:6px;padding:5px 9px;white-space:nowrap;font-weight:600;}
.kb-flow i{color:var(--gray);font-style:normal;}
.kb-foot{margin-top:10px;font-size:11.8px;color:var(--gray);line-height:1.75;}
@media (max-width:720px){.kb-view{padding:10px;}.kb-tree{min-width:0;}.kb-branches{flex-direction:column;}.kb-bar{display:none;}.kb-branch:before{display:none;}}
'''


def main():
    patch('_source.html', HTML_ITEMS)
    patch('assets/app.js', APP_ITEMS)
    patch('assets/student.js', STU_ITEMS)
    patch('assets/data.js', DATA_ITEMS)
    c = ROOT / 'assets' / 'style.css'
    s = c.read_text(encoding='utf-8')
    if '.kb-view{' not in s:
        c.write_text(s + KB_CSS, encoding='utf-8')
        print('OK   : 追加知识结构图样式')
    else:
        print('SKIP : 知识结构图样式已存在')
    print('\nPATCH8 DONE -> rebuilding')
    subprocess.check_call([sys.executable, str(ROOT / '_build.py')])


if __name__ == '__main__':
    main()
