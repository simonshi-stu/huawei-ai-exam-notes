// 题目目录：一行一题，筛选可叠加并写进网址，分页每页 50 行
// 没导入题库时：照常列出题号、题型、知识点，题干一栏显示「导入题库后显示」，顶部一句说明和「导入题库」按钮
window.QBank.ready.then(function (B) {
  var I = window.QIDX, St = window.Study, C = window.StudyCore, R = window.QRows;
  document.getElementById('bank-state').innerHTML = B.source ? window.QBank.staleBanner(B) : window.QBank.notice('下面照常列出题号和知识点，题干要导入后才显示。');
  var S = St.load();
  var $ = function (id) { return document.getElementById(id); };
  var PER = 50;
  var params = new URLSearchParams(location.search);
  var f = C.filterFromParams(params);
  var page = Math.max(1, +params.get('page') || 1);

  function opt(sel, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
  opt($('f-st'), '', '全部状态'); opt($('f-st'), 'review', '要复习（错 / 侥幸 / 不会 / 复习中）');
  C.ORDER.forEach(function (k) { opt($('f-st'), k, C.LABEL[k]); });
  opt($('f-cat'), '', '全部分类'); I.cats.forEach(function (c) { opt($('f-cat'), c, c); });
  opt($('f-card'), '', '全部知识点');
  Object.keys(I.cards).map(function (id) { return [id, I.cards[id]]; })
    .sort(function (a, b) { return a[1].cat.localeCompare(b[1].cat, 'zh') || b[1].n - a[1].n; })
    .forEach(function (x) { opt($('f-card'), x[0], x[1].cat + ' · ' + x[1].t + '（' + x[1].n + '）'); });
  opt($('f-paper'), '', '全部场次'); I.papers.forEach(function (p) { opt($('f-paper'), p.id, p.name); });
  opt($('f-type'), '', '单选和多选'); opt($('f-type'), 'single', '单选'); opt($('f-type'), 'multi', '多选');
  opt($('f-sort'), '', '按场次：新到旧'); opt($('f-sort'), 'hot', '按知识点考过的次数'); opt($('f-sort'), 'recent', '按上次作答时间');

  var ctl = { st: 'f-st', cat: 'f-cat', card: 'f-card', paper: 'f-paper', type: 'f-type', sort: 'f-sort', q: 'f-q' };
  Object.keys(ctl).forEach(function (k) { $(ctl[k]).value = f[k] || ''; });

  function query(p) { var q = C.filterToQuery(f); return q + (p > 1 ? (q ? '&' : '') + 'page=' + p : ''); }
  function sync(push) {
    var q = query(page);
    history[push ? 'pushState' : 'replaceState'](null, '', 'problems.html' + (q ? '?' + q : ''));
  }

  function render() {
    var rows = C.filterQs(I.qs, S, f);
    var pages = Math.max(1, Math.ceil(rows.length / PER));
    if (page > pages) page = pages;
    // 汇总随筛选变化
    var done = 0, mastered = 0, rev = 0;
    rows.forEach(function (q) { var st = C.status(S, q.k); if (st !== 'todo') done++; if (st === 'mastered') mastered++; if (C.needsReview(st)) rev++; });
    $('pb-total').textContent = '共 ' + I.qs.length + ' 题';
    $('pb-summary').innerHTML = '<span>筛出 <b>' + rows.length + '</b> 题</span><span>做过 <b>' + done + '</b></span><span class="ok">已掌握 <b>' + mastered + '</b></span><span class="warn">要复习 <b>' + rev + '</b></span>';
    var slice = rows.slice((page - 1) * PER, page * PER);
    var listId = 'filter:' + C.filterToQuery(f);
    $('pb-rows').innerHTML = slice.length ? R.head() + slice.map(function (q) { return R.row(q, S, listId); }).join('') : '<p class="qz-empty">没有符合条件的题。</p>';
    $('pb-start').href = 'quiz.html?list=' + encodeURIComponent(listId) + '&fresh=1';
    $('pb-start').classList.toggle('disabled', !rows.length);
    // 分页
    var h = '';
    if (pages > 1) {
      h += '<button type="button" data-p="' + (page - 1) + '"' + (page > 1 ? '' : ' disabled') + '>← 上一页</button>';
      for (var i = 1; i <= pages; i++) {
        if (i === 1 || i === pages || Math.abs(i - page) <= 2) h += '<button type="button" data-p="' + i + '"' + (i === page ? ' class="on" aria-current="page"' : '') + '>' + i + '</button>';
        else if (Math.abs(i - page) === 3) h += '<span>…</span>';
      }
      h += '<button type="button" data-p="' + (page + 1) + '"' + (page < pages ? '' : ' disabled') + '>下一页 →</button>';
    }
    $('pb-pager').innerHTML = h;
    $('pb-pager').querySelectorAll('button[data-p]').forEach(function (b) {
      b.onclick = function () { page = +b.dataset.p; sync(true); render(); window.scrollTo(0, $('pb-rows').offsetTop - 80); };
    });
  }

  var t;
  Object.keys(ctl).forEach(function (k) {
    var el = $(ctl[k]);
    var on = function () { f[k] = el.value.trim(); if (!f[k]) delete f[k]; page = 1; sync(false); render(); };
    if (k === 'q') el.oninput = function () { clearTimeout(t); t = setTimeout(on, 200); };
    else el.onchange = on;
  });
  $('f-clear').onclick = function () { f = {}; page = 1; Object.keys(ctl).forEach(function (k) { $(ctl[k]).value = ''; }); sync(false); render(); };
  R.bind($('pb-rows'));

  window.addEventListener('popstate', function () {
    var p = new URLSearchParams(location.search);
    f = C.filterFromParams(p); page = Math.max(1, +p.get('page') || 1);
    Object.keys(ctl).forEach(function (k) { $(ctl[k]).value = f[k] || ''; });
    render();
  });

  // 从题目页返回时回到原来的位置
  var SK = 'q1-pb-scroll';
  window.addEventListener('pagehide', function () { try { sessionStorage.setItem(SK, JSON.stringify({ u: location.search, y: window.scrollY })); } catch (e) { /* 忽略 */ } });
  render();
  sync(false);
  try {
    var saved = JSON.parse(sessionStorage.getItem(SK) || 'null');
    if (saved && saved.u === location.search) window.scrollTo(0, saved.y);
  } catch (e) { /* 忽略 */ }
});
