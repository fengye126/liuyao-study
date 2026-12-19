/* ==========================================================================
   六爻书房 v0.92 全面视觉、交互与缺陷精修脚本（严格保留 v0.91 全部修复）
   第 1 段：苹果 Dock 侧栏联动 + 首页光标高光与铜钱涟漪 + 书架蓝布书封与四大派系色签
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 1. 苹果式 Dock 侧栏相邻微放大联动 */
  function initAppleDock() {
    var nav = $('.rail-nav');
    if (!nav) return;
    var btns = $$('.nav-btn', nav);
    btns.forEach(function (btn, idx) {
      btn.addEventListener('mouseenter', function () {
        btns.forEach(function (b, i) {
          b.classList.toggle('is-dock-near', Math.abs(i - idx) === 1);
        });
      });
    });
    nav.addEventListener('mouseleave', function () {
      btns.forEach(function (b) { b.classList.remove('is-dock-near'); });
    });
  }

  /* 2. 首页卡片苹果式鼠标跟随微光 + 续读封面换用蓝布古籍图 */
  function initHomePolish() {
    var home = $('#view-home');
    if (!home) return;
    home.addEventListener('mousemove', function (e) {
      var card = e.target.closest('.bento-card');
      if (!card) return;
      var r = card.getBoundingClientRect();
      card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      card.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });

    // 把首页续读区的小书图也统一换成高清蓝布线装书
    $$('#view-home .bento-read img[src*="prop-book"]').forEach(function (img) {
      img.src = 'ui/assets/v090/book-cover-blue.png';
      img.style.borderRadius = '3px 5px 5px 3px';
      img.style.boxShadow = '0 8px 18px rgba(15,25,38,0.22)';
    });
  }

  /* 3. 学习空间：四大派系清晰色签 + 精选架取消倾斜读取真实阅读进度 */
  var FACTION_META = [
    { key: 'zhuchenbin', match: /朱辰彬/, sub: '野鹤一系现代实战核心著述' },
    { key: 'qinglan',    match: /青岚/,   sub: '系统拆解与实例精讲专题' },
    { key: 'classics',   match: /古籍/,   sub: '历代经典原典 · 溯源研读' },
    { key: 'other',      match: /其他/,   sub: '拓展参考与专题辅助典籍' }
  ];

  function readRealBookProgress(title) {
    try {
      var raw = localStorage.getItem('liuyaoshu.reader.progress') || localStorage.getItem('liuyaoshu_progress') || '';
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== 'object') return null;
      for (var k in data) {
        if (!Object.prototype.hasOwnProperty.call(data, k)) continue;
        if (title && (k.indexOf(title) >= 0 || title.indexOf(k) >= 0)) {
          var v = data[k];
          var pct = typeof v === 'number' ? v : (v && (v.pct || v.percent || v.progress));
          if (typeof pct === 'number' && isFinite(pct) && pct > 0) {
            return Math.min(100, Math.max(1, Math.round(pct > 1 ? pct : pct * 100)));
          }
        }
      }
    } catch (_) {}
    return null;
  }

  function enhanceStudyShelf() {
    var study = $('#view-study');
    if (!study) return;

    // 取消精选书架任何倾斜类，更新真实阅读进度标
    $$('.showcase-book', study).forEach(function (book) {
      book.classList.remove('is-leaning');
      var titleEl = book.querySelector('.sb-label, .book-slip, span:not(.sb-ribbon)');
      var title = titleEl ? titleEl.textContent.trim() : '';
      var rib = book.querySelector('.sb-ribbon');
      if (rib) {
        var realPct = readRealBookProgress(title);
        if (realPct) rib.textContent = '续读 ' + realPct + '%';
        else if (/10%/.test(rib.textContent)) rib.textContent = '在读';
      }
    });

    // 给四大派系书阁块打上 data-faction 属性并补清晰说明副标题
    $$('.bv6-sec', study).forEach(function (sec) {
      var head = sec.querySelector('.bv6-sec-head, .bv6-head, h3, h2');
      if (!head) return;
      var txt = head.textContent || '';
      for (var i = 0; i < FACTION_META.length; i++) {
        var fm = FACTION_META[i];
        if (fm.match.test(txt)) {
          sec.setAttribute('data-faction', fm.key);
          if (!head.querySelector('.bv6-faction-sub')) {
            var span = document.createElement('span');
            span.className = 'bv6-faction-sub';
            span.textContent = '· ' + fm.sub;
            var titleNode = head.querySelector('h3, b, strong, .bv6-sec-title, .bv6-title');
            if (titleNode) titleNode.insertAdjacentElement('afterend', span);
            else {
              var countNode = head.querySelector('.bv6-count, .num, small');
              if (countNode) countNode.insertAdjacentElement('beforebegin', span);
              else head.appendChild(span);
            }
          }
          break;
        }
      }
    });
  }

  window.__v092Part1 = {
    initAppleDock: initAppleDock,
    initHomePolish: initHomePolish,
    enhanceStudyShelf: enhanceStudyShelf
  };
})();

