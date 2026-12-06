/* ============================================================
 * 云服务层：课堂状态同步 / 班级账号登录 / 视频云存储
 * publicConfig 逐字来自 workbuddy_cloud_service.activate 返回值
 * 单文件 HTML 项目，SDK 走 CDN <script> 全局 WorkBuddyCloud
 * ============================================================ */
var publicConfig = {
  endpoint: 'https://volleyball-dig-class.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_vVkR4ghqZtFS2fjA5jY1c0_ma3h06BIWqxopSfJBPeMLg72qtJxuh7N'
};

var CLOUD = null;
var CLOUD_STATE = {
  on: false, status: 'init', msg: '正在连接云端…',
  rev: 0, base: null, pushing: false, pushQueued: false, pulling: false,
  pullTimer: null, pushTimer: null, lastPull: 0, lastSyncAt: 0,
  dirty: {}, lastLocalEdit: 0,
  session: null, videoCache: {}, pendingOtp: null, renderTries: 0
};

/* ---------- 状态条 ---------- */
function cloudSet(status, msg) {
  CLOUD_STATE.status = status; CLOUD_STATE.msg = msg || '';
  var c = document.getElementById('cloud-chip');
  if (c) {
    var map = {
      ok:   ['☁ 云端已同步', 'b'],
      sync: ['☁ 同步中…', 'y'],
      off:  ['☁ 本机模式', 'gray'],
      err:  ['☁ 云端未连接', 'r']
    };
    var m = map[status] || map.off;
    c.textContent = m[0];
    c.className = 'chip ' + m[1];
    c.title = (CLOUD_STATE.msg || '') + '\n正式网址：' + publicConfig.endpoint;
  }
  var b = document.getElementById('cloud-login-btn');
  if (b) b.textContent = CLOUD_STATE.session ? '☁ 已登录' : '☁ 班级登录';
  var sf = document.getElementById('side-cloud');
  if (sf) sf.textContent = status === 'ok' ? '云端已连接 · 多设备同步' : '本机模式 · 数据未上云';
}

function cloudSafeRender() {
  var ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && CLOUD_STATE.renderTries < 4) {
    CLOUD_STATE.renderTries++;
    setTimeout(cloudSafeRender, 900);
    return;
  }
  CLOUD_STATE.renderTries = 0;
  if (typeof ROLE !== 'undefined' && ROLE && typeof renderAll === 'function') renderAll();
}

/* ---------- 三路合并：避免多端评分互相覆盖 ---------- */
function cloudMerge3(base, local, remote) {
  var out = {}, keys = {};
  Object.keys(remote || {}).forEach(function (k) { keys[k] = 1; });
  Object.keys(local || {}).forEach(function (k) { keys[k] = 1; });
  Object.keys(keys).forEach(function (k) {
    var rv = remote ? remote[k] : undefined, lv = local ? local[k] : undefined, bv = base ? base[k] : undefined;
    if (lv === undefined) { if (rv !== undefined) out[k] = rv; return; }
    if (rv === undefined) { out[k] = lv; return; }
    var localUntouched = JSON.stringify(lv) === JSON.stringify(bv);
    var remoteUntouched = JSON.stringify(rv) === JSON.stringify(bv);
    if (localUntouched) { out[k] = rv; return; }
    if (remoteUntouched) { out[k] = lv; return; }
    if (lv && rv && typeof lv === 'object' && typeof rv === 'object' && !Array.isArray(lv) && !Array.isArray(rv)) {
      out[k] = cloudMerge3(bv, lv, rv);
    } else out[k] = lv;
  });
  return out;
}

/* ===== 双向同步：保住「本端刚输入、还没上传」的数据 =====
   学生端刚填的评价 / 自评 / 思考问题，教师端刚改的分与量表，
   在下一次 3 秒轮询拉取时都不允许被云端旧值整份覆盖。 */
