# -*- coding: utf-8 -*-
"""生成无头浏览器自检页（同源放置在 dist 下）。"""
import pathlib

ROOT = pathlib.Path(r'D:\临时新建WorkBuddy 默认工作空间存储路径\2026-11-06-22-21-27\volleyball-dig-teaching')
h = (ROOT / 'dist/index.html').read_text(encoding='utf-8')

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
      ok('public-config', !!(publicConfig.endpoint && publicConfig.publishableKey && publicConfig.oauthRelayBaseUrl));
      ok('no-hardcoded-origin', publicConfig.endpoint.indexOf('workbuddy.host') > 0);
      var m = cloudMerge3({ scores: { a: 1 } }, { scores: { a: 1, b: 2 } }, { scores: { a: 1, c: 3 } });
      ok('merge3', m.scores.a === 1 && m.scores.b === 2 && m.scores.c === 3, JSON.stringify(m));
      ok('cloud-fns', ['cloudPull','cloudPush','cloudOpenPanel','cloudSignIn','cloudSendOtp','cloudSignUp',
                       'cloudPutVideo','cloudGetVideoURL','cloudDelVideo','cloudVideoPath','videoSyncRefresh',
                       'broadcastVideo'].every(function (n) { return typeof window[n] === 'function'; }));
      ok('cloud-chip', !!document.getElementById('cloud-chip'));
      ok('cloud-login-btn', !!document.getElementById('cloud-login-btn'));
      ok('refresh-x2', document.querySelectorAll('[data-act="videoRefresh"]').length === 2);
      ok('defaults-videorefs', !!defaults().videoRefs);
      ok('save-hook', String(saveState).indexOf('cloudSchedulePush') >= 0);
      ok('video-cloud-hook', String(putVideo).indexOf('cloudPutVideo') >= 0);

      /* 教师端：直接同步调用 applyRole，避免 hashchange 异步导致角色未切换 */
      location.hash = '#teacher'; applyRole();
      loadDemoNow();
      ok('demo-roster', S.students.length > 0, 'n=' + S.students.length);
      var sid = S.students[0].id;
      setScoreByCount(sid, 1, 10);
      ok('score-by-count', scoreOfSid(sid, 1) > 0, 'v=' + scoreOfSid(sid, 1));
      ok('teacher-render', document.querySelectorAll('#sec-overview .kpis, .task-card, #task-cards').length > 0);

      /* 学生端：未选姓名也要能看到标准示范 */
      location.hash = '#student'; applyRole();
      setCurrentStudentId(''); renderAll(); go('s-self');
      var demo = document.getElementById('ss-demo-slot');
      ok('demo-not-gated', !!demo && String(demo.dataset.key || '').indexOf('demo:T') === 0, demo ? demo.dataset.key : 'none');
      var ai = document.getElementById('ss-ai');
      ok('ai-base-nosid', !!ai && ai.innerHTML.indexOf('标准示范基准') >= 0);
      setCurrentStudentId(sid); renderAll(); go('s-today');
      ok('tq-table', document.querySelectorAll('.tq-table').length > 0);
      ok('student-upload-note', (document.getElementById('s-upload') || {}).innerHTML &&
         document.getElementById('s-upload').innerHTML.indexOf('云端口径') >= 0);

      /* 班级登录面板 */
      cloudOpenPanel();
      ok('login-form', !!document.getElementById('cl-email') && !!document.getElementById('cl-pwd'));
      closeModal();

      /* 云视频路径生成（不发网络请求） */
      CLOUD = WorkBuddyCloud.createWorkBuddyCloud({
        endpoint: publicConfig.endpoint,
        oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
        publishableKey: publicConfig.publishableKey
      });
      CLOUD_STATE.session = { user: { id: 'selftest-uid' } };
      var p = cloudVideoPath('demo:T1');
      ok('cloud-video-path', !!p && String(p).indexOf('shared/') === 0, String(p));
      CLOUD_STATE.session = null;

      /* 页面内确认弹窗（清空名单不能静默失败） */
      clearRoster();
      ok('clear-modal', document.getElementById('modal-root').innerHTML.indexOf('confirmYes') >= 0);
      closeModal();
      ok('runtime-errors', (window.__errs || []).length === 0, (window.__errs || []).join(' / '));
    } catch (e) { R.push('FATAL:ERR[' + (e.message || e) + ']'); }
    var d = document.createElement('div');
    d.id = 'SELFTEST'; d.textContent = R.join(' | ');
    document.body.appendChild(d);
  }, 1000);
})();
</script>
"""
pos = h.rfind('</body>')
h = h[:pos] + check + h[pos:]
(ROOT / 'dist/_check.html').write_text(h, encoding='utf-8')
print('check page written:', (ROOT / 'dist/_check.html').stat().st_size, 'bytes')
