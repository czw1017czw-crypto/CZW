# -*- coding: utf-8 -*-
"""整体验收：知识结构图 + 动态分组 + 视频就地上传/任务一致性 + 逐点分析 + 姓名联动 + 按组思考问题。"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
h = (ROOT / 'dist' / 'index.html').read_text(encoding='utf-8')

head_probe = """<script>
window.__VBD_SELFTEST__ = true;
/* 自检独立环境：清掉上一次自检写入的状态，避免复用 Chrome profile 时污染断言 */
try { localStorage.removeItem('vbd_state_v1'); sessionStorage.clear(); } catch (e) {}
/* 教师端已加密码门禁，自检环境预先解锁，便于回归教师工作台全部功能 */
try { sessionStorage.setItem('vbd_teacher_ok', '1'); } catch (e) {}
window.__errs = [];
window.onerror = function (m) { window.__errs.push('ERR:' + m); };
window.addEventListener('unhandledrejection', function (e) {
  window.__errs.push('REJ:' + ((e.reason && e.reason.message) || e.reason));
});
</script>
"""
h = h.replace('</head>', head_probe + '</head>', 1)

check = r"""
<script>
(function () {
  var R = [];
  function ok(k, v, msg) { R.push(k + ':' + (v ? 'OK' : 'ERR[' + (msg || '') + ']')); }
  setTimeout(function () {
    try {
      ok('sdk-global', !!(window.WorkBuddyCloud && WorkBuddyCloud.createWorkBuddyCloud));
      ok('public-config-new', publicConfig.endpoint === 'https://volleyball-dig-class.app.workbuddy.host' &&
         /^wbpk_vVkR4ghqZtFS2fjA5jY1c0_/.test(publicConfig.publishableKey));
      ok('defaults-all', defaults().groupSize === 8 && defaults().groups === 4 &&
         ('kbImage' in defaults()) && ('thinkGroup' in defaults()));

      /* ===== 知识结构图（用户特别提醒） ===== */
      ok('nav-kb', NAV.teacher.some(function (x) { return x[0] === 'kb'; }));
      ok('sec-kb', !!document.getElementById('sec-kb'));
      ok('kb-fns', ['kbPickImage','kbUseUrl','kbUseBuiltin','renderKnowledge','kbBuiltinHTML']
         .every(function (n) { return typeof window[n] === 'function'; }));
      location.hash = '#teacher'; applyRole(); go('kb');
      var kv = document.getElementById('kb-view');
      ok('kb-builtin', !!kv && kv.innerHTML.indexOf('kb-tree') >= 0 &&
         kv.querySelectorAll('.kb-leaf').length === 12, 'leaves=' + (kv ? kv.querySelectorAll('.kb-leaf').length : 0));
      document.getElementById('kb-url').value = 'https://example.com/kb.png'; kbUseUrl();
      ok('kb-import', !!kv.querySelector('img.kb-img'));
      kbUseBuiltin();
      ok('kb-restore', kv.innerHTML.indexOf('kb-tree') >= 0);

      /* ===== 班级信息：人数为主、四数互不改写、人数核对 ===== */
      loadDemoNow();
      ok('demo-32', S.students.length === 32);
      ok('class-default', S.size === 32 && S.groupSize === 8 && S.groups === 4 &&
         S.perRow === 8 && S.rows === 4);
      var ck = document.getElementById('ro-check');
      ok('check-box', !!ck && ck.querySelectorAll('.ck-row').length === 2);
      ok('check-ok-32', ck.querySelectorAll('.ck-row.ok').length === 2 &&
         ck.querySelectorAll('.ck-row.warn').length === 0,
         'ok=' + ck.querySelectorAll('.ck-row.ok').length);
      document.getElementById('ro-size').value = '40'; onSizeChange();
      ok('size-is-boss', S.size === 40 && S.groupSize === 8 && S.groups === 4 &&
         S.perRow === 8 && S.rows === 4,
         'size=' + S.size + ' gs=' + S.groupSize + ' g=' + S.groups);
      ok('check-warn-40', ck.querySelectorAll('.ck-row.warn').length === 2);
      document.getElementById('ro-size').value = '32'; onSizeChange();

      var gs = document.getElementById('ro-groupsize'); gs.value = '4'; onGroupChange('size');
      ok('group-size-only', S.groupSize === 4 && S.groups === 4 &&
         document.getElementById('ro-groups').value === '4' &&
         document.getElementById('ro-size').value === '32',
         'gs=' + S.groupSize + ' g=' + S.groups);
      go('scores'); renderBatchScore();
      ok('batch-cells-4', document.querySelectorAll('#bs-grid .batch-cell').length === 4);
      var gc = document.getElementById('ro-groups'); gc.value = '5'; onGroupChange('count');
      ok('group-count-only', S.groups === 5 && S.groupSize === 4 &&
         document.getElementById('ro-groupsize').value === '4',
         'gs=' + S.groupSize + ' g=' + S.groups);
      var pr = document.getElementById('ro-perrow'); pr.value = '11'; onRowChange('per');
      ok('shape-per-only', S.perRow === 11 && S.rows === 4 &&
         document.getElementById('ro-rows').value === '4');
      var rw = document.getElementById('ro-rows'); rw.value = '6'; onRowChange('rows');
      ok('shape-rows-only', S.rows === 6 && S.perRow === 11 &&
         document.getElementById('ro-perrow').value === '11');
      ok('check-66-vs-32', ck.innerHTML.indexOf('66') >= 0 &&
         ck.querySelectorAll('.ck-row.warn').length === 2,
         ck.textContent.slice(0, 120));
      alignClassBySize();
      ok('align-by-size', S.size === 32 && S.groupSize * S.groups === 32 &&
         S.perRow * S.rows === 32 && ck.querySelectorAll('.ck-row.ok').length === 2,
         'gs=' + S.groupSize + ' g=' + S.groups + ' pr=' + S.perRow + ' r=' + S.rows);
      /* 还原成自洽值，避免影响后续断言 */
      pr.value = '4'; onRowChange('per');
      rw.value = '8'; onRowChange('rows');
      gs.value = '4'; onGroupChange('size');
      gc.value = '8'; onGroupChange('count');
      ok('check-restored', ck.querySelectorAll('.ck-row.ok').length === 2,
         ck.textContent.slice(0, 120));
      var sid0 = S.students[0].id;
      location.hash = '#student'; applyRole();
      setCurrentStudentId(sid0); renderAll(); go('s-today');
      ok('tq-cols-4', document.querySelectorAll('#tq-1 .tq-table thead th').length === 5,
         'th=' + document.querySelectorAll('#tq-1 .tq-table thead th').length);
      ok('qp-no-4', document.querySelectorAll('#qp-no option').length === 4,
         'opt=' + document.querySelectorAll('#qp-no option').length);

      /* ===== 姓名可筛选全员下拉 + 三方联动 ===== */
      var ql = document.getElementById('qp-list');
      ok('qp-all-names', ql.querySelectorAll('.qp-item').length === 32,
         'items=' + ql.querySelectorAll('.qp-item').length);
      qpToggle();
      ok('qp-open', !!document.querySelector('.qp-combo.open'));
      var qn = document.getElementById('qp-name'); qn.value = '陈一凡'; qpFilter();
      ok('qp-filter', ql.querySelectorAll('.qp-item').length >= 1 &&
         ql.querySelectorAll('.qp-item').length < 32,
         'items=' + ql.querySelectorAll('.qp-item').length);
      var target = S.students[6];
      setCurrentStudentId(target.id); renderAll();
      ok('qp-name-to-group', document.getElementById('qp-group').value == String(target.group) &&
         document.getElementById('qp-no').value == String(noInGroup(target)),
         'g=' + document.getElementById('qp-group').value + ' n=' + document.getElementById('qp-no').value);
      document.getElementById('qp-group').value = '1';
      document.getElementById('qp-no').value = '2';
      qpPickByNo();
      ok('qp-no-to-name', document.getElementById('qp-name').value === S.students[1].name,
         'name=' + document.getElementById('qp-name').value);

      /* ===== 思考问题：按组 + 任务一卡内 ===== */
      ok('nav-no-think', !NAV.teacher.some(function (x) { return x[0] === 'think'; }) &&
         !NAV.student.some(function (x) { return x[0] === 's-think'; }));
      ok('think-inline-1', document.querySelectorAll('#s-tasks .think-inline').length === 1,
         'n=' + document.querySelectorAll('#s-tasks .think-inline').length);
      ok('think-save-fn', typeof saveGroupThink === 'function' && typeof thinkToggle === 'function' &&
         typeof saveThink === 'undefined');
      thinkToggle();
      ok('think-open', document.getElementById('think-body').style.display === 'block');
      ok('think-3-inputs', document.querySelectorAll('[data-gthink-no]').length === 3);
      var g = groupThinkKey();
      var ta = document.querySelector('[data-gthink-no="1"]'); ta.value = '本组答案A'; saveGroupThink();
      ok('think-by-group', !!(S.thinkGroup[g] && S.thinkGroup[g][1] === '本组答案A'), 'g=' + g);
      location.hash = '#teacher'; applyRole(); renderAll(); go('tasks');
      var th = document.getElementById('th-inline');
      ok('think-teacher-group', !!th && th.innerHTML.indexOf('按组共同作答') >= 0 &&
         th.innerHTML.indexOf('本组答案A') >= 0);

      /* ===== 视频框就地上传 + 所练任务 ===== */
      go('compare');
      ok('slot-upload-drop', !!document.querySelector('#cp-demo-slot .vs-drop[data-act="slotUpload"]'),
         'html=' + (document.getElementById('cp-demo-slot') || {}).innerHTML.slice(0, 80));
      ok('slot-media-4ways', ['mpPhoto','mpCamera','mpRecord','mpLocal'].every(function (a) {
        return !!document.querySelector('#cp-demo-slot [data-act="' + a + '"]');
      }), 'html=' + (document.getElementById('cp-demo-slot') || {}).innerHTML.slice(0, 120));
      ok('slot-task-selects', !!document.getElementById('cp-demo-task') && !!document.getElementById('cp-mine-task'));
      ok('slot-fns', typeof aiTaskOf === 'function' && typeof onSlotTask === 'function' &&
         typeof onMainTask === 'function' && typeof syncSlotSelects === 'function');

      /* ===== AI：同任务逐点分析 / 不同任务明确拦截 ===== */
      document.getElementById('cp-task').value = '1'; onMainTask('cp');
      var aiSame = document.getElementById('cp-ai').innerHTML;
      ok('ai-same', aiSame.indexOf('同一练习') >= 0 && aiSame.indexOf('逐点对照') >= 0,
         aiSame.slice(0, 90));
      ok('ai-point-rows', document.querySelectorAll('#cp-ai .ai-cmp tr').length === 7);
      VST.cp.mine = 4; renderCompare();
      var aiDiff = document.getElementById('cp-ai').innerHTML;
      ok('ai-mismatch', aiDiff.indexOf('练习不一致') >= 0 &&
         aiDiff.indexOf('不生成对照结论') >= 0 && aiDiff.indexOf('✅ 优点') < 0,
         aiDiff.slice(0, 90));
      ok('ai-mismatch-both-tasks', aiDiff.indexOf('任务1') >= 0 && aiDiff.indexOf('任务4') >= 0);
      VST.cp.mine = null; onMainTask('cp');
      ok('ai-restored', document.getElementById('cp-ai').innerHTML.indexOf('逐点对照') >= 0);

      /* ===== 回归 ===== */
      setScoreByCount(sid0, 1, 10);
      ok('score-by-count', scoreOfSid(sid0, 1) > 0);
      ok('clear-modal', typeof askConfirm === 'function');
      ok('cloud-fns', typeof cloudPull === 'function' && typeof cloudPush === 'function');
      ok('runtime-errors', window.__errs.length === 0, window.__errs.join(';'));
    } catch (e) { R.push('FATAL:ERR[' + (e && e.message) + ']'); }
    var d = document.createElement('div'); d.id = 'SELFTEST'; d.textContent = R.join(' | ');
    document.body.appendChild(d);
  }, 600);
})();
</script>
"""

pos = h.rfind('</body>')
h = h[:pos] + check + h[pos:]
(ROOT / 'dist' / '_check.html').write_text(h, encoding='utf-8')
print('check page written:', (ROOT / 'dist' / '_check.html').stat().st_size, 'bytes')
