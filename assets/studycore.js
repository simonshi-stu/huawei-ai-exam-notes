// 学习记录的纯函数：题目状态、题单、随机抽题。浏览器里挂在 window.StudyCore，Node 里可 require（测试用）。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.StudyCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  var LABEL = { todo: '没做过', wrong: '答错', lucky: '侥幸对', skip: '不会', review: '复习中', mastered: '已掌握' };
  var ORDER = ['todo', 'wrong', 'lucky', 'skip', 'review', 'mastered'];

  // 状态：todo 没做过；wrong / lucky / skip 取最近一次；
  // 最近一次「确定且答对」时：从没出过错 → 已掌握；出过错 → 需连续 2 次确定答对才算已掌握，否则复习中
  function status(s, key) {
    var rec = s && s.q && s.q[key];
    if (!rec || !rec.h || !rec.h.length) return 'todo';
    var h = rec.h, last = h[h.length - 1];
    if (last.r !== 'ok') return last.r;
    var n = 0;
    for (var i = h.length - 1; i >= 0 && h[i].r === 'ok'; i--) n++;
    return n === h.length || n >= 2 ? 'mastered' : 'review';
  }
  function needsReview(st) { return st === 'wrong' || st === 'lucky' || st === 'skip' || st === 'review'; }
  // 最近一次答对（确定或侥幸）
  function lastCorrect(s, key) {
    var rec = s && s.q && s.q[key];
    if (!rec || !rec.h || !rec.h.length) return false;
    var r = rec.h[rec.h.length - 1].r;
    return r === 'ok' || r === 'lucky';
  }

  // 可复现的伪随机数（mulberry32）
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 随机抽一题。
  //   keys：题单里的题号；study：q1-study-v2 记录；drawn：本轮已抽过的题号；seed：随机种子；exclude：本次不要抽到的题（通常是当前题）
  // 规则：先在本轮没抽过的题里抽；优先「没做过」和「要复习」，都抽完才抽已掌握的。
  // 本轮全部抽过 → 新开一轮（roundDone=true，drawn 清空后再抽）。
  // exclude（当前正在看的题）算作本轮已经见过：不会被抽到，并记进返回的 drawn，之后几次也不会再抽到它。
  // 这样从题单的起始题点「随机一题」，起始题不会在同一轮里又被抽回来。
  // 返回 { key, drawn: 新的已抽列表, roundDone }；题单为空时 key 为 null。
  function pickRandom(keys, study, drawn, seed, exclude) {
    keys = keys || [];
    if (!keys.length) return { key: null, drawn: [], roundDone: false };
    var inList = {}; keys.forEach(function (k) { inList[k] = 1; });
    var used = {}; (drawn || []).forEach(function (k) { if (inList[k]) used[k] = 1; });
    var cur = exclude && inList[exclude] && keys.length > 1 ? exclude : null;
    if (cur) used[cur] = 1;
    var rand = rng(seed);
    var roundDone = false;
    var left = keys.filter(function (k) { return !used[k]; });
    if (!left.length) {
      // 新一轮：当前题仍算见过（只有一题时没办法）
      roundDone = true; used = {}; if (cur) used[cur] = 1;
      left = keys.filter(function (k) { return !used[k]; });
    }
    var first = left.filter(function (k) { var st = status(study, k); return st === 'todo' || needsReview(st); });
    var pool = first.length ? first : left;
    var key = pool[Math.floor(rand() * pool.length)];
    var next = Object.keys(used); next.push(key);
    return { key: key, drawn: next, roundDone: roundDone };
  }

  // 同知识点再来一题：同一张卡上的其他题，优先没做过和要复习的
  function pickSameCard(cardKeys, current, study, seed) {
    var others = (cardKeys || []).filter(function (k) { return k !== current; });
    if (!others.length) return null;
    var first = others.filter(function (k) { var st = status(study, k); return st === 'todo' || needsReview(st); });
    var pool = first.length ? first : others;
    return pool[Math.floor(rng(seed)() * pool.length)];
  }

  // ---------- 题目目录的筛选（目录页和「按当前筛选刷题」共用） ----------
  // f: { st, cat, card, paper, type, q, sort }；qs：题目索引（k,p,c,cat,m,pt,ct,d,cn）；cards 可选（card→相关题号）
  function filterQs(qs, s, f) {
    var q = (f.q || '').trim().toLowerCase();
    var words = q ? q.split(/\s+/) : [];
    var out = qs.filter(function (x) {
      if (f.cat && x.cat !== f.cat) return false;
      if (f.card && x.c !== f.card && (x.rc || []).indexOf(f.card) < 0) return false;
      if (f.paper && x.p !== f.paper) return false;
      if (f.type && (f.type === 'multi') !== !!x.m) return false;
      if (f.st) {
        var st = status(s, x.k);
        if (f.st === 'review' ? !needsReview(st) : st !== f.st) return false;
      }
      if (words.length) {
        var hay = (x.pt + ' ' + x.ct).toLowerCase();
        for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false;
      }
      return true;
    });
    return sortQs(out, s, f.sort);
  }
  function lastT(s, k) { var r = s && s.q && s.q[k]; return r && r.h && r.h.length ? r.h[r.h.length - 1].t : 0; }
  // 默认：场次从新到旧、题号从小到大（qs 本身已是这个顺序，用 _i 保持稳定）
  function sortQs(list, s, sort) {
    var a = list.slice();
    if (sort === 'hot') a.sort(function (x, y) { return (y.cn - x.cn) || (x._i - y._i); });
    else if (sort === 'recent') a.sort(function (x, y) { return (lastT(s, y.k) - lastT(s, x.k)) || (x._i - y._i); });
    return a;
  }
  var FILTER_KEYS = ['st', 'cat', 'card', 'paper', 'type', 'q', 'sort'];
  function filterFromParams(params) {
    var f = {};
    FILTER_KEYS.forEach(function (k) { var v = params.get(k); if (v) f[k] = v; });
    return f;
  }
  function filterToQuery(f) {
    return FILTER_KEYS.filter(function (k) { return f[k]; }).map(function (k) { return k + '=' + encodeURIComponent(f[k]); }).join('&');
  }

  // 历史里「不是确定答对」的记录：分别数答错、侥幸对、不会各几次，并给出最近一次是哪种
  // 返回 { wrong, lucky, skip, total, last }；last 为 null 表示从没出过错
  var MISS = ['wrong', 'lucky', 'skip'];
  function pastMisses(s, key) {
    var out = { wrong: 0, lucky: 0, skip: 0, total: 0, last: null };
    var rec = s && s.q && s.q[key];
    (rec && rec.h || []).forEach(function (e) {
      if (MISS.indexOf(e.r) < 0) return;
      out[e.r]++; out.total++; out.last = e.r;
    });
    return out;
  }
  // 题目上的状态标签文字（答题前显示，不含任何选项字母）。agoText 是「多久前」的文字，由调用方给出。
  // 没做过返回空串。
  function statusText(s, key, agoText) {
    var st = status(s, key);
    if (st === 'todo') return '';
    if (st === 'wrong' || st === 'lucky' || st === 'skip') return '上次 ' + agoText + '：' + LABEL[st];
    var m = pastMisses(s, key);
    if (st === 'review') return '复习中' + (m.last ? ' · 之前' + LABEL[m.last] : '');
    if (!m.total) return '已掌握';
    return '已掌握 · 之前' + MISS.filter(function (r) { return m[r]; }).map(function (r) { return LABEL[r] + ' ' + m[r] + ' 次'; }).join('、');
  }

  return {
    LABEL: LABEL, ORDER: ORDER, status: status, needsReview: needsReview, lastCorrect: lastCorrect,
    pastMisses: pastMisses, statusText: statusText,
    rng: rng, pickRandom: pickRandom, pickSameCard: pickSameCard,
    filterQs: filterQs, sortQs: sortQs, lastT: lastT, FILTER_KEYS: FILTER_KEYS, filterFromParams: filterFromParams, filterToQuery: filterToQuery,
  };
});
