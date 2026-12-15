// 统计页：总进度、做题本、各状态分布、各分类掌握情况、薄弱知识卡、导入导出
window.QBank.ready.then(function (B) {
  var I = window.QIDX, St = window.Study, C = window.StudyCore;
  document.getElementById('bank-state').innerHTML = B.source ? window.QBank.staleBanner(B) : window.QBank.notice('做题本照常列出你的作答，点进题目要先导入题库。');
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ORDER = ['mastered', 'review', 'lucky', 'wrong', 'skip', 'todo'];
  var byKey = {}; I.qs.forEach(function (q) { byKey[q.k] = q; });
  var bySid = {}; I.papers.forEach(function (p) { bySid[p.id] = p; });
  var RES = { ok: '确定答对', lucky: '侥幸对', wrong: '答错', skip: '不会' };
  var q = function (list, at) { return 'quiz.html?list=' + encodeURIComponent(list) + (at ? '&at=' + at : ''); };
  var nbFilter = 'all';

  function render() {
    var S = St.load();
    var total = I.qs.length, cnt = { todo: 0, wrong: 0, lucky: 0, skip: 0, review: 0, mastered: 0 };
    var cats = {}, cards = {};
    I.cats.forEach(function (c) { cats[c] = { n: 0, done: 0, m: 0, rev: 0 }; });
    I.qs.forEach(function (x) {
      var st = C.status(S, x.k);
      cnt[st]++;
      var c = cats[x.cat] || (cats[x.cat] = { n: 0, done: 0, m: 0, rev: 0 });
      c.n++; if (st !== 'todo') c.done++; if (st === 'mastered') c.m++; if (C.needsReview(st)) c.rev++;
      var cd = cards[x.c] || (cards[x.c] = { id: x.c, t: x.ct, n: 0, bad: 0, rev: 0, done: 0 });
      cd.n++; if (st !== 'todo') cd.done++;
      if (C.needsReview(st)) cd.rev++;
      var rec = S.q[x.k];
      if (rec) rec.h.forEach(function (e) { if (e.r !== 'ok') cd.bad += e.r === 'wrong' ? 2 : 1; });
    });
    var done = total - cnt.todo, rev = cnt.wrong + cnt.lucky + cnt.skip + cnt.review;
    var pct = function (a, b) { return b ? Math.round(a * 1000 / b) / 10 : 0; };

    $('kpi').innerHTML =
      tile('总进度', done + '<small> / ' + total + '</small>', pct(done, total) + '% 的题做过', '') +
      tile('已掌握', cnt.mastered + '<small> 题</small>', '占全部 ' + pct(cnt.mastered, total) + '%', 'k-ok') +
      tile('要复习', rev + '<small> 题</small>', rev ? '<a href="' + q('review') + '&fresh=1">现在去刷 →</a>' : '没有要复习的题', 'k-warn') +
      tile('今日', St.today(S) + '<small> / ' + (S.goal || 20) + '</small>', '🔥 连续 ' + St.streak(S) + ' 天', 'k-sun');

    $('dist').innerHTML = '<div class="stack">' + ORDER.map(function (k) {
      return cnt[k] ? '<i class="st-' + k + '" style="flex:' + cnt[k] + '" title="' + C.LABEL[k] + ' ' + cnt[k] + '"></i>' : '';
    }).join('') + '</div><ul class="legend">' + ORDER.map(function (k) {
      return '<li><i class="st-' + k + '"></i><a href="problems.html?st=' + k + '">' + C.LABEL[k] + '</a> <b>' + cnt[k] + '</b></li>';
    }).join('') + '</ul>';

    $('cats').innerHTML = I.cats.map(function (name) {
      var c = cats[name];
      return '<tr><td><a href="problems.html?cat=' + encodeURIComponent(name) + '">' + esc(name) + '</a></td>'
        + '<td class="bar-cell"><div class="mbar"><i class="m" style="width:' + pct(c.m, c.n) + '%"></i><i class="d" style="width:' + pct(c.done - c.m, c.n) + '%"></i></div></td>'
        + '<td class="num">' + c.m + ' / ' + c.n + '</td><td class="num">' + c.done + '</td><td class="num">' + (c.rev ? '<a href="problems.html?st=review&cat=' + encodeURIComponent(name) + '">' + c.rev + '</a>' : '0') + '</td></tr>';
    }).join('');

    var weak = Object.keys(cards).map(function (k) { return cards[k]; })
      .filter(function (c) { return c.rev > 0 || c.bad > 0; })
      .sort(function (a, b) { return b.rev - a.rev || b.bad - a.bad; }).slice(0, 15);
    $('weak').innerHTML = weak.length ? weak.map(function (c) {
      return '<li><a href="cards/' + c.id + '.html">' + esc(c.t) + '</a><span class="muted">要复习 ' + c.rev + ' / ' + c.n + ' 题</span>'
        + '<a class="btn-mini" href="' + q('card:' + c.id) + '">练这张卡</a></li>';
    }).join('') : '<li class="muted">还没有薄弱的知识卡。</li>';

    var days = [], max = 1;
    for (var i = 13; i >= 0; i--) { var d = new Date(); d.setDate(d.getDate() - i); var k = St.day(d); var v = S.days[k] || 0; max = Math.max(max, v); days.push([k, v]); }
    $('days').innerHTML = days.map(function (x) {
      return '<div class="day" title="' + x[0] + '：' + x[1] + ' 题"><i style="height:' + Math.max(x[1] ? 6 : 2, Math.round(x[1] * 100 / max)) + '%"></i><span>' + x[0].slice(8) + '</span></div>';
    }).join('');
    $('goal').value = S.goal || 20;
    notebook(S);
  }
  function tile(label, big, sub, cls) { return '<div class="kpi ' + cls + '"><span class="lbl">' + label + '</span><b>' + big + '</b><span class="sub">' + sub + '</span></div>'; }

  // ---------- 做题本：每次作答（同一天同一场）一条，点开看逐题 ----------
  var NBF = [['all', '全部'], ['wrong', '答错'], ['lucky', '答对但没把握'], ['skip', '不会']];
  function notebook(S) {
    $('nb-filter').innerHTML = NBF.map(function (x) { return '<button type="button" data-f="' + x[0] + '"' + (x[0] === nbFilter ? ' class="on"' : '') + '>' + x[1] + '</button>'; }).join('');
    $('nb-filter').querySelectorAll('button').forEach(function (b) { b.onclick = function () { nbFilter = b.dataset.f; notebook(St.load()); }; });
    var groups = {};
    Object.keys(S.q).forEach(function (k) {
      var x = byKey[k]; if (!x) return;
      S.q[k].h.forEach(function (e) {
        var g = St.day(new Date(e.t)) + '|' + x.p;
        (groups[g] = groups[g] || []).push({ k: k, e: e, x: x });
      });
    });
    var keys = Object.keys(groups).sort().reverse();
    var html = keys.map(function (g) {
      var items = groups[g].sort(function (a, b) { return a.x.i - b.x.i || a.e.t - b.e.t; });
      var c = { ok: 0, lucky: 0, wrong: 0, skip: 0 }, score = 0;
      items.forEach(function (it) { c[it.e.r]++; if (it.e.r === 'ok' || it.e.r === 'lucky') score += it.x.sc || 0; });
      var shown = items.filter(function (it) { return nbFilter === 'all' || it.e.r === nbFilter; });
      if (!shown.length) return '';
      var parts = g.split('|'), p = bySid[parts[1]];
      return '<details class="nb-item"><summary><b>' + parts[0] + '</b> · ' + esc(p ? p.name : parts[1]) + ' · 做了 ' + items.length + ' 题，答对 ' + (c.ok + c.lucky)
        + (c.lucky ? '（其中没把握 ' + c.lucky + '）' : '') + '，答错 ' + c.wrong + (c.skip ? '，不会 ' + c.skip : '') + ' · 得分 ' + score + '</summary>'
        + '<table class="nb-table"><thead><tr><th>题</th><th>我选</th><th>结果</th><th>把握</th><th>知识点</th></tr></thead><tbody>'
        + shown.map(function (it) {
          return '<tr><td><a href="' + q('paper:' + it.x.p, it.k) + '">第 ' + it.x.i + ' 题</a></td><td>' + (it.e.p || '—') + '</td>'
            + '<td><b class="rt-' + it.e.r + '">' + RES[it.e.r] + '</b></td><td>' + (St.CONF[it.e.c] || '') + '</td>'
            + '<td><a href="cards/' + it.x.c + '.html">' + esc(it.x.ct) + '</a></td></tr>';
        }).join('') + '</tbody></table></details>';
    }).join('');
    $('notebook').innerHTML = html || '<p class="muted">还没有' + (nbFilter === 'all' ? '作答记录' : '这一类的题') + '。</p>';
  }

  $('goal').onchange = function () { var S = St.load(); S.goal = Math.max(1, Math.min(500, +this.value || 20)); St.save(S); render(); };
  St.mountDataPanel($('data-panel'), function () { window.QBank.migrateNow(); render(); });
  document.querySelectorAll('[data-import]').forEach(function (b) {
    b.onclick = function () {
      St.importUrl(b.getAttribute('data-import')).then(function (n) {
        window.QBank.migrateNow();
        b.insertAdjacentHTML('afterend', '<span class="muted small"> 导入完成，新增 ' + n + ' 条作答。</span>');
        render();
      }, function (e) { alert('导入失败：' + e.message); });
    };
  });
  render();
});
