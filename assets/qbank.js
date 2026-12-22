// 题库：题目从哪里来。
//   本机构建：q1/quiz-data.js 直接带题库（window.QBANK_LOCAL）。
//   公开构建：用户在「题库」页导入自己的题库文件，存进这个浏览器的 IndexedDB。
// 两种方式的题库格式相同（site/private/question-bank-<日期>.json），页面代码只认 QBank.ready。
// 题号一律是网站自己的编号 <考试日期>-q<题号>；题库里另带 srcKey（原编号），只用来迁移旧的作答记录。
// 纯函数（校验、对照、补全、迁移）在 Node 里可 require，测试见 tools/test-qbank.js。
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QBankCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  var FORMAT = 'q1-question-bank';
  var VERSIONS = [1];
  // 公开题目索引里允许的字段（check_public.js 用同一份清单，多一个就不发布）
  var INDEX_FIELDS = {
    top: ['v', 'gen', 'hash', 'cats', 'cards', 'papers', 'qs'],
    q: ['k', 'd', 'i', 'm', 'sc', 'c'],
    paper: ['id', 'd'],
    card: ['t', 'cat', 'n', 'keys'],
  };
  var Q_FIELDS = ['key', 'srcKey', 'session', 'index', 'type', 'score', 'stem', 'stemPreview', 'stemText', 'options', 'answer', 'verdicts', 'oneLine', 'dispute', 'medium', 'card', 'relatedCards'];

  // 题号集合的指纹（FNV-1a，只用来比较，不做安全用途）
  function keysHash(keys) {
    var s = keys.slice().sort().join(','), h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8) + '-' + keys.length;
  }
  // 场次编号：题号去掉末尾的 -qNN
  function sessionOf(key) { return String(key).replace(/-q\d+$/, ''); }

  // 导入前校验。返回 { ok, errors: [文字], summary }。任何一条不过都拒绝导入。
  function validateBank(bank, index) {
    var errors = [];
    if (!bank || typeof bank !== 'object') return { ok: false, errors: ['不是题库文件（读不出 JSON 对象）'] };
    if (bank.format !== FORMAT) errors.push('不是本站的题库文件（format 应为 ' + FORMAT + '）');
    if (VERSIONS.indexOf(bank.version) < 0) errors.push('题库格式版本 ' + bank.version + ' 不认识，本站认识的版本：' + VERSIONS.join('、'));
    if (!Array.isArray(bank.questions)) { errors.push('题库里没有 questions 列表'); return { ok: false, errors: errors }; }
    if (errors.length) return { ok: false, errors: errors };

    var idx = {}; index.qs.forEach(function (q) { idx[q.k] = q; });
    var seen = {}, extra = [], dup = [], bad = [], diff = [];
    bank.questions.forEach(function (q, n) {
      if (!q || !q.key) { bad.push('第 ' + (n + 1) + ' 条没有 key'); return; }
      if (seen[q.key]) { dup.push(q.key); return; }
      seen[q.key] = 1;
      var x = idx[q.key];
      if (!x) { extra.push(q.key); return; }
      var miss = Q_FIELDS.filter(function (f) { return q[f] === undefined; });
      if (miss.length) bad.push(q.key + ' 缺字段 ' + miss.join('、'));
      else if (!Array.isArray(q.options) || !q.options.length || !q.answer) bad.push(q.key + ' 没有选项或答案');
      if (x.i !== q.index || (x.m ? 'multi' : 'single') !== q.type || x.sc !== q.score || sessionOf(x.k) !== q.session) diff.push(q.key);
    });
    var missing = index.qs.filter(function (q) { return !seen[q.k]; }).map(function (q) { return q.k; });
    var list = function (a) { return a.slice(0, 12).join('、') + (a.length > 12 ? ' 等 ' + a.length + ' 道' : ''); };
    if (missing.length) errors.push('线上题目索引有、题库里没有的题 ' + missing.length + ' 道：' + list(missing));
    if (extra.length) errors.push('题库里有、线上题目索引没有的题 ' + extra.length + ' 道：' + list(extra));
    if (dup.length) errors.push('题库里重复的题号：' + list(dup));
    if (bad.length) errors.push('内容不完整：' + list(bad));
    if (diff.length) errors.push('场次、题序、题型或分值和索引不一致：' + list(diff));
    if (bank.questionCount !== bank.questions.length) errors.push('文件写的题数 ' + bank.questionCount + ' 和实际条数 ' + bank.questions.length + ' 不一致');
    if (bank.questions.length !== index.qs.length) errors.push('题数不一致：题库 ' + bank.questions.length + ' 道，线上题目索引 ' + index.qs.length + ' 道');
    return { ok: !errors.length, errors: errors, summary: { count: bank.questions.length, version: bank.version, generatedAt: bank.generatedAt } };
  }

  // 已导入的题库和当前线上索引对照：same 一致；index-newer 线上多了题；bank-newer 题库多了题；mismatch 两边各有对方没有的
  function compareBank(bankKeys, index) {
    var b = {}; bankKeys.forEach(function (k) { b[k] = 1; });
    var i = {}; index.qs.forEach(function (q) { i[q.k] = 1; });
    var onlyIndex = index.qs.filter(function (q) { return !b[q.k]; }).length;
    var onlyBank = bankKeys.filter(function (k) { return !i[k]; }).length;
    var state = !onlyIndex && !onlyBank ? 'same' : onlyIndex && !onlyBank ? 'index-newer' : !onlyIndex && onlyBank ? 'bank-newer' : 'mismatch';
    return { state: state, onlyIndex: onlyIndex, onlyBank: onlyBank };
  }

  function dateName(d) { var m = /^(\d+)-(\d+)-(\d+)$/.exec(d || ''); return m ? m[1] + '年' + (+m[2]) + '月' + (+m[3]) + '日' : (d || ''); }

  // 用知识卡信息补全索引（两种构建都走这一步）：p 场次、c 主卡、rc 相关卡、ct 卡名、cat 分类、cn 卡考过几次、_i 原顺序
  function enrichIndex(index) {
    index.qs.forEach(function (q, n) {
      var cs = q.c || [], c = index.cards[cs[0]];
      q.p = sessionOf(q.k); q.rc = cs.slice(1); q.c = cs[0] || ''; q._i = n;
      q.ct = c ? c.t : q.c; q.cat = c ? c.cat : ''; q.cn = c ? c.n : 0;
      q.pv = ''; q.pt = '';
    });
    var bySid = {};
    index.qs.forEach(function (q) { (bySid[q.p] = bySid[q.p] || []).push(q); });
    index.papers.forEach(function (p) {
      var qs = bySid[p.id] || [];
      p.date = p.d;
      p.keys = qs.map(function (q) { return q.k; });
      p.total = qs.reduce(function (s, q) { return s + (q.sc || 0); }, 0);
      p.name = dateName(p.d);
    });
    return index;
  }
  // 题库可用后：题干预览、搜索用的纯文本补进索引；返回刷题页用的逐题数据。
  // withNames：本机构建用题库里的场次名（含「模拟」等），公开站只用日期
  function applyBank(index, bank, withNames) {
    var byKey = {}; bank.questions.forEach(function (q) { byKey[q.key] = q; });
    index.qs.forEach(function (q) { var b = byKey[q.k]; if (b) { q.pv = b.stemPreview; q.pt = b.stemText; } });
    if (withNames) {
      var names = {}; (bank.papers || []).forEach(function (p) { names[p.id] = p.name; });
      index.papers.forEach(function (p) { if (names[p.id]) p.name = names[p.id]; });
    }
    var full = {};
    bank.questions.forEach(function (q) {
      full[q.key] = { st: q.stem, op: q.options, v: q.verdicts, a: q.answer, o: q.oneLine, s: q.solution || '', e: q.explain || '', d: q.dispute, md: q.medium ? 1 : 0 };
    });
    return full;
  }

  // 原编号 → 新编号的对照（来自题库的 srcKey）。场次对照由题号推出。
  function keyMapOf(bank) {
    var keys = {}, sessions = {};
    bank.questions.forEach(function (q) {
      if (!q.srcKey || q.srcKey === q.key) return;
      keys[q.srcKey] = q.key;
      sessions[sessionOf(q.srcKey)] = sessionOf(q.key);
    });
    return { keys: keys, sessions: sessions };
  }
  // 作答记录里还有没有原编号
  function needsMigration(study, map) {
    if (!study || !study.q) return false;
    for (var k in study.q) if (map.keys[k]) return true;
    var ls = study.lists || {};
    for (var id in ls) if (listIdMap(id, map) !== id) return true;
    return !!(study.resume && map.keys[study.resume.at]);
  }
  function listIdMap(id, map) {
    var i = id.indexOf(':');
    if (i < 0) return id;
    var kind = id.slice(0, i), arg = id.slice(i + 1);
    if ((kind === 'paper' || kind === 'review') && map.sessions[arg]) return kind + ':' + map.sessions[arg];
    if (kind === 'filter') {
      return kind + ':' + arg.replace(/(^|&)paper=([^&]*)/, function (m, pre, v) {
        var s = map.sessions[decodeURIComponent(v)];
        return s ? pre + 'paper=' + encodeURIComponent(s) : m;
      });
    }
    return id;
  }
  // 把作答记录（q1-study-v2）里的原编号换成新编号。不改动传入的对象，返回 { study, moved }。
  // 同一道题两种编号都有记录时合并历史（按时间去重，保留最近 10 次）。
  function migrateStudy(study, map) {
    var s = JSON.parse(JSON.stringify(study));
    var mk = function (k) { return map.keys[k] || k; };
    var q = {}, moved = 0;
    Object.keys(s.q || {}).forEach(function (k) {
      var nk = mk(k);
      if (nk !== k) moved++;
      var h = ((s.q[k] && s.q[k].h) || []).slice();
      if (q[nk]) {
        var seen = {};
        q[nk].h.forEach(function (e) { seen[e.t + '|' + e.p + '|' + e.r] = 1; });
        h.forEach(function (e) { if (!seen[e.t + '|' + e.p + '|' + e.r]) q[nk].h.push(e); });
        q[nk].h.sort(function (a, b) { return a.t - b.t; });
        if (q[nk].h.length > 10) q[nk].h = q[nk].h.slice(-10);
      } else q[nk] = { h: h };
    });
    s.q = q;
    var lists = {};
    Object.keys(s.lists || {}).forEach(function (id) {
      var m = s.lists[id] || {};
      if (m.keys) m.keys = m.keys.map(mk);
      if (m.drawn) m.drawn = m.drawn.map(mk);
      if (m.at) m.at = mk(m.at);
      lists[listIdMap(id, map)] = m;
    });
    s.lists = lists;
    if (s.resume) { s.resume = { list: listIdMap(s.resume.list || 'all', map), at: mk(s.resume.at) }; }
    return { study: s, moved: moved };
  }

  return {
    FORMAT: FORMAT, VERSIONS: VERSIONS, INDEX_FIELDS: INDEX_FIELDS, Q_FIELDS: Q_FIELDS,
    keysHash: keysHash, sessionOf: sessionOf, validateBank: validateBank, compareBank: compareBank,
    enrichIndex: enrichIndex, applyBank: applyBank, keyMapOf: keyMapOf, needsMigration: needsMigration, migrateStudy: migrateStudy,
  };
});

