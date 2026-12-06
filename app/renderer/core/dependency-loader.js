
/* v6.2 启动加载：引擎优先（排盘/存卦只等它），书库与媒体清单后台加载；顶部细条提示 */
(function () {
  var ENGINE_DEPS = ['vendor/liuyao.js'];
  var DATA_DEPS = ['data/books.js', 'data/media.js', 'data/lessons-manifest.js', 'data/media-index.js'];

  var bar = document.createElement('div');
  bar.id = 'cLoadBar';
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');
  bar.innerHTML = '<span class="c-loadbar-text">正在加载书库与录音清单…</span><span class="c-loadbar-fill"></span>';
  bar.style.cssText = 'position:fixed;left:0;right:0;top:0;height:2px;z-index:400;pointer-events:none;background:transparent;transition:opacity .25s linear';
  var fill = bar.querySelector('.c-loadbar-fill');
  fill.style.cssText = 'display:block;height:2px;width:0;background:var(--accent,#A63A2E);box-shadow:0 0 6px var(--accent,#A63A2E);transition:width .3s ease';
  var label = bar.querySelector('.c-loadbar-text');
  label.style.cssText = 'position:absolute;left:50%;top:10px;transform:translateX(-50%);font:11px/1.6 var(--font-song,serif);color:var(--ink-3,#8a8070);letter-spacing:.08em;background:var(--surface,#fbf8f1);padding:2px 10px;border:1px solid var(--line,rgba(90,70,40,.18));border-radius:999px;white-space:nowrap';

  function load(list, step, done) {
    var i = 0;
    (function next() {
      if (i >= list.length) { done(); return; }
      var sc = document.createElement('script');
      sc.src = list[i++];
      sc.onload = function () { step(i / (list.length + DATA_DEPS.length)); next(); };
      sc.onerror = function () { failed.push(sc.src.split('/').pop()); step(i / (list.length + DATA_DEPS.length)); next(); };
      document.head.appendChild(sc);
    })();
  }
  var failed = [];
  function showLoadFail(list) {
    window.__LIUYAO_LOAD_ERRORS = list.slice();
    if (!bar) return;
    bar.style.height = 'auto';
    if (fill) fill.style.width = '100%';
    if (label) {
      label.style.position = 'static';
      label.style.transform = 'none';
      label.style.display = 'block';
      label.style.margin = '0 auto';
      label.style.padding = '8px 14px';
      label.style.color = 'var(--accent-strong,#8B2F24)';
      label.textContent = '书库加载失败：' + list.join('、') + '。可到设置 → 资料导入，或点这里重试';
      label.style.cursor = 'pointer';
      label.style.pointerEvents = 'auto';
      label.addEventListener('click', function () { location.reload(); });
    }
    bar.style.background = 'var(--surface,#fbf8f1)';
  }
  function finishBar() {
    window.__LIUYAO_DATA_READY = true;
    if (fill) fill.style.width = '100%';
    if (bar) { bar.style.opacity = '0'; setTimeout(function () { try { bar.remove(); } catch (e) {} }, 300); }
  }
  function start() {
    try { document.body.appendChild(bar); } catch (e) {}
    window.__LIUYAO_ENGINE = new Promise(function (resolve) {
      load(ENGINE_DEPS, function (p) { if (fill) fill.style.width = Math.round(p * 100) + '%'; }, function () {
        window.__LIUYAO_ENGINE_READY = true;
        resolve();
      });
    });
    window.__LIUYAO_DATA = window.__LIUYAO_ENGINE.then(function () {
      return new Promise(function (resolve) {
        var base = ENGINE_DEPS.length / (ENGINE_DEPS.length + DATA_DEPS.length);
        load(DATA_DEPS, function (p) {
          if (fill) fill.style.width = Math.round((base + p * (1 - base)) * 100) + '%';
        }, function () { resolve(); });
      });
    });
    window.__LIUYAO_DEPS = window.__LIUYAO_DATA.then(function () {
      var missingRequired = failed.filter(function (name) { return name !== 'books.js'; });
      if (missingRequired.length) { showLoadFail(missingRequired); return; }
      finishBar();
    });
  }
  window.__whenData = function (cb) {
    if (window.__LIUYAO_DATA_READY) { cb(); return; }
    window.__LIUYAO_DEPS.then(function () { try { cb(); } catch (e) { console.warn('whenData', e); } });
  };
  if (document.body) start();
  else if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
