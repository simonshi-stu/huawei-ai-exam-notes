// 知识卡方块上补「我做过几题、要复习几题」（考过几次在构建时已写好）
(function () {
  var I = window.QIDX, St = window.Study, C = window.StudyCore;
  if (!I) return;
  var S = St.load();
  document.querySelectorAll('.my-card[data-card]').forEach(function (el) {
    var c = I.cards[el.getAttribute('data-card')];
    if (!c) return;
    var done = 0, rev = 0;
    c.keys.forEach(function (k) { var st = C.status(S, k); if (st !== 'todo') done++; if (C.needsReview(st)) rev++; });
    el.innerHTML = ' · 我做过 ' + done + ' 题' + (rev ? ' · <b class="rev">要复习 ' + rev + '</b>' : '');
  });
})();
