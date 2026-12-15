// 题目行：题目目录页和知识卡页「考过这张卡的题」用同一种行样式。依赖 qindex.js、studycore.js、study.js、qbank.js
// 没导入题库时题干一栏显示「导入题库后显示」，其他列照常
(function () {
  var I = window.QIDX, St = window.Study, C = window.StudyCore;
  var root = document.body.dataset.root || './';
  var Q = root + 'q1/';
  var byKey = {}; I.qs.forEach(function (q) { byKey[q.k] = q; });
  var paperName = {}; I.papers.forEach(function (p) { paperName[p.id] = p.name; });
  var ICON = { todo: '○', wrong: '✗', lucky: '✓', skip: '?', review: '↻', mastered: '✓' };
  var RES = { ok: '确定答对', lucky: '侥幸对', wrong: '答错', skip: '不会' };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(d) { var m = /^(\d+)-(\d+)-(\d+)$/.exec(d || ''); return m ? (+m[2]) + ' 月 ' + (+m[3]) + ' 日' : d; }
  function qUrl(list, k) { return Q + 'quiz.html?list=' + encodeURIComponent(list) + (k ? '&at=' + k : ''); }

  function head() {
    return '<div class="qrow qrow-head" aria-hidden="true"><span class="qr-st"></span><span class="qr-no">题号</span><span class="qr-text">题干</span>'
      + '<span class="qr-type">题型</span><span class="qr-card">知识点</span><span class="qr-cat">分类</span><span class="qr-hot">考过</span><span class="qr-last">我上次</span></div>';
  }
  function row(q, S, list) {
    var st = C.status(S, q.k), l = St.last(S, q.k);
    return '<div class="qrow st-' + st + '" data-href="' + qUrl(list, q.k) + '">'
      + '<span class="qr-st st-' + st + '" title="' + C.LABEL[st] + '">' + ICON[st] + '</span>'
      + '<a class="qr-no" href="' + qUrl(list, q.k) + '">' + md(q.d) + ' 第 ' + q.i + ' 题</a>'
      + '<span class="qr-text">' + (q.pv || '<span class="muted qr-locked">导入题库后显示</span>') + '</span>'
      + '<span class="qr-type">' + (q.m ? '多选' : '单选') + '</span>'
      + '<a class="qr-card" href="' + Q + 'cards/' + q.c + '.html">' + esc(q.ct) + '</a>'
      + '<span class="qr-cat">' + esc(q.cat) + '</span>'
      + '<span class="qr-hot" title="这个知识点考过的次数">' + q.cn + ' 次</span>'
      + '<span class="qr-last">' + (l ? St.ago(l.t) + ' · <b class="rt-' + l.r + '">' + RES[l.r] + '</b>' : '<span class="muted">—</span>') + '</span>'
      + '</div>';
  }
  // 整行可点：点到行内其他链接时走那个链接
  function bind(el) {
    el.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      var r = e.target.closest('.qrow[data-href]');
      if (r) location.href = r.getAttribute('data-href');
    });
  }

  window.QRows = { byKey: byKey, head: head, row: row, bind: bind, qUrl: qUrl, md: md, esc: esc, paperName: paperName };

  // 知识卡页底部的列表
  var box = document.getElementById('card-qrows');
  if (box) window.QBank.ready.then(function () {
    var S = St.load();
    var keys = (box.getAttribute('data-keys') || '').split(',').filter(function (k) { return byKey[k]; });
    var list = box.getAttribute('data-list');
    box.innerHTML = keys.length ? head() + keys.map(function (k) { return row(byKey[k], S, list); }).join('') : '<p class="muted">暂无。</p>';
    bind(box);
  });
})();