var CLOUD_DICT_FIELDS = ['scores', 'observe', 'selfText', 'think', 'thinkGroup', 'mediaMeta', 'videoRefs'];
function cloudDeep(v) { return JSON.parse(JSON.stringify(v)); }
function cloudMarkDirty() {
  if (!CLOUD_STATE.on || typeof S === 'undefined' || !S) return;
  if (!CLOUD_STATE.base) { CLOUD_STATE.dirty = { __all__: 1 }; }
  else {
    var d = CLOUD_STATE.dirty || {}, b = CLOUD_STATE.base;
    Object.keys(S).forEach(function (k) {
      if (JSON.stringify(S[k]) !== JSON.stringify(b[k])) d[k] = 1;
    });
    CLOUD_STATE.dirty = d;
  }
  CLOUD_STATE.lastLocalEdit = Date.now();
}
function cloudApplyDirty(merged, local, remote, base) {
  var d = CLOUD_STATE.dirty || {};
  if (d.__all__) return cloudDeep(local);
  Object.keys(d).forEach(function (k) {
    if (local[k] === undefined) return;
    var isDict = CLOUD_DICT_FIELDS.indexOf(k) >= 0 &&
      local[k] && remote[k] && typeof local[k] === 'object' && !Array.isArray(local[k]) &&
      typeof remote[k] === 'object' && !Array.isArray(remote[k]);
    if (isDict) {
      /* 以学生 id / 任务 key 为粒度的二级合并：两端改不同学生时互不覆盖 */
      merged[k] = cloudMerge3(base && base[k], local[k], remote[k]);
      var bk = (base && base[k]) || {};
      Object.keys(local[k]).forEach(function (sk) {
        if (JSON.stringify(local[k][sk]) !== JSON.stringify(bk[sk])) merged[k][sk] = cloudDeep(local[k][sk]);
      });
    } else merged[k] = cloudDeep(local[k]);
  });
  return merged;
}
function cloudMergeLocal(base, local, remote) {
  return cloudApplyDirty(cloudMerge3(base, local, remote), local, remote, base);
}
/* 还没有共同基线（新设备首次打开）：以云端为准，绝不拿本地默认空状态覆盖云端真实数据。
   本地刚导入的名单 / 刚记的分，只在「云端没有这一项」时补进去。 */
function cloudFirstMerge(local, remote) {
  var merged = cloudDeep(remote);
  if (local.students && local.students.length && !(remote.students && remote.students.length))
    merged.students = cloudDeep(local.students);
  CLOUD_DICT_FIELDS.forEach(function (k) {
    var lv = local[k], rv = remote[k];
    if (!lv || typeof lv !== 'object' || Array.isArray(lv) || !Object.keys(lv).length) return;
    if (!rv || typeof rv !== 'object' || Array.isArray(rv) || !Object.keys(rv).length) {
      merged[k] = cloudDeep(lv);
    } else {
      merged[k] = cloudDeep(rv);
      Object.keys(lv).forEach(function (sk) { if (!(sk in merged[k])) merged[k][sk] = cloudDeep(lv[sk]); });
    }
  });
  var d = CLOUD_STATE.dirty || {};
  Object.keys(d).forEach(function (k) {
    if (k === '__all__') return;
    if (local[k] !== undefined && JSON.stringify(local[k]) !== JSON.stringify(remote[k]))
      merged[k] = cloudDeep(local[k]);
  });
  return merged;
}

/* ---------- 云数据库：写入 ---------- */
function cloudSchedulePush() {
  if (!CLOUD_STATE.on) return;
  clearTimeout(CLOUD_STATE.pushTimer);
  CLOUD_STATE.pushTimer = setTimeout(function () { cloudPush(); }, 450);
}
/* 失败后自动重试：本机数据已保留，不丢学生刚输入的内容 */
function cloudScheduleRetry() {
  if (!CLOUD_STATE.on) return;
  clearTimeout(CLOUD_STATE.pushTimer);
  CLOUD_STATE.pushTimer = setTimeout(function () { cloudPush(); }, 6000);
}
function cloudSyncNow() {
  if (!CLOUD_STATE.on || !CLOUD) { toast('云端未连接，当前为本机模式'); return; }
  cloudSet('sync', '正在立即同步…');
  cloudPull().then(function () { cloudPush(); cloudOpenPanel(); toast('已立即同步'); });
}

