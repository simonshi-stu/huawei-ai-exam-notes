(function () {
  if (!window.mermaid) return;
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', flowchart: { useMaxWidth: true } });
  mermaid.run({ querySelector: 'pre.mermaid' }).catch(function (e) { console.error('mermaid', e); });
})();
