// 刷题：总在一个「题单」里做。网址 quiz.html?list=<题单>&at=<题号>，刷新不丢，浏览器后退回到上一题。
// 题单：all 全部 / paper:<场次> 一场 / card:<id> 一张知识卡 / cat:<分类> / review 要复习（review:<场次> 某场要复习）/ filter:<目录页筛选参数>
// 记录读写见 study.js（q1-study-v2），状态规则和随机抽题见 studycore.js，题目从哪里来见 qbank.js
window.QBank.ready.then(function (B) {
  var I = window.QIDX, F = window.QUIZ || {}, St = window.Study, C = window.StudyCore;
  var LOCAL = B.source === 'local';
  var root = document.body.dataset.root || './';
  var S = St.load();
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };
  var box = $('quiz'), side = $('qz-side');
  var byKey = {}; I.qs.forEach(function (q) { byKey[q.k] = q; });
  var bySid = {}; I.papers.forEach(function (p) { bySid[p.id] = p; });
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function md(d) { var m = /^(\d+)-(\d+)-(\d+)$/.exec(d || ''); return m ? (+m[2]) + ' 月 ' + (+m[3]) + ' 日' : d; }

  // ---------- 题单 ----------
  var params = new URLSearchParams(location.search);
  var listId = params.get('list') || 'all';
  var list = [], info = {};

  function compute(id) {
    var all = I.qs;
    if (id === 'all') return { keys: all.map(function (q) { return q.k; }), label: '全部题目', dynamic: false };
    var i = id.indexOf(':'), kind = i < 0 ? id : id.slice(0, i), arg = i < 0 ? '' : id.slice(i + 1);
    if (kind === 'paper' && bySid[arg]) return { keys: bySid[arg].keys.slice(), label: '场次：' + bySid[arg].name, paper: arg, dynamic: false };
    if (kind === 'card' && I.cards[arg]) return { keys: I.cards[arg].keys.slice(), label: '知识卡：' + I.cards[arg].t, card: arg, dynamic: false };
    if (kind === 'cat') return { keys: all.filter(function (q) { return q.cat === arg; }).map(function (q) { return q.k; }), label: '分类：' + arg, dynamic: false };
    if (kind === 'review') {
      var base = arg && bySid[arg] ? bySid[arg].keys : all.map(function (q) { return q.k; });
      return { keys: base.filter(function (k) { return C.needsReview(C.status(S, k)); }), label: '要复习的题' + (arg && bySid[arg] ? '（' + bySid[arg].name + '）' : ''), dynamic: true };
    }
    if (kind === 'filter') {
      var f = C.filterFromParams(new URLSearchParams(arg));
      var desc = [];
      if (f.st) desc.push(f.st === 'review' ? '要复习' : C.LABEL[f.st]);
      if (f.cat) desc.push(f.cat);
      if (f.card && I.cards[f.card]) desc.push(I.cards[f.card].t);
      if (f.paper && bySid[f.paper]) desc.push(bySid[f.paper].name);
      if (f.type) desc.push(f.type === 'multi' ? '多选' : '单选');
      if (f.q) desc.push('“' + f.q + '”');
      return { keys: C.filterQs(all, S, f).map(function (q) { return q.k; }), label: '筛选：' + (desc.join(' + ') || '全部'), filter: arg, dynamic: true };
    }
    return null;
  }

  function loadList() {
    var c = compute(listId);
    if (!c) { listId = 'all'; c = compute('all'); }
    var mem = S.lists[listId] || (S.lists[listId] = { at: null, drawn: [] });
    // 会随作答变化的题单（要复习、筛选结果）用快照，刷新后还是同一组题；从入口带 fresh=1 进来时重新取
    if (c.dynamic && mem.keys && !params.get('fresh')) c.keys = mem.keys.filter(function (k) { return byKey[k]; });
    if (c.dynamic) mem.keys = c.keys.slice();
    info = c;
    list = c.keys;
  }
  loadList();

  // 起始位置：网址的 at → 这个题单上次的位置 → 第一道没做过的 → 第一题
  function startKey() {
    var at = params.get('at');
    if (at && list.indexOf(at) >= 0) return at;
    var mem = S.lists[listId];
    if (mem && mem.at && list.indexOf(mem.at) >= 0) return mem.at;
    for (var i = 0; i < list.length; i++) if (C.status(S, list[i]) === 'todo') return list[i];
    return list[0] || null;
  }
  var cur = startKey();
  if (params.get('random') === '1' && list.length) {
    var mem0 = S.lists[listId];
    var r0 = C.pickRandom(list, S, mem0.drawn, Date.now());
    mem0.drawn = r0.drawn; cur = r0.key;
  }
  function urlFor(k) { return 'quiz.html?list=' + encodeURIComponent(listId) + (k ? '&at=' + k : ''); }
  history.replaceState({ at: cur }, '', urlFor(cur));

  // ---------- 顶部：面包屑和题单 ----------
  function crumbs(q) {
    var mid;
    if (info.paper) mid = '<a href="' + (LOCAL ? 'papers/' + info.paper + '.html' : 'problems.html?paper=' + info.paper) + '">' + esc(bySid[info.paper].name) + '</a>';
    else if (info.card) mid = '<a href="cards/' + info.card + '.html">' + esc(I.cards[info.card].t) + '</a>';
    else mid = '<a href="' + backUrl() + '">题目</a>';
    $('qz-crumbs').innerHTML = '<nav class="crumbs"><a href="index.html">机考练习</a> <span>/</span> ' + mid
      + (q ? ' <span>/</span> <b>' + md(q.d) + ' 第 ' + q.i + ' 题</b>' : '') + '</nav>';
  }
  function backUrl() { return 'problems.html' + (info.filter ? '?' + info.filter : ''); }
  function headBar() {
    var pos = list.indexOf(cur);
    $('qz-head').innerHTML = '<span class="qz-list">题单 <b>' + esc(info.label) + '</b></span>'
      + '<span class="qz-pos">第 <b>' + (pos + 1) + '</b> 题 / 共 ' + list.length + ' 题</span>'
      + '<a class="btn-mini" href="' + backUrl() + '">题目目录</a>';
  }

  // ---------- 右侧面板 ----------
  // 两个视图：本场（当前题所在场次的全部题，按题序）/ 本题单（当前题单，超过 60 题时只画一窗 60 题，可翻页）。
  // 题单本身就是一场时两个视图相同，不显示切换，保持原样。选中的视图记在 sessionStorage。
  var VIEW_KEY = 'q1-side-view', WIN = 60, STEP = 30, winStart = null, winCur = null;
  function getView() { try { return sessionStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'paper'; } catch (e) { return 'paper'; } }
  function setView(v) { try { sessionStorage.setItem(VIEW_KEY, v); } catch (e) { /* 存不了就只在本页生效 */ } }
  var view = getView();
  function kpis(keys) {
    var done = 0, ok = 0;
    keys.forEach(function (k) { if (C.status(S, k) !== 'todo') done++; if (C.lastCorrect(S, k)) ok++; });
    return { done: done, ok: ok };
  }
  function kpiHtml(n) {
    var rate = n.done ? Math.round(n.ok * 100 / n.done) : 0;
    return '<div class="ap-kpis"><div><b>' + n.done + '</b><span>已做</span></div><div class="ok"><b>' + n.ok + '</b><span>正确</span></div><div><b>' + (n.done ? rate + '%' : '—') + '</b><span>正确率</span></div></div>';
  }
  // 一个格子：num 是格子上的数字；不在当前题单里的题点了会换成那一场的题单
  function cellHtml(k, num, sid) {
    var st = C.status(S, k), inList = list.indexOf(k) >= 0;
    var href = inList ? urlFor(k) : 'quiz.html?list=' + encodeURIComponent('paper:' + sid) + '&at=' + k;
    return '<a href="' + href + '" data-k="' + k + '"' + (inList ? '' : ' data-out="1"') + ' class="cell st-' + st + (k === cur ? ' cur' : '') + '" title="第 ' + num + ' 题：' + C.LABEL[st] + (inList ? '' : '（会切换到这一场的题单）') + '">' + num + '</a>';
  }
  var LEGEND = '<ul class="ap-legend"><li><i class="cell cur"></i>当前</li><li><i class="cell st-mastered"></i>答对</li><li><i class="cell st-wrong"></i>答错</li>'
    + '<li><i class="cell st-lucky"></i>答对没把握</li><li><i class="cell st-review"></i>复习中</li><li><i class="cell st-skip">?</i>不会</li><li><i class="cell st-todo"></i>没做</li></ul>';
  function sidePanel() {
    var q = byKey[cur];
    var paperId = info.paper || (q && q.p), paper = paperId && bySid[paperId];
    var html;
    if (info.paper || !paper) {
      // 题单就是一场（或者找不到当前题的场次）：和改动前一样
      html = '<div class="ap"><h3>作答情况</h3>' + kpiHtml(kpis(list))
        + '<div class="ap-grid">' + list.map(function (k, i) { return cellHtml(k, i + 1, info.paper); }).join('') + '</div>' + LEGEND + '</div>';
    } else {
      var tabs = '<div class="ap-tabs" role="tablist">'
        + '<button type="button" role="tab" data-v="paper" aria-selected="' + (view === 'paper') + '">本场</button>'
        + '<button type="button" role="tab" data-v="list" aria-selected="' + (view === 'list') + '">本题单</button></div>';
      if (view === 'paper') {
        html = '<div class="ap">' + tabs + '<h3>' + md(paper.d) + ' · 共 ' + paper.keys.length + ' 题</h3>' + kpiHtml(kpis(paper.keys))
          + '<div class="ap-grid">' + paper.keys.map(function (k) { return cellHtml(k, byKey[k].i, paperId); }).join('') + '</div>' + LEGEND + '</div>';
      } else {
        var n = kpis(list), pct = list.length ? Math.round(n.done * 100 / list.length) : 0;
        var pos = list.indexOf(cur), start = 0, end = list.length;
        if (list.length > WIN) {
          // 换了题、而新题不在窗口里，就以当前题为中心重新取窗口；翻页时不跟着当前题跑
          if (winStart === null || (cur !== winCur && (pos < winStart || pos >= winStart + WIN))) winStart = pos - STEP;
          winCur = cur;
          winStart = Math.max(0, Math.min(winStart, list.length - WIN));
          start = winStart; end = start + WIN;
        }
        html = '<div class="ap">' + tabs + '<h3>本题单 · 共 ' + list.length + ' 题</h3>'
          + '<div class="qz-progress"><div class="bar"><i style="width:' + pct + '%"></i></div><span>' + pct + '%</span></div>' + kpiHtml(n)
          + (list.length > WIN ? '<button type="button" class="ap-page" data-d="-1"' + (start > 0 ? '' : ' disabled') + '>更早的 30 题</button>' : '')
          + '<div class="ap-grid">' + list.slice(start, end).map(function (k, j) { return cellHtml(k, start + j + 1, byKey[k] && byKey[k].p); }).join('') + '</div>'
          + (list.length > WIN ? '<button type="button" class="ap-page" data-d="1"' + (end < list.length ? '' : ' disabled') + '>后面的 30 题</button>'
            + '<p class="ap-range">第 ' + (start + 1) + '–' + end + ' 题</p>' : '')
          + LEGEND + '</div>';
      }
    }
    side.innerHTML = html;
    side.querySelectorAll('.ap-grid a').forEach(function (a) {
      a.onclick = function (e) {
        if (a.getAttribute('data-out')) return; // 不在当前题单里：按链接换成那一场的题单
        e.preventDefault(); go(a.getAttribute('data-k'));
      };
    });
    side.querySelectorAll('.ap-tabs button').forEach(function (b) {
      b.onclick = function () { view = b.getAttribute('data-v'); setView(view); winStart = null; sidePanel(); };
    });
    side.querySelectorAll('.ap-page').forEach(function (b) {
      b.onclick = function () { winStart += STEP * +b.getAttribute('data-d'); sidePanel(); };
    });
  }

  // ---------- 一道题 ----------
  var picked = [], conf = 'sure', answered = null;
  function show() {
    if (!list.length || !cur) {
      crumbs(null);
      $('qz-head').innerHTML = '<span class="qz-list">题单 <b>' + esc(info.label) + '</b></span>';
      box.innerHTML = '<div class="qz-empty"><p class="big">这个题单里没有题。</p><p class="muted">'
        + (listId.indexOf('review') === 0 ? '要复习的题已经清空，可以去做新题。' : '换个筛选试试。') + '</p><p><a class="btn" href="problems.html">回到题目目录</a></p></div>';
      side.innerHTML = '';
      return;
    }
    var q = byKey[cur], d = F[cur];
    if (!d) {
      crumbs(q); headBar(); sidePanel();
      box.innerHTML = B.source
        ? '<div class="qz-empty"><p class="big">你导入的题库里没有这道题。</p><p class="muted">线上题目索引比你的题库新。到题库页导入最新的题库文件后就能做了。</p><p><a class="btn" href="bank.html">去题库页</a> <button type="button" class="btn-ghost" id="next">下一题</button></p></div>'
        : window.QBank.notice('题目列表、作答记录和统计照常可用。');
      var nb = $('next'); if (nb) nb.onclick = next;
      return;
    }
    S.lists[listId].at = cur;
    S.resume = { list: listId, at: cur };
    St.save(S);
    crumbs(q); headBar(); sidePanel();
    picked = []; conf = 'sure'; answered = null;
    var l = St.last(S, cur), st = C.status(S, cur);
    var flags = (d.d ? '<span class="flag flag-dispute">有争议</span>' : '') + (d.md ? '<span class="flag flag-medium">中等把握</span>' : '');
    // 答题前只说状态和经过，不显示上次选的字母（重做时那等于提示）
    var chipText = l ? C.statusText(S, cur, St.ago(l.t)) : '';
    var lastChip = chipText ? '<span class="my-status st-' + st + '">' + esc(chipText) + '</span>' : '';
    var h = '<article class="qz-card' + (d.d ? ' is-dispute' : '') + '">'
      + '<div class="qz-meta"><span>' + md(q.d) + ' 第 ' + q.i + ' 题</span><span class="q-type">' + (q.m ? '多选' : '单选') + ' · ' + q.sc + ' 分</span>' + flags + lastChip + '</div>'
      + '<div class="qz-stem">' + d.st + '</div>'
      + (q.m ? '<p class="qz-tip">多选题：选出所有正确项</p>' : '')
      + '<div class="qz-opts">';
    d.op.forEach(function (o, i) {
      var L = String.fromCharCode(65 + i), v = d.v[i];
      h += '<button type="button" class="qz-opt" data-l="' + L + '"><kbd>' + L + '</kbd><span class="qz-opt-body"><span class="opt-text">' + o + '</span>'
        + (v ? '<span class="verdict ' + (v[0] ? 'v-ok' : 'v-bad') + '"><b>' + (v[0] ? '正确' : '错误') + '</b>　' + v[1] + '</span>' : '') + '</span></button>';
    });
    h += '</div>'
      + '<div class="qz-ask"><div class="qz-conf" role="radiogroup" aria-label="把握"><span class="lbl">把握</span>'
      + [['sure', '确定', '1'], ['unsure', '不太确定', '2'], ['guess', '蒙的', '3']].map(function (c) {
        return '<button type="button" role="radio" data-c="' + c[0] + '" aria-checked="' + (c[0] === 'sure') + '"><kbd>' + c[2] + '</kbd>' + c[1] + '</button>';
      }).join('') + '</div>'
      + '<div class="qz-actions"><button type="button" class="btn-ghost" id="skip"><kbd>0</kbd>不会，直接看解析</button>'
      + '<button type="button" class="btn" id="submit">提交 <kbd>Enter</kbd></button></div></div>'
      + '<div id="after"></div>'
      + '<div class="qz-go">'
      + '<button type="button" class="btn-text" id="prev"' + (list.indexOf(cur) > 0 ? '' : ' disabled') + '><kbd>←</kbd> 上一题</button>'
      + '<span class="qz-go-main">'
      + '<button type="button" class="btn-ghost" id="same"><kbd>S</kbd> 同知识点再来一题</button>'
      + '<button type="button" class="btn-ghost" id="rand"><kbd>R</kbd> 随机一题</button>'
      + '<button type="button" class="btn" id="next"><kbd>N</kbd> 下一题</button>'
      + '</span></div>'
      + '<p class="muted keys">键盘：字母选选项 · 1/2/3 把握 · 0 不会 · Enter 提交 · N 或 → 下一题 · R 随机 · S 同知识点 · ← 上一题</p>'
      + '</article>';
    box.innerHTML = h;
    box.className = 'quiz';
    box.querySelectorAll('.qz-opt').forEach(function (b) { b.onclick = function () { pick(b.dataset.l); }; });
    box.querySelectorAll('.qz-conf button').forEach(function (b) { b.onclick = function () { setConf(b.dataset.c); }; });
    $('submit').onclick = function () { if (answered) next(); else submit(false); };
    $('skip').onclick = function () { if (!answered) submit(true); };
    $('prev').onclick = prev; $('next').onclick = next; $('rand').onclick = random; $('same').onclick = sameCard;
    mark();
  }

  function pick(L) {
    if (answered) return;
    if (byKey[cur].m) { var i = picked.indexOf(L); if (i >= 0) picked.splice(i, 1); else picked.push(L); } else picked = [L];
    mark();
  }
  function setConf(c) {
    if (answered) return;
    conf = c;
    box.querySelectorAll('.qz-conf button').forEach(function (b) { b.setAttribute('aria-checked', b.dataset.c === c); });
  }
  function mark() { box.querySelectorAll('.qz-opt').forEach(function (b) { var on = picked.indexOf(b.dataset.l) >= 0; b.classList.toggle('picked', on); b.setAttribute('aria-pressed', on); }); }

  var MSG = {
    ok: ['答对了，而且很确定', 'res-ok'],
    lucky: ['答对了，不过这题算侥幸，建议看一遍解析', 'res-lucky'],
    wrong: ['答错了', 'res-wrong'],
    skip: ['没关系，先把解析看懂，下次再来', 'res-skip'],
  };
  function submit(skip) {
    var q = byKey[cur], d = F[cur];
    if (!skip && !picked.length) { toast('先选一个选项，或者点「不会」'); return; }
    var before = C.status(S, cur);
    var p2 = skip ? '' : picked.slice().sort().join('');
    var r = St.record(S, cur, p2, skip ? 'none' : conf, d.a);
    answered = { pick: p2, r: r };
    box.classList.add('done');
    var st = C.status(S, cur);
    box.querySelectorAll('.qz-opt').forEach(function (b) {
      var L = b.dataset.l, right = d.a.indexOf(L) >= 0, sel = p2.indexOf(L) >= 0;
      b.classList.remove('picked');
      b.classList.toggle('res-right', right);
      b.classList.toggle('res-miss', sel && !right);
      b.classList.toggle('res-mine', sel);
      b.disabled = true;
    });
    var m = MSG[r];
    var extra = r === 'wrong' ? '。你选 ' + p2 + '，参考答案 ' + d.a : r === 'skip' ? '。参考答案 ' + d.a : '';
    var mastered = st === 'mastered' && before !== 'mastered' && before !== 'todo' ? '<span class="badge-mastered">这题已掌握</span>' : '';
    var cards = [q.c].concat(q.rc || []).filter(function (id, i, a) { return I.cards[id] && a.indexOf(id) === i; });
    var expand = r !== 'ok';
    $('after').innerHTML = '<div class="qz-result ' + m[1] + (reduceMotion ? '' : ' pop') + '"><b>' + m[0] + extra + '</b>' + mastered + '</div>'
      + (d.o ? '<p class="qz-point"><span class="lbl">考点</span>' + d.o + '</p>' : '')
      + (d.s ? '<section class="qz-solution"><h3>解题过程</h3><div class="md">' + d.s + '</div></section>' : '')
      + (d.e ? '<section class="qz-solution"><h3>概念讲解</h3><div class="md">' + d.e + '</div></section>' : '')
      + '<div class="kp-cards"><span class="kp-label">这道题考的知识点</span>' + cards.map(function (id) {
        var c = I.cards[id];
        return '<a class="kp-card" href="cards/' + id + '.html#exam-qs"><b>' + esc(c.t) + '</b><small>' + esc(c.cat) + ' · 考过 ' + c.n + ' 次 · 点开看讲解</small></a>';
      }).join('') + '</div>'
      + (d.d ? '<div class="dispute"><b>争议说明</b>' + d.d + '</div>' : '')
      + (d.md && !d.d ? '<div class="dispute dispute-medium"><b>中等把握</b>这道题的参考答案把握一般，请结合知识卡自己判断。</div>' : '')
      + '<div class="qz-more"><button type="button" class="btn-text" id="toggle-v">' + (expand ? '收起逐选项解析' : '展开逐选项解析') + '</button>'
      + (LOCAL ? '<a href="papers/' + q.p + '.html#' + cur + '">在场次页查看</a>' : '') + '</div>';
    box.classList.toggle('show-v', expand);
    $('toggle-v').onclick = function () {
      var on = !box.classList.contains('show-v');
      box.classList.toggle('show-v', on);
      this.textContent = on ? '收起逐选项解析' : '展开逐选项解析';
    };
    $('submit').innerHTML = '下一题 <kbd>Enter</kbd>';
    $('skip').disabled = true;
    box.querySelectorAll('.qz-conf button').forEach(function (b) { b.disabled = true; b.setAttribute('aria-checked', r !== 'skip' && b.dataset.c === conf); });
    sidePanel();
    if (list.indexOf(cur) === list.length - 1) toast('这是题单的最后一题');
  }

  // ---------- 换题 ----------
  function go(k, push) {
    if (!k) return;
    cur = k;
    if (push !== false) history.pushState({ at: k }, '', urlFor(k));
    show();
    var t = $('qz-head'); if (t && t.getBoundingClientRect().top < 0) t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  function next() {
    var i = list.indexOf(cur);
    if (i < list.length - 1) go(list[i + 1]); else toast('已经是题单的最后一题，可以点「随机一题」再过一遍');
  }
  function prev() { var i = list.indexOf(cur); if (i > 0) go(list[i - 1]); }
  function random() {
    var mem = S.lists[listId];
    var r = C.pickRandom(list, S, mem.drawn, Date.now(), cur);
    if (!r.key) return;
    mem.drawn = r.drawn;
    St.save(S);
    if (r.roundDone) toast('这个题单过完一遍了，开始新一轮');
    go(r.key);
  }
  function sameCard() {
    var q = byKey[cur], c = I.cards[q.c];
    var k = c ? C.pickSameCard(c.keys, cur, S, Date.now()) : null;
    if (!k) { toast('这张知识卡上没有更多题了'); return; }
    location.href = 'quiz.html?list=' + encodeURIComponent('card:' + q.c) + '&at=' + k;
  }
  window.addEventListener('popstate', function (e) {
    var k = (e.state && e.state.at) || new URLSearchParams(location.search).get('at');
    if (k && list.indexOf(k) >= 0) go(k, false);
  });

  // ---------- 反馈 ----------
  var toastTimer;
  function toast(text) {
    var t = $('toast');
    t.textContent = text; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var tag = e.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (!list.length || !cur || !F[cur]) return;
    var k = e.key, d = F[cur];
    if (/^[a-hA-H]$/.test(k)) { var L = k.toUpperCase(); if (L.charCodeAt(0) - 65 < d.op.length) { pick(L); e.preventDefault(); } }
    else if (k === '1') setConf('sure');
    else if (k === '2') setConf('unsure');
    else if (k === '3') setConf('guess');
    else if (k === '0' || k === '?') { if (!answered) submit(true); }
    else if (k === 'Enter') { if (tag === 'BUTTON' && e.target.id !== 'submit') return; e.preventDefault(); $('submit').click(); }
    else if (k === 'n' || k === 'N' || k === 'ArrowRight') next();
    else if (k === 'ArrowLeft') prev();
    else if (k === 'r' || k === 'R') random();
    else if (k === 's' || k === 'S') sameCard();
  });

  $('bank-state').innerHTML = window.QBank.staleBanner(B);
  show();
});