async function cloudPush() {
  if (!CLOUD_STATE.on || !CLOUD) return;
  if (CLOUD_STATE.pushing) { CLOUD_STATE.pushQueued = true; return; }
  CLOUD_STATE.pushing = true;
  var editAtStart = CLOUD_STATE.lastLocalEdit;
  cloudSet('sync', '正在上传课堂数据…');
  try {
    var r = await CLOUD.database.from('vbd_class_state')
      .select('id,payload,rev').eq('id', 1).maybeSingle();
    if (r.error) throw new Error(r.error.message || '云端读取失败');
    var curRev = CLOUD_STATE.rev, remote = null;
    if (r.data) {
      curRev = Number(r.data.rev) || 0;
      if (r.data.payload && Object.keys(r.data.payload).length) remote = r.data.payload;
    }
    var local = cloudDeep(S);
    var merged = !remote ? local :
      (!CLOUD_STATE.base ? cloudFirstMerge(local, remote) : cloudMergeLocal(CLOUD_STATE.base, local, remote));
    var nextRev = Math.max(curRev, CLOUD_STATE.rev) + 1;
    var w = await CLOUD.database.from('vbd_class_state')
      .upsert({ id: 1, payload: merged, rev: nextRev, updated_at: new Date().toISOString() }, { onConflict: 'id' })
      .select();
    if (w.error) throw new Error(w.error.message || '云端写入失败');
    /* 上传途中用户可能又改了数据：把这段新编辑与云端合并结果再合一次，绝不丢 */
    var after = cloudDeep(S);
    var finalState = cloudMerge3(local, merged, after);
    var changed = JSON.stringify(finalState) !== JSON.stringify(after);
    S = Object.assign(typeof defaults === 'function' ? defaults() : {}, finalState);
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
    CLOUD_STATE.base = cloudDeep(merged);
    CLOUD_STATE.rev = nextRev;
    CLOUD_STATE.lastPull = Date.now();
    CLOUD_STATE.lastSyncAt = Date.now();
    if (CLOUD_STATE.lastLocalEdit <= editAtStart) { CLOUD_STATE.dirty = {}; CLOUD_STATE.lastLocalEdit = 0; }
    else cloudSchedulePush();
    cloudSet('ok', '已同步到云端 · 版本 ' + nextRev);
    if (changed) cloudSafeRender();
  } catch (e) {
    cloudSet('err', '同步失败：' + (e.message || '网络异常') + '（本机数据已保留，稍后自动重试）');
    cloudScheduleRetry();
  } finally {
    CLOUD_STATE.pushing = false;
    if (CLOUD_STATE.pushQueued) { CLOUD_STATE.pushQueued = false; cloudSchedulePush(); }
  }
}

