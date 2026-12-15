// 纯前端搜索：读取 assets/search-index.js 里的 window.SEARCH_INDEX
(function () {
  var root = document.body.dataset.root || './';
  var idx = (window.SEARCH_INDEX || []).map(function (d) {
    return { d: d, t: (d.t || '').toLowerCase(), g: (d.g || '').toLowerCase(), x: (d.x || '').toLowerCase() };
  });
  var params = new URLSearchParams(location.search);
  var q = (params.get('q') || '').trim();
  var kind = params.get('k') || '';
  var input = document.getElementById('q');
  input.value = q;

  function escHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hl(text, terms) {
    var s = escHtml(text);
    terms.forEach(function (t) {
      if (!t) return;
      var re = new RegExp(escHtml(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      s = s.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
    });
    return s;
  }
  function snippet(text, terms) {
    var low = text.toLowerCase(), pos = -1;
    terms.some(function (t) { pos = low.indexOf(t); return pos >= 0; });
    if (pos < 0 || text.length <= 90) return text.slice(0, 90) + (text.length > 90 ? '…' : '');
    var start = Math.max(0, pos - 30);
    return (start ? '…' : '') + text.slice(start, start + 90) + (start + 90 < text.length ? '…' : '');
  }

  function run() {
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var res = [];
    if (terms.length) {
      idx.forEach(function (e) {
        var score = 0;
        for (var i = 0; i < terms.length; i++) {
          var t = terms[i], s = 0;
          if (e.t.indexOf(t) >= 0) s += e.t === t ? 12 : 6;
          if (e.g.indexOf(t) >= 0) s += 4;
          if (e.x.indexOf(t) >= 0) s += 1;
          if (!s) return; // 所有词都要命中
          score += s;
        }
        if (e.d.k === '知识卡') score += 2;
        res.push({ e: e, s: score });
      });
      res.sort(function (a, b) { return b.s - a.s; });
    }
    var kinds = {};
    res.forEach(function (r) { kinds[r.e.d.k] = (kinds[r.e.d.k] || 0) + 1; });
    var filter = document.getElementById('filter');
    filter.innerHTML = '';
    if (res.length) {
      [['', '全部 ' + res.length]].concat(Object.keys(kinds).map(function (k) { return [k, k + ' ' + kinds[k]]; })).forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = p[1];
        if (p[0] === kind) b.className = 'on';
        b.onclick = function () { kind = p[0]; run(); };
        filter.appendChild(b);
      });
    }
    var shown = res.filter(function (r) { return !kind || r.e.d.k === kind; });
    document.getElementById('search-stat').textContent = terms.length
      ? (res.length ? '找到 ' + res.length + ' 条结果' + (shown.length > 200 ? '，显示前 200 条' : '') : '没有找到结果，换个关键词试试。')
      : '可以搜知识卡标题、标签和题干，例如：AUC、梯度消失、LoRA。';
    document.getElementById('results').innerHTML = shown.slice(0, 200).map(function (r) {
      var d = r.e.d;
      return '<li><span class="kind">' + escHtml(d.k) + '</span><a href="' + root + d.u + '">' + hl(d.t, terms) + '</a>'
        + (d.g ? ' <span class="muted">· ' + hl(d.g, terms) + '</span>' : '')
        + (d.x ? '<span class="snip">' + hl(snippet(d.x, terms), terms) + '</span>' : '') + '</li>';
    }).join('');
  }
  run();
})();