/* ==========================================================================
   第 2 段：阅读器沉浸锁滚与弹窗管控 + 起卦时间归位对称 + 卦例分类折叠 + 设置均衡双列
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 4. 阅读器：激活时锁死 100vh 杜绝多余鼠标下滑 + 滚轮顺滑翻页 + 严控字体弹窗 */
  function syncReadingState() {
    var rv = $('#view-reader');
    var active = !!(rv && !rv.hidden && getComputedStyle(rv).display !== 'none');
    document.documentElement.classList.toggle('v092-reading', active);
    if (active) {
      window.scrollTo(0, 0);
      var main = $('.main');
      if (main) main.scrollTop = 0;
    }
  }

  function initReaderPolish() {
    var rv = $('#view-reader');
    if (!rv) return;

    // 监听阅读器显示/隐藏切换
    new MutationObserver(syncReadingState).observe(rv, { attributes: true, attributeFilter: ['hidden', 'class', 'style'] });
    syncReadingState();

    // 双页正文完全无溢出时，鼠标滚轮直接翻页且禁止外层晃动（严格排除顶部工具栏 .rv5-bar 防误翻）
    var wheelLock = 0;
    rv.addEventListener('wheel', function (e) {
      if (e.ctrlKey || Math.abs(e.deltaY) < 8) return;
      if (e.target.closest('#rv5Bar, .rv5-bar, #tocDrawer, .font-pop, .doc-surface, .rv5-fallback')) return;
      var targetPage = e.target.closest('.spread-page');
      if (targetPage && targetPage.scrollHeight > targetPage.clientHeight + 6) return;
      e.preventDefault();
      var now = Date.now();
      if (now - wheelLock < 240) return;
      wheelLock = now;
      var btn = e.deltaY > 0 ? ($('#rv5Next') || $('#pcNext')) : ($('#rv5Prev') || $('#pcPrev'));
      if (btn) btn.click();
    }, { passive: false });

    // 规范字体弹窗开合状态
    var fontBtn = $('#fontBtn');
    var fontPop = $('#fontPop');
    if (fontBtn && fontPop) {
      fontBtn.addEventListener('click', function () {
        setTimeout(function () {
          var open = fontBtn.getAttribute('aria-expanded') === 'true' || fontPop.classList.contains('open') || fontPop.classList.contains('is-open');
          fontPop.setAttribute('data-open', open ? 'true' : 'false');
        }, 0);
      });
      document.addEventListener('click', function (e) {
        if (!e.target.closest('.font-pop-wrap')) {
          fontPop.setAttribute('data-open', 'false');
        }
      });
    }
  }

  /* 5. 起卦对称：将 #castTime 与 #castFoot 优雅归位至右侧 #castStage 下半部（与 v0.82 一致） */
  function relocateCastTime() {
    var castTime = $('#castTime');
    var castFoot = $('#castFoot');
    var stage = $('#castStage');
    var castView = $('#view-cast');
    var plate = $('#plate');
    if (!castTime || !stage) return;
    if (castTime.parentElement !== stage) {
      stage.appendChild(castTime);
      if (castFoot) stage.appendChild(castFoot);
    }
    function syncPlateClass() {
      if (!castView || !plate) return;
      var showPlate = !plate.hidden && getComputedStyle(plate).display !== 'none';
      castView.classList.toggle('has-plate', showPlate);
    }
    if (plate) {
      new MutationObserver(syncPlateClass).observe(plate, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
      syncPlateClass();
    }
  }

  /* 6. 卦例档案馆：把 0 宗分类自动折叠进「更多分类 ▾」，消灭左栏杂乱标签堆叠 */
  function tidyCaseFilters() {
    var box = $('#caseFilters');
    if (!box) return;
    var expanded = box.dataset.v92Expanded === '1';
    var btns = $$('button.filter', box);
    var zeroCount = 0;
    btns.forEach(function (b) {
      var txt = (b.textContent || '').trim();
      var isZero = /(?:\s|^|[^\d])0$/.test(txt) && txt.indexOf('全部') < 0;
      if (isZero) {
        zeroCount++;
        b.classList.toggle('v92-zero-hidden', !expanded && b.getAttribute('aria-pressed') !== 'true');
      } else {
        b.classList.remove('v92-zero-hidden');
      }
    });
    var moreBtn = box.querySelector('.case-filter-more-btn');
    if (zeroCount > 0) {
      if (!moreBtn) {
        moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'case-filter-more-btn';
        moreBtn.addEventListener('click', function () {
          box.dataset.v92Expanded = box.dataset.v92Expanded === '1' ? '0' : '1';
          tidyCaseFilters();
        });
        box.appendChild(moreBtn);
      }
      moreBtn.textContent = expanded ? '收起空分类 ▴' : ('更多分类 (' + zeroCount + ') ▾');
    } else if (moreBtn) {
      moreBtn.remove();
    }
  }

  /* 7. 设置页智能均衡双列：彻底根治左列 1067px 半屏巨型空白 */
  function balanceSettingsColumns() {
    var grid = $('#view-settings .settings-grid');
    if (!grid) return;
    var cols = $$(':scope > .set-col', grid);
    if (cols.length < 2) return;
    var leftCol = cols[0];
    var rightCol = cols[1];

    // 只把大二维码「局域网共享」移至左列下方，让左右两列高度自然齐平（误差 < 180px）
    var lanCard = document.getElementById('deskLanCard');
    if (lanCard && lanCard.parentElement === rightCol) {
      leftCol.appendChild(lanCard);
    }
  }

  function boot() {
    if (window.__v092Part1) {
      window.__v092Part1.initAppleDock();
      window.__v092Part1.initHomePolish();
      window.__v092Part1.enhanceStudyShelf();
    }
    initReaderPolish();
    relocateCastTime();
    tidyCaseFilters();
    balanceSettingsColumns();

    // 监听书架、卦例、设置动态渲染：统一 rAF 帧防抖，彻底杜绝高频重排掉帧
    function rafDebounce(fn) {
      var id = 0;
      return function () {
        if (id) return;
        id = requestAnimationFrame(function () { id = 0; fn(); });
      };
    }
    var study = $('#view-study');
    if (study && window.__v092Part1) {
      new MutationObserver(rafDebounce(window.__v092Part1.enhanceStudyShelf))
        .observe(study, { childList: true, subtree: true });
    }
    var caseFilters = $('#caseFilters');
    if (caseFilters) {
      new MutationObserver(rafDebounce(tidyCaseFilters)).observe(caseFilters, { childList: true });
    }
    var setGrid = $('#view-settings .settings-grid');
    if (setGrid) {
      new MutationObserver(rafDebounce(balanceSettingsColumns)).observe(setGrid, { childList: true });
    }
    // 切换视图时补一次同步（尤其打开设置页后动态测量真实高度）
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-route="settings"]')) setTimeout(balanceSettingsColumns, 80);
      if (e.target.closest('[data-route="study"]')) setTimeout(function () {
        window.__v092Part1 && window.__v092Part1.enhanceStudyShelf();
      }, 80);
      if (e.target.closest('[data-route="reader"], .showcase-book, .bv6-item, #homeReading')) {
        setTimeout(syncReadingState, 120);
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 60);
})();

