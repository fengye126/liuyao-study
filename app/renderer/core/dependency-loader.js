/* v6.3 工程性能优化：启动仅异步加载排盘引擎（liuyao.js）；
 * 书库清单/笔记/媒体在进入书库时按需加载；
 * 34MB 全量 books.js 不再整包载入渲染进程，桌面端通过 IPC 单本按需读取并做 LRU(2) 淘汰。
 */
(function () {
  var ENGINE_DEPS = ['vendor/liuyao.js'];
  var STUDY_DEPS = ['data/media.js', 'data/lessons-manifest.js', 'data/media-index.js', 'core/notes-text.js'];

  var loadedScripts = {};
  var failed = [];
  var studyPromise = null;
  var legacyBooksPromise = null;
  var bookLru = [];
  var BOOK_LRU_MAX = 2;

  function loadScript(src) {
    if (loadedScripts[src]) return loadedScripts[src];
    loadedScripts[src] = new Promise(function (resolve) {
      var sc = document.createElement('script');
      sc.src = src;
      sc.async = true;
      sc.onload = function () { resolve(true); };
      sc.onerror = function () {
        failed.push(src.split('/').pop());
        resolve(false);
      };
      document.head.appendChild(sc);
    });
    return loadedScripts[src];
  }

  function putBookCache(key, text) {
    if (!key || !text) return;
    if (typeof window.BOOKS_TEXT !== 'object' || !window.BOOKS_TEXT) {
      window.BOOKS_TEXT = {};
    }
    window.BOOKS_TEXT[key] = text;
    var idx = bookLru.indexOf(key);
    if (idx >= 0) bookLru.splice(idx, 1);
    bookLru.push(key);
    while (bookLru.length > BOOK_LRU_MAX) {
      var drop = bookLru.shift();
      if (drop && drop !== key) {
        try { delete window.BOOKS_TEXT[drop]; } catch (e) {}
      }
    }
  }

  function ensureStudyData() {
    if (window.__LIUYAO_STUDY_READY) return Promise.resolve(true);
    if (studyPromise) return studyPromise;
    var tasks = STUDY_DEPS.map(loadScript);
    if (window.desktop && typeof window.desktop.booksKeys === 'function') {
      tasks.push(
        window.desktop.booksKeys().then(function (keys) {
          window.__BOOKS_KEYS = (keys && typeof keys === 'object') ? keys : {};
          return true;
        }).catch(function () {
          window.__BOOKS_KEYS = window.__BOOKS_KEYS || {};
          return false;
        })
      );
    }
    studyPromise = Promise.all(tasks).then(function () {
      window.__LIUYAO_STUDY_READY = true;
      window.__LIUYAO_DATA_READY = true;
      try { window.dispatchEvent(new Event('liuyao:study-data-ready')); } catch (e) {}
      return true;
    });
    return studyPromise;
  }

  function ensureBookText(key) {
    if (!key) return Promise.resolve('');
    if (window.BOOKS_TEXT && window.BOOKS_TEXT[key] && String(window.BOOKS_TEXT[key]).length > 200) {
      return Promise.resolve(String(window.BOOKS_TEXT[key]));
    }
    if (window.desktop && typeof window.desktop.getBookText === 'function') {
      return window.desktop.getBookText(key).then(function (text) {
        text = String(text || '');
        if (text.length) putBookCache(key, text);
        return text;
      }).catch(function () { return ''; });
    }
    /* 非桌面环境（如局域网浏览器）回退到按需加载 books.js */
    if (!legacyBooksPromise) {
      legacyBooksPromise = loadScript('data/books.js');
    }
    return legacyBooksPromise.then(function () {
      return (window.BOOKS_TEXT && window.BOOKS_TEXT[key]) ? String(window.BOOKS_TEXT[key]) : '';
    });
  }

  function start() {
    window.__LIUYAO_ENGINE = Promise.all(ENGINE_DEPS.map(loadScript)).then(function () {
      window.__LIUYAO_ENGINE_READY = true;
      return true;
    });
    window.__LIUYAO_DATA = window.__LIUYAO_ENGINE;
    window.__LIUYAO_DEPS = window.__LIUYAO_ENGINE;
  }

  window.__ensureStudyData = ensureStudyData;
  window.__ensureBookText = ensureBookText;
  window.__whenData = function (cb) {
    if (typeof cb !== 'function') return;
    if (window.__LIUYAO_ENGINE_READY) {
      try { cb(); } catch (e) { console.warn('whenData', e); }
      return;
    }
    Promise.resolve(window.__LIUYAO_ENGINE).then(function () {
      try { cb(); } catch (e) { console.warn('whenData', e); }
    });
  };

  start();
})();