/* ---------- 云数据库：拉取 ---------- */
async function cloudPull() {
  if (!CLOUD_STATE.on || !CLOUD || CLOUD_STATE.pushing || CLOUD_STATE.pulling) return;
  /* 正在输入框里打字时跳过本轮轮询，避免重建页面打断；失焦后会立刻补拉 */
  var ae = document.activeElement;
  if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) &&
      CLOUD_STATE.lastLocalEdit && Date.now() - CLOUD_STATE.lastLocalEdit < 60000) return;
  CLOUD_STATE.pulling = true;
  try {
    var r = await CLOUD.database.from('vbd_class_state')
      .select('id,payload,rev,updated_at').eq('id', 1).maybeSingle();
    if (r.error) throw new Error(r.error.message || '云端读取失败');
    CLOUD_STATE.lastPull = Date.now();
    var row = r.data;
    if (!row || !Number(row.rev) || !row.payload || !Object.keys(row.payload).length) {
      CLOUD_STATE.rev = row ? (Number(row.rev) || 0) : 0;
      CLOUD_STATE.base = null;
      cloudPush();
      return;
    }
    var rv = Number(row.rev) || 0;
    if (rv > CLOUD_STATE.rev || !CLOUD_STATE.base) {
      var remote = row.payload, local = cloudDeep(S), first = !CLOUD_STATE.base;
      var merged = first ? cloudFirstMerge(local, remote)
                         : cloudMergeLocal(CLOUD_STATE.base, local, remote);
      /* 首次拉取额外保护：电脑刚导入的名单，不被云端空名单覆盖 */
      var hasLocalChanges = JSON.stringify(merged) !== JSON.stringify(remote);
      S = Object.assign(typeof defaults === 'function' ? defaults() : {}, merged);
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
      /* 共同祖先更新为本次读到的远端；本端多出来的改动马上合并推回去 */
      CLOUD_STATE.base = cloudDeep(remote);
      CLOUD_STATE.rev = rv;
      CLOUD_STATE.lastSyncAt = Date.now();
      cloudSafeRender();
      if (hasLocalChanges) cloudSchedulePush();
    }
    cloudSet('ok', '云端已同步 · 版本 ' + CLOUD_STATE.rev + ' · ' + new Date().toLocaleTimeString('zh-CN'));
  } catch (e) {
    cloudSet('err', '云端连接失败：' + (e.message || '网络异常') + '（请从正式网址打开）');
  } finally {
    CLOUD_STATE.pulling = false;
  }
}

function cloudStartTimers() {
  if (CLOUD_STATE.pullTimer) clearInterval(CLOUD_STATE.pullTimer);
  CLOUD_STATE.pullTimer = setInterval(function () { if (!document.hidden) cloudPull(); }, 3000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) cloudPull(); });
  window.addEventListener('focus', function () {
    if (Date.now() - CLOUD_STATE.lastPull > 1200) cloudPull();
  });
  /* 输入框失焦＝刚录完一条，立刻补拉一次，学生/教师的数据约 3 秒内互通 */
  document.addEventListener('focusout', function () { setTimeout(cloudPull, 80); });
  window.addEventListener('online', function () { cloudPull(); cloudPush(); });
  window.addEventListener('offline', function () { cloudSet('err', '网络已断开，数据暂存本机'); });
}

/* ---------- 会话与登录 ---------- */
async function cloudRestoreAuth() {
  if (!CLOUD) return;
  try {
    var u = new URL(location.href);
    if (u.searchParams.has('code') || u.searchParams.has('error')) {
      var p = u.searchParams.get('provider');
      var fn = p === 'workbuddy' ? 'handleWorkBuddyCallback' : (p === 'wechat' ? 'handleWechatWebCallback' : null);
      if (fn && typeof CLOUD.auth[fn] === 'function') {
        var cb = await CLOUD.auth[fn]();
        if (cb && cb.error) toast('登录未完成：' + cb.error.message);
        else {
          ['code', 'state', 'provider'].forEach(function (k) { u.searchParams.delete(k); });
          history.replaceState(null, '', u.pathname + u.search + u.hash);
        }
      }
    }
    var s = await CLOUD.auth.getSession();
    CLOUD_STATE.session = (s && s.data) || null;
    if (CLOUD.auth.onAuthStateChange) {
      CLOUD.auth.onAuthStateChange(function (ev, sess) {
        CLOUD_STATE.session = sess || null;
        CLOUD_STATE.videoCache = {};
        cloudSet(CLOUD_STATE.status, CLOUD_STATE.msg);
      });
    }
  } catch (e) { CLOUD_STATE.session = null; }
}

function cloudAccount() {
  var u = CLOUD_STATE.session && (CLOUD_STATE.session.user || CLOUD_STATE.session);
  return (u && (u.email || u.phone || u.name || u.id)) || '当前账号';
}

