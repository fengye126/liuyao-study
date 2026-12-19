/* ==========================================================================
   六爻书房 v0.9.5 · 书库去重筛选 + 书中进排盘 + 原书页码跳页 + 划词书签摘录 + 迷你听课条
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var STORE_KEY = 'liuyaoshu.v95.marks';

  function toast(msg) {
    if (window.CUI && typeof window.CUI.toast === 'function') window.CUI.toast(msg);
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /* ========================================================================
     1. 书库去重 + 状态筛选胶囊（全部 / 原版精排 / 仅原件）
     ======================================================================== */
  var shelfState = { mode: 'all' };
  var DUP_IDS = {
    '青岚象法上-青岚': 1, '青岚象法下-青岚': 1, '青岚理法进阶-青岚': 1,
    '六爻基础入门311页-青岚': 1, '六爻理法进阶-青岚': 1,
    '六爻象法进阶上-青岚': 1, '六爻象法进阶下-青岚': 1,
    '古筮真诠总论篇-朱辰彬-朱辰彬': 1, '古筮真诠易理篇-朱辰彬-朱辰彬': 1,
    '朱辰彬-增删卜易-卦评-205例-朱辰彬': 1,
    '一卦多斷卦例技法精解-杂书': 1,
    '六爻古籍合集-增删卜易-卜筮正宗-卜筮大全--杂书': 1,
    '邵伟华周易预测学-杂书': 1, '中国摇钱古卜讲义进阶篇165页-PDF-杂书': 1
  };

  function applyShelfDedupAndFilter() {
    var shelf = $('#v090FullShelfSec');
    if (!shelf) return;
    var items = $$('.bv6-item', shelf);
    var seenNorm = {};
    items.forEach(function (item) {
      var btn = item.querySelector('[data-book-open]');
      var id = btn ? btn.getAttribute('data-book-open') : '';
      var isDup = !!DUP_IDS[id];
      if (!isDup && btn) {
        var capB = item.querySelector('.bv6-cap b');
        var normTitle = (capB ? capB.textContent : '').replace(/[\s·\-_—《》()（）、.]+/g, '').toLowerCase();
        if (normTitle.length >= 4 && seenNorm[normTitle]) {
          // 如果同名且前者已有结构化/精排，把后者视为重复条目隐藏
          isDup = true;
        } else if (normTitle.length >= 4) {
          seenNorm[normTitle] = true;
        }
      }
      var hasStruct = !!(id && window.BOOKS_STRUCT_INDEX && window.BOOKS_STRUCT_INDEX[id]);
      var hasReflow = hasStruct || (item.textContent || '').indexOf('应用内精排') >= 0;
      var hideByFilter = false;
      if (shelfState.mode === 'struct') hideByFilter = !hasStruct;
      else if (shelfState.mode === 'orig') hideByFilter = hasReflow;

      item.classList.toggle('v95-dup-hidden', isDup || hideByFilter);
      // 给具备原版结构化精排的书籍更新更清晰的徽标文案
      if (hasStruct && !item.dataset.v95Badged) {
        item.dataset.v95Badged = '1';
        $$('.bv6-tag', item).forEach(function (tg) {
          if (tg.textContent.trim() === '应用内精排' || tg.textContent.trim() === '原件对照') {
            tg.textContent = '原版精排';
          }
        });
      }
    });
    // 同步各派系书阁可见数量
    $$('.bv6-sec', shelf).forEach(function (sec) {
      var vis = $$('.bv6-item:not(.v95-dup-hidden)', sec).length;
      var cnt = sec.querySelector('.bv6-sec-count');
      if (cnt) cnt.textContent = vis + ' 本';
      sec.style.display = vis === 0 && shelfState.mode !== 'all' ? 'none' : '';
    });
  }

  function mountShelfFilterBar() {
    var head = $('#v090FullShelfSec .full-shelf-head') || $('#v090FullShelfSec header') || $('#v090FullShelfSec');
    if (!head || $('#v95ShelfFilter')) return;
    var bar = document.createElement('div');
    bar.id = 'v95ShelfFilter';
    bar.className = 'v95-shelf-filter';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', '书库排版筛选');
    bar.innerHTML =
      '<button type="button" data-sf="all" class="is-on">全部</button>' +
      '<button type="button" data-sf="struct">原版精排</button>' +
      '<button type="button" data-sf="orig">仅原件</button>';
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-sf]');
      if (!b) return;
      shelfState.mode = b.dataset.sf;
      $$('button', bar).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      applyShelfDedupAndFilter();
    });
    var titleEl = head.querySelector('h2, h3, .fs-title');
    if (titleEl && titleEl.parentNode) titleEl.parentNode.insertBefore(bar, titleEl.nextSibling);
    else head.insertBefore(bar, head.firstChild);
  }

  /* ========================================================================
     2. 书中卦例「一键进排盘核验」（自动提取原书月建日辰带入全幅卦象）
     ======================================================================== */
  function extractMonthDayFromText(txt) {
    var m = '', d = '';
    var mm = String(txt || '').match(/([甲乙丙丁戊己庚辛壬癸]?[子丑寅卯辰巳午未申酉戌亥])月/);
    if (mm) m = mm[1].slice(-1);
    var dm = String(txt || '').match(/([甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥])日/);
    if (dm) d = dm[1];
    return { month: m, day: d };
  }

  function bindBookChartImport() {
    document.addEventListener('click', function (e) {
      var btn = e.target.closest('.bc-to-plate[data-book-chart]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        var payload = JSON.parse(btn.getAttribute('data-book-chart') || '{}');
        // 顺手读取紧邻的 .rb-meta 文本，自动带入原书月建/日辰
        var art = btn.closest('.book-chart');
        var prev = art && art.previousElementSibling;
        var metaText = (payload.meta || '') + ' ' + (prev && prev.classList.contains('rb-meta') ? prev.textContent : '');
        var md = extractMonthDayFromText(metaText);
        var info = window.CReaderInfo ? window.CReaderInfo() : null;
        var srcLine = (info && info.name ? '摘自 ' + info.name : '摘自书中卦例') +
          (info && info.pdfStart ? '（原书 p.' + info.pdfStart + '）' : '') +
          (payload.title ? ' · ' + payload.title : '') +
          (metaText.trim() ? '\n' + metaText.trim() : '');
        if (typeof window.CImportBookChartToPlate === 'function') {
          window.CImportBookChartToPlate({
            rows: payload.rows,
            month: md.month,
            day: md.day,
            sourceNote: srcLine
          });
        }
      } catch (err) {
        toast('卦例解析异常，请检查该卦数据');
      }
    });
  }

  /* ========================================================================
     3. 阅读器顶栏「原书页码一键跳页」
     ======================================================================== */
  var jumpMode = 'pdf';
  function ensureJumpPop() {
    var pop = $('#v95JumpPop');
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'v95JumpPop';
    pop.className = 'v95-jump-pop';
    pop.hidden = true;
    pop.innerHTML =
      '<div class="v95-jump-tabs">' +
        '<button type="button" data-jm="pdf" class="is-on">原书 PDF 页码</button>' +
        '<button type="button" data-jm="page">电子页码</button>' +
      '</div>' +
      '<div class="v95-jump-row">' +
        '<input type="number" id="v95JumpIn" min="1" placeholder="输入页码后回车…">' +
        '<button type="button" class="btn-ink-solid btn-sm" id="v95JumpGo">跳转</button>' +
      '</div>' +
      '<div class="v95-jump-hint" id="v95JumpHint">支持直接跳到原书指定页</div>';
    document.body.appendChild(pop);

    pop.addEventListener('click', function (e) {
      var tb = e.target.closest('button[data-jm]');
      if (tb) {
        jumpMode = tb.dataset.jm;
        $$('button[data-jm]', pop).forEach(function (x) { x.classList.toggle('is-on', x === tb); });
        refreshJumpHint();
        $('#v95JumpIn').focus();
      }
    });
    function doJump() {
      var v = parseInt($('#v95JumpIn').value, 10);
      if (!v || v < 1) { toast('请输入有效页码'); return; }
      if (jumpMode === 'pdf' && typeof window.CReaderJumpPdf === 'function') {
        var r = window.CReaderJumpPdf(v);
        if (r < 0) { toast('当前书目暂无原书页码映射，已按电子页码跳转'); window.CReaderJumpPage && window.CReaderJumpPage(v - 1); }
        else toast('已跳至原书第 ' + v + ' 页');
      } else if (typeof window.CReaderJumpPage === 'function') {
        window.CReaderJumpPage(v - 1);
        toast('已跳至第 ' + v + ' 页');
      }
      pop.hidden = true;
    }
    $('#v95JumpGo').addEventListener('click', doJump);
    $('#v95JumpIn').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); doJump(); }
      if (e.key === 'Escape') pop.hidden = true;
    });
    document.addEventListener('click', function (e) {
      if (!pop.hidden && !e.target.closest('#v95JumpPop') && !e.target.closest('.rv5-progress')) pop.hidden = true;
    });
    return pop;
  }

  function refreshJumpHint() {
    var info = window.CReaderInfo ? window.CReaderInfo() : null;
    var hint = $('#v95JumpHint');
    var inp = $('#v95JumpIn');
    if (!hint || !info) return;
    if (jumpMode === 'pdf' && info.pdfPages) {
      hint.textContent = '当前：原书 p.' + (info.pdfStart || 1) + ' / 共 ' + info.pdfPages + ' 页';
      if (inp) { inp.max = String(info.pdfPages); inp.placeholder = '输入 1–' + info.pdfPages + ' …'; }
    } else {
      hint.textContent = '当前：第 ' + (info.page + 1) + ' / ' + info.totalPages + ' 页';
      if (inp) { inp.max = String(info.totalPages || 999); inp.placeholder = '输入 1–' + (info.totalPages || 1) + ' …'; }
    }
  }

  function bindProgressJump() {
    var prog = $('#view-reader .rv5-progress');
    if (!prog || prog.dataset.v95JumpBound) return;
    prog.dataset.v95JumpBound = '1';
    prog.title = '点击输入原书页码或电子页码一键跳转';
    prog.addEventListener('click', function (e) {
      e.stopPropagation();
      var pop = ensureJumpPop();
      var info = window.CReaderInfo ? window.CReaderInfo() : null;
      if (info && !info.pdfPages) {
        jumpMode = 'page';
        $$('button[data-jm]', pop).forEach(function (x) { x.classList.toggle('is-on', x.dataset.jm === 'page'); });
      }
      var rc = prog.getBoundingClientRect();
      pop.style.left = Math.max(12, Math.min(window.innerWidth - 270, rc.left - 40)) + 'px';
      pop.hidden = !pop.hidden;
      if (!pop.hidden) {
        refreshJumpHint();
        var inp = $('#v95JumpIn');
        if (inp) { inp.value = ''; inp.focus(); }
      }
    });
  }

  window.__v095Part1 = {
    applyShelfDedupAndFilter: applyShelfDedupAndFilter,
    mountShelfFilterBar: mountShelfFilterBar,
    bindBookChartImport: bindBookChartImport,
    bindProgressJump: bindProgressJump,
    STORE_KEY: STORE_KEY,
    toast: toast,
    esc: esc
  };
})();


