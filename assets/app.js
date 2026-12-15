// 全站通用：目前只是把当前搜索词回填到顶部搜索框
(function () {
  var q = new URLSearchParams(location.search).get('q');
  if (q) document.querySelectorAll('input[name=q]').forEach(function (i) { i.value = q; });
  // 小屏时默认收起知识卡目录
  if (window.matchMedia('(max-width: 820px)').matches) {
    document.querySelectorAll('.toc details').forEach(function (d) { d.removeAttribute('open'); });
  }
})();
