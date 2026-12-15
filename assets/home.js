// 机考练习首页和场次页：继续刷题、三个数字、场次的最近得分和要复习数
window.QBank.ready.then(function (B) {
  var I = window.QIDX, St = window.Study, C = window.StudyCore;
  var bs = document.getElementById('bank-state');
  if (bs) bs.innerHTML = B.source ? window.QBank.staleBanner(B) : window.QBank.notice();
  var S = St.load();
  var $ = function (id) { return document.getElementById(id); };
  var byKey = {}; I.qs.forEach(function (q) { byKey[q.k] = q; });
  function md(d) { var m = /^(\d+)-(\d+)-(\d+)$/.exec(d || ''); return m ? (+m[2]) + ' 月 ' + (+m[3]) + ' 日' : d; }
  function q(list, at) { return 'quiz.html?list=' + encodeURIComponent(list) + (at ? '&at=' + at : ''); }

  // 每场：最近得分（最近一次作答答对的题的分数之和）、要复习数
  function paperStat(p) {
    var got = 0, tried = 0, rev = 0;
    p.keys.forEach(function (k) {
      var st = C.status(S, k);
      if (st !== 'todo') tried++;
      if (C.lastCorrect(S, k)) got += byKey[k].sc || 0;
      if (C.needsReview(st)) rev++;
    });
    return { got: got, tried: tried, rev: rev };
  }

  // ---------- 首页 ----------
  if ($('go-continue')) {
    var done = 0, mastered = 0, review = 0;
    I.qs.forEach(function (x) { var st = C.status(S, x.k); if (st !== 'todo') done++; if (st === 'mastered') mastered++; if (C.needsReview(st)) review++; });
    $('k-done').textContent = done; $('k-mastered').textContent = mastered; $('k-review').textContent = review;

    var r = S.resume;
    if (r && r.list && r.at && byKey[r.at]) {
      $('go-continue').href = q(r.list, r.at);
      $('resume-info').textContent = '上次停在 ' + md(byKey[r.at].d) + ' 第 ' + byKey[r.at].i + ' 题';
    } else {
      var first = I.qs.filter(function (x) { return C.status(S, x.k) === 'todo'; })[0];
      if (first) { $('go-continue').href = q('all', first.k); $('resume-info').textContent = '从没做过的第一题开始'; }
    }
    $('go-review').textContent = '只练要复习的题（' + review + '）';

    var tb = document.querySelector('#recent-papers tbody');
    tb.innerHTML = I.papers.slice(0, 5).map(function (p) {
      var s = paperStat(p);
      return '<tr><td>' + p.date + '</td><td>' + p.keys.length + '</td>'
        + '<td>' + (s.tried ? '<b>' + s.got + '</b> / ' + p.total : '<span class="muted">没做过</span>') + '</td>'
        + '<td>' + (s.rev ? '<a class="rev" href="' + q('review:' + p.id) + '&fresh=1">' + s.rev + '</a>' : '0') + '</td>'
        + '<td><a class="btn-mini" href="' + q('paper:' + p.id) + '">进入</a></td></tr>';
    }).join('');
  }

  // ---------- 场次页 ----------
  var all = document.getElementById('all-papers');
  if (all) {
    var bySid = {}; I.papers.forEach(function (p) { bySid[p.id] = p; });
    all.querySelectorAll('tr[data-sid]').forEach(function (tr) {
      var p = bySid[tr.getAttribute('data-sid')];
      var s = paperStat(p);
      tr.querySelector('.score').innerHTML = s.tried ? '<b>' + s.got + '</b> / ' + p.total : '<span class="muted">没做过</span>';
      tr.querySelector('.rev').innerHTML = s.rev ? '<a class="rev" href="../' + q('review:' + p.id) + '&fresh=1">' + s.rev + '</a>' : '0';
    });
  }
});