/* ==========================================================================
   第 2 段：划词高亮 / 金句摘录 / 书签抽屉 + 迷你后台听课播放条 + rAF 流畅启动
   ========================================================================== */
(function () {
  'use strict';

  var P1 = window.__v095Part1;
  if (!P1) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function loadMarks() {
    try { return JSON.parse(localStorage.getItem(P1.STORE_KEY) || '[]') || []; } catch (e) { return []; }
  }
  function saveMarks(arr) {
    try { localStorage.setItem(P1.STORE_KEY, JSON.stringify(arr.slice(0, 400))); } catch (e) {}
  }

  /* 4. 划词高亮 / 摘录笔记 / 书签 */
  var curSelText = '';
  function ensureSelBar() {
    var bar = $('#v95SelBar');
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'v95SelBar';
    bar.className = 'v95-selbar';
    bar.hidden = true;
    bar.innerHTML =
      '<button type="button" data-sa="hl">高亮</button>' +
      '<button type="button" data-sa="note">摘录笔记</button>' +
      '<button type="button" data-sa="bm">加书签</button>';
    document.body.appendChild(bar);
    bar.addEventListener('mousedown', function (e) { e.preventDefault(); });
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-sa]');
      if (!b) return;
      var act = b.dataset.sa;
      var info = window.CReaderInfo ? window.CReaderInfo() : null;
      if (!info || !info.id) { bar.hidden = true; return; }
      var quote = (curSelText || '').trim().slice(0, 220);
      if (!quote && act !== 'bm') { bar.hidden = true; return; }
      var list = loadMarks();
      list.unshift({
        id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6),
        kind: act, // 'hl' | 'note' | 'bm'
        bookId: info.id,
        bookName: info.name,
        chapter: info.chapter || '',
        page: info.page,
        pdfPage: info.pdfStart || 0,
        quote: quote || (info.chapter || ('第 ' + (info.page + 1) + ' 页')),
        at: Date.now()
      });
      saveMarks(list);
      bar.hidden = true;
      try { window.getSelection().removeAllRanges(); } catch (err) {}
      if (act === 'hl') { paintCurrentHighlights(); P1.toast('已高亮标注并保存'); }
      else if (act === 'note') {
        // 同步写入一份独立读书摘录（如有 CStudy / localStorage 则兼容）
        paintCurrentHighlights();
        P1.toast('已摘录到书签笔记（含原书页码）');
      } else {
        P1.toast('已添加书签');
      }
      renderBmDrawer();
    });
    return bar;
  }

  function paintCurrentHighlights() {
    var info = window.CReaderInfo ? window.CReaderInfo() : null;
    if (!info || !info.id) return;
    var marks = loadMarks().filter(function (m) {
      return m.bookId === info.id && (m.kind === 'hl' || m.kind === 'note') && m.quote && m.quote.length >= 2;
    });
    if (!marks.length) return;
    $$('#pageLeft .pg-body p, #pageRight .pg-body p').forEach(function (pEl) {
      var html = pEl.innerHTML;
      var changed = false;
      marks.forEach(function (m) {
        var q = P1.esc(m.quote);
        if (q.length >= 2 && html.indexOf(q) >= 0 && html.indexOf('v95-hl">' + q) < 0) {
          html = html.replace(q, '<mark class="v95-hl">' + q + '</mark>');
          changed = true;
        }
      });
      if (changed) pEl.innerHTML = html;
    });
  }

  function ensureBmDrawer() {
    var dr = $('#v95BmDrawer');
    if (dr) return dr;
    dr = document.createElement('aside');
    dr.id = 'v95BmDrawer';
    dr.className = 'v95-bm-drawer';
    dr.hidden = true;
    dr.innerHTML =
      '<div class="v95-bm-head"><h3>书签与划词摘录</h3><button type="button" class="btn btn-sm btn-ghost" id="v95BmClose">关闭</button></div>' +
      '<div class="v95-bm-list" id="v95BmList"></div>';
    document.body.appendChild(dr);
    $('#v95BmClose').addEventListener('click', function () { dr.hidden = true; });
    return dr;
  }

  function renderBmDrawer() {
    var listEl = $('#v95BmList');
    if (!listEl) return;
    var info = window.CReaderInfo ? window.CReaderInfo() : null;
    var all = loadMarks();
    var mine = info && info.id ? all.filter(function (m) { return m.bookId === info.id; }) : all;
    if (!mine.length) {
      listEl.innerHTML = '<p style="color:var(--ink-muted);font-size:13px;text-align:center;margin:28px 0">在书页中划选任意文字即可高亮、摘录或加书签。</p>';
      return;
    }
    var kindLabel = { hl: '高亮', note: '摘录', bm: '书签' };
    listEl.innerHTML = mine.map(function (m) {
      var pgTag = m.pdfPage ? ('原书 p.' + m.pdfPage) : ('第 ' + (m.page + 1) + ' 页');
      return '<div class="v95-bm-card" data-jump-page="' + m.page + '" data-jump-pdf="' + (m.pdfPage || 0) + '">' +
        '<div class="v95-bm-meta"><span>' + (kindLabel[m.kind] || '标注') + ' · ' + P1.esc(pgTag) + '</span>' +
        '<button type="button" class="v95-bm-del" data-del-mark="' + P1.esc(m.id) + '">删除</button></div>' +
        '<div class="v95-bm-quote">' + P1.esc(m.quote) + '</div></div>';
    }).join('');
    listEl.onclick = function (e) {
      var del = e.target.closest('[data-del-mark]');
      if (del) {
        e.stopPropagation();
        var id = del.getAttribute('data-del-mark');
        saveMarks(loadMarks().filter(function (x) { return x.id !== id; }));
        renderBmDrawer();
        P1.toast('已删除该条标注');
        return;
      }
      var card = e.target.closest('.v95-bm-card');
      if (!card) return;
      var pdfP = Number(card.getAttribute('data-jump-pdf')) || 0;
      var pg = Number(card.getAttribute('data-jump-page')) || 0;
      if (pdfP && window.CReaderJumpPdf) window.CReaderJumpPdf(pdfP);
      else if (window.CReaderJumpPage) window.CReaderJumpPage(pg);
      $('#v95BmDrawer').hidden = true;
    };
  }

  function mountReaderTools() {
    var bar = $('#rv5Bar');
    if (!bar) return;
    if (!$('#v95BmBtn')) {
      var btn = document.createElement('button');
      btn.id = 'v95BmBtn';
      btn.type = 'button';
      btn.className = 'icon-btn';
      btn.title = '书签与划词摘录';
      btn.setAttribute('aria-label', '书签与划词摘录');
      btn.style.cssText = 'width:auto;padding:0 9px;font-size:11.5px;font-weight:600;letter-spacing:.04em;';
      btn.textContent = '书签';
      btn.addEventListener('click', function () {
        var dr = ensureBmDrawer();
        dr.hidden = !dr.hidden;
        if (!dr.hidden) renderBmDrawer();
      });
      var tocBtn = $('#tocBtn');
      if (tocBtn && tocBtn.parentNode) tocBtn.parentNode.insertBefore(btn, tocBtn.nextSibling);
      else bar.appendChild(btn);
    }

    /* 5. 迷你后台听课播放条（切入全屏阅读器时保持录音播放与控制） */
    if (!$('#v95MiniAudio')) {
      var ma = document.createElement('div');
      ma.id = 'v95MiniAudio';
      ma.className = 'v95-mini-audio';
      ma.hidden = true;
      ma.innerHTML =
        '<span class="ma-title" id="v95MaTitle">正在听课</span>' +
        '<button type="button" id="v95MaBack" title="后退 10 秒">-10s</button>' +
        '<button type="button" id="v95MaToggle">暂停</button>';
      var spacer = bar.querySelector('.rv5-spacer');
      if (spacer && spacer.parentNode) spacer.parentNode.insertBefore(ma, spacer.nextSibling);
      else bar.appendChild(ma);

      var activeAudio = null;
      function syncAudioUI(el) {
        if (el) activeAudio = el;
        if (!activeAudio || !activeAudio.src) { ma.hidden = true; return; }
        var hasStarted = !activeAudio.paused || activeAudio.currentTime > 0.2;
        ma.hidden = !hasStarted;
        var titleEl = $('#v95MaTitle');
        var curName = ($('#audioNowTitle') && $('#audioNowTitle').textContent) ||
          ($('#lessonTitle') && $('#lessonTitle').textContent) || '正在听课';
        if (titleEl) titleEl.textContent = curName.trim().slice(0, 18);
        var tg = $('#v95MaToggle');
        if (tg) tg.textContent = activeAudio.paused ? '继续' : '暂停';
      }
      ['#mediaAudio', '#lessonAudio'].forEach(function (sel) {
        var a = $(sel);
        if (!a) return;
        ['play', 'pause', 'loadedmetadata', 'ended'].forEach(function (ev) {
          a.addEventListener(ev, function () { syncAudioUI(a); });
        });
      });
      $('#v95MaToggle').addEventListener('click', function () {
        if (!activeAudio) return;
        if (activeAudio.paused) activeAudio.play().catch(function () {});
        else activeAudio.pause();
        syncAudioUI(activeAudio);
      });
      $('#v95MaBack').addEventListener('click', function () {
        if (!activeAudio) return;
        activeAudio.currentTime = Math.max(0, (activeAudio.currentTime || 0) - 10);
      });
    }
  }

  function bindSelectionBar() {
    var spread = $('#bookSpread');
    if (!spread || spread.dataset.v95SelBound) return;
    spread.dataset.v95SelBound = '1';
    document.addEventListener('mouseup', function (e) {
      if (e.target.closest('#v95SelBar')) return;
      var bar = ensureSelBar();
      var rv = $('#view-reader');
      if (!rv || rv.hidden) { bar.hidden = true; return; }
      var sel = window.getSelection();
      var txt = sel ? sel.toString().trim() : '';
      if (txt.length < 2 || !sel.rangeCount || !spread.contains(sel.anchorNode)) {
        bar.hidden = true; return;
      }
      curSelText = txt;
      var rect = sel.getRangeAt(0).getBoundingClientRect();
      bar.style.left = Math.max(100, Math.min(window.innerWidth - 100, rect.left + rect.width / 2)) + 'px';
      bar.style.top = Math.max(64, rect.top - 8) + 'px';
      bar.hidden = false;
    });
    // 监听翻页后自动重涂高亮
    var rafPaint = 0;
    new MutationObserver(function () {
      if (rafPaint) return;
      rafPaint = requestAnimationFrame(function () {
        rafPaint = 0;
        paintCurrentHighlights();
      });
    }).observe(spread, { childList: true, subtree: true });
  }

  function bootV95() {
    P1.mountShelfFilterBar();
    P1.applyShelfDedupAndFilter();
    P1.bindBookChartImport();
    P1.bindProgressJump();
    mountReaderTools();
    bindSelectionBar();

    // rAF 帧防抖监听书架更新，不卡顿
    var shelf = $('#v090FullShelfSec');
    if (shelf) {
      var rafId = 0;
      new MutationObserver(function () {
        if (rafId) return;
        rafId = requestAnimationFrame(function () {
          rafId = 0;
          P1.mountShelfFilterBar();
          P1.applyShelfDedupAndFilter();
        });
      }).observe(shelf, { childList: true });
    }
    setTimeout(function () { P1.mountShelfFilterBar(); P1.applyShelfDedupAndFilter(); }, 500);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootV95);
  else bootV95();
})();
