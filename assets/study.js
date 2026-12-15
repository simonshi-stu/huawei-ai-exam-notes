// 作答记录（全站共享）：存在浏览器 localStorage，键 q1-study-v2。结构见 site/README.md。
(function () {
  var KEY = 'q1-study-v2', OLD = 'q1-quiz-v1', MAXH = 10;
  var LABEL = { todo: '没做过', wrong: '答错', lucky: '侥幸对', skip: '不会', review: '复习中', mastered: '已掌握' };
  var CONF = { sure: '确定', unsure: '不太确定', guess: '蒙的', none: '不会' };
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function day(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  // lists：每个题单的快照和位置 { 题单id: { keys, at, drawn } }；resume：上次停下的 { list, at }
  function fresh() { return { v: 2, q: {}, days: {}, goal: 20, pos: {}, order: {}, scope: 'all', status: 'any', shuffle: false, lists: {}, resume: null }; }
  function normalize(s) {
    var f = fresh();
    for (var k in f) if (s[k] === undefined) s[k] = f[k];
    return s;
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s || s.v !== 2 || typeof s.q !== 'object') {
      s = fresh();
      // 迁移旧版刷题进度
      try {
        var o = JSON.parse(localStorage.getItem(OLD));
        if (o && o.ans) {
          Object.keys(o.ans).forEach(function (k) {
            s.q[k] = { h: [{ t: Date.now(), p: o.ans[k].p || '', c: 'sure', r: o.ans[k].ok ? 'ok' : 'wrong' }] };
          });
          save(s);
        }
      } catch (e) { /* 忽略 */ }
    }
    return normalize(s);
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
  }

  // 记一次作答。pick：所选字母排序后拼接；conf：sure/unsure/guess/none；answer：参考答案
  function record(s, key, pick, conf, answer) {
    var r = conf === 'none' ? 'skip' : pick !== answer ? 'wrong' : conf === 'sure' ? 'ok' : 'lucky';
    var rec = s.q[key] || (s.q[key] = { h: [] });
    rec.h.push({ t: Date.now(), p: pick, c: conf, r: r });
    if (rec.h.length > MAXH) rec.h = rec.h.slice(-MAXH);
    var d = day();
    s.days[d] = (s.days[d] || 0) + 1;
    save(s);
    return r;
  }

  // 状态规则在 studycore.js（与随机抽题、题目目录共用）
  var Core = window.StudyCore;
  var status = Core.status, needsReview = Core.needsReview;
  function last(s, key) { var r = s.q[key]; return r && r.h.length ? r.h[r.h.length - 1] : null; }

  function streak(s) {
    var d = new Date(), n = 0;
    if (!s.days[day(d)]) d.setDate(d.getDate() - 1);
    while (s.days[day(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function today(s) { return s.days[day()] || 0; }

  function ago(t) {
    var m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return '刚刚';
    if (m < 60) return m + ' 分钟前';
    if (m < 1440) return Math.round(m / 60) + ' 小时前';
    return Math.round(m / 1440) + ' 天前';
  }

  // 导出 / 导入（导入是合并：同一道题的历史按时间合并去重）
  function exportFile(s) {
    var blob = new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'huawei-ai-exam-notes-记录-' + day().replace(/-/g, '') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function merge(s, incoming) {
    if (!incoming || incoming.v !== 2 || typeof incoming.q !== 'object') throw new Error('不是本站导出的记录文件');
    var added = 0;
    Object.keys(incoming.q).forEach(function (k) {
      var src = (incoming.q[k] && incoming.q[k].h) || [];
      var rec = s.q[k] || (s.q[k] = { h: [] });
      var seen = {};
      rec.h.forEach(function (e) { seen[e.t + e.p + e.r] = 1; });
      src.forEach(function (e) {
        if (e && e.t && !seen[e.t + e.p + e.r]) { rec.h.push({ t: e.t, p: e.p || '', c: e.c || 'sure', r: e.r || 'wrong' }); added++; }
      });
      rec.h.sort(function (a, b) { return a.t - b.t; });
      if (rec.h.length > MAXH) rec.h = rec.h.slice(-MAXH);
    });
    Object.keys(incoming.days || {}).forEach(function (d) { s.days[d] = Math.max(s.days[d] || 0, incoming.days[d] || 0); });
    if (incoming.goal && !incoming.partial) s.goal = incoming.goal;
    save(s);
    return added;
  }

  // 从网址导入一份记录文件（本机构建里附带的一次性导入），合并规则同 merge
  function importUrl(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('读不到 ' + url); return r.json(); })
      .then(function (data) { return merge(load(), data); });
  }

  // 记录管理面板：导出 / 导入 / 清空
  function mountDataPanel(el, onChange) {
    el.innerHTML = '<p class="data-note">作答记录只保存在这个浏览器里，换设备、换浏览器或清理浏览器数据都会丢失。建议隔一段时间点「导出」存一份。</p>'
      + '<div class="data-btns"><button type="button" class="btn-ghost" data-act="export">导出记录</button>'
      + '<label class="btn-ghost file-btn">导入记录<input type="file" accept=".json,application/json" hidden></label>'
      + '<button type="button" class="btn-text danger" data-act="reset">清空记录</button></div><p class="data-msg muted"></p>';
    var msg = el.querySelector('.data-msg');
    el.querySelector('[data-act=export]').onclick = function () { exportFile(load()); msg.textContent = '已导出。'; };
    el.querySelector('input[type=file]').onchange = function (e) {
      var f = e.target.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try {
          var s = load();
          var n = merge(s, JSON.parse(rd.result));
          msg.textContent = '导入完成，合并了 ' + n + ' 条作答。';
          onChange && onChange();
        } catch (err) { msg.textContent = '导入失败：' + err.message; }
        e.target.value = '';
      };
      rd.readAsText(f);
    };
    el.querySelector('[data-act=reset]').onclick = function () {
      if (!confirm('确定清空全部作答记录？此操作不能撤销。')) return;
      if (!confirm('再确认一次：清空后，答题历史、复习队列、连续天数都会归零。')) return;
      var g = load().goal;
      var s = fresh(); s.goal = g; save(s);
      msg.textContent = '已清空。';
      onChange && onChange();
    };
  }

  // 在知识卡页、场次页的题目上标出自己的作答状态（元素带 data-qkey）
  function decorate() {
    var s = load();
    var els = document.querySelectorAll('[data-qkey]');
    if (!els.length) return;
    var total = 0, mastered = 0, done = 0;
    els.forEach(function (el) {
      var k = el.getAttribute('data-qkey'), st = status(s, k), l = last(s, k);
      total++; if (st !== 'todo') done++; if (st === 'mastered') mastered++;
      var old = el.querySelector('.my-status'); if (old) old.remove();
      if (st === 'todo') return;
      var chip = document.createElement('span');
      chip.className = 'my-status st-' + st;
      chip.title = '最近一次：' + ago(l.t) + '，把握：' + CONF[l.c];
      chip.textContent = '我：' + (l.p || '—') + ' · ' + LABEL[st];
      (el.querySelector('.q-head') || el).appendChild(chip);
    });
    var box = document.getElementById('my-progress');
    if (box) box.innerHTML = '这张卡的题我做过 <b>' + done + '</b> / ' + total + '，已掌握 <b>' + mastered + '</b>'
      + ' <a class="btn-mini" href="../quiz.html?list=' + encodeURIComponent('card:' + box.getAttribute('data-card')) + '">练这张卡的题</a>';
  }

  window.Study = {
    KEY: KEY, LABEL: LABEL, CONF: CONF, load: load, save: save, record: record, status: status,
    needsReview: needsReview, last: last, streak: streak, today: today, day: day, ago: ago,
    exportFile: exportFile, merge: merge, importUrl: importUrl, fresh: fresh, mountDataPanel: mountDataPanel, decorate: decorate,
  };
  if (document.readyState !== 'loading') decorate(); else document.addEventListener('DOMContentLoaded', decorate);
})();
