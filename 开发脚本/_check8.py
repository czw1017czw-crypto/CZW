# -*- coding: utf-8 -*-
"""第 8 轮无头浏览器自检页：动态分组 + 知识结构图 + 回归项。"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
h = (ROOT / 'dist' / 'index.html').read_text(encoding='utf-8')

head_probe = """<script>
window.__VBD_SELFTEST__ = true;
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
      ok('nav-kb', NAV.teacher.some(function (x) { return x[0] === 'kb'; }));
      ok('sec-kb', !!document.getElementById('sec-kb'));
      ok('defaults-fields', defaults().groupSize === 8 && defaults().groups === 4 && ('kbImage' in defaults()));
      ok('group-inputs', !!document.getElementById('ro-groupsize') && !!document.getElementById('ro-groups'));

      location.hash = '#teacher'; applyRole();
      loadDemoNow();
      ok('demo-32', S.students.length === 32, 'n=' + S.students.length);
      ok('group-8-4', S.groupSize === 8 && S.groups === 4 && groupText().indexOf('4 组') === 0, groupText());
      ok('group-dist-8', S.students.filter(function (s) { return s.group === 1; }).length === 8 &&
         S.students.filter(function (s) { return s.group === 4; }).length === 8);
      go('scores'); renderBatchScore();
      ok('batch-cells-8', document.querySelectorAll('#bs-grid .batch-cell').length === 8,
         'cells=' + document.querySelectorAll('#bs-grid .batch-cell').length);

      var gs = document.getElementById('ro-groupsize'); gs.value = '4'; onGroupChange('size');
      ok('groupsize-4', S.groupSize === 4, 'gs=' + S.groupSize);
      ok('groups-8', S.groups === 8, 'groups=' + S.groups);
      ok('group-dist-4', S.students.filter(function (s) { return s.group === 1; }).length === 4 &&
         S.students.filter(function (s) { return s.group === 8; }).length === 4);
      ok('input-groups-synced', document.getElementById('ro-groups').value == '8',
         'v=' + document.getElementById('ro-groups').value);
      renderBatchScore();
      ok('batch-cells-4', document.querySelectorAll('#bs-grid .batch-cell').length === 4);
      ok('roster-text', (document.getElementById('ro-sub') || {}).textContent.indexOf('8 组') >= 0,
         (document.getElementById('ro-sub') || {}).textContent);

      var gc = document.getElementById('ro-groups'); gc.value = '5'; onGroupChange('count');
      ok('groups-5', S.groups === 5, 'groups=' + S.groups);
      ok('groupsize-7', S.groupSize === 7, 'gs=' + S.groupSize);
      ok('input-size-synced', document.getElementById('ro-groupsize').value == '7',
         'v=' + document.getElementById('ro-groupsize').value);
      ok('group-dist-7', S.students.filter(function (s) { return s.group === 1; }).length === 7 &&
         S.students.filter(function (s) { return s.group === 5; }).length === 4);

      var sid = S.students[0].id;
      location.hash = '#student'; applyRole();
      setCurrentStudentId(sid); renderAll(); go('s-today');
      var ths = document.querySelectorAll('#tq-1 .tq-table thead th');
      ok('tq-cols-7', ths.length === 8, 'th=' + ths.length);
      var opts = document.querySelectorAll('#qp-no option');
      ok('qp-no-7', opts.length === 7, 'opts=' + opts.length);

      location.hash = '#teacher'; applyRole(); renderAll(); go('kb');
      var view = document.getElementById('kb-view');
      ok('kb-builtin', !!view && view.innerHTML.indexOf('kb-tree') >= 0 &&
         view.querySelectorAll('.kb-leaf').length === 12, 'leaves=' + (view ? view.querySelectorAll('.kb-leaf').length : 0));
      ok('kb-mode-text', (document.getElementById('kb-mode') || {}).textContent === '内置结构图');
      document.getElementById('kb-url').value = 'https://example.com/kb.png'; kbUseUrl();
      ok('kb-url-mode', !!view.querySelector('img.kb-img') &&
         document.getElementById('kb-mode').textContent === '已导入图片');
      kbUseBuiltin();
      ok('kb-restore', view.innerHTML.indexOf('kb-tree') >= 0 &&
         document.getElementById('kb-mode').textContent === '内置结构图');
      ok('kb-fns', ['kbPickImage','kbUseUrl','kbUseBuiltin','kbCompress','renderKnowledge','kbBuiltinHTML']
         .every(function (n) { return typeof window[n] === 'function'; }));

      setScoreByCount(sid, 1, 10);
      ok('score-by-count', scoreOfSid(sid, 1) > 0, 'v=' + scoreOfSid(sid, 1));
      ok('clear-modal', typeof askConfirm === 'function');
      ok('cloud-fns', typeof cloudPull === 'function' && typeof cloudPush === 'function');
      ok('runtime-errors', window.__errs.length === 0, window.__errs.join(';'));
    } catch (e) { R.push('FATAL:ERR[' + (e && e.message) + ']'); }
    var d = document.createElement('div'); d.id = 'SELFTEST'; d.textContent = R.join(' | ');
    document.body.appendChild(d);
  }, 500);
})();
</script>
"""

pos = h.rfind('</body>')
h = h[:pos] + check + h[pos:]
(ROOT / 'dist' / '_check.html').write_text(h, encoding='utf-8')
print('check page written:', (ROOT / 'dist' / '_check.html').stat().st_size, 'bytes')
