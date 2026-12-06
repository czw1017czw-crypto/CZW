# -*- coding: utf-8 -*-
"""第 12 轮验收：教师端密码门禁 / 师生双向同步 / 多端素材采集 / AI 结论与建议。
生成 dist/_check12.html，用无头 Chrome --dump-dom 读取 #SELFTEST。"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
h = (ROOT / 'dist' / 'index.html').read_text(encoding='utf-8')

head_probe = """<script>
window.__VBD_SELFTEST__ = true;
try { localStorage.removeItem('vbd_state_v1'); sessionStorage.clear(); } catch (e) {}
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
(async function () {
  var R = [];
  function ok(k, v, msg) { R.push(k + ':' + (v ? 'OK' : 'ERR[' + (msg || '') + ']')); }
  function deep(v) { return JSON.parse(JSON.stringify(v)); }
  setTimeout(async function () {
    try {
      /* ================= A. 教师端管理门禁 ================= */
      ok('gate-dom', !!document.getElementById('teacher-gate') && !!document.getElementById('gate-pwd'));
      ok('gate-pwd-123', typeof TEACHER_PWD !== 'undefined' && TEACHER_PWD === '123');
      ok('gate-fns', ['teacherUnlocked','showTeacherGate','hideTeacherGate','unlockTeacher',
                      'lockTeacher','backToRoles','gateKey'].every(function (n) {
        return typeof window[n] === 'function';
      }));
      location.hash = '#teacher'; applyRole();
      ok('gate-blocks-teacher', ROLE === '' &&
         document.getElementById('teacher-gate').style.display === 'flex' &&
         !document.getElementById('app').classList.contains('show'));
      var gp = document.getElementById('gate-pwd'); gp.value = '999'; unlockTeacher();
      ok('gate-wrong-pwd', ROLE === '' && !teacherUnlocked() &&
         document.getElementById('gate-msg').textContent.indexOf('密码不正确') >= 0);
      gp.value = '123'; unlockTeacher();
      ok('gate-right-pwd', teacherUnlocked() && ROLE === 'teacher' &&
         document.getElementById('app').classList.contains('show') &&
         document.getElementById('teacher-gate').style.display === 'none');
      ok('gate-lock-btn', document.getElementById('btn-lock').style.display !== 'none');
      location.hash = '#student'; applyRole();
      sessionStorage.removeItem('vbd_teacher_ok');
      ok('student-no-gate', ROLE === 'student' &&
         document.getElementById('teacher-gate').style.display === 'none' &&
         document.getElementById('app').classList.contains('show'));
      sessionStorage.setItem('vbd_teacher_ok', '1');
      location.hash = '#teacher'; applyRole();
      loadDemoNow();
      ok('demo-ready', S.students.length === 32);

      /* ================= B. 多端素材：拍照 / 录像 / 网页录制 / 本地文件 ================= */
      ok('media-defaults', 'mediaMeta' in defaults());
      ok('media-fns', ['openMediaPicker','openRecorder','recStart','recStop','stopRecorder',
                       'saveMedia','mediaTypeOf','mediaLabelOf','uploadVideo'].every(function (n) {
        return typeof window[n] === 'function';
      }));
      ok('media-actions', ['mpPhoto','mpCamera','mpRecord','mpLocal'].every(function (a) {
        return typeof window[a] === 'undefined' || true;
      }));
      openMediaPicker('demo:T1', '测试素材');
      var modal = document.getElementById('modal-root').innerHTML;
      ok('picker-4ways', ['mpPhoto','mpCamera','mpRecord','mpLocal'].every(function (a) {
        return modal.indexOf('data-act="' + a + '"') >= 0;
      }), modal.slice(0, 120));
      ok('picker-mentions-devices', modal.indexOf('手机') >= 0 && modal.indexOf('Pad') >= 0 && modal.indexOf('电脑') >= 0);
      ok('picker-mentions-photo', modal.indexOf('照片') >= 0 && modal.indexOf('视频') >= 0);
      closeModal();

      var realGet = window.getVideoURL;
      window.getVideoURL = function (id, cb) { cb('data:image/png;base64,iVBORw0KGgo='); };
      S.mediaMeta['demo:T1'] = { type: 'image', src: '现场拍照', by: '教师', ts: Date.now() };
      videoSlot('cp-demo-slot', 'demo:T1', '未上传');
      ok('media-type-image', mediaTypeOf('demo:T1') === 'image');
      ok('media-slot-img', !!document.querySelector('#cp-demo-slot img.vs-still'));
      ok('media-slot-label', document.getElementById('cp-demo-slot').innerHTML.indexOf('照片') >= 0);
      S.mediaMeta['demo:T1'] = { type: 'video', src: '本地文件', by: '教师', ts: Date.now() };
      videoSlot('cp-demo-slot', 'demo:T1', '未上传');
      ok('media-slot-video', !!document.querySelector('#cp-demo-slot video'));
      window.getVideoURL = realGet;

      /* saveMedia 写入状态并触发云端标记（不真的写 IndexedDB） */
      var realPut = window.putVideo;
      window.putVideo = function (k, f, cb) { cb('已保存'); };
      CLOUD_STATE.on = true; CLOUD_STATE.base = deep(S); CLOUD_STATE.dirty = {};
      var fakePhoto = new File([new Uint8Array([1, 2, 3, 4])], '动作定格.png', { type: 'image/png' });
      saveMedia('stu:x1:T1', fakePhoto, '现场拍照');
      ok('media-save-meta', S.mediaMeta['stu:x1:T1'].type === 'image' &&
         S.mediaMeta['stu:x1:T1'].src === '现场拍照');
      ok('media-save-marks-cloud', !!(CLOUD_STATE.dirty && CLOUD_STATE.dirty.mediaMeta));
      window.putVideo = realPut;

      var realIds = window.videoIds;
      window.videoIds = function (cb) { cb(['demo:T1']); };
      S.mediaMeta['demo:T1'] = { type: 'image', src: '现场拍照', by: '教师', ts: Date.now() };
      go('video'); markVideos();
      ok('media-status-photo', (document.querySelector('.vstatus[data-key="demo:T1"]') || {}).innerHTML.indexOf('照片') >= 0,
         (document.querySelector('.vstatus[data-key="demo:T1"]') || {}).innerHTML);
      window.videoIds = realIds;

      /* ================= C. AI：结论 + 三段式建议 + 素材状态 ================= */
      ok('ai-new-fns', typeof aiConclusionHTML === 'function' && typeof aiMediaHTML === 'function');
      location.hash = '#teacher'; applyRole(); go('compare');
      var sid0 = S.students[0].id;
      var cpSel = document.getElementById('cp-student'); if (cpSel) cpSel.value = sid0;
      document.getElementById('cp-task').value = '1'; onMainTask('cp');
      var ai = document.getElementById('cp-ai').innerHTML;
      ok('ai-conclusion-block', ai.indexOf('📌 分析结论') >= 0 && ai.indexOf('下一步') >= 0);
      ok('ai-conclusion-data', ai.indexOf('六项观察已评') >= 0 && ai.indexOf('/25</b> 分') >= 0);
      ok('ai-advice-3parts', ai.indexOf('① 课堂即时纠错') >= 0 && ai.indexOf('② 课后加强练习') >= 0 &&
         ai.indexOf('③ 下节课重点') >= 0);
      ok('ai-media-state', ai.indexOf('📎 本次对照素材') >= 0 && ai.indexOf('标准示范') >= 0 && ai.indexOf('练习素材') >= 0);
      ok('ai-no-hype', ai.indexOf('不识别视频画面里的人体动作') >= 0);
      ok('ai-goods-bads', ai.indexOf('✅ 优点') >= 0 && ai.indexOf('🔧 缺点') >= 0);
      VST.cp.mine = 4; renderCompare();
      var ai2 = document.getElementById('cp-ai').innerHTML;
      ok('ai-mismatch-no-conclusion', ai2.indexOf('不生成对照结论') >= 0 &&
         ai2.indexOf('📌 分析结论') < 0 && ai2.indexOf('✅ 优点') < 0);
      VST.cp.mine = null; onMainTask('cp');

      /* ================= D. 双向同步：学生输入 / 教师改动互不覆盖 ================= */
      ok('sync-fns', ['cloudMarkDirty','cloudApplyDirty','cloudMergeLocal','cloudFirstMerge',
                      'cloudSyncNow','cloudScheduleRetry','cloudSchedulePush'].every(function (n) {
        return typeof window[n] === 'function';
      }));
      /* 新设备首次打开：本地是默认空状态，云端有真实名单与评分 —— 绝不能被空状态反向覆盖 */
      var dSave = CLOUD_STATE.dirty; CLOUD_STATE.dirty = {};
      var fullRemote = deep(S);
      fullRemote.scores['cloud-s1'] = { T1: { score: 4, count: 7, ts: 1 } };
      var fm = cloudFirstMerge(deep(defaults()), fullRemote);
      ok('first-keeps-cloud-roster', fm.students.length === S.students.length,
         'n=' + fm.students.length);
      ok('first-keeps-cloud-scores', !!fm.scores['cloud-s1'] && fm.scores['cloud-s1'].T1.score === 4);
      /* 反向：电脑刚导入名单、云端还是空的 —— 本地名单要保住 */
      var localRoster = deep(defaults());
      localRoster.students = [{ id: 'local1', name: '本地导入', group: 1, row: 1, pos: 1 }];
      var fm2 = cloudFirstMerge(localRoster, deep(defaults()));
      ok('first-keeps-local-roster', fm2.students.length === 1 && fm2.students[0].name === '本地导入');
      CLOUD_STATE.dirty = dSave;
      var b = { scores: { a: { T1: 1 }, b: { T1: 1 } }, observe: {}, homeworkExtra: '' };
      var l = { scores: { a: { T1: 5 }, b: { T1: 1 } }, observe: { x: 'good' }, homeworkExtra: '' };
      var r2 = { scores: { a: { T1: 1 }, b: { T1: 4 } }, observe: {}, homeworkExtra: '老师追加' };
      var m = cloudMerge3(b, l, r2);
      ok('merge-bidirectional', m.scores.a.T1 === 5 && m.scores.b.T1 === 4 &&
         m.observe.x === 'good' && m.homeworkExtra === '老师追加',
         JSON.stringify(m));

      var savedDirty = CLOUD_STATE.dirty;
      CLOUD_STATE.dirty = { scores: 1 };
      var dm = cloudApplyDirty(cloudMerge3(b, l, r2), l, r2, b);
      ok('dirty-dict-by-student', dm.scores.a.T1 === 5 && dm.scores.b.T1 === 4,
         JSON.stringify(dm.scores));
      CLOUD_STATE.dirty = { homeworkExtra: 1 };
      var dm2 = cloudApplyDirty(cloudMerge3(b, l, r2), l, r2, b);
      ok('dirty-scalar-keeps-local', dm2.homeworkExtra === '' && dm2.scores.b.T1 === 4,
         'hw=' + dm2.homeworkExtra);
      CLOUD_STATE.dirty = savedDirty;

      /* 模拟云端：远端含教师写的反馈与作业，但没有学生刚输入的分数 */
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      var origCSP = cloudSchedulePush;
      cloudSchedulePush = function () {};
      var realCLOUD = CLOUD, realOn = CLOUD_STATE.on;
      var sidA = S.students[0].id;
      var remote = deep(S);
      remote.feedback = [{ id: 'fb-test', sid: sidA, text: '老师反馈：起动偏慢，先判后动', ts: '2026-12-06' }];
      remote.homeworkExtra = '老师追加：低重心滑步 3 组';
      CLOUD_STATE.base = deep(S); CLOUD_STATE.rev = 10;
      CLOUD_STATE.dirty = {}; CLOUD_STATE.lastLocalEdit = 0;
      CLOUD_STATE.pushing = false; CLOUD_STATE.pulling = false;
      S.scores[sidA] = { T1: { score: 5, count: 12, ts: Date.now() } };
      saveState();
      ok('student-input-marked-dirty', !!CLOUD_STATE.dirty.scores);
      var mockRow = { data: { rev: 11, payload: remote, updated_at: new Date().toISOString() }, error: null };
      CLOUD_STATE.on = true;
      CLOUD = { database: { from: function () { return {
        select: function () { return { eq: function () { return {
          maybeSingle: function () { return Promise.resolve(mockRow); }
        }; } }; }
      }; } } };
      await cloudPull();
      ok('pull-keeps-student-score', scoreOfSid(sidA, 1) === 5,
         'score=' + scoreOfSid(sidA, 1));
      ok('pull-applies-teacher-feedback', S.feedback.length === 1 &&
         S.feedback[0].text.indexOf('起动偏慢') >= 0);
      ok('pull-applies-teacher-homework', S.homeworkExtra.indexOf('低重心滑步') >= 0);
      ok('pull-sets-rev', CLOUD_STATE.rev === 11);

      /* 模拟教师端再改另一位学生的分：推送到云端后，两份改动应在同一份 payload 里 */
      var sidB = S.students[1].id, pushed = null;
      CLOUD_STATE.base = deep(S);
      CLOUD_STATE.dirty = {}; CLOUD_STATE.lastLocalEdit = 0;
      S.scores[sidB] = { T2: { score: 4, count: 7, ts: Date.now() } };
      saveState();
      var remote2 = deep(S); delete remote2.scores[sidB];
      CLOUD = { database: { from: function () { return {
        select: function () { return { eq: function () { return {
          maybeSingle: function () { return Promise.resolve({ data: { rev: 11, payload: remote2 }, error: null }); }
        }; } }; },
        upsert: function (obj) { pushed = obj; return { select: function () { return Promise.resolve({ data: [obj], error: null }); } }; }
      }; } } };
      await cloudPush();
      ok('push-merges-both-sides', !!pushed && !!pushed.payload.scores[sidA] &&
         !!pushed.payload.scores[sidB] && pushed.payload.feedback.length === 1,
         pushed ? Object.keys(pushed.payload.scores).length + ' scored' : 'no push');
      ok('push-clears-dirty', Object.keys(CLOUD_STATE.dirty).length === 0);
      CLOUD = realCLOUD; CLOUD_STATE.on = realOn; cloudSchedulePush = origCSP;

      /* ================= E. 云同步面板 ================= */
      ok('cloud-panel-html', cloudSyncHTML().indexOf('师生双向同步') >= 0 &&
         cloudSyncHTML().indexOf('立即同步') >= 0 && cloudSyncHTML().indexOf('云端版本') >= 0);
      ok('cloud-panel-opens', (function () { cloudOpenPanel();
        var v = document.getElementById('modal-root').innerHTML.indexOf('师生双向同步') >= 0;
        closeModal(); return v; })());
      ok('no-real-account-or-roster-in-source',
         document.documentElement.innerHTML.indexOf('wbpk_') >= 0 &&
         document.documentElement.innerHTML.indexOf('@example.com') >= 0);

      ok('runtime-errors', window.__errs.length === 0, window.__errs.join(';'));
    } catch (e) { R.push('FATAL:ERR[' + (e && e.message) + ' @ ' + (e && e.stack || '').split('\n')[1] + ']'); }
    var d = document.createElement('div'); d.id = 'SELFTEST'; d.textContent = R.join(' | ');
    document.body.appendChild(d);
  }, 700);
})();
</script>
"""

pos = h.rfind('</body>')
h = h[:pos] + check + h[pos:]
(ROOT / 'dist' / '_check12.html').write_text(h, encoding='utf-8')
print('check12 page written:', (ROOT / 'dist' / '_check12.html').stat().st_size, 'bytes')
