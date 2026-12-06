
/* v6.2 书页逐页校正存储（独立于主脚本，避免被构建替换影响） */
window.CBookEdits = (function () {
  var KEY = 'liuyao-c-book-edits-v1';
  function all() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  return {
    of: function (id) { if (!id) return null; return all()[id] || null; },
    save: function (id, pageStart, text) {
      try {
        var data = all(); data[id] = data[id] || {};
        if (text == null) delete data[id][pageStart]; else data[id][pageStart] = text;
        localStorage.setItem(KEY, JSON.stringify(data)); return true;
      } catch (e) { return false; }
    }
  };
})();