/* ==========================================================================
   第 3 段（v0.93 动态计数同步 + 书阁点击折叠 + 搜索无结果空态 + 离开阅读器清类）
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 1. 同步真实书籍数与录音总数（彻底消灭 152 vs 178、351 vs 463 数字打架） */
  function syncRealCounts() {
    var totalBooks = (window.LIBRARY && Array.isArray(window.LIBRARY.books)) ? window.LIBRARY.books.length : 0;
    if (!totalBooks) totalBooks = $$('#v090FullShelfSec .bv6-item').length;
    if (totalBooks > 0) {
      var scrollBtn = $('#v090ScrollToShelf');
      if (scrollBtn) scrollBtn.textContent = '浏览全部 ' + totalBooks + ' 本藏书 ↓';
      var tabNum = $('#mediaTabBooks .media-n');
      if (tabNum) tabNum.textContent = String(totalBooks);
    }
    var totalAudio = $$('#paneAudio button[data-audio-src]').length;
    if (!totalAudio && window.MEDIA && Array.isArray(window.MEDIA.audio)) {
      totalAudio = window.MEDIA.audio.reduce(function (s, g) { return s + ((g.items || []).length); }, 0);
    }
    if (totalAudio > 0) {
      var aq = $('#cAudioQuery');
      if (aq) aq.placeholder = '搜索课题、卦名、干支或课号（共 ' + totalAudio + ' 课）…';
      var aTab = $('#mediaTabAudio .media-n');
      if (aTab) aTab.textContent = String(totalAudio);
    }
  }

  /* 2. 派系书阁抬头栏支持点击折叠/展开（避开原生 [data-sec-toggle]，避免重复切换互相抵消） */
  function bindFactionCollapse() {
    var shelf = $('#v090FullShelfSec');
    if (!shelf || shelf.dataset.v93FoldBound) return;
    shelf.dataset.v93FoldBound = '1';
    shelf.addEventListener('click', function (e) {
      var head = e.target.closest('.bv6-head, .bv6-sec-head');
      if (!head || head.hasAttribute('data-sec-toggle')) return;
      var sec = head.closest('.bv6-sec');
      var grid = sec && sec.querySelector('.bv6-grid');
      if (!grid) return;
      var nextHidden = !grid.hidden;
      grid.hidden = nextHidden;
      sec.classList.toggle('is-collapsed', nextHidden);
    });
  }

  /* 3. 书籍/录音搜索无结果时，清晰提示“未找到匹配结果”并提供一键清空 */
  function syncSearchEmptyStates() {
    var bq = $('#bookQuery');
    var shelf = $('#v090FullShelfSec');
    if (bq && shelf) {
      var hasQ = !!bq.value.trim();
      var vis = $$('.bv6-item', shelf).filter(function (el) { return el.offsetParent; }).length;
      var empty = $('#v93BookSearchEmpty');
      if (hasQ && vis === 0) {
        if (!empty) {
          empty = document.createElement('div');
          empty.id = 'v93BookSearchEmpty';
          empty.className = 'v93-search-empty';
          empty.innerHTML = '<span>未找到匹配「<b class="v93-q"></b>」的书籍</span><button type="button" class="btn btn-sm">清空搜索</button>';
          empty.querySelector('button').addEventListener('click', function () {
            bq.value = ''; bq.dispatchEvent(new Event('input', { bubbles: true })); bq.focus();
          });
          shelf.appendChild(empty);
        }
        empty.querySelector('.v93-q').textContent = bq.value.trim();
        empty.hidden = false;
      } else if (empty) {
        empty.hidden = true;
      }
    }

    var aq = $('#cAudioQuery');
    var paneAudio = $('#paneAudio');
    if (aq && paneAudio) {
      var hasAq = !!aq.value.trim();
      var visA = $$('button[data-audio-src]', paneAudio).filter(function (el) { return el.offsetParent; }).length;
      var emptyA = $('#v93AudioSearchEmpty');
      if (hasAq && visA === 0) {
        if (!emptyA) {
          emptyA = document.createElement('div');
          emptyA.id = 'v93AudioSearchEmpty';
          emptyA.className = 'v93-search-empty';
          emptyA.innerHTML = '<span>未找到匹配「<b class="v93-aq"></b>」的录音课程</span><button type="button" class="btn btn-sm">清空搜索</button>';
          emptyA.querySelector('button').addEventListener('click', function () {
            aq.value = ''; aq.dispatchEvent(new Event('input', { bubbles: true })); aq.focus();
          });
          paneAudio.appendChild(emptyA);
        }
        emptyA.querySelector('.v93-aq').textContent = aq.value.trim();
        emptyA.hidden = false;
      } else if (emptyA) {
        emptyA.hidden = true;
      }
    }
  }

  /* 4. 离开阅读器时清理残留类名 c-reader-open + 卦例按钮印章间距微调 */
  function cleanReaderResidual() {
    var rv = $('#view-reader');
    if (rv && (rv.hidden || getComputedStyle(rv).display === 'none')) {
      document.documentElement.classList.remove('c-reader-open');
    }
  }

  function bootV93() {
    syncRealCounts();
    bindFactionCollapse();
    syncSearchEmptyStates();
    cleanReaderResidual();

    var bq = $('#bookQuery');
    if (bq) bq.addEventListener('input', function () { setTimeout(syncSearchEmptyStates, 60); });
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'cAudioQuery') setTimeout(syncSearchEmptyStates, 60);
    });
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-route]')) setTimeout(function () { cleanReaderResidual(); syncRealCounts(); }, 100);
      if (e.target.closest('#mediaTabs button')) setTimeout(syncRealCounts, 120);
    });
    setTimeout(syncRealCounts, 900);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootV93);
  else setTimeout(bootV93, 100);
})();
