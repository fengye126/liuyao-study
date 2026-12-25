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

  }

  /* 4. 学习空间一屏书房：左录音速览 + 右三幅讲解图与视频提取码 */
  function audioKey(src) {
    if (!src) return '';
    try { return decodeURI(new URL(window.CMediaPath(src), location.href).href); }
    catch (e) { return String(src); }
  }

  function cleanAudioTitle(raw) {
    return window.CLessons.audioDisplay(raw);
  }

  function tracks() {
    return (window.MEDIA?.audio || []).flatMap(function (g) {
      return (g.items || []).map(function (item) {
        var title = String(item.title || item.name || '');
        var src = item.path || item.src || item.url || '';
        return { src: src, group: g.group || g.title || '', title: title, info: cleanAudioTitle(title) };
      }).filter(function (track) { return !!track.src; });
    });
  }

  function sameTrack(a, b) {
    return !!a && !!b && audioKey(a) === audioKey(b);
  }

  function getLastTrack(all, last) {
    if (!last) return null;
    if (last.src) return all.find(function (item) { return sameTrack(item.src, last.src); }) || null;
    var names = all.filter(function (item) { return item.info.display === last.title || item.title === last.title; });
    return names.length === 1 ? names[0] : null;
  }

  function formatElapsed(value) {
    var seconds = Math.max(0, Math.floor(Number(value) || 0));
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }

  function renderCourseRows(filterKw) {
    var rowsBox = $('#v090SobRows');
    if (!rowsBox) return;
    var all = tracks();
    var current = getLastTrack(all, readLastAudio());
    var kw = String(filterKw || '').trim().toLowerCase();
    var course = /^(?:第\s*)?0*(\d{1,3})(?:\s*课)?$/.exec(kw);
    var matches = kw ? all.filter(function (item) {
      return course ? item.info.num === Number(course[1]) : (item.info.display + ' ' + item.title + ' ' + item.group).toLowerCase().includes(kw);
    }) : all;
    var index = current && !kw ? all.indexOf(current) : -1;
    var visible = matches.slice(Math.max(0, index - 1), Math.max(0, index - 1) + 4);
    var banner = $('#v090SobBanner');
    var selected = kw ? matches[0] : current;
    banner.disabled = !matches.length;
    banner.dataset.studyAudio = selected?.src || '';
    $('#v090SobBook').textContent = selected ? selected.group : (kw ? '未找到匹配录音' : '打开录音课程');
    $('#v090SobLesson').textContent = selected?.info.num ? '第 ' + selected.info.num + ' 课' : '';
    $('#v090SobAction').textContent = selected ? (kw ? '播放首条结果 ›' : '继续播放 ›') : (kw ? '换个关键词试试' : '浏览课程 ›');
    rowsBox.innerHTML = visible.length ? visible.map(function (track) {
      var isCurrent = sameTrack(track.src, current?.src);
      return '<div class="sob-row' + (isCurrent ? ' is-cur' : '') + '">' +
        '<span class="sob-r-title"><b>' + esc(track.info.display) + '</b><small>' + esc(track.group) + '</small></span>' +
        '<button type="button" class="sob-r-play" data-study-audio="' + esc(track.src) + '">播放</button>' +
        '<button type="button" class="sob-r-loc" data-study-audio="' + esc(track.src) + '" data-audio-locate="true">定位</button>' +
        '</div>';
    }).join('') : '<p class="c-muted sob-empty">' + (kw ? '没有匹配的课号或标题。' : '本机还没有录音目录。') + '</p>';
  }

  function findAudioButton(src) {
    return $$('#paneAudio button[data-audio-src]').find(function (button) {
      return sameTrack(button.dataset.audioSrc, src);
    });
  }

  function openAudio(src, play) {
    window.CApp.route('study');
    window.CApp.showMedia('audio');
    if (!src) return;
    var button = findAudioButton(src);
    if (!button) {
      window.CApp.toast('录音已不在当前目录，请从列表选择');
      return;
    }
    var query = $('#cAudioQuery');
    if (query?.value) {
      query.value = '';
      query.dispatchEvent(new Event('input', { bubbles: true }));
    }
    var group = button.closest('.v090-topic-group');
    var panel = group?.querySelector('.v090-topic-rows');
    if (panel) panel.hidden = false;
    group?.querySelector('.audio-group-head')?.setAttribute('aria-expanded', 'true');
    button.scrollIntoView({ block: 'nearest' });
    button.focus({ preventScroll: true });
    if (play) {
      var last = readLastAudio();
      window.CApp.playAudio(button, {
        forcePlay: true,
        resumeAt: sameTrack(last?.src, src) ? last.time : window.CAudioResume(src)
      });
    }
  }

  function renderStudyOverview(filterKw) {
    renderCourseRows(filterKw);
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
  window.CAudioResume=function(src){
    const last=readLastAudio();
    if(sameTrack(last?.src,src))return last.time;
    return Array.isArray(last?.recent)?last.recent.find(r=>sameTrack(r?.src,src))?.time:null;
  };
  function saveLastAudio(patch) {
    try {
      const last=readLastAudio();
      const recent=Array.isArray(last?.recent)?last.recent:[];
      if(last?.src&&!sameTrack(last.src,patch.src))recent.unshift({src:last.src,time:last.time});
      patch.recent=recent.filter(r=>r?.src&&!sameTrack(r.src,patch.src)).slice(0,49);
      localStorage.setItem(LAST_AUDIO_KEY, JSON.stringify(patch));
    } catch (e) {}
  }

  function paintAudio() {
    var last = readLastAudio();
    var item = getLastTrack(tracks(), last);
    var title = item?.info.display || last?.title || '';
    var player = $('#mediaAudio');
    var playing = !!player && !player.paused && !player.ended;
    if ($('#homeListenTitle')) $('#homeListenTitle').textContent = title || '浏览录音课程';
    if ($('#v090NpTitle')) $('#v090NpTitle').textContent = title || '选择录音课程';
    if ($('#v090NpSub')) $('#v090NpSub').textContent = item ? item.group + ' · ' + formatElapsed(last?.time) : '可按系列、课题或课号查找';
    $('#v090NowPlaying')?.classList.toggle('is-playing', playing);
    if ($('#v090NpToggle')) $('#v090NpToggle').textContent = playing ? '暂停' : '播放';
    $$('#paneAudio [data-audio-src]').forEach(function (button) {
      button.classList.toggle('is-playing', playing && sameTrack(button.dataset.audioSrc, player.dataset.trackId));
    });
  }

  function bindAudioTrackers() {
    [$('#mediaAudio'), $('#lessonAudio')].filter(Boolean).forEach(function (el) {
      var lastWrite = 0;
      function track(force) {
        var src = el.dataset.trackId || el.getAttribute('src');
        if (!src || (!force && Date.now() - lastWrite < 1200)) return;
        var prior = readLastAudio();
        if (!force && el.paused) return;
        if(el.paused&&!sameTrack(src,prior?.src))return;
        if(!el.readyState||el.error)return;
        lastWrite = Date.now();
        var title = (el.id === 'mediaAudio' ? $('#apTitle') : $('#lessonTitle'))?.textContent || '课程录音';
        saveLastAudio({ src: src, title: title, time: el.ended ? 0 : (el.currentTime || 0), duration: Number.isFinite(el.duration) ? el.duration : 0 });
        paintAudio();
      }
      el.addEventListener('play', function () {
        CVideoProgress.pause();
        const other=el.id==='mediaAudio'?$('#lessonAudio'):$('#mediaAudio');
        if(other&&!other.paused)other.pause();
        renderStudyOverview($('#v090StudyAudioQuickQ')?.value);
      });
      el.addEventListener('playing',function(){track(true)});
      el.addEventListener('liuyao:track-switch',function(){track(true)});
      window.addEventListener('pagehide',function(){if(!el.paused)track(true)});
      if(el.id==='mediaAudio')el.addEventListener('ratechange',function(){
        if(el.readyState&&[.75,1,1.25,1.5,2].includes(el.playbackRate)){
          try{localStorage.setItem('liuyao.v083.audioRate',String(el.playbackRate))}catch{}
        }
      });
      el.addEventListener('pause', function () { track(true); });
      el.addEventListener('ended', function () { track(true); });
      el.addEventListener('seeked', function () { track(true); });
      el.addEventListener('timeupdate', function () { track(false); });
    });
  }

  function bindCalendar() {
    const dialog = $('#monthCalendar');
    const grid = $('#monthDays');
    let selected;
    function showDay(date) {
      selected = date;
      const year = date.getFullYear();
      const month = date.getMonth();
      const last = new Date(year, month + 1, 0).getDate();
      const offset = (new Date(year, month, 1).getDay() + 6) % 7;
      const title = year + '年' + (month + 1) + '月';
      if ($('#monthName').textContent !== title) {
        $('#monthName').textContent = title;
        grid.replaceChildren();
        for (const label of '一二三四五六日') {
          const span = document.createElement('span');
          span.textContent = label;
          grid.append(span);
        }
        for (let day = 1; day <= last; day++) {
          const button = document.createElement('button');
          if (day === 1) button.style.gridColumnStart = offset + 1;
          button.textContent = day;
          button.onclick = () => showDay(new Date(year, month, day, 12));
          grid.append(button);
        }
      }
      $$('button', grid).forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.textContent) === date.getDate()));
      });
      const cal = window.CCore.calendar(window.LiuYaoNS || window.LiuYao, date);
      $('#dayDetail').textContent = cal.solar + '　农历' + cal.lunar + '\n' +
        cal.year + '年 ' + cal.month + '月 ' + cal.day + '日　旬空 ' + calcXunKong(cal.day);
    }
    $('#openMonth').onclick = () => {
      showDay(new Date());
      dialog.showModal();
      grid.querySelector('[aria-pressed=true]').focus();
    };
    $('#closeMonth').onclick = () => dialog.close();
    $('#monthToday').onclick = () => showDay(new Date());
    $$('[data-step]', dialog).forEach(button => {
      button.onclick = () => {
        const month = selected.getMonth() + Number(button.dataset.step);
        const year = selected.getFullYear();
        const last = new Date(year, month + 1, 0).getDate();
        showDay(new Date(year, month, Math.min(last, selected.getDate()), 12));
      };
    });
  }

  function bindGlobalActions() {
    var wt = $('#v090WheelToggle'), wd = $('#v090WheelDrawer');
    if (wt && wd && !wt.dataset.v090Bound) {
      wt.dataset.v090Bound = '1';
      wt.addEventListener('click', function () {
        wd.showModal();
        wt.setAttribute('aria-expanded', 'true');
      });
      $('#closeWheel').onclick = () => wd.close();
      wd.onclose = () => wt.setAttribute('aria-expanded', 'false');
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
        if (ev.key === 'Enter' && !ev.isComposing && ev.keyCode!==229 && bookQ.value.trim()) {
          $('#v090FullShelfSec') && $('#v090FullShelfSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    document.addEventListener('click', function (e) {
      var settingsJump = e.target.closest('[data-setting-jump]');
      if (settingsJump) {
        var heading = document.getElementById(settingsJump.dataset.settingJump);
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({ preventScroll: true });
          heading.scrollIntoView({ block: 'start' });
        }
        return;
      }
      if (e.target.closest('#homeListening')) {
        openAudio(getLastTrack(tracks(), readLastAudio())?.src, true);
        return;
      }
      if (e.target.closest('#v090ScrollToShelf')) {
        $('#v090FullShelfSec') && $('#v090FullShelfSec').scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var audioAction = e.target.closest('[data-study-audio]');
      if (audioAction) {
        openAudio(audioAction.dataset.studyAudio, audioAction.dataset.audioLocate !== 'true');
        return;
      }
      if (e.target.closest('#v090NpLocate, #v090NpContinue')) {
        openAudio(getLastTrack(tracks(), readLastAudio())?.src, !e.target.closest('#v090NpLocate'));
        return;
      }
      if (e.target.closest('#v090NpToggle')) {
        var player = $('#mediaAudio');
        if (player && !player.paused) player.pause();
        else openAudio(getLastTrack(tracks(), readLastAudio())?.src, true);
        return;
      }
      var lesThumb = e.target.closest('[data-open-lesson]');
      if (lesThumb && window.CApp && typeof window.CApp.openLesson === 'function') {
        window.CApp.openLesson(Number(lesThumb.dataset.openLesson) || 1);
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
    bindCalendar();
    bindGlobalActions();
    bindPlateAndLesson();
    syncNavCurrent();

    $$('.main > .view').forEach(function (v) {
      new MutationObserver(syncNavCurrent).observe(v, { attributes: true, attributeFilter: ['hidden'] });
    });
    setInterval(refreshHome, 60000);

    window.V090 = { refreshHome: refreshHome, syncNowPlaying: paintAudio, renderStudyOverview: renderStudyOverview };
    document.documentElement.dataset.cProductReady = 'true';
    document.documentElement.dataset.v090Ready = 'true';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
