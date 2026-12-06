(function () {
  'use strict';

  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  var STEMS = '甲乙丙丁戊己庚辛壬癸';
  var BRANCHES = '子丑寅卯辰巳午未申酉戌亥';
  var WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var LAST_AUDIO_KEY = 'liuyaoshu.lastAudio.v1';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function calcXunKong(dayGz) {
    if (!dayGz || dayGz.length < 2) return '—';
    var si = STEMS.indexOf(dayGz.charAt(0));
    var bi = BRANCHES.indexOf(dayGz.charAt(1));
    if (si < 0 || bi < 0) return '—';
    var k1 = (bi - si + 10 + 12) % 12;
    var k2 = (bi - si + 11 + 12) % 12;
    return BRANCHES.charAt(k1) + BRANCHES.charAt(k2);
  }

  function refreshHome() {
    /* 1. 今日历法（严格按原图清爽三行排版，绝不切字） */
    try {
      if (window.CCore && typeof window.CCore.calendar === 'function') {
        var now = new Date();
        var cal = window.CCore.calendar(window.LiuYaoNS || window.LiuYao, now);
        if (cal) {
          var termEl = $('#v090HomeTerm');
          var dateEl = $('#v090HomeDate');
          var lunarEl = $('#v090HomeLunar');
          var pilEl = $('#v090HomePillars');
          var xunEl = $('#v090HomeXun');

          if (dateEl && cal.solar) {
            var seg = cal.solar.split('-');
            dateEl.textContent = (Number(seg[1]) || '') + '月' + (Number(seg[2]) || '') + '日  ' + (WEEKDAYS[now.getDay()] || '');
          }
          if (lunarEl) {
            var lClean = String(cal.lunar || '').replace(/^\d+年/, '').replace(/^二〇[〇一二三四五六七八九十]+年/, '');
            lunarEl.innerHTML = '农历' + esc(lClean) + (cal.current ? (' · <em id="v090HomeTerm">' + esc(cal.current) + '</em>') : '');
          } else if (termEl) {
            termEl.textContent = cal.current || '';
          }
          if (pilEl) {
            pilEl.textContent = (cal.year || '—') + '年  ' + (cal.month || '—') + '月  ' + (cal.day || '—') + '日';
          }
          var xk = calcXunKong(cal.day);
          if (xunEl) xunEl.textContent = '旬空 ' + xk + (cal.hour ? (' · ' + cal.hour + '时') : '');
        }
      }
    } catch (e) {}

    /* 2. 卦例档案首页卡片 */
    try {
      var list = (window.CApp && typeof window.CApp.cases === 'function') ? window.CApp.cases() : [];
      var target = list.find(function (c) { return c.revisit; }) || list[0] || null;
      var qEl = $('#v090HomeCaseQ'), fEl = $('#v090HomeCaseFlag'), sEl = $('#v090HomeCaseSub');
      if (target) {
        if (qEl) qEl.textContent = target.q || '未命名卦例';
        if (fEl) {
          fEl.innerHTML = '<i class="seal-dot"></i> ' + (target.revisit ? '待回访' : '已验归档');
          fEl.classList.toggle('is-done', !target.revisit);
        }
        if (sEl) sEl.textContent = (target.hex || '') + (target.change ? (' 之 ' + target.change) : '') + (target.jingguo ? (' · ' + target.jingguo.slice(0, 18)) : '');
      }
    } catch (e) {}
  }

  /* 3. 首页斜放立体线装书竖题签同步 */
  window.CHomeReadingExtra = function (target, pct) {
    var p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    var spine = $('#v090HomeBookSpine');
    var badge = $('#v090HomeBookBadge');
    if (spine && target && target.title) {
      spine.textContent = String(target.title).replace(/[《》]/g, '').replace(/[·—\-].*$/, '').trim().slice(0, 5);
    }
    if (badge) badge.textContent = p > 0 ? (p + '%') : '';
  };

  /* 4. 学习空间一屏书房：左录音速览 + 右三幅讲解图与视频提取码 */
  function flattenCleanAudios() {
    var groups = (window.MEDIA && Array.isArray(window.MEDIA.audio)) ? window.MEDIA.audio : [];
    var out = [];
    groups.forEach(function (g) {
      (g.items || []).forEach(function (it, idx) {
        var raw = String(it.title || it.name || '');
        var clean = raw.replace(/\.(mp3|m4a|wav|wma)$/i, '').replace(/_rec\b/ig, '').replace(/^\d+[-_.\s]*/, '').trim();
        var m = raw.match(/第?\s*(\d{1,3})\s*[课讲集]/) || raw.match(/^0*(\d{1,3})[-_.\s]/);
        var no = m ? Number(m[1]) : (idx + 1);
        var pureName = clean.replace(/^第?\s*\d+\s*[课讲集][：:·\s-]*/, '').replace(/^\d+(?:\.\d+)?[-_.\s]+/, '');
        out.push({ group: g.group || g.title || '内部精讲', no: no, label: '第 ' + no + ' 课 · ' + pureName, src: it.path || it.src || '' });
      });
    });
    return out;
  }

  function renderStudyOverview(filterKw) {
    var rowsBox = $('#v090SobRows');
    var bookEl = $('#v090SobBook');
    var lesEl = $('#v090SobLesson');
    var all = flattenCleanAudios();
    var last = readLastAudio();
    if (rowsBox && all.length) {
      var kw = String(filterKw || '').trim().toLowerCase();
      var matched = kw ? all.filter(function (x) { return (x.label + ' ' + x.no + ' ' + x.group).toLowerCase().indexOf(kw) >= 0; }) : all;
      var curIdx = 0;
      if (!kw && last && last.title) {
        var found = matched.findIndex(function (x) { return last.title.indexOf(String(x.no)) >= 0 || x.label.indexOf(last.title) >= 0; });
        if (found >= 0) curIdx = found;
      }
      var cur = matched[curIdx] || all[0];
      if (bookEl) bookEl.textContent = cur.group.indexOf('增删') >= 0 ? '《增删卜易》内部讲解' : ('《' + cur.group + '》精讲');
      if (lesEl) lesEl.textContent = '第 ' + cur.no + ' 课';
      var start = Math.max(0, curIdx - 1);
      var slice = matched.slice(start, start + 4);
      rowsBox.innerHTML = slice.map(function (it) {
        var isCur = it === cur;
        return '<div class="sob-row' + (isCur ? ' is-cur' : '') + '" data-sob-src="' + esc(it.src) + '" data-sob-title="' + esc(it.label) + '">' +
          '<span class="sob-r-title">' + esc(it.label) + '</span>' +
          (isCur ? '<button type="button" class="sob-r-loc" data-go-audio-all="1">定位当前课</button>' : '<span class="sob-r-play">播放 ›</span>') +
        '</div>';
      }).join('');
    }

    var imgBox = $('#v090SobImgs');
    var lessons = Array.isArray(window.LESSONS) ? window.LESSONS : [];
    if (imgBox && !imgBox.dataset.rendered) {
      imgBox.dataset.rendered = '1';
      var fallbacks = [
        '<svg viewBox="0 0 120 152" class="sob-ink-svg"><rect x="6" y="6" width="108" height="140" rx="3" fill="none" stroke="currentColor" stroke-opacity=".18"/><circle cx="60" cy="76" r="36" fill="none" stroke="currentColor" stroke-width="3.2" stroke-dasharray="155 45" opacity=".68"/><path d="M60 40 A18 18 0 0 1 60 76 A18 18 0 0 0 60 112" fill="none" stroke="currentColor" stroke-width="2" opacity=".55"/><circle cx="60" cy="58" r="3.5" fill="currentColor" opacity=".6"/><circle cx="60" cy="94" r="3.5" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".6"/></svg>',
        '<svg viewBox="0 0 120 152" class="sob-ink-svg"><rect x="6" y="6" width="108" height="140" rx="3" fill="none" stroke="currentColor" stroke-opacity=".18"/><path d="M36 26 C34 56 38 78 35 104 M60 22 C62 52 58 76 61 106 M84 28 C82 58 85 80 83 102" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" opacity=".65"/><g stroke="currentColor" stroke-opacity=".35" stroke-width="1.5"><line x1="24" y1="118" x2="96" y2="118"/><line x1="24" y1="126" x2="96" y2="126"/><line x1="24" y1="134" x2="76" y2="134"/></g></svg>',
        '<svg viewBox="0 0 120 152" class="sob-ink-svg"><rect x="6" y="6" width="108" height="140" rx="3" fill="none" stroke="currentColor" stroke-opacity=".18"/><rect x="18" y="24" width="84" height="10" fill="currentColor" opacity=".12"/><g stroke="currentColor" stroke-width="2.4" opacity=".68"><line x1="24" y1="48" x2="54" y2="48"/><line x1="66" y1="48" x2="96" y2="48"/><line x1="24" y1="64" x2="37" y2="64"/><line x1="41" y1="64" x2="54" y2="64"/><line x1="66" y1="64" x2="96" y2="64"/><line x1="24" y1="80" x2="54" y2="80"/><line x1="66" y1="80" x2="79" y2="80"/><line x1="83" y1="80" x2="96" y2="80"/><line x1="24" y1="96" x2="54" y2="96" stroke="#B64234"/><line x1="66" y1="96" x2="96" y2="96" stroke="#B64234"/><line x1="24" y1="112" x2="37" y2="112"/><line x1="41" y1="112" x2="54" y2="112"/><line x1="66" y1="112" x2="96" y2="112"/></g></svg>'
      ];
      var sample = lessons.length ? lessons.slice(0, 3) : [{ n: 26 }, { n: 27 }, { n: 28 }];
      imgBox.innerHTML = sample.map(function (ls, idx) {
        var n = ls.n || ls.id || ls.no || (26 + idx);
        return '<button type="button" class="sob-img-thumb" data-open-lesson="' + esc(n) + '" title="' + esc(ls.title || ('第 ' + n + ' 课讲解图')) + '">' +
          fallbacks[idx % 3] +
        '</button>';
      }).join('');
    }
  }

  function readLastAudio() {
    try { return JSON.parse(localStorage.getItem(LAST_AUDIO_KEY) || 'null'); } catch (e) { return null; }
  }
  function saveLastAudio(patch) {
    try {
      var cur = readLastAudio() || {};
      localStorage.setItem(LAST_AUDIO_KEY, JSON.stringify(Object.assign({}, cur, patch)));
    } catch (e) {}
  }

  function paintAudio() {
    var d = readLastAudio();
    var titleEl = $('#homeListenTitle');
    if (d && d.title && titleEl) {
      titleEl.textContent = d.title.indexOf('《') >= 0 ? d.title : ('《增删卜易》内部讲解 · ' + d.title);
    }
    var np = $('#v090NowPlaying'), audio = $('#mediaAudio');
    if (np && audio) {
      var playing = !audio.paused && !audio.ended && !!audio.currentSrc;
      np.classList.toggle('is-playing', playing);
    }
  }

  function bindAudioTrackers() {
    [$('#mediaAudio'), $('#lessonAudio')].forEach(function (el) {
      if (!el || el.dataset.v090Bound) return;
      el.dataset.v090Bound = '1';
      el.addEventListener('play', function () {
        var t = (el.id === 'mediaAudio' ? ($('#apTitle') && $('#apTitle').textContent) : ($('#lessonTitle') && $('#lessonTitle').textContent)) || '课程录音';
        if (t && t.indexOf('点列表播放') < 0) saveLastAudio({ title: t.replace(/\.(mp3|m4a|wav)$/i, ''), time: el.currentTime || 0, duration: el.duration || 0 });
        paintAudio();
      });
      el.addEventListener('pause', paintAudio);
      el.addEventListener('ended', paintAudio);
    });
  }

  function bindGlobalActions() {
    var wt = $('#v090WheelToggle'), wd = $('#v090WheelDrawer');
    if (wt && wd && !wt.dataset.v090Bound) {
      wt.dataset.v090Bound = '1';
      wt.addEventListener('click', function () {
        var next = wd.hidden;
        wd.hidden = !next;
        wt.setAttribute('aria-expanded', String(next));
      });
    }

    var quickQ = $('#v090StudyAudioQuickQ');
    if (quickQ && !quickQ.dataset.v090Bound) {
      quickQ.dataset.v090Bound = '1';
      quickQ.addEventListener('input', function () { renderStudyOverview(quickQ.value); });
    }

    var bookQ = $('#bookQuery');
    if (bookQ && !bookQ.dataset.v090ScrollBound) {
      bookQ.dataset.v090ScrollBound = '1';
      bookQ.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && bookQ.value.trim()) {
          $('#v090FullShelfSec') && $('#v090FullShelfSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    document.addEventListener('click', function (e) {
      var cta = e.target.closest('#homeCastCta');
      if (cta) {
        var stage = $('#v090HomeCoinStage');
        var reduced = document.documentElement.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (stage && !reduced && !cta.dataset.v090Passing) {
          e.preventDefault(); e.stopPropagation();
          stage.classList.add('is-tossing-jump');
          cta.dataset.v090Passing = '1';
          setTimeout(function () { stage.classList.remove('is-tossing-jump'); cta.click(); delete cta.dataset.v090Passing; }, 240);
          return;
        }
      }
      if (e.target.closest('#homeListening')) {
        if (window.CApp && typeof window.CApp.route === 'function') window.CApp.route('study');
        return;
      }
      if (e.target.closest('#v090ScrollToShelf')) {
        $('#v090FullShelfSec') && $('#v090FullShelfSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (e.target.closest('#v090SobBanner, [data-go-audio-all]')) {
        $('#mediaTabAudio') && $('#mediaTabAudio').click();
        return;
      }
      var sobRow = e.target.closest('.sob-row[data-sob-src]');
      if (sobRow && !e.target.closest('[data-go-audio-all]')) {
        $('#mediaTabAudio') && $('#mediaTabAudio').click();
        return;
      }
      var lesThumb = e.target.closest('[data-open-lesson]');
      if (lesThumb && window.CApp && typeof window.CApp.lesson === 'function') {
        window.CApp.lesson(Number(lesThumb.dataset.openLesson) || 1);
        return;
      }
      if (e.target.closest('#v090GoAllImages')) {
        $('#mediaTabImages') && $('#mediaTabImages').click();
        return;
      }
      if (e.target.closest('#v090OpenVideoExt')) {
        $('#mediaTabVideo') && $('#mediaTabVideo').click();
        return;
      }
      if (e.target.closest('#v090StarMoreBtn')) {
        var wrap = $('#starListWrap');
        if (wrap) {
          var expanded = wrap.classList.toggle('is-all-stars');
          e.target.closest('#v090StarMoreBtn').textContent = expanded ? '收起部分神煞 ‹' : '展开其余神煞 ›';
        }
        return;
      }
    }, true);
  }

  function bindPlateAndLesson() {
    var setBranchHighlight = function (branchStr) {
      var list = String(branchStr || '').split(/[,，、\s]+/).filter(Boolean);
      $$('#plateTableRows .plate6-row').forEach(function (row) {
        if (!list.length) { row.classList.remove('is-branch-lit'); return; }
        var b1 = row.dataset.benBranch || '', b2 = row.dataset.bianBranch || '';
        row.classList.toggle('is-branch-lit', (b1 && list.indexOf(b1) >= 0) || (b2 && list.indexOf(b2) >= 0));
      });
    };
    document.addEventListener('mouseover', function (e) {
      var star = e.target.closest('#starRows .star-c[data-star-branches]');
      if (star) setBranchHighlight(star.dataset.starBranches);
    });
    document.addEventListener('mouseout', function (e) {
      var star = e.target.closest('#starRows .star-c[data-star-branches]');
      if (star) setBranchHighlight('');
    });

    var draft = $('#plateNoteDraft'), modalNote = $('#cCastNotes');
    if (draft && modalNote && !draft.dataset.v090Bound) {
      draft.dataset.v090Bound = '1';
      draft.addEventListener('input', function () { modalNote.value = draft.value; });
      modalNote.addEventListener('input', function () { draft.value = modalNote.value; });
    }

    document.addEventListener('click', function (e) {
      var row = e.target.closest('.plate6-row');
      if (row) {
        var table = row.closest('.plate6');
        if (table) {
          var on = !row.classList.contains('c-focused-row');
          table.querySelectorAll('.c-focused-row').forEach(function (x) { x.classList.remove('c-focused-row'); });
          var old = table.querySelector('.c-row-inspector'); if (old) old.remove();
          if (on) {
            row.classList.add('c-focused-row');
            var ins = document.createElement('div'); ins.className = 'c-row-inspector';
            ['.p6-pos', '.p6-beast', '.p6-ben', '.p6-movecol', '.p6-bian'].forEach(function (sel) {
              var s = row.querySelector(sel);
              if (s) { var sp = document.createElement('span'); sp.textContent = s.innerText.replace(/\s+/g, ' ').trim(); ins.appendChild(sp); }
            });
            table.appendChild(ins);
          }
        }
      }
    });
  }

  function syncNavCurrent() {
    var active = 'home';
    $$('.main > .view').forEach(function (v) { if (!v.hidden) active = v.dataset.view; });
    document.documentElement.dataset.route = active;
    $$('[data-nav]').forEach(function (b) { b.setAttribute('aria-current', b.dataset.nav === active ? 'page' : 'false'); });
  }

  async function boot() {
    document.documentElement.classList.toggle('ui-electron', !!window.desktop);
    if (window.__LIUYAO_DEPS) await Promise.resolve(window.__LIUYAO_DEPS);
    if (window.CStorage && window.CApp) window.CStorage.init(window.CApp);
    if (window.CStudy && window.CApp) window.CStudy.init(window.CApp);
    if (window.CCases) window.CCases.init();
    if (window.CLessons && window.CApp) window.CLessons.init(window.CApp);

    refreshHome();
    paintAudio();
    renderStudyOverview('');
    bindAudioTrackers();
    bindGlobalActions();
    bindPlateAndLesson();
    syncNavCurrent();

    $$('.main > .view').forEach(function (v) {
      new MutationObserver(syncNavCurrent).observe(v, { attributes: true, attributeFilter: ['hidden'] });
    });
    setInterval(refreshHome, 60000);

    window.V090 = { refreshHome: refreshHome, paintAudio: paintAudio, renderStudyOverview: renderStudyOverview };
    document.documentElement.dataset.cProductReady = 'true';
    document.documentElement.dataset.v090Ready = 'true';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