function cloudSyncHTML() {
  var pending = Object.keys(CLOUD_STATE.dirty || {}).filter(function (k) { return k !== '__all__'; }).length;
  var t = CLOUD_STATE.lastSyncAt ? new Date(CLOUD_STATE.lastSyncAt).toLocaleTimeString('zh-CN') : '尚未同步';
  return '<div class="sync-lines">' +
    '<div><b>师生双向同步：</b>共用同一份云端课堂状态，约 3 秒一次。学生端输入的评价、自评、思考问题会到教师端；教师端改分、改观察量表、写反馈也会回学生端。<b>不登录也能同步这些数据</b>。</div>' +
    '<div><b>云端版本：</b>rev ' + CLOUD_STATE.rev + ' ｜ <b>最近同步：</b>' + esc(t) +
      ' ｜ <b>本端待上传字段：</b>' + pending + ' 项</div>' +
    '<div class="' + (CLOUD_STATE.status === 'ok' ? 'ok' : 'warn') + '">' + esc(CLOUD_STATE.msg || '—') + '</div>' +
    '<div class="row" style="margin-top:9px;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn sm" data-act="cloudSyncNow">🔄 立即同步</button>' +
      '<span class="muted" style="font-size:11.5px;">若从局域网 IP 或 GitHub Pages 打开，云服务会拒绝该来源，需改用正式网址。</span>' +
    '</div></div>';
}
function cloudOpenPanel() {
  var body;
  if (CLOUD_STATE.session) {
    body = '<div class="rule-note">已登录班级账号，标准示范与学生练习的视频 / 照片会保存到云端，任意设备打开本网址并登录后都能查看。</div>' +
      '<div class="cloud-line"><b>当前账号：</b>' + esc(cloudAccount()) + '</div>' +
      '<div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap;">' +
      '<button class="btn gray sm" data-act="cloudSignOut">退出登录</button>' +
      '<button class="btn ghost sm" data-act="closeModal">关闭</button></div>';
  } else {
    body = '<div class="rule-note"><b>名单、评分、观察量表、自评、思考问题、作业、素材上传记录已双向同步，无需登录</b>。<br>' +
      '视频 / 照片文件按平台规范需要登录「班级账号」后才能跨设备播放。<b>教师创建一次，学生输入同一账号登录一次，之后自动保持。</b></div>' +
      '<div class="cloud-form">' +
      '<label>班级邮箱</label><input id="cl-email" type="email" autocomplete="username" placeholder="例如 class2026@example.com">' +
      '<label>班级密码（教师自定，至少 6 位）</label><input id="cl-pwd" type="password" autocomplete="current-password" placeholder="全班共用同一个账号密码">' +
      '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px;">' +
      '<button class="btn sm" data-act="cloudSignIn">登录班级账号</button>' +
      '<button class="btn ghost sm" data-act="cloudSendOtp">首次创建 · 获取验证码</button></div>' +
      '<div id="cl-otp-row" style="display:none;margin-top:10px;">' +
      '<label>邮箱验证码（创建班级账号时需验证一次）</label><input id="cl-otp" inputmode="numeric" placeholder="6 位验证码">' +
      '<div style="margin-top:8px;"><button class="btn sm blue" data-act="cloudSignUp">完成创建并登录</button></div></div>' +
      '<div class="cloud-or">或</div>' +
      '<button class="btn ghost sm" data-act="cloudWbLogin">使用 WorkBuddy 登录（教师本人）</button>' +
      '</div>' +
      '<div class="muted" style="margin-top:10px;font-size:12px;">若邮箱验证码无法送达或登录方式未开启，请在 WorkBuddy 应用管理页开启对应登录方式。</div>';
  }
  openModal('<h3>☁ 云端与班级账号</h3>' +
    cloudSyncHTML() +
    body +
    '<div class="row no-print" style="justify-content:flex-end;margin-top:16px;"><button class="btn gray sm" data-act="closeModal">关闭</button></div>');
}

function clVal(id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; }

async function cloudSignIn() {
  var email = clVal('cl-email'), pwd = clVal('cl-pwd');
  if (!email || !pwd) { toast('请填写班级邮箱与密码'); return; }
  if (!CLOUD) { toast('云端未连接'); return; }
  var r = await CLOUD.auth.signInWithPassword({ email: email, password: pwd });
  if (r.error) { toast('登录失败：' + r.error.message); return; }
  CLOUD_STATE.session = r.data || (await CLOUD.auth.getSession()).data;
  CLOUD_STATE.videoCache = {};
  toast('已登录班级账号，视频可跨设备同步');
  cloudOpenPanel(); cloudSafeRender();
}

