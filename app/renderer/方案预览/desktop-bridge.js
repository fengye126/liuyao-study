/* 桌面版桥接：真实版本、检查更新、资料导入、局域网共享（手机扫码只读）。浏览器预览无 window.desktop，不生效。 */
(function () {
  var desktop = window.desktop;
  if (!desktop || typeof desktop.info !== 'function') return;
  var REPO = 'fengye126/liuyao-study';
  var RELEASES = 'https://github.com/' + REPO + '/releases/latest';

  function setStatus(text) {
    var el = document.getElementById('updateStatus');
    if (el) el.textContent = text;
  }
  function openReleases() {
    var w = window.open(RELEASES, '_blank');
    if (!w) location.href = RELEASES;
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('#checkUpdate, #ghReleases, #rv5FallbackOpen') : null;
    if (!t) return;
    if (t.id === 'rv5FallbackOpen') {
      e.preventDefault(); e.stopPropagation();
      var href = t.getAttribute('href') || '';
      if (typeof desktop.openPdfInApp === 'function') desktop.openPdfInApp(href);
      else if (typeof desktop.openPdf === 'function') desktop.openPdf(href);
      return;
    }
    e.preventDefault(); e.stopPropagation();
    if (t.id === 'ghReleases') { openReleases(); return; }
    if (typeof desktop.checkUpdate === 'function') {
      setStatus('正在检查更新…');
      desktop.checkUpdate().then(function () {
        setStatus('检查完成 · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }));
      }).catch(function () { setStatus('检查失败，可打开发布页查看'); });
    }
  }, true);

  function card(html) {
    var el = document.createElement('section');
    el.className = 'panel set-block v090-desk-card';
    el.innerHTML = html;
    return el;
  }

  function mountCards() {
    if (document.getElementById('deskDataCard')) return;
    var host = document.querySelector('#view-settings .set-col:last-child') || document.querySelector('#view-settings .main, #view-settings');
    if (!host) return;

    var data = card('<h2 style="font-size:16px;letter-spacing:.1em;margin:0 0 10px">资料</h2>' +
      '<p id="deskDataState" style="font-size:13px;color:var(--ink-2,#5b5b5b);margin:0 0 8px">正在读取…</p>' +
      '<p id="deskDataCounts" style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:0 0 10px"></p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button id="deskImport" class="btn btn-primary btn-sm" type="button">导入资料</button>' +
      '<button id="deskReload" class="btn btn-sm" type="button">重新载入</button>' +
      '<button id="deskBackup" class="btn btn-sm" type="button">备份数据</button>' +
      '<button id="deskRestore" class="btn btn-sm" type="button">恢复数据</button>' +
      '<button id="deskRevealData" class="btn btn-sm" type="button">打开数据目录</button></div>' +
      '<p style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:10px 0 0">选择项目里的 09_原型\\data 文件夹：书文本进本机，录音与图片继续读原路径。备份写到数据目录的 backups\\；恢复会先用当前 data.json 做一次备份，再覆盖。</p>');
    data.id = 'deskDataCard';
    host.appendChild(data);

    var lan = card('<h2 style="font-size:16px;letter-spacing:.1em;margin:0 0 10px">局域网共享（手机 / 平板只读）</h2>' +
      '<p id="deskLanState" style="font-size:13px;color:var(--ink-2,#5b5b5b);margin:0 0 12px">正在启动…</p>' +
      '<div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><img id="deskLanQr" alt="局域网二维码" style="width:200px;height:200px;border-radius:10px;border:1px solid var(--line,#e5e0d4)" />' +
      '<div style="font-size:13px;line-height:1.9"><div id="deskLanUrl" style="font-family:ui-monospace,Consolas,monospace"></div>' +
      '<div id="deskLanPair" style="margin-top:6px"></div>' +
      '<button id="deskLanRegen" class="btn btn-sm" type="button" style="margin-top:10px">重生成配对码</button>' +
      '<button id="deskLanCopy" class="btn btn-sm" type="button" style="margin-top:10px;margin-left:6px">复制地址</button></div></div>' +
      '<p id="deskLanAudit" style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:8px 0 0"></p>' +
      '<p id="deskMobileState" style="font-size:13px;color:var(--ink-2,#5b5b5b);margin:8px 0 0"></p>' +
      '<button id="deskMobileMerge" class="btn btn-sm" type="button" style="margin-top:8px">合并手机提交</button>' +
      '<p style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:10px 0 0">手机与电脑连同一个 WiFi，扫码打开即可看书、听课；手机端只读。链接含长 token，配对码 5 分钟内一次性有效。</p>');
    lan.id = 'deskLanCard';
    host.appendChild(lan);

    var mediaCard = card('<h2 style="font-size:16px;letter-spacing:.1em;margin:0 0 10px">媒体库</h2>' +
      '<p id="deskMediaState" style="font-size:13px;color:var(--ink-2,#5b5b5b);margin:0 0 8px">正在读取媒体库…</p>' +
      '<p id="deskMediaPath" style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:0 0 10px;word-break:break-all"></p>' +
      '<div style="display:flex;gap:10px;flex-wrap:wrap"><button id="deskMediaChoose" class="btn btn-primary btn-sm" type="button">选择媒体文件夹</button>' +
      '<button id="deskMediaScan" class="btn btn-sm" type="button">重新扫描</button>' +
      '<button id="deskMediaReveal" class="btn btn-sm" type="button">打开文件夹</button></div>' +
      '<p style="font-size:12px;color:var(--ink-3,#8a8a8a);margin:10px 0 0">媒体文件不随安装包分发。换机后把 221录音课 / 含删除课程 等文件夹放到新位置，在这里选一次根目录即可；缺失文件会在课时里标出。</p>');
    mediaCard.id = 'deskMediaCard';
    host.appendChild(mediaCard);


    function refreshData() {
      if (typeof desktop.dataStatus !== 'function') return;
      desktop.dataStatus().then(function (s) {
        var el = document.getElementById('deskDataState');
        if (!el) return;
        el.textContent = s.imported
          ? '已导入书文本（' + Math.round((s.booksBytes || 0) / 1024 / 1024 * 10) / 10 + ' MB）'
          : '尚未导入资料：书架会显示空态';
        var cnt = document.getElementById('deskDataCounts');
        if (cnt) cnt.textContent = '卦例 ' + (s.caseCount || 0) + ' 条 · 笔记 ' + (s.noteCount || 0) + ' 条 · data.json ' + (s.dataBytes ? Math.round(s.dataBytes / 1024) + ' KB' : '—');
      }).catch(function () {});
    }
    function refreshLan() {
      if (typeof desktop.lanInfo !== 'function') return;
      desktop.lanInfo().then(function (info) {
        var st = document.getElementById('deskLanState');
        var img = document.getElementById('deskLanQr');
        var url = document.getElementById('deskLanUrl');
        if (st) st.textContent = '已开启：手机扫码打开';
        if (url) url.textContent = info.url || '';
        if (img && info.qr) img.src = info.qr;
        var pair = document.getElementById('deskLanPair');
        if (pair && info.pairCode) {
          var mins = Math.max(1, Math.round(((info.pairExpires || 0) - Date.now()) / 60000));
          pair.textContent = '手动配对码：' + info.pairCode + '（' + mins + ' 分钟内有效，只用一次）';
        }
        var auditEl = document.getElementById('deskLanAudit');
        if (auditEl) {
          var f = info.auditFailures || [];
          auditEl.textContent = f.length ? '最近被拒 ' + f.length + ' 次：' + f.slice(-3).map(function (a) { return a.status + ' ' + (a.reason || ''); }).join('；') : '最近没有被拒记录。';
        }
      }).catch(function () {});
    }
    function dataState(text) { var el = document.getElementById('deskDataState'); if (el) el.textContent = text; }
    document.getElementById('deskImport').addEventListener('click', function () {
      desktop.importData().then(function (r) {
        if (r && r.ok) { setStatus('资料已导入 · 正在重新载入'); setTimeout(function () { location.reload(); }, 400); }
      });
    });
    function collectLiveDataJson() {
      var snap = (window.CStorage && typeof window.CStorage.snapshot === 'function') ? window.CStorage.snapshot() : null;
      var cases = [];
      try {
        var rawCases = (snap && snap.data && snap.data['liuyao.cases.v1']) || (window.CCaseJSON ? window.CCaseJSON() : localStorage.getItem('liuyao.cases.v1'));
        cases = rawCases ? JSON.parse(rawCases) : [];
        if (!Array.isArray(cases)) cases = [];
      } catch (e) { cases = []; }
      var notes = [];
      try {
        var rawLearn = (snap && snap.data && snap.data['liuyao-c-learning-v1']) || localStorage.getItem('liuyao-c-learning-v1');
        var learn = rawLearn ? JSON.parse(rawLearn) : null;
        if (learn && Array.isArray(learn.notes)) notes = notes.concat(learn.notes);
        if (learn && Array.isArray(learn.highlights)) {
          learn.highlights.forEach(function (h) { if (h && h.note) notes.push(h); });
        }
      } catch (e) {}
      try {
        var rawProto = (snap && snap.data && snap.data['liuyaoshu.proto.v1']) || localStorage.getItem('liuyaoshu.proto.v1');
        var proto = rawProto ? JSON.parse(rawProto) : null;
        if (proto && Array.isArray(proto.notes)) notes = notes.concat(proto.notes);
      } catch (e) {}
      return {
        schemaVersion: 2,
        cases: cases,
        notes: notes,
        bookmarks: (function () {
          try {
            var p = JSON.parse((snap && snap.data && snap.data['liuyaoshu.proto.v1']) || localStorage.getItem('liuyaoshu.proto.v1') || '{}');
            return p.bookmarks || [];
          } catch (e) { return []; }
        })(),
        calendar: {},
        snapshot: snap,
        modifiedAt: new Date().toISOString()
      };
    }

    var backupBtn = document.getElementById('deskBackup');
    if (backupBtn) backupBtn.addEventListener('click', function () {
      if (typeof desktop.backupData !== 'function') { dataState('当前版本不支持备份'); return; }
      dataState('正在同步并备份…');
      var payload = collectLiveDataJson();
      var saveP = typeof desktop.save === 'function' ? desktop.save('data.json', payload) : Promise.resolve(true);
      Promise.resolve(saveP).then(function () {
        return desktop.backupData();
      }).then(function (r) {
        if (r && r.ok) {
          var kb = Math.max(1, Math.round((r.bytes || JSON.stringify(payload).length) / 1024));
          dataState('已备份 ' + payload.cases.length + ' 条卦例 · ' + payload.notes.length + ' 条笔记到 ' + r.dir + '（' + kb + ' KB）');
        } else {
          dataState('备份失败：' + ((r && r.error) || '未知'));
        }
      }).catch(function () { dataState('备份失败'); });
    });
    var restoreBtn = document.getElementById('deskRestore');
    if (restoreBtn) restoreBtn.addEventListener('click', function () {
      if (typeof desktop.restorePick !== 'function') { dataState('当前版本不支持恢复'); return; }
      desktop.restorePick().then(function (r) {
        if (!r || !r.ok) { if (r && r.error) dataState('恢复失败：' + r.error); return; }
        var go = function (s) {
          var msg = '将用备份覆盖当前数据：当前 ' + (s.caseCount || 0) + ' 条卦例 / ' + (s.noteCount || 0) + ' 条笔记；备份里有 ' + (r.cases || 0) + ' 条卦例 / ' + (r.notes || 0) + ' 条笔记。继续？';
          if (!window.confirm(msg)) return;
          dataState('正在恢复…');
          desktop.restoreApply(r.path).then(function (x) {
            if (x && x.ok) {
              if (typeof desktop.load === 'function' && window.CStorage && typeof window.CStorage.restore === 'function') {
                desktop.load('data.json').then(function (d) {
                  if (d && d.snapshot) return window.CStorage.restore(d.snapshot, { confirm: false, reload: true });
                  dataState('已恢复，正在重新载入…'); setTimeout(function () { location.reload(); }, 400);
                }).catch(function () { setTimeout(function () { location.reload(); }, 400); });
              } else {
                dataState('已恢复，正在重新载入…'); setTimeout(function () { location.reload(); }, 400);
              }
            }
            else dataState('恢复失败：' + ((x && x.error) || '未知'));
          });
        };
        if (typeof desktop.dataStatus === 'function') desktop.dataStatus().then(go).catch(function () { go({}); }); else go({});
      });
    });
    var revealDataBtn = document.getElementById('deskRevealData');
    if (revealDataBtn) revealDataBtn.addEventListener('click', function () { if (typeof desktop.revealData === 'function') desktop.revealData(); });
    document.getElementById('deskReload').addEventListener('click', function () { location.reload(); });
    document.getElementById('deskLanRegen') && document.getElementById('deskLanRegen').addEventListener('click', function () {
      if (typeof desktop.lanRegenPair !== 'function') return;
      desktop.lanRegenPair().then(function () { refreshLan(); }).catch(function () {});
    });
    document.getElementById('deskLanCopy').addEventListener('click', function () {
      var t = document.getElementById('deskLanUrl');
      if (t && navigator.clipboard) navigator.clipboard.writeText(t.textContent || '').catch(function () {});
    });
    /* 资料、局域网与媒体库状态改为进入设置页时按需刷新，不再抢占首页冷启动 */
    var settingsRefreshed = false;
    function refreshSettingsCards() {
      if (settingsRefreshed) return;
      settingsRefreshed = true;
      refreshData();
      refreshLan();
      refreshMedia();
    }
    if (document.documentElement.dataset.route === 'settings') {
      refreshSettingsCards();
    }
    function refreshMedia() {
      if (typeof desktop.mediaInfo !== 'function') return;
      desktop.mediaInfo().then(function (m) {
        var st = document.getElementById('deskMediaState');
        var pathEl = document.getElementById('deskMediaPath');
        if (st) {
          if (!m || !m.ok) st.textContent = '媒体索引缺失，无法扫描。';
          else if (m.missingCount === 0) st.textContent = '媒体库完整：' + m.present + ' / ' + m.total + ' 个文件，约 ' + Math.round(m.bytes / 1024 / 1024 / 1024 * 10) / 10 + ' GB。';
          else st.textContent = '缺失 ' + m.missingCount + ' / ' + m.total + ' 个文件' + (m.missingByKind ? '（' + Object.keys(m.missingByKind).map(function (k) { return k + ' ' + m.missingByKind[k]; }).join('、') + '）' : '') + '，请选择媒体文件夹或补齐文件。';
        }
        if (pathEl) pathEl.textContent = m ? '当前根目录：' + (m.root || '未设置') : '';
      }).catch(function () {});
    }
    function bindMedia() {
      var choose = document.getElementById('deskMediaChoose');
      var scan = document.getElementById('deskMediaScan');
      var reveal = document.getElementById('deskMediaReveal');
      if (choose) choose.addEventListener('click', function () {
        if (typeof desktop.chooseMediaRoot !== 'function') return;
        desktop.chooseMediaRoot().then(function () { refreshMedia(); }).catch(function () {});
      });
      if (scan) scan.addEventListener('click', function () {
        if (typeof desktop.rescanMedia !== 'function') return;
        var st = document.getElementById('deskMediaState');
        if (st) st.textContent = '正在扫描…';
        desktop.rescanMedia().then(function () { refreshMedia(); }).catch(function () {});
      });
      if (reveal) reveal.addEventListener('click', function () {
        if (typeof desktop.revealMediaRoot === 'function') desktop.revealMediaRoot().catch(function () {});
      });
    }
    bindMedia();
    (function mobileWrite() {
      if (typeof desktop.lanPushCases !== 'function') return;
      var push = function () {
        if (document.hidden) return;
        try { if (window.CCaseSummaries) desktop.lanPushCases(window.CCaseSummaries()); } catch (e) {}
      };
      setTimeout(push, 5000);
      setInterval(push, 30000);
    })();
    function refreshMobile() {
      if (typeof desktop.mobileList !== 'function') return;
      desktop.mobileList().then(function (items) {
        var el = document.getElementById('deskMobileState');
        if (!el) return;
        el.textContent = items && items.length ? '手机提交 ' + items.length + ' 条待合并' : '手机提交：暂无';
      }).catch(function () {});
    }
    function bindMobile() {
      var b = document.getElementById('deskMobileMerge');
      if (!b) return;
      b.addEventListener('click', function () {
        if (typeof desktop.mobileList !== 'function') return;
        desktop.mobileList().then(function (items) {
          if (!items || !items.length) return;
          var n = typeof window.CMobileMerge === 'function' ? window.CMobileMerge(items) : 0;
          var ackIds = Array.isArray(window.__lastMobileMergedIds) ? window.__lastMobileMergedIds : [];
          Promise.all(ackIds.map(function (id) { return desktop.mobileAck(id).catch(function () {}); })).then(function () {
            refreshMobile();
            var el = document.getElementById('deskMobileState');
            if (el) el.textContent = n > 0 ? ('已合并 ' + n + ' 条手机提交并写入反馈记录') : '未能匹配到对应卦例，暂保留在收件箱';
          });
        }).catch(function () {});
      });
      refreshMobile();
    }
    bindMobile();
    /* 学习资产状态：缺失媒体徽标 + PDF 只读徽标 */
    function assetBadge(text, title) {
      var span = document.createElement('span');
      span.className = 'asset-badge';
      span.textContent = text;
      if (title) span.title = title;
      return span;
    }
    function markAssetStatus() {
      if (document.hidden || document.documentElement.dataset.route !== 'study') return;
      if (!window.desktop || typeof desktop.mediaInfo !== 'function') return;
      desktop.mediaInfo().then(function (m) {
        if (!m || !m.ok) return;
        var miss = {};
        (m.missing || []).forEach(function (rel) { var p = String(rel).split('/'); miss[p[p.length - 1]] = 1; });
        var base = function (src) {
          try { var u = decodeURIComponent(String(src || '')); return u.split('/').pop().split('?')[0]; } catch (e) { return ''; }
        };
        document.querySelectorAll('#audioList .audio-item[data-audio-src]').forEach(function (item) {
          var name = base(item.getAttribute('data-audio-src'));
          var hit = name && miss[name];
          item.classList.toggle('is-missing-media', !!hit);
          if (hit && !item.querySelector('.asset-badge')) item.appendChild(assetBadge('缺', '本地找不到这个录音文件；去设置→媒体库选根目录或补齐文件'));
        });
        document.querySelectorAll('#imageGrid .lesson-card').forEach(function (card) {
          var lessonId = card.querySelector('[data-lesson]') ? card.querySelector('[data-lesson]').dataset.lesson : '';
          var lesson = (window.LESSONS || []).filter(function (x) { return String(x.n) === String(lessonId); })[0];
          var srcs = lesson ? [lesson.audio, lesson.img] : [];
          var hit = srcs.some(function (u) { var n = base(u); return n && miss[n]; });
          if (hit) {
            card.classList.add('is-missing-media');
            if (!card.querySelector('.asset-badge')) card.appendChild(assetBadge('缺', '这节课的录音或讲解图在本地缺失'));
          }
        });
        document.querySelectorAll('.bv6-item [data-book-open]').forEach(function (card) {
          var hostItem = card.closest('.bv6-item');
          var targetHost = hostItem ? (hostItem.querySelector('.bv6-cap') || hostItem) : card;
          var id = card.dataset.bookOpen;
          var lib = (window.LIUYAO_LIBRARY && window.LIUYAO_LIBRARY.books) || [];
          var book = lib.filter(function (x) { return x.id === id; })[0];
          if (book && String(book.ext || '').toLowerCase() === 'pdf' && !targetHost.querySelector('.asset-badge')) {
            var badge = assetBadge('PDF原件', '点击在应用内只读打开 PDF 原件');
            badge.style.cursor = 'pointer';
            badge.addEventListener('click', function (ev) {
              ev.preventDefault(); ev.stopPropagation();
              if (typeof desktop.openPdfInApp !== 'function') return;
              var base = (window.LIUYAO_LIBRARY && window.LIUYAO_LIBRARY.base) || '../05_书房/';
              var href;
              try { href = new URL(base + book.file, location.href).href; } catch (e) { href = base + book.file; }
              desktop.openPdfInApp(href).then(function (r) {
                if (r && r.ok === false) setStatus('PDF 打开失败：' + (r.error || '文件缺失'));
              }).catch(function () { setStatus('PDF 打开失败'); });
            });
            targetHost.appendChild(badge);
          }
        });
      }).catch(function () {});
    }
    /* 仅在切到书库或设置页时按需执行，彻底移除每 4 秒一次的后台轮询扫描 */
    var mediaWarnMounted = false;
    var routeObserver = new MutationObserver(function () {
      var r = document.documentElement.dataset.route;
      if (r === 'settings') refreshSettingsCards();
      if (r === 'study') {
        setTimeout(markAssetStatus, 250);
        if (!mediaWarnMounted) { mediaWarnMounted = true; setTimeout(mountMediaWarn, 300); }
      }
    });
    routeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-route'] });
    window.addEventListener('liuyao:study-data-ready', function () {
      setTimeout(markAssetStatus, 200);
    });
    if (document.documentElement.dataset.route === 'study') {
      setTimeout(markAssetStatus, 600);
      mediaWarnMounted = true;
      setTimeout(mountMediaWarn, 700);
    }


    function mountMediaWarn() {
      if (!window.desktop || typeof window.desktop.mediaInfo !== 'function') return;
      desktop.mediaInfo().then(function (m) {
        if (!m || !m.ok || !m.missingCount) return;
        if (document.getElementById('deskMediaWarn')) return;
        var wrap = document.createElement('div');
        wrap.id = 'deskMediaWarn';
        wrap.className = 'v090-media-warn';
        wrap.innerHTML = '<button type="button" class="vmw-go">有 ' + m.missingCount + ' 个音图文件未在当前媒体目录找到 · 去设置定位</button><button type="button" class="vmw-x" aria-label="忽略提示">×</button>';
        wrap.querySelector('.vmw-go').addEventListener('click', function () {
          var nav = document.querySelector('[data-nav="settings"]');
          if (nav) nav.click();
        });
        wrap.querySelector('.vmw-x').addEventListener('click', function () { wrap.remove(); });
        var studyHead = document.querySelector('#view-study .view-head');
        if (studyHead) studyHead.appendChild(wrap);
      }).catch(function () {});
    }


    if (document.getElementById('deskCheckUpdate')) {
      var currentVersion = '';
      desktop.info().then(function (info) {
        currentVersion = (info && info.version) || '';
        var el = document.getElementById('deskVerState');
        if (el && currentVersion) el.textContent = '当前版本 v' + currentVersion;
      }).catch(function () {});
      document.getElementById('deskCheckUpdate').addEventListener('click', function () {
        var el = document.getElementById('deskVerState');
        if (el) el.textContent = '正在检查更新…';
        if (typeof desktop.checkUpdate !== 'function') { if (el) el.textContent = '当前版本不支持检查更新'; return; }
        desktop.checkUpdate().then(function (r) {
          if (!el) return;
          if (!r || r.ok === false) {
            el.textContent = '检查失败：' + ((r && r.error === 'network') ? '连不上 GitHub，可点「打开发布页」查看' : ((r && r.error) || '没有返回结果'));
            return;
          }
          if (r.hasUpdate) el.textContent = '发现新版本 v' + r.version + '（当前 v' + (r.current || currentVersion) + '，弹窗里可直接下载）';
          else el.textContent = '已是最新版本 v' + (r.version || currentVersion) + ' · ' + new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
        }).catch(function () { if (el) el.textContent = '检查失败，可点「打开发布页」查看'; });
      });
      document.getElementById('deskOpenRelease').addEventListener('click', openReleases);
    }
  }

  function markMissingBooks() {
    var cards = document.querySelectorAll('.book-open');
    if (!cards.length) return;
    if (document.querySelector('#deskDataCard') && document.getElementById('deskDataState') && /尚未导入/.test(document.getElementById('deskDataState').textContent || '')) {
      cards.forEach(function (c) {
        if (c.querySelector('.desk-pending')) return;
        var b = document.createElement('span');
        b.className = 'desk-pending';
        b.textContent = '待导入';
        b.style.cssText = 'position:absolute;right:8px;top:8px;font-size:11px;padding:2px 6px;border-radius:6px;background:rgba(0,0,0,.06);color:#8a6d3b';
        c.appendChild(b);
      });
    }
  }

  /* 界面里的版本号占位（v0.1.0）统一改成真实版本：文本节点级替换，
     覆盖「App v0.1.0」「本机存储 · 版本 v0.1.0」「已是最新版本 v0.1.0」等写法。 */
  var APP_VER = '';
  function rewriteVersions() {
    if (!APP_VER) return;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var hits = [];
    while (walker.nextNode()) {
      var n = walker.currentNode;
      if (!n.nodeValue || n.nodeValue.indexOf('0.1.0') < 0) continue;
      var p = n.parentElement;
      if (!p || p.closest('script,style,textarea')) continue;
      if ((p.textContent || '').length > 160) continue;
      hits.push(n);
    }
    hits.forEach(function (n) {
      n.nodeValue = n.nodeValue.replace(/v?0\.1\.0/g, function (m) {
        return m.charAt(0) === 'v' ? 'v' + APP_VER : APP_VER;
      });
    });
  }
  var verTimer = 0;
  function scheduleVersionFix() { clearTimeout(verTimer); verTimer = setTimeout(rewriteVersions, 120); }

  desktop.info().then(function (info) {
    APP_VER = info && info.version ? info.version : '';
    if (APP_VER) {
      setStatus('当前版本 v' + APP_VER + ' · 点击「检查更新」查看是否有新版');
      rewriteVersions();
      setTimeout(rewriteVersions, 1200);
    }
    document.documentElement.setAttribute('data-desktop-version', APP_VER);
    setTimeout(mountCards, 900);
    setTimeout(markMissingBooks, 1600);
  }).catch(function () {});
})();
