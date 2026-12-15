// 「题库」页：导入题库文件、显示已导入的版本和题数、重新导入、清除本机题库；下面是作答记录的导出导入。
// 题库存在 IndexedDB（qbank.js），作答记录存在 localStorage（study.js），两者互不影响。
window.QBank.ready.then(function (B) {
  var QB = window.QBank, Core = QB.Core, I = window.QIDX, St = window.Study;
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function when(t) { if (!t) return '—'; var d = new Date(t); return isNaN(d) ? String(t) : d.toLocaleString('zh-CN', { hour12: false }); }

  function status() {
    if (B.source === 'local') {
      $('bank-status').innerHTML = '<p class="bank-ok">这是本机构建，题库随网站一起带着：<b>' + B.meta.questionCount + '</b> 题，生成于 ' + esc(when(B.meta.generatedAt)) + '。不需要导入。</p>';
      $('bank-btns').hidden = true;
      return Promise.resolve();
    }
    return QB.read().then(function (rec) {
      if (!rec) {
        $('bank-status').innerHTML = '<p><b>还没有导入题库。</b>线上题目索引共 ' + I.qs.length + ' 题。</p>';
        $('bank-import-label').querySelector('span').textContent = '导入题库文件';
        $('bank-clear').hidden = true;
        return;
      }
      var cmp = Core.compareBank(rec.meta.keys || [], I);
      var state = {
        same: '<span class="bank-ok">和线上题目索引一致</span>',
        'index-newer': '<span class="bank-warn">线上题目索引比你导入的题库新（多 ' + cmp.onlyIndex + ' 题），请重新导入最新的题库文件</span>',
        'bank-newer': '<span class="bank-warn">题库比线上题目索引新（多 ' + cmp.onlyBank + ' 题），网站更新后这些题才会显示</span>',
        mismatch: '<span class="bank-warn">和线上题目索引对不上，建议重新导入</span>',
      }[cmp.state];
      $('bank-status').innerHTML = '<table class="bank-table"><tbody>'
        + '<tr><th>已导入</th><td><b>' + rec.meta.questionCount + '</b> 题</td></tr>'
        + '<tr><th>题库版本</th><td>格式 ' + esc(rec.meta.version) + ' · 生成于 ' + esc(when(rec.meta.generatedAt)) + '</td></tr>'
        + '<tr><th>导入时间</th><td>' + esc(when(rec.meta.importedAt)) + '</td></tr>'
        + '<tr><th>对照</th><td>' + state + '</td></tr></tbody></table>';
      $('bank-import-label').querySelector('span').textContent = '重新导入';
      $('bank-clear').hidden = false;
    }, function (e) { $('bank-status').innerHTML = '<p class="bank-warn">读不了浏览器的本机数据库：' + esc(e.message) + '</p>'; });
  }

  function say(html, cls) { $('bank-msg').innerHTML = '<div class="bank-msg ' + (cls || '') + '">' + html + '</div>'; }

  $('bank-file').onchange = function (e) {
    var f = e.target.files[0];
    if (!f) return;
    say('正在读取 ' + esc(f.name) + '…');
    var rd = new FileReader();
    rd.onload = function () {
      var bank;
      try { bank = JSON.parse(rd.result); } catch (err) { say('导入失败：这不是 JSON 文件。', 'bad'); e.target.value = ''; return; }
      var v = Core.validateBank(bank, I);
      if (!v.ok) {
        say('<b>没有导入。</b>题库文件和线上题目索引对不上：<ul>' + v.errors.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>', 'bad');
        e.target.value = '';
        return;
      }
      QB.write(bank).then(function (meta) {
        var m = QB.migrate(bank);
        var mt = !m ? '' : m.error ? '<br>' + esc(m.error) : '<br>旧的作答记录已换成新编号（' + m.moved + ' 道题），换之前的记录已备份，可以在「作答记录」里下载。';
        say('导入完成：' + meta.questionCount + ' 题。现在可以去 <a href="quiz.html?list=all">刷题</a> 或看 <a href="problems.html">题目目录</a>。' + mt, 'ok');
        backupRow();
        e.target.value = '';
        return status();
      }, function (err) { say('导入失败：' + esc(err.message), 'bad'); e.target.value = ''; });
    };
    rd.onerror = function () { say('读不了这个文件。', 'bad'); };
    rd.readAsText(f);
  };

  $('bank-clear').onclick = function () {
    if (!confirm('清除这个浏览器里的题库？作答记录不受影响，之后可以再导入。')) return;
    QB.clear().then(function () { say('已清除本机题库。作答记录还在。', 'ok'); return status(); },
      function (err) { say('清除失败：' + esc(err.message), 'bad'); });
  };

  // 换编号前的作答记录备份（只有迁移过才有）
  function backupRow() {
    var b = QB.backup(), el = $('backup-row');
    if (!el) { el = document.createElement('div'); el.id = 'backup-row'; $('data-panel').parentNode.appendChild(el); }
    el.innerHTML = b ? '<p class="muted small">换编号前的作答记录备份（' + esc(when(b.savedAt)) + '）：<button type="button" class="btn-text" id="backup-dl">下载备份</button></p>' : '';
    var dl = $('backup-dl'); if (dl) dl.onclick = function () { QB.downloadBackup(); };
  }
  if (B.migrated && B.migrated.moved) say('旧的作答记录已换成新编号（' + B.migrated.moved + ' 道题），换之前的记录已备份。', 'ok');
  St.mountDataPanel($('data-panel'), function () { var m = QB.migrateNow(); if (m && m.moved) say('导入的记录用的是原编号，已换成新编号（' + m.moved + ' 道题），换之前的记录已备份。', 'ok'); backupRow(); });
  backupRow();
  status();
});