async function cloudSendOtp() {
  var email = clVal('cl-email'), pwd = clVal('cl-pwd');
  if (!/^\S+@\S+\.\S+$/.test(email)) { toast('请填写正确的班级邮箱'); return; }
  if (pwd.length < 6) { toast('班级密码至少 6 位'); return; }
  if (!CLOUD) { toast('云端未连接'); return; }
  var r = await CLOUD.auth.sendOtp({ email: email });
  if (r.error) { toast('验证码发送失败：' + r.error.message); return; }
  CLOUD_STATE.pendingOtp = {
    email: email, password: pwd,
    verificationId: r.data.verificationId,
    isExistingUser: !!r.data.isExistingUser
  };
  var row = document.getElementById('cl-otp-row'); if (row) row.style.display = 'block';
  toast('验证码已发送到 ' + email);
}

async function cloudSignUp() {
  var p = CLOUD_STATE.pendingOtp, code = clVal('cl-otp');
  if (!p || !code) { toast('请先获取验证码并填写'); return; }
  var args = {
    email: p.email, verificationId: p.verificationId,
    isExistingUser: p.isExistingUser, token: code
  };
  if (!p.isExistingUser) args.password = p.password;
  var r = await CLOUD.auth.verifyOtp(args);
  if (r.error) { toast('验证失败：' + r.error.message); return; }
  CLOUD_STATE.pendingOtp = null;
  var s = await CLOUD.auth.getSession();
  CLOUD_STATE.session = (s && s.data) || r.data || null;
  CLOUD_STATE.videoCache = {};
  toast('班级账号已创建并登录');
  cloudOpenPanel(); cloudSafeRender();
}

async function cloudWbLogin() {
  if (!CLOUD || !CLOUD.auth.signInWithOAuth) { toast('当前 SDK 不支持该登录方式'); return; }
  var back = new URL(location.href);
  back.pathname = '/';
  ['code', 'state', 'provider'].forEach(function (k) { back.searchParams.delete(k); });
  var r = await CLOUD.auth.signInWithOAuth({ provider: 'workbuddy', redirectTo: back.toString() });
  if (r.error) { toast('登录失败：' + r.error.message); return; }
  location.assign(r.data.url);
}

async function cloudSignOut() {
  if (!CLOUD) return;
  var r = await CLOUD.auth.signOut();
  if (r && r.error) { toast('退出失败：' + r.error.message); return; }
  CLOUD_STATE.session = null; CLOUD_STATE.videoCache = {};
  toast('已退出班级账号');
  cloudOpenPanel(); cloudSafeRender();
}

/* ---------- 云存储：视频 ---------- */
function cloudVideoReady() { return !!(CLOUD && CLOUD_STATE.session); }
function cloudVideoRef(key) { return (S && S.videoRefs && S.videoRefs[key]) || null; }
function cloudVideoIds() { return S && S.videoRefs ? Object.keys(S.videoRefs) : []; }
function cloudVideoClearCache() { CLOUD_STATE.videoCache = {}; }
function cloudSafeKey(k) { return String(k).replace(/[^a-zA-Z0-9_-]/g, '_'); }
function cloudVideoPath(key) {
  var u = CLOUD_STATE.session && (CLOUD_STATE.session.user || CLOUD_STATE.session);
  var id = u && u.id;
  if (!id || !CLOUD) return null;
  return CLOUD.storage.sharedPath(id, 'videos/' + cloudSafeKey(key) + '.bin');
}
function cloudExtractUrl(d) {
  if (!d) return null;
  if (typeof d === 'string') return d;
  return d.url || d.signedUrl || d.signed_url || d.downloadUrl ||
    (d.data && (typeof d.data === 'string' ? d.data : (d.data.url || d.data.signedUrl))) || null;
}