// ---------- 浏览器部分：IndexedDB 读写、作答记录迁移、QBank.ready ----------
(function () {
  if (typeof window === 'undefined') return;
  var Core = window.QBankCore, I = window.QIDX, St = window.Study;
  var DB = 'q1-question-bank', STORE = 'bank', ID = 'current';
  var BACKUP = 'q1-study-v2-before-renumber';
  var root = document.body ? document.body.dataset.root || './' : './';

  function open() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('这个浏览器不支持 IndexedDB，没法在线刷题'));
      var r = indexedDB.open(DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('打不开浏览器的本机数据库')); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(STORE, mode), st = t.objectStore(STORE), out;
        var r = fn(st);
        if (r) r.onsuccess = function () { out = r.result; };
        t.oncomplete = function () { db.close(); res(out); };
        t.onerror = t.onabort = function () { db.close(); rej(t.error || new Error('浏览器本机数据库读写失败')); };
      });
    });
  }
  function read() { return tx('readonly', function (s) { return s.get(ID); }); }
  function write(bank) {
    var meta = { version: bank.version, generatedAt: bank.generatedAt, questionCount: bank.questions.length, importedAt: Date.now(), keys: bank.questions.map(function (q) { return q.key; }) };
    return tx('readwrite', function (s) { s.put({ meta: meta, bank: bank }, ID); }).then(function () { return meta; });
  }
  function clear() { return tx('readwrite', function (s) { s.delete(ID); }); }

  // 旧的作答记录用的是原编号：有题库后自动换成新编号。换之前把旧记录整份备份到 localStorage（题库页可以下载）。
  function migrate(bank) {
    if (!St) return null;
    var map = Core.keyMapOf(bank), s = St.load();
    if (!Core.needsMigration(s, map)) return null;
    try { if (!localStorage.getItem(BACKUP)) localStorage.setItem(BACKUP, JSON.stringify({ savedAt: Date.now(), study: s })); } catch (e) { return { error: '备份旧记录失败，没有迁移：' + e.message }; }
    var r = Core.migrateStudy(s, map);
    St.save(r.study);
    return { moved: r.moved };
  }
  function backup() { try { return JSON.parse(localStorage.getItem(BACKUP) || 'null'); } catch (e) { return null; } }
  function downloadBackup() {
    var b = backup(); if (!b) return false;
    var blob = new Blob([JSON.stringify(b.study, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '作答记录-换编号前备份-' + new Date(b.savedAt).toISOString().slice(0, 10).replace(/-/g, '') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    return true;
  }

  if (I && !I._enriched) { Core.enrichIndex(I); I._enriched = true; }

  // ready：{ source: 'local' | 'browser' | null, meta, cmp, migrated }；有题库时 window.QUIZ 是逐题数据，QIDX 已补全题干预览
  var ready, current = null;
  // 导入作答记录之后调用：如果导入的是原编号的旧记录，马上换成新编号
  function migrateNow() { return current ? migrate(current) : null; }
  if (window.QBANK_LOCAL) {
    var LB = window.QBANK_LOCAL;
    current = LB;
    var mig0 = migrate(LB);
    window.QUIZ = Core.applyBank(I, LB, true);
    ready = Promise.resolve({ source: 'local', meta: { version: LB.version, generatedAt: LB.generatedAt, questionCount: LB.questions.length }, cmp: { state: 'same' }, migrated: mig0 });
  } else if (!I) {
    ready = Promise.resolve({ source: null });
  } else {
    ready = read().then(function (rec) {
      if (!rec || !rec.bank) return { source: null };
      current = rec.bank;
      var mig = migrate(rec.bank);
      var cmp = Core.compareBank(rec.meta.keys || [], I);
      window.QUIZ = Core.applyBank(I, rec.bank, false);
      return { source: 'browser', meta: rec.meta, cmp: cmp, migrated: mig };
    }, function (e) { return { source: null, error: e.message }; });
  }

  // 没导入题库时的一句说明（刷题页、题目目录、做题本共用）
  function notice(extra) {
    return '<div class="bank-notice"><p><b>这个浏览器里还没有题库。</b>网站不附带题目，导入你自己的题库文件后才能刷题。' + (extra || '') + '</p>'
      + '<a class="btn" href="' + root + 'q1/bank.html">导入题库</a></div>';
  }
  // 线上索引和导入的题库不一致：页面顶部提示
  function staleBanner(info) {
    if (!info || info.source !== 'browser' || info.cmp.state === 'same') return '';
    var t = info.cmp.state === 'index-newer'
      ? '线上题目索引比你导入的题库新（多了 ' + info.cmp.onlyIndex + ' 道题）。新题暂时看不到题干，重新导入最新的题库文件即可。'
      : info.cmp.state === 'bank-newer'
        ? '你导入的题库比线上题目索引新（多了 ' + info.cmp.onlyBank + ' 道题），多出的题等网站更新后才会显示。'
        : '你导入的题库和线上题目索引对不上（线上多 ' + info.cmp.onlyIndex + ' 道、题库多 ' + info.cmp.onlyBank + ' 道），建议重新导入。';
    return '<div class="bank-notice bank-stale"><p>' + t + '</p><a class="btn-ghost" href="' + root + 'q1/bank.html">去题库页重新导入</a></div>';
  }

  window.QBank = { ready: ready, read: read, write: write, clear: clear, migrate: migrate, migrateNow: migrateNow, backup: backup, downloadBackup: downloadBackup, notice: notice, staleBanner: staleBanner, Core: Core };
})();