async function cloudPutVideo(key, file, cb) {
  var path = cloudVideoPath(key);
  if (!path) { cb('未登录班级账号', false); return; }
  try {
    var r = await CLOUD.storage.upload(path, file, {
      contentType: file.type || 'video/mp4', upsert: true
    });
    if (r && r.error) { cb('云端上传失败：' + r.error.message, false); return; }
    if (!S.videoRefs) S.videoRefs = {};
    S.videoRefs[key] = {
      path: path, size: file.size, ts: Date.now(),
      type: /^image\//i.test(file.type || '') ? 'image' : 'video'
    };
    delete CLOUD_STATE.videoCache[key];
    if (typeof saveState === 'function') saveState();
    cb('视频已上云 · 任意设备登录后可播放', true);
  } catch (e) { cb('云端上传失败：' + (e.message || '网络异常'), false); }
}

function cloudGetVideoURL(key, cb) {
  var ref = cloudVideoRef(key);
  if (!ref || !ref.path) { cb(null); return; }
  if (!cloudVideoReady()) { cb(null, '云端已有该视频，请先点右上角「班级登录」后播放'); return; }
  var cached = CLOUD_STATE.videoCache[key];
  if (cached && cached.exp > Date.now() + 60000) { cb(cached.url); return; }
  (async function () {
    try {
      var r = await CLOUD.storage.createSignedUrl(ref.path, 3600);
      var u = cloudExtractUrl(r && r.data);
      if (!u) throw new Error('无法取得播放地址');
      CLOUD_STATE.videoCache[key] = { url: u, exp: Date.now() + 3600000 };
      cb(u);
    } catch (e) {
      try {
        var d = await CLOUD.storage.download(ref.path);
        var blob = d && (d.data || d);
        if (blob && blob.size) { cb(URL.createObjectURL(blob)); return; }
      } catch (e2) {}
      cb(null, '云端视频读取失败：' + (e.message || '请重新登录或刷新'));
    }
  })();
}

function cloudDelVideo(key) {
  var ref = cloudVideoRef(key);
  if (!ref || !ref.path) return;
  if (!cloudVideoReady()) return;
  try { CLOUD.storage.remove([ref.path]); } catch (e) {}
  if (S.videoRefs) { delete S.videoRefs[key]; if (typeof saveState === 'function') saveState(); }
  delete CLOUD_STATE.videoCache[key];
}

/* ---------- 启动 ---------- */
async function cloudInit() {
  /* 本地自检页可跳过真实云端请求，避免离线环境产生噪声 */
  if (window.__VBD_SELFTEST__) { cloudSet('off', '自检模式：已跳过云端连接'); return; }
  if (!window.WorkBuddyCloud || !WorkBuddyCloud.createWorkBuddyCloud) {
    cloudSet('off', '云服务组件未加载（需联网），当前仅本机保存'); return;
  }
  try {
    CLOUD = WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: publicConfig.endpoint,
      oauthRelayBaseUrl: publicConfig.oauthRelayBaseUrl,
      publishableKey: publicConfig.publishableKey
    });
    CLOUD_STATE.on = true;
  } catch (e) {
    cloudSet('off', '云服务初始化失败：' + e.message); return;
  }
  await cloudRestoreAuth();
  cloudStartTimers();
  await cloudPull();
}

/* 云端相关按钮（独立于 app.js 的委托，避免改动主逻辑） */
document.addEventListener('click', function (e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  var a = el.dataset.act;
  if (a === 'cloudPanel') cloudOpenPanel();
  else if (a === 'cloudSyncNow') cloudSyncNow();
  else if (a === 'cloudSignIn') cloudSignIn();
  else if (a === 'cloudSendOtp') cloudSendOtp();
  else if (a === 'cloudSignUp') cloudSignUp();
  else if (a === 'cloudWbLogin') cloudWbLogin();
  else if (a === 'cloudSignOut') cloudSignOut();
  else if (a === 'videoRefresh' && typeof videoSyncRefresh === 'function') videoSyncRefresh();
});

cloudInit();
