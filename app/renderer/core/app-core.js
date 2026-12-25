
(function () {
  'use strict';

  /* 原型体检：把脚本错误写到 data-js-error，便于截图与自检 */
  window.addEventListener('error', function (e) {
    var msg = (e && e.message) ? e.message : 'script-error';
    try { if (e && e.error && e.error.stack) msg += ' @ ' + String(e.error.stack).split('\n')[1].trim().slice(0, 120); } catch (err) {}
    document.documentElement.dataset.jsError = msg;
  });
  window.addEventListener('unhandledrejection', function (e) {
    var reason = e && e.reason;
    document.documentElement.dataset.jsError = 'promise:' + (reason && reason.message ? reason.message : String(reason));
  });

  /* ================= 数据 ================= */
  var THEMES = ['mist', 'rain', 'ink', 'night', 'maple'];
  var THEME_LABEL = { mist: '太虚观象', rain: '烟雨石桥', ink: '竹径听风', night: '寒江渔火', maple: '疏梅映雪' };
  var THEME_META = { mist: '#F4F7F6', rain: '#F4EFE6', ink: '#EAEEED', night: '#101D30', maple: '#F5EBE2' };
  var THEME_MOTTO = {
    mist: '竹影拂阶尘不动，水光映卷意自清',
    rain: '檐前细雨润青简，窗下清心观易象',
    ink: '闲听檐前雨，静观易里象',
    night: '夜灯观象静，一卷伴清风',
    maple: '霜叶红于二月花'
  };
  function normalizeTheme(t) {
    var legacy = { warm: 'mist', paper: 'mist', jiangnan: 'rain', jade: 'night' };
    var mapped = legacy[t] || t;
    return THEMES.indexOf(mapped) >= 0 ? mapped : 'mist';
  }
  var ROUTES = ['home', 'study', 'cast', 'case', 'settings'];
  var ROUTE_LABEL = { home: '首页', study: '学习空间', cast: '排盘', case: '卦例', settings: '设置' };
  var ROUTE_ALIAS = { library: 'study', reader: 'study' };
  var STORAGE_KEY = 'liuyaoshu.proto.v1';
  var params = new URLSearchParams(location.search);
  var SELFTEST = window.desktop?.testMode === true && params.get('selftest') === '1';

  /* ===== v5 数据契约（v6.1 起 load 后注入）：window.BOOKS_TEXT / window.MEDIA 运行时读取；未到则优雅降级 ===== */
  function booksText() { return (typeof window.BOOKS_TEXT === 'object' && window.BOOKS_TEXT) || {}; }
  function mediaData() { return (typeof window.MEDIA === 'object' && window.MEDIA) || { audio: [], images: [], video: [] }; }
  /* ===== v6 数据契约：data/almanac.js → window.ALMANAC（建除十二神/黄黑道/宜忌）；lessons 未到则空态 ===== */
  var ALMANAC = (typeof window.ALMANAC === 'object' && window.ALMANAC && typeof window.ALMANAC.valueOf === 'function') ? window.ALMANAC : null;
  function lessonsData() {
    return (typeof window.LESSONS === 'object' && Array.isArray(window.LESSONS) && window.LESSONS.length) ? window.LESSONS : [];
  }
  function noteInline() { return (typeof window.__NOTE_TEXT === 'object' && window.__NOTE_TEXT) || {}; }
  var CATS12 = ['财运', '事业', '健康', '学业', '感情', '出行', '合作', '诉讼', '失物', '天气', '求医', '择日', '其他'];
  var CAT_KEY = 'liuyao.cats.v1';
  function textOf(key) {
    if (!key) return '';
    var bt = booksText();
    var ni = noteInline();
    var aliases = {
      '六爻理法进阶-青岚': '六爻理法进阶',
      '六爻象法进阶上-青岚': '六爻象法进阶上',
      '六爻象法进阶下-青岚': '六爻象法进阶下'
    };
    if (aliases[key] && bt[aliases[key]] && String(bt[aliases[key]]).length > 200) return String(bt[aliases[key]]);
    if (bt[key] && String(bt[key]).length) return String(bt[key]);
    if (ni[key] && String(ni[key]).length) return String(ni[key]);
    return '';
  }
  function catHistory() {
    try {
      var arr = JSON.parse(localStorage.getItem(CAT_KEY) || '[]');
      return Array.isArray(arr) ? arr.filter(function (c) { return typeof c === 'string'; }).slice(0, 30) : [];
    } catch (err) { return []; }
  }
  function rememberCat(cat) {
    if (!cat || CATS12.indexOf(cat) >= 0) return;
    var arr = catHistory().filter(function (c) { return c !== cat; });
    arr.unshift(cat);
    try { localStorage.setItem(CAT_KEY, JSON.stringify(arr.slice(0, 30))); } catch (err) { /* noop */ }
  }
  function mediaRoot() {
    try { if (window.desktop && window.desktop.mediaRoot) return String(window.desktop.mediaRoot); } catch (e) {}
    if (window.__MEDIA_ROOT) return String(window.__MEDIA_ROOT);
    try { if (window.MEDIA_INDEX && window.MEDIA_INDEX.root) return window.MEDIA_INDEX.root; } catch (e) {}
    return '';
  }
  function mediaFileURL(root, rel) {
    root = String(root || '').replace(/\\/g, '/').replace(/\/+$/, '');
    rel = String(rel || '').replace(/^\/+/, '');
    var full = (root ? root + '/' : '') + rel;
    try { return 'file:///' + encodeURI(full); } catch (e) { return 'file:///' + full; }
  }
  function mediaPath(p) {
    if (!p) return '';
    p = String(p);
    if (p.slice(0, 16) === 'file:///media://') p = p.slice(8); /* 兼容旧清单的 file:///media:// 混合前缀 */
    if (p.startsWith('media://') && window.__LAN_MODE) return '/media?rel=' + encodeURIComponent(p.slice(8));
    if (p === 'media://视频/“羊刃逢冲”.mp4' && window.desktop?.localVideo) return window.desktop.localVideo;
    if (p.slice(0, 8) === 'media://') return mediaFileURL(mediaRoot(), p.slice(8));
    if (/^https?:\/\//i.test(p) || /^file:\/\//i.test(p)) return p;
    if (/^[A-Za-z]:[\/\\]/.test(p)) return 'file:///' + p.replace(/\\/g, '/');
    return fileURL(p);
  }
  window.CMediaRoot = mediaRoot;
  window.CMediaPath = mediaPath;
  var DEMO_TEXT = '易与天地准，故能弥纶天地之道。仰以观于天文，俯以察于地理，是故知幽明之故；原始反终，故知死生之说。\n' +
    '是故刚柔相摩，八卦相荡。鼓之以雷霆，润之以风雨；日月运行，一寒一暑。\n' +
    '乾知大始，坤作成物。乾以易知，坤以简能；易则易知，简则易从。\n' +
    '第一章 · 系辞上传\n一阴一阳之谓道，继之者善也，成之者性也。仁者见之谓之仁，知者见之谓之知，百姓日用而不知，故君子之道鲜矣。\n' +
    '第二章 · 说卦传\n昔者圣人之作易也，幽赞于神明而生蓍，参天两地而倚数，观变于阴阳而立卦，发挥于刚柔而生爻，和顺于道德而理于义，穷理尽性以至于命。\n' +
    '第三章 · 序卦传\n有天地，然后万物生焉。盈天地之间者唯万物，故受之以屯。屯者，盈也；屯者，物之始生也。物生必蒙，故受之以蒙。蒙者，蒙也；物之稚也。\n' +
    '第四章 · 杂卦传\n乾刚坤柔，比乐师忧。临观之义，或与或求。屯见而不失其居，蒙杂而著。震，起也；艮，止也。损益，盛衰之始也。';

  /* ===== 真实书库：按资料目录载入 ===== */
  var LIB = window.LIUYAO_LIBRARY || { books: [], notes: [], base: '../05_书房/' };
  var LIB_BASE = LIB.base || '../05_书房/';
  /* 书系标注：体系 / 类型 / 难易 / 建议顺序 */
  var BOOK_META = {
    '六爻基础入门311页': { sys: '青岚', kind: '启蒙', level: '入门', order: 1 },
    '古筮真诠总论篇-朱辰彬': { sys: '古筮真诠', kind: '总纲', level: '入门', order: 2 },
    '古筮真诠易理篇-朱辰彬': { sys: '古筮真诠', kind: '理论', level: '进阶', order: 3 },
    '六爻理法进阶': { sys: '青岚', kind: '理论', level: '进阶', order: 4 },
    '古筮真诠-朱辰彬': { sys: '古筮真诠', kind: '总纲', level: '进阶', order: 5 },
    '古筮真诠进阶篇-朱辰彬': { sys: '古筮真诠', kind: '实战', level: '深读', order: 6 },
    '六爻象法进阶上': { sys: '青岚', kind: '象法', level: '深读', order: 7 },
    '六爻象法进阶下': { sys: '青岚', kind: '象法', level: '深读', order: 8 },
    '增删卦评-朱辰彬': { sys: '古筮真诠', kind: '案例', level: '深读', order: 9 },
    '朱辰彬内部讲座六爻实战古筮真诠实战-728页': { sys: '古筮真诠', kind: '案例', level: '深读', order: 10 },
    '增删卜易-野鹤老人着古吴版简体重排': { sys: '古籍', kind: '经典', level: '深读', order: 11 },
    '黄金策-刘基-刘伯温-真本全': { sys: '古籍', kind: '经典', level: '深读', order: 12 },
    '华山八字-基础篇': { sys: '参考', kind: '八字', level: '旁参', order: 13 }
  };

  var BOOKS = (LIB.books || []).map(function (b) {
    var source = [b.title, b.file, b.author].filter(Boolean).join(' ');
    var category = b.group === '朱辰彬' ? '朱辰彬'
      : b.group === '青岚' ? '青岚'
      : (b.group === '古籍' || /增删卜易|卜筮正宗|火珠林|易隐|黄金策|易林补遗|易冒|卜筮大全/.test(source)) ? '古籍' : '其他';
    var cats = [category];
    return {
      id: b.id, title: b.title, cover: b.cover || b.title, meta: b.meta || '',
      group: b.group, owner: b.owner, author: b.author || b.group,
      cats: cats, file: b.file, ext: b.ext, size: b.size, mb: b.mb, date: b.date,
      c1: b.c1, c2: b.c2, fg: b.fg, seal: b.seal, sealText: b.sealText,
      reading: false
    };
  });
  var BOOK_FILTERS = [
    { key: 'all', label: '全部' }, { key: '朱辰彬', label: '朱辰彬' },
    { key: '青岚', label: '青岚' }, { key: '古籍', label: '六爻古籍' }, { key: '其他', label: '其他书籍' }
  ];
  function noteCharsLabel(n) {
    if (!n.chars) return '';
    if (n.chars >= 10000) return (n.chars / 10000).toFixed(1) + ' 万字';
    return (n.chars / 1000).toFixed(1).replace(/\.0$/, '') + ' 千字';
  }
  var NOTES = (LIB.notes || []).map(function (n) {
    var meta = [];
    if (n.chars) meta.push(noteCharsLabel(n));
    if (n.images) meta.push(n.images + ' 图');
    if (!n.chars) meta.push(n.kind === 'pdf' ? 'PDF 导出' : '文档');
    if (n.size) meta.push(n.size); else if (n.mb) meta.push(n.mb.toFixed(1) + ' MB');
    if (n.date) meta.push(String(n.date).slice(5) + ' 更新');
    return {
      id: n.id, name: n.title, title: n.title, kind: n.kind, file: n.file,
      html: n.html || '', chars: n.chars || 0, images: n.images || 0,
      excerpt: n.excerpt || '', glyph: n.glyph || String(n.title || '笔').charAt(0),
      mb: n.mb || 0, date: n.date || '',
      meta: meta.filter(Boolean).join(' · ')
    };
  });
  var NOTE_CHARS = NOTES.reduce(function (a, n) { return a + (n.chars || 0); }, 0);
  var NOTE_LATEST = NOTES.reduce(function (a, n) { return (n.date || '') > a ? n.date : a; }, '');

  /* ===== 真排盘引擎（vendor/liuyao.js，本地引入，无外链） ===== */
  var ENGINE = window.LiuYaoNS || window.LiuYao || null;
  var CASE_KEY = 'liuyao.cases.v1';
  /* ===== 卦例库：IndexedDB 主存 + 内存镜像 ===== */
  var CCaseStore = (function () {
    var DB = 'liuyao-cases', STORE = 'cases', dbp = null, ready = false, failed = false;
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('IndexedDB 不可用')); return; }
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () { if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE, { keyPath: 'id' }); };
        r.onsuccess = function () { resolve(r.result); };
        r.onerror = function () { reject(r.error || new Error('无法打开卦例库')); };
      });
      return dbp;
    }
    function tx(mode, fn) {
      return open().then(function (d) {
        return new Promise(function (resolve, reject) {
          var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out;
          try { out = fn(st); } catch (e) { try { t.abort(); } catch (x) {} reject(e); return; }
          t.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : out); };
          t.onerror = function () { reject(t.error || new Error('卦例库写入失败')); };
          t.onabort = function () { reject(t.error || new Error('卦例库操作取消')); };
        });
      });
    }
    function loadAll() { return tx('readonly', function (st) { return st.getAll(); }).then(function (rows) { return rows || []; }); }
    function saveAll(list) {
      let arr;
      try {
        if (!Array.isArray(list)) throw new Error('缺少卦例列表');
        arr = JSON.parse(JSON.stringify(list));
        const ids = new Set();
        for (const row of arr) {
          if (!row || !row.id || ids.has(row.id)) throw new Error('卦例编号无效或重复');
          ids.add(row.id);
        }
      } catch (error) { return Promise.reject(error); }
      return open().then(function (d) {
        return new Promise(function (resolve, reject) {
          var t = d.transaction(STORE, 'readwrite'), store = t.objectStore(STORE);
          try { store.clear(); arr.forEach(function (c) { if (c && c.id) store.put(c); }); }
          catch (e) { try { t.abort(); } catch (x) {} reject(e); return; }
          t.oncomplete = function () {
            try { localStorage.setItem(CASE_KEY + '.initialized', '1'); } catch (_) {}
            resolve(arr.length);
          };
          t.onerror = function () { reject(t.error || new Error('卦例库写入失败')); };
          t.onabort = function () { reject(t.error || new Error('卦例库操作取消')); };
        });
      });
    }
    function count() { return tx('readonly', function (st) { return st.count(); }); }
    return {
      open: open, loadAll: loadAll, saveAll: saveAll, count: count,
      isReady: function () { return ready; },
      isFailed: function () { return failed; },
      markFailed: function () { failed = true; },
      markReady: function () { ready = true; }
    };
  })();
  window.CCaseStore = CCaseStore;
  window.CCaseJSON = function () { return JSON.stringify(state.cases || []); };
  window.CCaseSummaries = function () {
    return (state.cases || []).map(function (c) {
      return { id: c.id, q: c.q, cat: c.cat, date: c.date, hex: c.hex };
    });
  };
  window.CMobileMerge = async function (items) {
    const working = JSON.parse(window.CCaseJSON());
    window.__lastMobileMergedIds = [];
    var appliedIds = [], pendingQuestion = null, changedCases = false;
    (items || []).forEach(function (it) {
      if (!it || !it.text) return;
      if (it.kind === 'newPending') {
        if (!pendingQuestion) pendingQuestion = it;
        return;
      }
      if (!it.caseId) return;
      var c = working.find(x => x.id === it.caseId);
      if (!c) return;
      // 确认收件箱前若中断，重试时复用已落盘的提交编号。
      if (it.id && (c.resultHistory?.some?.(h=>h.id===it.id) || c.mobileReviewIds?.includes?.(it.id))) {
        appliedIds.push(it.id);
        return;
      }
      changedCases = true;
      var at = it.at || Date.now();
      var stamp = '手机提交 ' + new Date(at).toLocaleString('zh-CN', { hour12: false });
      var entryText = '[' + stamp + '] ' + it.text;
      if (it.kind === 'review') {
        if (it.id) c.mobileReviewIds = [...(Array.isArray(c.mobileReviewIds)?c.mobileReviewIds:[]),it.id].slice(-200);
        c.reviewNote = (c.reviewNote ? c.reviewNote + '\n' : '') + entryText;
      } else {
        var prevHist = Array.isArray(c.resultHistory)
          ? c.resultHistory.slice()
          : (c.result ? [{ id: 'legacy', at: c.resultAt || null, text: c.result }] : []);
        prevHist.push({
          id: it.id || ('mobile-' + at + '-' + Math.random().toString(36).slice(2, 6)),
          at: at,
          text: entryText,
          source: 'mobile'
        });
        c.resultHistory = prevHist;
        c.result = (c.result ? c.result + '\n' : '') + entryText;
        c.resultAt = at;
      }
      if (it.id) appliedIds.push(it.id);
    });
    if (changedCases) {
      if (!await commitCases(working)) return 0;
      try { updateCaseTotals(); renderCaseList(); } catch (e) {}
      if (state.caseOpenId) {
        var cur = (state.cases || []).filter(function (x) { return x.id === state.caseOpenId; })[0];
        if (cur) try { renderCaseDetail(cur); } catch (e) {}
      }
    }
    if (pendingQuestion && window.CAcceptPendingQuestion?.(pendingQuestion)) {
      appliedIds.push(pendingQuestion.id);
      navigate('cast');
      toast('手机占问已存为待起卦草稿');
    }
    window.__lastMobileMergedIds = appliedIds;
    return appliedIds.length;
  };
  let lastWrite = Promise.resolve();
  let writingCases = false;
  window.CWaitForCases = () => lastWrite.catch(() => {});
  window.CCasesBusy = () => writingCases || !state.casesLoaded;
  window.CReloadCaseState = rows => {
    state.cases = rows;
    closeCaseDetail();
    lastPage=null;
    updateCaseTotals(); renderCaseList(); renderHomePanels();
  };
  window.CSaveCasesNow = function (list) {
    if (!state.casesLoaded || window.CRestoringData) throw new Error('请等待卦例加载完成');
    lastWrite = CCaseStore.saveAll(list);
    lastWrite.catch(() => toast('写入失败，请勿关闭窗口，请先导出备份'));
    return lastWrite;
  };
  var ASTRO_RULE = 'exact-2026-11';
  var astroMigrateState = { running: false, failed: false, done: false, lastCount: 0, lastError: '' };
  var LINE_TEXT = { old_yang: '老阳', young_yang: '少阳', young_yin: '少阴', old_yin: '老阴' };
  var LINE_HINT = { old_yang: '老阳 · 9 动', young_yang: '少阳 · 7', young_yin: '少阴 · 8', old_yin: '老阴 · 6 动' };
  var VALUE_YAO = { 6: 'old_yin', 7: 'young_yang', 8: 'young_yin', 9: 'old_yang' };
  var YAO_FACES = { 6: ['字', '字', '字'], 7: ['字', '字', '背'], 8: ['字', '背', '背'], 9: ['背', '背', '背'] };
  var PALACE_CN = { qian: '乾', kan: '坎', gen: '艮', zhen: '震', xun: '巽', li: '离', kun: '坤', dui: '兑' };
  var PALACES = {
    乾: ['乾为天', '天风姤', '天山遁', '天地否', '风地观', '山地剥', '火地晋', '火天大有'],
    坎: ['坎为水', '水泽节', '水雷屯', '水火既济', '泽火革', '雷火丰', '地火明夷', '地水师'],
    艮: ['艮为山', '山火贲', '山天大畜', '山泽损', '火泽睽', '天泽履', '风泽中孚', '风山渐'],
    震: ['震为雷', '雷地豫', '雷水解', '雷风恒', '地风升', '水风井', '泽风大过', '泽雷随'],
    巽: ['巽为风', '风天小畜', '风火家人', '风雷益', '天雷无妄', '火雷噬嗑', '山雷颐', '山风蛊'],
    离: ['离为火', '火山旅', '火风鼎', '火水未济', '山水蒙', '风水涣', '天水讼', '天火同人'],
    坤: ['坤为地', '地雷复', '地泽临', '地天泰', '雷天大壮', '泽天夬', '水天需', '水地比'],
    兑: ['兑为泽', '泽水困', '泽地萃', '泽山咸', '水山蹇', '地山谦', '雷山小过', '雷泽归妹']
  };
  var TRI_BITS = { '乾': '111', '兑': '110', '离': '101', '震': '100', '巽': '011', '坎': '010', '艮': '001', '坤': '000' };
  var CHAR_TRI = { '天': '乾', '泽': '兑', '火': '离', '雷': '震', '风': '巽', '水': '坎', '山': '艮', '地': '坤' };
  var HEX_LIST = [], NAME_TO_BITS = {}, BITS_TO_NAME = {};
  (function () {
    Object.keys(PALACES).forEach(function (palace) {
      PALACES[palace].forEach(function (name) {
        var upper, lower;
        if (name.indexOf('为') >= 0) { upper = lower = name.charAt(0); }
        else { upper = CHAR_TRI[name.charAt(0)]; lower = CHAR_TRI[name.charAt(1)]; }
        var bits = TRI_BITS[lower] + TRI_BITS[upper];
        NAME_TO_BITS[name] = bits;
        BITS_TO_NAME[bits] = name;
        HEX_LIST.push(name);
      });
    });
  })();
  var SHI_NAMES = ['一世', '二世', '三世', '四世', '五世', '六世'];
  function hexLines(bits) {
    return bits.split('').map(function (b) { return b === '1' ? 'young_yang' : 'young_yin'; });
  }
  function bitsOfLines(lines) {
    return lines.map(function (y) { return (y === 'young_yang' || y === 'old_yang') ? '1' : '0'; }).join('');
  }
  function isMovingYao(y) { return y === 'old_yang' || y === 'old_yin'; }
  function movingOfLines(lines) {
    var out = [];
    lines.forEach(function (y, i) { if (isMovingYao(y)) out.push(i + 1); });
    return out;
  }
  function shiLabel(info) {
    if (info.isYouHun) return '游魂';
    if (info.isGuiHun) return '归魂';
    return SHI_NAMES[info.shiIndex] || '—';
  }
  function xunkongOfDay(pillar) {
    var GAN = '甲乙丙丁戊己庚辛壬癸', ZHI = '子丑寅卯辰巳午未申酉戌亥';
    var gi = GAN.indexOf(String(pillar || '').charAt(0)), zi = ZHI.indexOf(String(pillar || '').charAt(1));
    for (var n = 0; n < 60; n++) {
      if (n % 10 === gi && n % 12 === zi) {
        var xs = n - (n % 10);
        return ZHI[(xs % 12 + 10) % 12] + ZHI[(xs % 12 + 11) % 12];
      }
    }
    return '—';
  }
  var JIAZI60 = (function () {
    var S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥', arr = [];
    for (var k = 0; k < 60; k++) arr.push(S.charAt(k % 10) + B.charAt(k % 12));
    return arr;
  })();
  var WUHUDUN = { '甲': '丙', '己': '丙', '乙': '戊', '庚': '戊', '丙': '庚', '辛': '庚', '丁': '壬', '壬': '壬', '戊': '甲', '癸': '甲' };
  var WUSHU = { '甲': '甲', '己': '甲', '乙': '丙', '庚': '丙', '丙': '戊', '辛': '戊', '丁': '庚', '壬': '庚', '戊': '壬', '癸': '壬' };
  function expectedHourGanzhi(dayStem, hourBranch) {
    var base = WUSHU[String(dayStem || '').charAt(0)];
    var bi = ZHI12.indexOf(String(hourBranch || '').charAt(0));
    if (!base || bi < 0) return '';
    var si = (STEM10.indexOf(base) + bi) % 10;
    return STEM10.charAt(si) + String(hourBranch).charAt(0);
  }
  function beijingSolar(date) {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
      }).formatToParts(date);
      var o = {};
      parts.forEach(function (x) { o[x.type] = x.value; });
      var hh = parseInt(o.hour, 10); if (hh === 24) hh = 0;
      return ENGINE.Solar.fromYmdHms(parseInt(o.year, 10), parseInt(o.month, 10), parseInt(o.day, 10), hh, parseInt(o.minute, 10), parseInt(o.second, 10));
    } catch (e) {
      return ENGINE.Solar.fromDate(date);
    }
  }
  var ZHI12 = '子丑寅卯辰巳午未申酉戌亥';
  var STEM10 = '甲乙丙丁戊己庚辛壬癸';
  function ganzhiIndex(v) {
    var t = String(v || '').trim();
    for (var k = 0; k < JIAZI60.length; k++) if (JIAZI60[k] === t) return k;
    return -1;
  }
  function validGanzhi(v) { return ganzhiIndex(v) >= 0; }
  function expectedMonthGanzhi(yearPillar, monthBranch) {
    if (!yearPillar || !monthBranch) return '';
    var ys = String(yearPillar).charAt(0);
    var base = WUHUDUN[ys];
    if (!base) return '';
    var br = String(monthBranch || '').trim();
    if (!br) return '';
    br = br.charAt(br.length - 1);
    var bi = ZHI12.indexOf(br);
    if (bi < 0) return '';
    var step = ((bi - 2) + 12) % 12;
    var si = (STEM10.indexOf(base) + step) % 10;
    return STEM10.charAt(si) + br;
  }

  // NOAA/Meeus 均时差，按实际时刻求儒略世纪，避免本机时区和夏令时影响。
  function solarEotMinutes(d) {
    const rad = Math.PI/180;
    const t = (d.getTime()/86400000 - 10957.5)/36525;
    const l = (280.46646 + t*(36000.76983 + 0.0003032*t))*rad;
    const m = (357.52911 + t*(35999.05029 - 0.0001537*t))*rad;
    const e = 0.016708634 - t*(0.000042037 + 0.0000001267*t);
    const ob = 23 + (26+(21.448-t*(46.815+t*(0.00059-0.001813*t)))/60)/60;
    const y = Math.tan((ob + 0.00256*Math.cos((125.04-1934.136*t)*rad))*rad/2)**2;
    return 4/rad * (y*Math.sin(2*l) - 2*e*Math.sin(m) + 4*e*y*Math.sin(m)*Math.cos(2*l)
      - 0.5*y*y*Math.sin(4*l) - 1.25*e*e*Math.sin(2*m));
  }
  function solarClock(date,opts){
    if (!opts?.trueSolar) return {date,info:null};
    const longitude = Number(opts.longitude ?? 120);
    if (!Number.isFinite(longitude) || longitude<70 || longitude>140) throw new RangeError('经度请填写 70 至 140 度东经');
    const minutes = (longitude-120)*4+solarEotMinutes(date);
    return {date:new Date(date.getTime()+Math.round(minutes*60000)),info:{longitude,offset:Math.round(minutes)}};
  }
  function computeAstro(date, opts) {
    opts = opts || (typeof state === 'object' && state.astroOptions) || {};
    var d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
    const instant=d, clock=solarClock(instant,opts);
    d=clock.date;
    var trueSolar=clock.info;
    if (!ENGINE) {
      return { year: '—', month: '—', day: '—', hour: '—', monthJian: '—', xunkong: '—', solarDate: '', lunarDate: '' };
    }
    var a = ENGINE.getAstrologyData(d);
    var year = a.yearPillar, month = a.monthPillar, day = a.dayPillar, hour = a.hourPillar, xk = a.dayXunKong;
    /* v6.2 历法统一：年柱/月柱按精确交节（与首页罗盘同口径）；日柱按 23:00 换日 */
    try {
      var lunar = beijingSolar(d).getLunar();
      // 交节是同一瞬间。经度修正仅影响日时及当地钟面显示。
      const terms = trueSolar ? beijingSolar(instant).getLunar() : lunar;
      year = terms.getYearInGanZhiExact() + '年';
      month = terms.getMonthInGanZhiExact() + '月';
      day = (opts.ziMode === '00' ? lunar.getDayInGanZhi() : lunar.getDayInGanZhiExact()) + '日'; /* 23:00 起按次日（Exact 的晚子时口径） */
      if (opts.ziMode === '00') {
        /* 00:00 换日：时干必须跟显示的日柱同一日干，用五鼠遁重算，不能借 23:00 口径的时柱 */
        var dayGz = String(day).replace(/日$/, '');
        var hourZhi = lunar.getTimeZhi();
        var hourGan = STEM10.charAt((STEM10.indexOf(dayGz.charAt(0)) % 5 * 2 + ZHI12.indexOf(hourZhi)) % 10);
        hour = hourGan + hourZhi + '时';
      } else {
        hour = lunar.getTimeInGanZhi() + '时';
      }
      xk = xunkongOfDay(String(day).replace(/日$/, ''));
    } catch (e) {
      /* 引擎版本不支持精确方法时退回原有口径 */
    }
    return {
      year: year, month: month, day: day, hour: hour,
      monthJian: String(month).replace(/月$/, ''),
      xunkong: xk,
      solarDate: a.solarDate || '', lunarDate: a.lunarDate || '',
      dayPlain: String(day).replace(/日$/, ''),
      trueSolar: trueSolar, ziMode: opts.ziMode || '23'
    };
  }

  window.CComputeAstro = computeAstro;
  if(window.desktop?.testMode) window.CBoundaryProbe = {solarEotMinutes,starCalc,rebuildCasePatch,
    chart:lines=>buildFullChart(lines,{ctx:ctxFromDate(new Date('2026-02-17T12:00:00+08:00'))})};

  function fileURL(rel) {
    try { return new URL(LIB_BASE + rel, location.href).href; }
    catch (err) { return LIB_BASE + rel; }
  }
  function shortTimeOf(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + hhmm(d);
  }

  var BEASTS = ['', '白虎', '玄武', '青龙', '朱雀', '勾陈', '螣蛇'];
  var CN = ['', '初', '二', '三', '四', '五', '六'];
  var TRIGRAM = { '111': '乾', '110': '兑', '101': '离', '100': '震', '011': '巽', '010': '坎', '001': '艮', '000': '坤' };
  var DEMO_LINES = ['young_yang', 'old_yin', 'young_yang', 'young_yin', 'young_yang', 'young_yin'];
  var DEMO_WHEN = new Date(2026, 10, 23, 18, 20);

  var BASE_CASES = [
    {
      id: 'c1', q: '问下周一的面试能否通过', cat: '事业', date: '2026-11-23 08:40',
      hex: '水火既济', change: '水天需', moveText: '二爻动', movePos: [2], palace: '坎宫 · 三世',
      primary: [1, 0, 1, 0, 1, 0], changed: [1, 1, 1, 0, 1, 0],
      jingguo: '收到第二轮面试通知，岗位为内容运营；已整理作品集与三份项目复盘。',
      result: '', revisit: true, source: '书房记录'
    },
    {
      id: 'c2', q: '问母亲腰痛何时缓解', cat: '健康', date: '2026-11-19 21:10',
      hex: '地天泰', change: '地泽临', moveText: '三爻动', movePos: [3], palace: '坤宫 · 三世',
      primary: [1, 1, 1, 0, 0, 0], changed: [1, 1, 0, 0, 0, 0],
      jingguo: '近两周腰痛反复，已就诊；记录作息、理疗频次与疼痛出现的时间段。',
      result: '11-20 复诊后疼痛减轻，医生建议继续理疗并减少久坐。',
      revisit: true, source: '书房记录'
    },
    {
      id: 'c3', q: '问本月回款是否顺利', cat: '财运', date: '2026-11-12 09:25',
      hex: '风雷益', change: '山雷颐', moveText: '五爻动', movePos: [5], palace: '巽宫 · 三世',
      primary: [1, 0, 0, 0, 1, 1], changed: [1, 0, 0, 0, 0, 1],
      jingguo: '客户确认本月对账口径，等待财务走流程；我方补齐了发票与验收单。',
      result: '11-15 客户确认本月 20 日前回款。', revisit: false, source: '书房记录'
    },
    {
      id: 'c4', q: '问论文二审能否通过', cat: '学业', date: '2026-11-05 18:02',
      hex: '天地否', change: '天雷无妄', moveText: '初爻动', movePos: [1], palace: '乾宫 · 三世',
      primary: [0, 0, 0, 1, 1, 1], changed: [1, 0, 0, 1, 1, 1],
      jingguo: '论文进入二审，按评审意见补充实验部分；已提交修改说明与对照表。',
      result: '', revisit: true, source: '书房记录'
    }
  ];

  var BACKUP_ROWS = [
    { date: '11-22 21:10', size: '1.8 MB' },
    { date: '11-18 09:42', size: '1.7 MB' },
    { date: '11-11 20:05', size: '1.6 MB' }
  ];

  /* ================= 工具 ================= */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function hhmm(d) { d = d || new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function nowDateTime(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + hhmm(d);
  }
  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(String(s || ''));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  }
  function shortDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ''));
    return m ? m[2] + '-' + m[3] : String(s || '');
  }
  function weekdayCN(s) {
    var d = parseDate(s);
    return d ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()] : '';
  }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function still() {
    return document.documentElement.classList.contains('still') ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function toast(msg, ms) {
    if (params.get('demo')) return; /* 截图辅助：?demo=… 时不弹提示，避免遮挡 */
    var wrap = $('#toastWrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-on'); });
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      el.classList.remove('is-on');
      setTimeout(function () { if (el.parentNode) el.remove(); }, 340);
    }, ms || 2600);
  }

  var stored = {};
  try { stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {}; } catch (err) { stored = {}; }
  function persistPayload() {
    return {
      theme: state.theme,
      bg: {
        on: state.bg.on, preset: state.bg.preset, opacity: state.bg.opacity,
        name: state.bg.name, fileInfo: state.bg.fileInfo,
        dataURL: state.bg.dataURL || ''
      },
      font: { family: state.font.family, size: state.font.size, leading: state.font.leading },
      rain: state.rain,
      underlines: state.underlines,
      syncTime: state.syncTime,
      railMin: state.railMin,
      reduced: state.reduced,
      bookOrder: state.bookOrder,
      reading: state.reading
    };
  }
  function persist() {
    if(window.CRestoringData)return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(persistPayload()));
    } catch (err) {
      /* 背景 dataURL 可能挤爆配额：降级为仅本次会话，其余设置仍写入 */
      if (state.bg.dataURL) {
        state.bg.dataURL = '';
        var meta = $('#bgFileMeta');
        if (meta) meta.textContent = '图片较大，未写入本机设置（仅本次会话生效）';
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(persistPayload())); } catch (err2) { /* 仅内存态 */ }
      }
    }
  }

  function validTheme(t) { return THEMES.indexOf(normalizeTheme(t)) >= 0 && /^(mist|rain|ink|night|maple|warm|paper|jiangnan|jade)$/.test(String(t || '')); }
  function canonRoute(r) {
    if (ROUTES.indexOf(r) >= 0) return r;
    if (ROUTE_ALIAS[r]) return ROUTE_ALIAS[r];
    return 'home';
  }
  function validRoute(r) { return ROUTES.indexOf(r) >= 0 || !!ROUTE_ALIAS[r]; }
  function validFont(f) { return ['fang', 'song', 'kai', 'hei'].indexOf(f) >= 0; }
  function validPreset(p) { return ['theme', 'paper', 'mist', 'ink', 'wash'].indexOf(p) >= 0; }

  function sanitizeReading(raw) {
    var out={demo:{pct:0,para:1,at:0,page:0},items:{},recent:[]};
    if(!raw || typeof raw!=='object') return out;
    var clean=function(it) {
      var a=it.anchor;
      return {pct:clamp(Number(it.pct)||0,0,100),at:Number(it.at)||0,page:Math.max(0,Number(it.page)||0),
        kind:String(it.kind||''),name:String(it.name||''),chapter:String(it.chapter||''),
        anchor:a&&Number.isFinite(a.offset)&&a.offset>=0?{offset:a.offset,quote:String(a.quote||'').slice(0,80),chart:!!a.chart}:null};
    };
    if(raw.demo&&typeof raw.demo==='object')out.demo=Object.assign({para:1},clean(raw.demo));
    if(raw.items&&typeof raw.items==='object')Object.keys(raw.items).slice(0,40).forEach(function(k){
      if(raw.items[k]&&typeof raw.items[k]==='object')out.items[k]=clean(raw.items[k]);
    });
    if(Array.isArray(raw.recent))out.recent=raw.recent.slice(0,8).map(String);
    return out;
  }
  var savedBg = stored.bg && typeof stored.bg === 'object' ? stored.bg : {};
  var state = {
    theme: normalizeTheme(params.get('theme') || stored.theme || 'mist'),
    route: canonRoute(params.get('s')),
    bg: {
      on: !stored.bg || stored.bg.on !== false,
      preset: savedBg && validPreset(savedBg.preset) ? savedBg.preset : 'theme',
      opacity: savedBg && typeof savedBg.opacity === 'number' ? clamp(Math.round(savedBg.opacity), 0, 100) : 100,
      name: savedBg && savedBg.name ? String(savedBg.name) : '',
      fileInfo: savedBg && savedBg.fileInfo ? String(savedBg.fileInfo) : '',
      dataURL: savedBg && typeof savedBg.dataURL === 'string' && savedBg.dataURL.indexOf('data:image/') === 0 ? savedBg.dataURL : '',
      kind: savedBg && savedBg.name ? 'file' : 'preset',
      fileURL: null
    },
    font: {
      family: stored.font && validFont(stored.font.family) ? stored.font.family : 'fang',
      size: stored.font && stored.font.size ? clamp(Math.round(stored.font.size), 15, 23) : 18,
      leading: stored.font && [1.7, 1.9, 2.1].indexOf(Number(stored.font.leading)) >= 0 ? Number(stored.font.leading) : 1.9
    },
    rain: !!stored.rain,
    cases: [],
    casesLoaded: false,
    underlines: Array.isArray(stored.underlines) ? stored.underlines.map(String) : [],
    reading: sanitizeReading(stored.reading),
    syncTime: typeof stored.syncTime === 'string' ? stored.syncTime : '14:32',
    bookFilter: 'all',
    bookOrder: 'progress',
    reader: { kind: 'demo', id: 'demo' },
    readerOpen: false,
    readerMode: 'text',
    scene: { readerSeen: false, libSeen: false },
    lastRoute: null,
    drawerOpen: false,
    lastCaseFocusId: null,
    selText: '',
    chapter: 1,
    doc: { url: null, name: '', kind: '', size: 0, rel: '', openHref: '' },
    railMin: !!stored.railMin,
    reduced: !!stored.reduced,
    fontPopOpen: false,
    caseFilter: '全部',
    revisitOnly: false,
    caseOpenId: null,
    lastSavedCaseId: null,
    backups: BACKUP_ROWS.slice(),
    suppressReadingSave: false,
    liuyi: { lines: DEMO_LINES.slice(), moving: {}, sel: 1, flipTimer: null, entered: false },
    mediaTab: 'books',
    spreadSingle: false,
    saveModalOpen: false,
    /* v8：七层历法罗盘 / 课页 */
    wheel: { manual: 0, built: false, dragging: false, startAngle: 0, startPointer: 0, animOn: false, holdTimer: 0, tween: null },
    lessonOpen: false,
    lessonId: null,
    lessonsShown: 24,
    cast: {
      mode: 'program',
      step: 0,
      busy: false,
      built: null,
      confirmed: false,
      tossed: [],
      timer: null,
      token: 0,
      pending: false,
      queue: 0,
      when: new Date(),
      whenManual: false,
      manualDate: false,
      yongShen: null,
      manualMonth: '',
      manualDay: '',
      ctx: null,
      gender: '',
      manual: { lines: DEMO_LINES.slice() },
      pick: { name: '水火既济', moving: [] }
    }
  };

  /* ================= 主题 / 背景 ================= */
  function flashVeil() {
    var veil = $('#veil');
    if (!veil || still()) return;
    var old = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#F7F4EC';
    veil.style.background = old;
    veil.classList.remove('is-run');
    void veil.offsetWidth;
    veil.classList.add('is-run');
  }

  function applyTheme(theme, opts) {
    opts = opts || {};
    theme = normalizeTheme(theme);
    var prev = document.documentElement.dataset.theme;
    if (!opts.silent && !still() && prev && prev !== theme) window.inkScene?.fadePrevious();
    state.theme = theme;
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.add('theme-swap');
    clearTimeout(applyTheme._swap);
    applyTheme._swap = setTimeout(function () {
      document.documentElement.classList.remove('theme-swap');
    }, still() ? 0 : 260);
    var meta = $('#metaTheme');
    if (meta) meta.setAttribute('content', THEME_META[theme]);
    var mottoEl = $('#topMotto');
    if (mottoEl) mottoEl.textContent = THEME_MOTTO[theme] || THEME_MOTTO.mist;
    try { if (window.desktop && window.desktop.setWindowTheme) window.desktop.setWindowTheme(theme); } catch (e) {}
    var tq = $('#themeQuick');
    if (tq) {
      tq.textContent = THEME_LABEL[theme];
      tq.setAttribute('aria-label', '切换主题，当前' + THEME_LABEL[theme]);
      tq.title = '切换主题（当前：' + THEME_LABEL[theme] + '）';
    }
    $$('.rail-theme-dots .theme-dot').forEach(function (d) {
      d.setAttribute('aria-pressed', String(d.dataset.themeOpt === theme));
    });
    $$('#themeCards .theme-card').forEach(function (c) {
      c.setAttribute('aria-pressed', String(c.dataset.themeOpt === theme));
    });
    renderQr();
    persist();
    syncURL();
  }

  function setTheme(theme, opts) {
    opts = opts || {};
    if (state.theme === theme) { applyTheme(theme, { silent: true }); return; }
    applyTheme(theme, { silent: opts.silent });
    if (!opts.silent) toast('已切换到「' + THEME_LABEL[theme] + '」主题');
  }

  function mediaNote() {
    if (state.bg.kind === 'file' && state.bg.name) return state.bg.name;
    return { theme: '主题默认背景', paper: '纸纹', mist: '雾', wash: '水墨', ink: '墨' }[state.bg.preset] || '主题默认背景';
  }

  function updateBgPreview() {
    var media = $('#bgPreviewMedia');
    var label = $('#bgPreviewLabel');
    var ambient = $('.bg-preview .p-ambient');
    if (ambient) ambient.style.opacity = String(state.bg.opacity / 100);
    if (media) {
      if (state.bg.kind === 'file' && (state.bg.fileURL || state.bg.dataURL)) {
        media.style.backgroundImage = 'url("' + String(state.bg.fileURL || state.bg.dataURL).replace(/"/g, '') + '")';
        media.classList.add('is-on');
      } else {
        media.style.backgroundImage = '';
        media.classList.remove('is-on');
      }
    }
    if (label) label.textContent = (state.bg.on ? '' : '已关闭 · ') + mediaNote();
    var prev = $('#bgPreview');
    if (prev) prev.classList.toggle('is-off', !state.bg.on);
    var meta = $('#bgFileMeta');
    if (meta) {
      meta.textContent = (state.bg.kind === 'file' && state.bg.name)
        ? (state.bg.fileInfo || '本机文件')
        : '当前：' + mediaNote();
    }
  }

  function syncBgToggles() {
    var railBg = $('#railBg');
    if (railBg) railBg.setAttribute('aria-pressed', String(state.bg.on));
    var railState = $('#railBgState');
    if (railState) railState.textContent = state.bg.on ? '开' : '关';
  }

  function applyBg() {
    var root = document.documentElement;
    var b = state.bg;
    root.classList.toggle('bg-off', !b.on);
    root.classList.toggle('bg-empty', b.opacity <= 0);
    root.classList.toggle('bg-user', b.kind === 'file' || b.preset !== 'theme');
    var bgLayer = $('#bg');
    if (bgLayer) bgLayer.style.opacity = String(b.opacity / 100);
    var preset = $('#bgPreset');
    if (preset) preset.dataset.preset = b.preset;
    var toggle = $('#bgToggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(b.on));
    $$('.preset-row .preset-btn').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.preset === b.preset && b.kind !== 'file'));
    });
    var slider = $('#bgOpacity');
    if (slider) slider.value = String(b.opacity);
    var sliderVal = $('#bgOpacityVal');
    if (sliderVal) sliderVal.textContent = b.opacity + '%';
    var quick = $('#bgQuick');
    if (quick) quick.setAttribute('aria-pressed', String(b.on));
    var quickState = $('#bgQuickState');
    if (quickState) quickState.textContent = b.on ? '开' : '关';
    var rain = $('#rainToggle');
    if (rain) rain.setAttribute('aria-pressed', String(state.rain));
    root.classList.toggle('rain-on', state.rain);
    var fileName = $('#bgFileName');
    if (fileName) fileName.textContent = b.kind === 'file' && b.name ? b.name : '未选择文件';
    var clearBtn = $('#bgFileClear');
    if (clearBtn) clearBtn.hidden = !(b.kind === 'file' && b.name);
    updateBgPreview();
    syncBgToggles();
  }

  function setBgEnabled(on) {
    state.bg.on = !!on;
    applyBg();
    persist();
    toast(on ? '背景层已开启' : '背景层已关闭');
  }

  /* 背景与氛围功能已按 v1.0 精简移除，保留安全空实现防旧调用报错 */
  function setBgPreset() {}
  function setBgOpacity() {}

  function restoreBgMedia() {
    var media = $('#bgMedia');
    if (!media) return;
    if (state.bg.dataURL && state.bg.name) {
      media.innerHTML = '';
      var img = document.createElement('img');
      img.src = state.bg.dataURL;
      img.alt = '';
      img.setAttribute('aria-hidden', 'true');
      media.appendChild(img);
      media.classList.add('is-on');
    }
  }

  function clearBgFile(silent) {
    var media = $('#bgMedia');
    if (state.bg.fileURL) {
      try { URL.revokeObjectURL(state.bg.fileURL); } catch (err) { /* ignore */ }
    }
    state.bg.fileURL = null;
    state.bg.dataURL = '';
    state.bg.kind = 'preset';
    state.bg.name = '';
    state.bg.fileInfo = '';
    if (media) {
      media.innerHTML = '';
      media.classList.remove('is-on');
    }
    var input = $('#bgFile');
    if (input) input.value = '';
    if (!silent) applyBg();
  }

  function showBgImage(url) {
    var media = $('#bgMedia');
    if (!media) return;
    media.innerHTML = '';
    var img = document.createElement('img');
    img.src = url;
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    media.appendChild(img);
    media.classList.add('is-on');
  }

  function showBgVideo(url) {
    var media = $('#bgMedia');
    if (!media) return;
    media.innerHTML = '';
    var node = document.createElement('video');
    node.src = url; node.muted = true; node.loop = true; node.autoplay = true;
    node.setAttribute('playsinline', '');
    node.setAttribute('aria-hidden', 'true');
    media.appendChild(node);
    media.classList.add('is-on');
  }

  function handleBgFile(file) {
    if (!file) return;
    var isImage = /^image\//.test(file.type);
    var isVideo = /^video\//.test(file.type);
    if (!isImage && !isVideo) { toast('请选择图片、GIF 或视频文件'); return; }
    clearBgFile(true);
    var sizeLabel = !file.size ? '大小未知'
      : (file.size < 1048576 ? Math.max(1, Math.round(file.size / 1024)) + ' KB'
        : (file.size / 1048576).toFixed(file.size > 10485760 ? 0 : 1) + ' MB');
    state.bg.kind = 'file';
    state.bg.name = file.name;
    state.bg.on = true;
    state.bg.fileInfo = (isVideo ? '视频' : '图片') + ' · ' + sizeLabel + ' · ' + (file.type || '未知类型');
    applyBg();
    var persistImage = isImage && file.size <= 2 * 1024 * 1024 && typeof FileReader === 'function';
    if (persistImage) {
      var reader = new FileReader();
      reader.onload = function () {
        state.bg.dataURL = String(reader.result || '');
        showBgImage(state.bg.dataURL);
        state.bg.fileInfo = '图片 · ' + sizeLabel + ' · 已保存到本机设置';
        applyBg();
        persist();
        toast('背景已载入 · 已保存到本机设置');
      };
      reader.onerror = function () {
        var url = URL.createObjectURL(file);
        state.bg.fileURL = url;
        showBgImage(url);
        state.bg.dataURL = '';
        applyBg();
        persist();
        toast('背景已载入 · 仅本次会话生效');
      };
      reader.readAsDataURL(file);
      return;
    }
    var url = URL.createObjectURL(file);
    state.bg.fileURL = url;
    state.bg.dataURL = '';
    if (isVideo) showBgVideo(url); else showBgImage(url);
    state.bg.fileInfo += ' · 仅本次会话生效';
    applyBg();
    persist();
    toast(isVideo ? '视频背景已载入 · 仅本次会话生效' : '图片较大 · 仅本次会话生效，未写入本机设置');
  }

  function setRain(on) {
    state.rain = !!on;
    applyBg();
    persist();
    if (state.rain) toast('已开启水墨雨丝');
  }

  /* ================= 路由 ================= */
  function closeCaseDetail() {
    var detail = $('#caseDetail');
    var list = $('#caseListWrap');
    if (detail) detail.hidden = true;
    if (list) list.hidden = false;
    state.caseOpenId = null;
  }

  function syncURL() {
    try {
      var p = new URLSearchParams(location.search);
      p.set('s', state.route);
      p.set('theme', state.theme);
      history.replaceState(null, '', location.pathname + '?' + p.toString());
    } catch (err) { /* file:// 下部分浏览器不允许改写 URL */ }
  }

  function closeAllDialogs() {
    try {
      document.querySelectorAll('dialog.c-dialog[open], dialog[open]').forEach(function (dlg) {
        try { dlg.close('route-change'); } catch (e) { dlg.remove(); }
      });
    } catch (e) {}
  }

  let lastView,viewFrame;
  function setRoute(route, opts) {
    opts = opts || {};
    route = canonRoute(route);
    if(route!=='study'||state.lessonOpen||state.readerOpen)CVideoProgress.pause();
    closeAllDialogs();
    if (state.cRailBeforeReading != null && (route !== 'study' || !state.readerOpen)) {
      setRailMin(state.cRailBeforeReading); state.cRailBeforeReading = null;
    }
    var prevRoute = state.lastRoute;
    if (state.route === 'study' && route !== 'study' && state.readerOpen) saveReaderPos();
    state.lastRoute = route;
    state.route = route;
    if (route !== 'study') { state.readerOpen = false; state.lessonOpen = false; }
    document.documentElement.dataset.route = route;
    document.documentElement.classList.toggle('v092-reading', !!(route === 'study' && state.readerOpen));
    $$('.view').forEach(function (v) {
      var active = v.dataset.view === route;
      if (route === 'study') {
        if (v.dataset.view === 'reader') active = state.readerOpen;
        else if (v.dataset.view === 'lesson') active = state.lessonOpen;
        else if (v.dataset.view === 'study') active = !state.readerOpen && !state.lessonOpen;
      }
      if (active) {
        v.hidden = false;
        v.classList.remove('is-in');
        void v.offsetWidth;
        if (!still() && !opts.initial && !opts.skipIn) v.classList.add('is-in');
      } else {
        v.hidden = true;
        v.classList.remove('is-in');
      }
    });
    $$('[data-nav]').forEach(function (b) {
      if (b.dataset.nav === route) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    var crumb = $('#crumb');
    if (crumb) crumb.textContent = state.readerOpen ? '阅读' : (state.lessonOpen ? '课页' : ROUTE_LABEL[route]);
    updateCrumbCtx(route);
    document.title = (state.readerOpen ? '阅读' : (state.lessonOpen ? '课页' : ROUTE_LABEL[route])) + ' · 六爻书房';
    closeToc();
    closeFontPop(true);
    hideSelbar(true);
    closeSaveModal(true);
    palette.close(true);
    if (route === 'case') {
      var wideSplit = window.innerWidth > 980;
      if (!opts.keepDetail && !wideSplit) closeCaseDetail();
      var listNow = renderCaseList({routing:true});
      if (wideSplit && !opts.keepDetail) {
        var cur = listNow.find(function (c) { return c.id === state.caseOpenId; }) || listNow[0];
        if (cur) {
          renderCaseDetail(cur);
          syncCaseSelection($('#caseGroups'));
        }else closeCaseDetail();
      }
    }
    if (route === 'home') renderHome();
    else { wheelAnimStop(); }
    if (route === 'study' && !state.readerOpen && !state.lessonOpen) renderStudy();
    if (route === 'cast') {
      if (!state._castInitDone) { state._castInitDone = true; renderManual(); renderPick(); }
      renderCastUI();
    } else {
      clearCastTimer();
    }
    if (route === 'settings') {
      renderStorageUsage();
      applyBg();
    }
    if (!opts.noScroll) window.scrollTo(0, 0);
    armReveals();
    updateScrollState();
    syncURL();
    const view=state.readerOpen?'reader':state.lessonOpen?'lesson':route;
    if(view!==lastView){
      lastView=view;
      cancelAnimationFrame(viewFrame);
      viewFrame=requestAnimationFrame(()=>document.dispatchEvent(new CustomEvent('liuyao:view',{detail:view})));
    }
  }

  /* ================= 首页：六爻仪 + 四板块 ================= */
  function yaoStemHTML(pos, yang, beast, shiYing) {
    var ticks = '<span class="ym-ticks" aria-hidden="true"><i></i><i></i><i></i></span>';
    var shi = shiYing === '世' ? '<span class="ym-shi">世</span>' : (shiYing === '应' ? '<span class="ym-shi" style="color:var(--ink-2);border-color:var(--line-strong)">应</span>' : '');
    return '<button class="yao-btn' + (state.liuyi.moving[pos] ? ' is-moving' : '') + (state.liuyi.sel === pos ? ' is-sel' : '') + '" data-liuyi-pos="' + pos + '" style="--li:' + (pos - 1) + '"' +
      ' aria-pressed="' + (state.liuyi.moving[pos] ? 'true' : 'false') + '"' +
      ' aria-label="' + CN[pos] + '爻 · ' + (yang ? '阳' : '阴') + (state.liuyi.moving[pos] ? ' · 动爻' : '') + ' · 点击翻转，双击或 M 标动爻" title="' + CN[pos] + '爻 · ' + beast + ' · 点击翻转 · 双击标动爻">' +
      '<span class="yao-side" aria-hidden="true">' + esc(beast || '') + '</span>' +
      '<span class="yao-face front" aria-hidden="true"><span class="yao-stroke' + (yang ? '' : ' is-yin') + '"></span><span class="yao-pos">' + CN[pos] + '</span><span class="yao-dot"></span></span>' +
      '<span class="yao-face back" aria-hidden="true"><span class="yao-stroke' + (yang ? ' is-yin' : '') + '"></span><span class="yao-pos">' + CN[pos] + '</span><span class="yao-dot"></span></span>' +
      '<span class="yao-mark" aria-hidden="true">' + ticks + shi + '</span>' +
      '</button>';
  }
  function liuyiInstrumentCtx() {
    var out = { beasts: ['', '白虎', '玄武', '青龙', '朱雀', '勾陈', '螣蛇'], shi: 0, ying: 0 };
    try {
      var a = computeAstro(new Date());
      var bs = beastsFor(a.day.charAt(0) || '甲');
      out.beasts = [''].concat(bs); /* 下标 1..6 = 初..上 */
    } catch (err) { /* 用默认 */ }
    if (ENGINE) {
      try {
        var info = ENGINE.getHexagramInfo(state.liuyi.lines);
        out.shi = info.shiIndex + 1;
        out.ying = ((info.shiIndex + 3) % 6) + 1;
      } catch (err) { /* 无世应 */ }
    }
    return out;
  }
  function renderLiuyi(animate) {
    var stage = $('#liuyiStage');
    if (!stage) return;
    var ctx = liuyiInstrumentCtx();
    var html = '';
    for (var pos = 1; pos <= 6; pos++) {
      var y = state.liuyi.lines[pos - 1];
      var shiYing = ctx.shi === pos ? '世' : (ctx.ying === pos ? '应' : '');
      html += yaoStemHTML(pos, y === 'young_yang' || y === 'old_yang', ctx.beasts[pos] || '', shiYing);
    }
    stage.innerHTML = html;
    stage.classList.remove('is-enter');
    void stage.offsetWidth;
    if (animate && !still()) stage.classList.add('is-enter');
    updateLiuyiReadout();
  }
  function updateLiuyiReadout() {
    var name = $('#liuyiName'), sub = $('#liuyiSub');
    var bits = bitsOfLines(state.liuyi.lines);
    var nm = BITS_TO_NAME[bits] || '—';
    if (name) name.textContent = nm;
    var subTxt = '';
    if (ENGINE) {
      try {
        var info = ENGINE.getHexagramInfo(state.liuyi.lines);
        var palace = (PALACE_CN[info.palaceName] || '—') + '宫 · ' + shiLabel(info);
        var shi = info.shiIndex + 1, ying = ((info.shiIndex + 3) % 6) + 1;
        subTxt = palace + ' · 世' + CN[shi] + '应' + CN[ying];
      } catch (err) { subTxt = '卦宫 —'; }
    }
    var moves = Object.keys(state.liuyi.moving).filter(function (k) { return state.liuyi.moving[k]; });
    if (sub) {
      sub.innerHTML = esc(subTxt) + (moves.length ? ' · <b>' + moves.map(function (p) { return CN[Number(p)] + '爻动'; }).join('、') + '</b>' : '');
    }
  }
  function syncYaoFaces(pos) {
    /* 翻转结束后把前后两面重置为当前态，保证下一次翻的是新内容 */
    var btns = $$('.yao-btn[data-liuyi-pos="' + pos + '"]');
    if (!btns.length) return;
    var y = state.liuyi.lines[pos - 1];
    var yang = y === 'young_yang' || y === 'old_yang';
    btns.forEach(function (b) {
      var front = b.querySelector('.yao-face.front .yao-stroke');
      var back = b.querySelector('.yao-face.back .yao-stroke');
      if (front) front.classList.toggle('is-yin', !yang);
      if (back) back.classList.toggle('is-yin', yang);
    });
  }
  function flipYao(pos) {
    var btn = document.querySelector('.yao-btn[data-liuyi-pos="' + pos + '"]');
    if (!btn) return;
    var y = state.liuyi.lines[pos - 1];
    var next = (y === 'young_yang' || y === 'old_yang') ? 'young_yin' : 'young_yang';
    /* 背面预先摆好翻转后的形态 */
    var back = btn.querySelector('.yao-face.back .yao-stroke');
    if (back) back.classList.toggle('is-yin', next !== 'young_yang');
    var commit = function () {
      btn.classList.remove('is-flipped');
      state.liuyi.lines[pos - 1] = next;
      syncYaoFaces(pos);
      var bt = document.querySelector('.yao-btn[data-liuyi-pos="' + pos + '"]');
      if (bt) bt.setAttribute('aria-label', CN[pos] + '爻 · ' + (next === 'young_yang' ? '阳' : '阴') + (state.liuyi.moving[pos] ? ' · 动爻' : '') + ' · 点击翻转，双击或 M 标动爻');
      updateLiuyiReadout();
    };
    btn.classList.add('is-flipped');
    if (still()) { commit(); return; }
    setTimeout(commit, 320);
  }
  function liuyiClick(pos) {
    /* 单击/双击区分：单击延迟 300ms 翻转，双击取消翻转改为标动爻 */
    var c = state.liuyi;
    if (c.flipTimer) { clearTimeout(c.flipTimer); c.flipTimer = null; return; }
    c.flipTimer = setTimeout(function () {
      c.flipTimer = null;
      flipYao(pos);
    }, 300);
  }
  function liuyiDblClick(pos) {
    var c = state.liuyi;
    if (c.flipTimer) { clearTimeout(c.flipTimer); c.flipTimer = null; }
    c.moving[pos] = !c.moving[pos];
    renderLiuyi(false);
    var b = document.querySelector('.yao-btn[data-liuyi-pos="' + pos + '"]');
    if (b) b.focus({ preventScroll: true });
    updateLiuyiReadout();
  }
  function liuyiMoveSel(dir) {
    var pos = clamp(state.liuyi.sel + dir, 1, 6);
    state.liuyi.sel = pos;
    renderLiuyi(false);
    var b = document.querySelector('.yao-btn[data-liuyi-pos="' + pos + '"]');
    if (b) b.focus({ preventScroll: true });
  }
  function liuyiEnter() {
    flipYao(state.liuyi.sel);
  }
  function resetLiuyi() {
    state.liuyi.lines = DEMO_LINES.slice();
    state.liuyi.moving = {};
    state.liuyi.sel = 1;
    renderLiuyi(true);
  }
  function renderHomePanels() {
    var counts = caseCounts();
    $('#archiveCount').textContent = String(allCases().length);
    var rvN = $('#homeRevisitN'), rvS = $('#homeRevisitS');
    if (rvN) rvN.textContent = String(counts.revisit);
    const rev=caseIndex.filtered('','全部',true)[0];
    if (rvS) rvS.textContent = rev ? rev.q + ' · ' + caseStatus(rev) : '没有待回访的卦例';
    var cases = allCases();
    var cv = $('#homeCasesV'), cs = $('#homeCasesS');
    if (cv) cv.textContent = cases.length ? (cases[0].hex + (cases[0].change ? ' 之 ' + cases[0].change : '')) : '—';
    if (cs) {
      /* B 版侧卡：只列最近 2 条，避免截断 */
      cs.textContent = cases.length
        ? cases.slice(0, 2).map(function (c, i) { return (i + 1) + '. ' + c.q.slice(0, 10) + ' · ' + shortDate(c.date); }).join('　')
        : '还没有卦例，去排盘存入一条';
    }
    renderHomeReading();
  }
  function renderHomeReading() {
    var t = heroReadingTarget();
    var item = $('#homeReadingBook'), meta = $('#homeReadingMeta'), pct = $('#homeReadingPct');
    var p = readingPctOf(t);
    if (item) item.textContent = t.name;
    if (meta) meta.textContent = t.kind === 'demo' ? '公版引文演示' : (t.kind === 'book' ? '书架书籍' : '笔记');
    if (pct) pct.textContent = Math.round(p) + '%';
    var key=readingKeyOf(t),raw=(key==='demo'?state.reading.demo:state.reading.items[key])||{};
    $('#readingProgress').value = p;
    if (raw.chapter && meta) meta.textContent = raw.chapter;
    $('#homeReading').title = [t.name, meta.textContent, pct.textContent].join(' · ');
  }
  function renderHome() {
    if (!state.wheel.built) {
      state.wheel.built = true;
      renderWheel();
    }
    renderHomePanels();
    applyWheelManual(state.wheel.manual);
    wheelAnimStart();
    if (window.V090 && typeof window.V090.refreshHome === 'function') {
      try { window.V090.refreshHome(); } catch (e) {}
    }
  }

  /* ================= v8 首页：七层历法罗盘（B 版·抖音罗盘式，实时连续转动） ================= */
  var JIEQI24 = ['立春', '雨水', '惊蛰', '春分', '清明', '谷雨', '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑', '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至', '小寒', '大寒'];
  var SHICHEN12 = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var SHAN24 = ['子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥', '壬'];
  var BAGUA8 = ['坎', '艮', '震', '巽', '离', '坤', '兑', '乾'];
  var GZ60 = (function () {
    var G = '甲乙丙丁戊己庚辛壬癸', Z = '子丑寅卯辰巳午未申酉戌亥', out = [];
    for (var i = 0; i < 60; i++) out.push(G[i % 10] + Z[i % 12]);
    return out;
  })();
  /* 四环装饰转速（秒/圈）与起相位错开；八卦方位/二十四山/360°刻度静止 */
  var WHEEL_PERIOD = { zhi: 60, hex: 90, jz: 120, jq: 150 };
  var WHEEL_PHASE = { zhi: 0, hex: 45, jz: 90, jq: 135 };
  /* 拖拽视差：各环按半径小幅错位（内环略大） */
  var WHEEL_PARA = { zhi: 1.07, hex: 1.04, jz: 1.02, jq: 1.0, bagua: 0.98, shan: 0.97, ticks: 0.96 };
  var wheelAnimRaf = 0, wheelPumpTimer = 0, wheelMinTimer = 0, wheelLastFrame = 0;
  function wheelFrameNow() {
    /* 每帧/每泵：四环自转 + 拖拽 + 回位衰减，全部只动 4 个 group 的 rotate（transform-only） */
    var tw = state.wheel.tween;
    if (tw && !state.wheel.dragging) {
      var p = Math.min(1, (Date.now() - tw.t0) / (tw.dur || 500));
      var eased = 1 - Math.pow(1 - p, 3);
      applyWheelManual(tw.from * (1 - eased));
      if (p >= 1) state.wheel.tween = null;
    }
  }
  function wheelAnimStart() {
    if (!wheelMinTimer) wheelMinTimer = setInterval(function () { wheelRefreshReadout(); }, 1000);
  }
  function wheelAnimStop() {
    state.wheel.animOn = false;
    if (wheelAnimRaf) { cancelAnimationFrame(wheelAnimRaf); wheelAnimRaf = 0; }
    if (wheelPumpTimer) { clearInterval(wheelPumpTimer); wheelPumpTimer = 0; }
    if (wheelMinTimer) { clearInterval(wheelMinTimer); wheelMinTimer = 0; }
  }

  function currentJieqiName(date) {
    return CCore.calendar(ENGINE, date || new Date()).current;
  }
  function jieqiStartOf(date) {
    if (ENGINE && ENGINE.Solar) {
      try {
        var jq = ENGINE.Solar.fromDate(date).getLunar().getPrevJieQi(true);
        var s = jq && jq.getSolar ? jq.getSolar() : null;
        if (s) {
          var ymd = String(s.toYmd ? s.toYmd() : '').split('-');
          if (ymd.length === 3) return new Date(+ymd[0], +ymd[1] - 1, +ymd[2]);
        }
      } catch (err) { /* 用当天零点 */ }
    }
    var d0 = new Date(date); d0.setHours(0, 0, 0, 0);
    return d0;
  }
  function gzIndexOf(gz) {
    for (var i = 0; i < 60; i++) if (GZ60[i] === gz) return i;
    return 0;
  }
  function wheelToday(date) {
    var now = date instanceof Date ? date : new Date();
    var a = computeAstro(now);
    var monthZhi = String(a.monthJian || '子').charAt(1);
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(monthZhi)) monthZhi = '子';
    var dayZhi = String(a.dayPlain || a.day || '子').charAt(1);
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(dayZhi)) dayZhi = '子';
    var star = ALMANAC ? ALMANAC.valueOf(monthZhi, dayZhi) : null;
    return {
      a: a, monthZhi: monthZhi, dayZhi: dayZhi,
      star: star, starIdx: (star && ALMANAC) ? ALMANAC.order.indexOf(star) : 0,
      jqName: currentJieqiName(now), jqIdx: JIEQI24.indexOf(currentJieqiName(now)),
      dayStem: String(a.dayPlain || '甲').charAt(0),
      gzIdx: gzIndexOf(String(a.dayPlain || '甲子').replace(/日$/, ''))
    };
  }
  function shichenGanzhiOf(dayStem, scIdx) {
    var GAN = '甲乙丙丁戊己庚辛壬癸';
    var start = { '甲': 0, '己': 0, '乙': 2, '庚': 2, '丙': 4, '辛': 4, '丁': 6, '壬': 6, '戊': 8, '癸': 8 }[dayStem] || 0;
    return GAN[(start + scIdx) % 10] + SHICHEN12[scIdx];
  }
  /* 四环装饰基准角（慢转，按单调时钟无漂移；纯装饰，不代表历法） */
  function wheelEpochAngles() { return {zhi:0,hex:0,jz:0,jq:0}; }
  function setRing(id, deg) {
    var g = document.getElementById(id);
    if (g) g.setAttribute('transform', 'rotate(' + (deg || 0).toFixed(4) + ' 260 260)');
  }
  function applyRingAngles() {
    CCore.moveWheel(state.wheel.manual || 0);
  }
  function renderWheel() { CCore.renderWheel($('#wheelSvg'), ALMANAC); }
  function renderAlmanac(starName, info, isNow) {
    var title = $('#acTitle');
    if (title) title.innerHTML = (isNow ? '今日值神 · ' : '预览值神 · ') + '<span class="num">' + esc(starName) + '</span>';
    var dao = $('#acDao');
    if (dao) { dao.textContent = info.tao || '—'; dao.className = 'ac-dao ' + (info.tao === '黄道' ? 'is-huang' : 'is-hei'); }
    var meaning = $('#acMeaning'); if (meaning) meaning.textContent = info.meaning || '—';
    var yi = $('#acYi'); if (yi) yi.textContent = (info.yi || []).join(' · ') || '—';
    var ji = $('#acJi'); if (ji) ji.textContent = (info.ji || []).join(' · ') || '—';
  }
  function updateWheelReadoutAt(date, preview) {
    var a = computeAstro(date);
    var jqName = currentJieqiName(date);
    var monthZhi = String(a.monthJian || '子').charAt(1);
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(monthZhi)) monthZhi = '子';
    var dayZhi = String(a.dayPlain || a.day || '子').charAt(1);
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(dayZhi)) dayZhi = '子';
    var star = ALMANAC ? ALMANAC.valueOf(monthZhi, dayZhi) : null;
    var info = (star && ALMANAC && ALMANAC.star[star]) ? ALMANAC.star[star] : { tao: '', meaning: '', yi: [], ji: [] };
    var scIdx = Math.floor(((date.getHours() + 1) % 24) / 2);
    var wrJ = $('#wrJieqi'); if (wrJ) wrJ.textContent = jqName;
    var wrD = $('#wrDate');
    if (wrD) wrD.innerHTML = '公历 ' + esc(String(a.solarDate || '—').slice(0, 11)) + '<br>干支历 ' + esc([a.year, a.month, a.day].join(' '));
    var wrS = $('#wrShichen');
    if (wrS) wrS.textContent = '时辰 · ' + shichenGanzhiOf(String(a.dayPlain || '甲').charAt(0), scIdx) + '时' + (preview ? '' : '（当前）');
    var wrSt = $('#wrStar');
    if (wrSt) {
      wrSt.className = 'wr-star ' + (info.tao === '黄道' ? 'is-huang' : 'is-hei');
      wrSt.innerHTML = '值神 · ' + esc(star || '—') + ' <i>' + esc(info.tao || '—') + '</i>';
    }
    var wt = $('#wrToday');
    if (wt) wt.hidden = !preview;
    renderAlmanac(star || '—', info, !preview);
  }
  function wheelRefreshReadout() { CCore.readout(ENGINE, ALMANAC); }
  function wheelPointedLabel() { return '旋转浏览；中心为北京时间实时历法'; }
  function applyWheelManual(a) {
    state.wheel.manual = Number(a) || 0;
    CCore.moveWheel(state.wheel.manual);
  }
  function wheelStep(dir) {
    applyWheelManual((state.wheel.manual || 0) + dir * 30);
    wheelTweenToNow();
  }
  function wheelTweenToNow() {}
  function bindWheel() { CCore.bindWheel($('#wheelWrap'), applyWheelManual); }

  /* ================= 学习空间 ================= */
  function renderBookFilters() {
    var box = $('#bookFilters');
    if (!box) return;
    if(box.childElementCount===BOOK_FILTERS.length&&box.querySelector('[data-filter]')){
      for(const btn of box.querySelectorAll('[data-filter]')){
        btn.setAttribute('aria-pressed',String(btn.dataset.filter===state.bookFilter));
      }
      return;
    }
    box.innerHTML = BOOK_FILTERS.map(function (f) {
      var n = f.key === 'all' ? BOOKS.length : BOOKS.filter(function (b) { return b.cats.indexOf(f.key) >= 0; }).length;
      return '<button class="filter" data-filter="' + f.key + '" aria-pressed="' +
        (state.bookFilter === f.key) + '">' + esc(f.label) + '<span class="n">' + n + '</span></button>';
    }).join('');
  }
  let shelfKey;
  function renderShelfV5() {
    var box = $('#shelfOpen');
    if (!box) return;
    var qEl = $('#bookQuery');
    var q = qEl ? String(qEl.value || '').trim().toLowerCase() : '';
    const key=JSON.stringify([q,state.bookFilter,state.bookOrder,BOOKS.length,!!window.__LIUYAO_STUDY_READY]);
    if(shelfKey===key&&box.childElementCount)return;
    shelfKey=key;
    var base = state.bookFilter === 'all' ? BOOKS.slice() : BOOKS.filter(function (b) { return b.cats.indexOf(state.bookFilter) >= 0; });
    if (q) {
      base = base.filter(function (b) {
        return [b.title, b.cover, b.author, b.group, b.meta].join(' ').toLowerCase().indexOf(q) >= 0;
      });
    }
    var withPct = base.map(function (b) {
      var pct = readingPctOf({ kind: 'book', id: b.id });
      var it = state.reading.items['book:' + b.id] || {};
      var meta = BOOK_META[b.id] || null;
      var mb = Number(b.mb) || 0;
      var thick = /728|68\.9|78\.4|63\.8|62\.7/.test(String(b.id) + ' ' + mb) || mb >= 25 ? 5
        : mb >= 10 ? 4
        : mb >= 3 ? 3
        : mb >= 1 ? 2 : 1;
      var clothTone = b.cats[0] === '古籍' ? 'linen' : (b.cats[0] === '青岚' ? 'slate' : (b.cats[0] === '朱辰彬' ? 'indigo' : 'mist'));
      return { b: b, pct: pct, it: it, meta: meta, thick: thick, cloth: clothTone };
    });
    var readingCount = withPct.filter(function (x) { return x.pct > 0; }).length;
    if (state.bookOrder === 'guide') {
      withPct.sort(function (a, b) { return ((a.meta && a.meta.order) || 99) - ((b.meta && b.meta.order) || 99); });
    } else {
      withPct.sort(function (a, b) {
        if ((a.pct > 0) !== (b.pct > 0)) return a.pct > 0 ? -1 : 1;
        return (b.it.at || 0) - (a.it.at || 0);
      });
    }
    var count = $('#shelfCount');
    if (count) count.textContent = '共 ' + base.length + ' 本' + (readingCount ? ' · 在读 ' + readingCount + ' 本' : '');
    var toggle = $('#bookOrderToggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(state.bookOrder === 'guide'));
      toggle.textContent = state.bookOrder === 'guide' ? '学习顺序' : '最近在读';
      if (!toggle.dataset.bound) {
        toggle.dataset.bound = '1';
        toggle.addEventListener('click', function () {
          state.bookOrder = state.bookOrder === 'guide' ? 'progress' : 'guide';
          persist();
          renderShelfV5();
        });
      }
    }
    /* 顶部江南案头立体立书区（选取前 7 本代表典籍呈立体书脊与翻角交互） */
    var showcase = $('#studyShowcaseBooks');
    if (showcase) {
      var featured = withPct.slice(0, 7);
      if (!featured.length && BOOKS.length) {
        featured = BOOKS.slice(0, 7).map(function (b) { return { b: b, pct: readingPctOf({ kind: 'book', id: b.id }), thick: 3, cloth: 'indigo' }; });
      }
      var tones = ['indigo', 'sand', 'navy', 'ivory', 'ash', 'charcoal'];
      showcase.innerHTML = featured.slice(0, 6).map(function (x, idx) {
        var b = x.b;
        var pct = Math.round(x.pct || 0);
        var pctText = pct > 0 ? ('续读 ' + pct + '%') : '';
        var spineTitle = String(b.cover || b.title || '').replace(/^\d+[-·.\s_]+/, '').replace(/[（(][^）)]*[）)]/g, '').replace(/^[\u4e00-\u9fa5]{2,4}[-·]/, '').trim();
        if (spineTitle.length > 5) spineTitle = spineTitle.slice(0, 5);
        var tone = tones[idx % tones.length];
        var bookBtn = '<button type="button" class="showcase-book cloth-' + tone + (idx === 0 ? ' is-leaning' : '') + '" data-book-open="' + esc(b.id) + '" data-thick="' + x.thick + '" data-idx="' + idx + '" title="《' + esc(b.title) + '》 · ' + esc(b.size || '') + '">' +
          (idx === 0 && pctText ? '<span class="sb-bookmark">' + esc(pctText) + '</span>' : '') +
          '<span class="sb-spine-stitch" aria-hidden="true"></span>' +
          '<span class="sb-title-tag"><span>' + esc(spineTitle) + '</span></span>' +
        '</button>';
        return idx === 0 ? (bookBtn + '<span class="showcase-page-stack" aria-hidden="true"><i></i></span>') : bookBtn;
      }).join('');
    }
    var GROUP_ORDER = ['朱辰彬', '青岚', '古籍', '其他'];
    function bookHasText(id) {
      if (textOf(id).length > 200 || !!(window.BOOKS_STRUCT_INDEX && window.BOOKS_STRUCT_INDEX[id])) return true;
      var bk = window.__BOOKS_KEYS;
      if (bk) {
        var aliases = {
          '六爻理法进阶-青岚': '六爻理法进阶',
          '六爻象法进阶上-青岚': '六爻象法进阶上',
          '六爻象法进阶下-青岚': '六爻象法进阶下'
        };
        if ((bk[id] || 0) > 200 || (bk['book:' + id] || 0) > 200) return true;
        if (aliases[id] && (bk[aliases[id]] || 0) > 200) return true;
      }
      return false;
    }
    function collapsedMap() {
      try { return JSON.parse(localStorage.getItem('liuyaoshu.shelf.collapsed') || '{}') || {}; } catch (e) { return {}; }
    }
    function saveCollapsed(m) {
      try { localStorage.setItem('liuyaoshu.shelf.collapsed', JSON.stringify(m)); } catch (e) {}
    }
    var collapsed = collapsedMap();
    var sections = {};
    withPct.forEach(function (x) {
      var key = x.b.cats[0] || '其他';
      (sections[key] = sections[key] || []).push(x);
    });
    var secKeys = Object.keys(sections).sort(function (a, b) {
      var ia = GROUP_ORDER.indexOf(a), ib = GROUP_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    var cardHTML = function (x, i) {
      var b = x.b, pct = x.pct, it = x.it, m = x.meta;
      var long = b.title.replace(/·/g, '').length > 5;
      var chapter = (it.chapter || '').replace(/^第[〇零一二三四五六七八九十百千万\d]+[章回节卷篇]\s*/, '').replace(/[：:].*$/, '').replace(/[\s·.。…\-—_]+\d+\s*$/, '').trim().slice(0, 14);
      var cap = (b.ext || '').toUpperCase() + (b.size ? ' · ' + b.size : '');
      var readState = bookHasText(b.id) ? '应用内精排' : '原件对照';
      var readLine = pct > 0 ? '<span class="bv6-read"><span class="bv6-read-bar" style="--p:' + (pct / 100).toFixed(3) + '"><i></i></span><span class="num">' + Math.round(pct) + '%</span>' + (chapter ? '<em>' + esc(chapter) + '</em>' : '') + '</span>' : '';
      var badges = m ? '<span class="bv6-tags"><i class="bv6-tag sys-' + esc(m.sys) + '">' + esc(m.sys) + '</i><i class="bv6-tag">' + esc(m.kind) + '</i><i class="bv6-tag lv">' + esc(m.level) + '</i>' + (state.bookOrder === 'guide' ? '<i class="bv6-order">' + m.order + '</i>' : '') + '</span>' : '';
      return '<div class="bv6-item reveal' + (pct > 0 ? ' is-reading' : '') + '" role="listitem" style="--ri:' + Math.min(i, 11) + '">' +
        '<button class="bv6-cover cloth-' + esc(x.cloth) + '" data-thick="' + x.thick + '" data-book-open="' + esc(b.id) + '" title="《' + esc(b.title) + '》 · ' + esc(b.meta || b.author) + ' · ' + esc((b.ext || '').toUpperCase()) + (m ? ' · ' + m.sys + ' · ' + m.kind + ' · ' + m.level : '') + ' · 点击打开" aria-label="打开《' + esc(b.title) + '》">' +
        (pct > 0 ? '<span class="bv6-bookmark">续读 ' + Math.round(pct) + '%</span>' : '') +
        '<span class="bv6-curl" aria-hidden="true"></span>' +
        '<span class="bv6-label"><span class="bv6-label-in"><span class="bv6-title' + (long ? ' long' : '') + '">' + esc(b.cover || b.title) + '</span></span></span>' +
        '<span class="bv6-author">' + esc(b.author || b.group || '') + '</span>' +
        '</button>' +
        '<span class="bv6-cap"><b>' + esc(b.title) + '</b><span class="num">' + esc(cap) + '</span>' + badges + '<span class="bv6-tags"><i class="bv6-tag">' + readState + '</i></span>' + readLine + '</span>' +
        '</div>';
    };
    box.innerHTML = secKeys.length ? secKeys.map(function (key) {
      var items = sections[key];
      var title = key === '古籍' ? '六爻古籍' : key === '其他' ? '其他书籍' : key;
      var open = q ? true : (collapsed[key] !== undefined ? !collapsed[key] : true);
      return '<section class="bv6-sec" data-sec="' + esc(key) + '">' +
        '<button class="bv6-sec-head" data-sec-toggle="' + esc(key) + '" aria-expanded="' + String(open) + '">' +
        '<span class="bv6-sec-caret">' + (open ? '▾' : '▸') + '</span>' +
        '<span class="bv6-sec-name">' + esc(title) + '</span>' +
        '<span class="bv6-sec-count">' + items.length + ' 本</span>' +
        '</button>' +
        '<div class="bv6-grid" role="list"' + (open ? '' : ' hidden') + '>' + items.map(cardHTML).join('') + '</div>' +
        '</section>';
    }).join('') : '<div class="media-empty"><b>未找到匹配书目</b>可清空搜索关键词或切换分类查看全部 ' + BOOKS.length + ' 本书籍。</div>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-sec-toggle]'), function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.getAttribute('data-sec-toggle');
        var m = collapsedMap();
        var curOpen = btn.getAttribute('aria-expanded') === 'true';
        m[k] = curOpen;
        saveCollapsed(m);
        btn.setAttribute('aria-expanded',String(!curOpen));
        const caret=btn.querySelector('.bv6-sec-caret');
        if(caret)caret.textContent=curOpen?'▸':'▾';
        btn.nextElementSibling.hidden=curOpen;
      });
    });
    var note = $('#shelfNote');
    if (note) note.textContent = '共收录 ' + BOOKS.length + ' 本藏书 · 按体积厚度与书系装帧区分 · 点开书封进应用内阅读';
  }
  function renderNotesV5() {
    var box = $('#notesGrid');
    if (!box) return;
    if(NOTES.length&&box.querySelectorAll('.note-card').length===NOTES.length)return;
    if (!NOTES.length) {
      box.textContent='当前未载入笔记资料，可在设置中导入自备资料。';
      if ($('#studyNotesMeta')) $('#studyNotesMeta').textContent='本机资料';
      return;
    }
    box.innerHTML = NOTES.map(function (n, i) {
      return '<button class="note-card reveal" data-note-card="' + esc(n.id) + '" style="--ri:' + Math.min(i, 8) + '"' +
        ' title="打开《' + esc(n.title) + '》· 双页阅读器" aria-label="打开笔记《' + esc(n.title) + '》">' +
        '<span class="nc-glyph" aria-hidden="true">' + esc(n.glyph || '笔') + '</span>' +
        '<span class="nc-name">' + esc(n.title) + '</span>' +
        '<span class="nc-meta">' + esc(n.meta || '') + '</span>' +
        '</button>';
    }).join('');
    var meta = $('#studyNotesMeta');
    if (meta) meta.textContent = NOTES.length + ' 份 · 点击进双页阅读器';
  }
  function renderMediaTabs() {
    var counts = {
      books: BOOKS.length,
      audio: (mediaData().audio || []).reduce(function (a, g) { return a + ((g.items && g.items.length) || 0); }, 0),
      images: lessonsData().length || (mediaData().images || []).length,
      video: (mediaData().video || []).length
    };
    $$('#mediaTabs [data-media-tab]').forEach(function (b, i) {
      var on = b.dataset.mediaTab === state.mediaTab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      var n = b.querySelector('.media-n');
      if (n) n.textContent = String(counts[b.dataset.mediaTab] || 0);
    });
    $$('.media-pane').forEach(function (p) {
      p.hidden = p.dataset.mediaPane !== state.mediaTab;
    });
  }
  function updateSharedPlayer() {
    var sp = $('#sharedPlayer');
    if (sp) sp.hidden = !(state.mediaTab === 'audio' || (state.mediaTab === 'images' && lessonsData().length > 0));
  }
  function switchMediaTab(tab) {
    CVideoProgress.pause();
    if (['books', 'audio', 'images', 'video'].indexOf(tab) < 0) tab = 'books';
    state.mediaTab = tab;
    renderMediaTabs();
    updateSharedPlayer();
    if (tab === 'audio') renderAudio();
    if (tab === 'images') renderImages();
    if (tab === 'video') renderVideos();
    armReveals();
  }
  function renderAudio() {
    var box = $('#audioList');
    if (!box) return;
    var groups = (mediaData() && Array.isArray(mediaData().audio)) ? mediaData().audio : [];
    if (!groups.length) {
      box.innerHTML = '<div class="media-empty"><b>录音还没有就位</b>数据生成后这里会按分组列出录音，可在线试听。</div>';
      return;
    }
    var total = groups.reduce(function (a, g) { return a + ((g.items && g.items.length) || 0); }, 0);
    box.innerHTML = groups.map(function (g, gi) {
      var items = Array.isArray(g.items) ? g.items : [];
      return '<div class="audio-group" role="group" aria-label="' + esc(g.group || ('分组 ' + (gi + 1))) + '">' +
        '<div class="audio-group-head"><span>' + esc(g.group || ('分组 ' + (gi + 1))) + '</span><span class="num">' + items.length + ' 条</span></div>' +
        '<div role="list">' + items.map(function (it) {
          return '<button class="audio-item" role="listitem" data-audio-src="' + esc(it.path || it.src || it.url || '') + '" data-audio-title="' + esc(it.title || '未命名录音') + '">' +
            '<span class="ai-play" aria-hidden="true">▶</span>' +
            '<span class="ai-title">' + esc(it.title || '未命名录音') + '</span>' +
            '</button>';
        }).join('') + '</div>' +
        '</div>';
    }).join('');
    var ap = $('#apTitle');
    if (ap && !$('#mediaAudio').getAttribute('src')) ap.textContent = '点列表播放 · 共 ' + total + ' 条';
    if(window.CLessons)CLessons.decorateAudio();
  }
  function renderImages() {
    var box = $('#imageGrid');
    if (!box) return;
    var list = lessonsData();
    if (list.length) { renderLessonCards(box, list); return; }
    var imgs = (mediaData() && Array.isArray(mediaData().images)) ? mediaData().images : [];
    if (!imgs.length) {
      box.innerHTML = '<div class="media-empty"><b>卦例讲解课还没有就位</b>语音识别完成后这里会按编号列出课卡（讲解图 + 录音 + 标题），点开进入课页。</div>';
      return;
    }
    box.innerHTML = '<div class="media-grid" role="list">' + imgs.map(function (it, idx) {
      var src = mediaPath(it.path || it.src || it.url || '');
      return '<figure role="listitem"><img src="' + esc(src) + '" alt="卦例讲解图 ' + (idx + 1) + '"' +
        (idx >= 12 ? ' loading="lazy"' : '') + ' onerror="this.style.opacity=.2">' +
        '<figcaption>' + esc(it.title || '') + '</figcaption></figure>';
    }).join('') + '</div>';
  }
  window.CLessonImgFail = function (img) {
    if (!img) return;
    img.style.opacity = .2;
    var btn = img.parentElement && img.parentElement.querySelector('.lc-img-retry');
    if (btn) btn.hidden = false;
  };
  window.CLessonImgRetry = function (btn) {
    if (!btn) return;
    var img = btn.parentElement && btn.parentElement.querySelector('img');
    if (!img) return;
    btn.hidden = true;
    img.style.opacity = 1;
    var src = img.getAttribute('data-src') || img.getAttribute('src') || '';
    img.src = src + (src.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
  };
  function renderLessonCards(box, list) {
    /* v6.1 P2：首屏只渲染前 24 张 + 加载更多（消除 181ms 全量 innerHTML Task） */
    var shown = list.slice(0, state.lessonsShown);
    var more = list.length - shown.length;
    box.innerHTML = '<div class="lesson-grid" role="list">' + shown.map(function (it) {
      var n = Number(it.n) || 0;
      var src = it.img ? mediaPath(it.img) : '';
      var audioSrc = it.audio ? mediaPath(it.audio) : '';
      return '<div class="lesson-card" role="listitem">' +
        '<button class="lesson-card-main" data-lesson="' + n + '" aria-label="打开第 ' + n + ' 课课页' + (it.title ? '：' + it.title : '') + '">' +
          (src ? '<span style="position:relative;display:block"><img src="' + esc(src) + '" data-src="' + esc(src) + '" alt="第 ' + n + ' 课讲解图" loading="lazy" onerror="window.CLessonImgFail&&window.CLessonImgFail(this)"><button type="button" class="lc-img-retry" hidden style="position:absolute;left:8px;bottom:8px;z-index:2;padding:2px 8px;font-size:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink-2);border-radius:3px;cursor:pointer" onclick="window.CLessonImgRetry&&window.CLessonImgRetry(this)">图缺失 · 重试</button></span>'
               : '<span class="lc-img-empty">图待生成</span>') +
          '<span class="lc-no">第 ' + n + ' 课</span>' +
          '<span class="lc-title">' + esc(it.title || '讲解课') + '</span>' +
        '</button>' +
        '<span class="lc-row">' +
          '<button class="lc-play" data-audio-src="' + esc(audioSrc) + '" data-audio-title="第 ' + n + ' 课 · ' + esc(it.title || '') + '" aria-label="播放第 ' + n + ' 课录音" aria-disabled="' + (audioSrc ? 'false' : 'true') + '">▶</button>' +
          '<span class="lc-cap">录音' + (it.text ? ' · 文字待核' : ' · 暂无转写') + '</span>' +
        '</span>' +
      '</div>';
    }).join('') + '</div>' +
      (more > 0 ? '<div class="lesson-more"><button class="btn" data-lesson-more>加载更多课卡 · 已显示 ' + shown.length + ' / 共 ' + list.length + ' 课</button></div>' : '');
  }
  function renderVideos() {
    var box = $('#videoList');
    if (!box) return;
    CVideoProgress.pause();
    var vids = (mediaData() && Array.isArray(mediaData().video)) ? mediaData().video : [];
    if (!vids.length) {
      box.innerHTML = '<div class="media-empty"><b>视频还没有就位</b>数据生成后这里会列出本地视频与外链。</div>';
      return;
    }
    box.innerHTML = '<div class="video-shelf-grid">' + vids.map(function (it) {
      var rawSrc = it.path || it.src || it.url || '';
      var src = mediaPath(rawSrc);
      var ext = /^https?:\/\//i.test(src);
      var codeMatch = String(it.code || it.pwd || it.extractCode || it.desc || rawSrc || '').match(/提取码[:：\s]*([A-Za-z0-9]{4,8})/);
      var code = it.code || (codeMatch ? codeMatch[1] : '6mnh');
      return '<article class="video-card">' +
        '<div class="vc-head"><span class="vc-icon"><svg aria-hidden="true"><use href="#i-video"/></svg></span><div><h3 class="vc-title">' + esc(it.title || '未命名视频') + '</h3><p class="vc-sub">' + esc(ext ? '网盘/在线课程资料' : '本机精选视频 · 高清直放') + '</p></div></div>' +
        (ext
          ? '<div class="vc-meta"><span>提取码：<b class="num">' + esc(code) + '</b></span><button type="button" class="btn btn-sm" data-copy-code="' + esc(code) + '">一键复制提取码</button><a class="btn btn-primary btn-sm" href="' + esc(src) + '" target="_blank" rel="noopener">打开视频外链</a></div>'
          : (src ? '<div class="vc-player"><video controls preload="none" data-video-id="'+esc(rawSrc)+'" src="' + esc(src) + '" title="' + esc(it.title || '') + '"></video></div>' : '<span class="tiny">路径待生成</span>')) +
        '</article>';
    }).join('') + '</div>';
    box.querySelectorAll('video').forEach(CVideoProgress.bind);
  }
  /* ===== v6 课页：讲解图 ↔ 录音 + 转录文字 ===== */
  function openLesson(n) {
    var item = lessonsData().filter(function (l) { return Number(l.n) === Number(n); })[0];
    if (!item) return;
    if(!state.lessonOpen)window.CLessonListScroll=window.scrollY;
    state.lessonId = Number(n);
    state.lessonOpen = true;
    state.readerOpen = false;
    setRoute('study', { noScroll: true });
    renderLesson(item);
    window.scrollTo(0,0);
    if (!still()) {
      var titleEl = $('#lessonTitle');
      if (titleEl) setTimeout(function () { titleEl.focus({ preventScroll: true }); }, 60);
    }
  }
  function closeLesson() {
    $('#lessonAudio').pause();if(window.CLessons)CLessons.beforeRender();
    state.lessonOpen=false;state.lessonId=null;setRoute('study',{noScroll:true});
    window.scrollTo(0,window.CLessonListScroll||0);
  }
  function renderLesson(item) {
    if(window.CLessons)CLessons.beforeRender();
    var no=$('#lessonNo');if(no)no.textContent=item.n?'第 '+Number(item.n)+' 课':'';
    var title=$('#lessonTitle');if(title)title.textContent=item.title||'录音';
    var img=$('#lessonImg');if(img){img.hidden=!item.img;if(item.img)img.src=mediaPath(item.img);}
    var audio=$('#lessonAudio');if(audio){audio.src=mediaPath(item.audio||'');audio.closest('.lesson-audio').hidden=!item.audio;}
    if(window.CLessons)CLessons.render(item);
  }
  function updateStudyCounts() {
    var b = $('#studyBookCount'), n = $('#studyNoteCount');
    if (b) b.textContent = String(BOOKS.length);
    if (n) n.textContent = String(NOTES.length);
  }
  let studyLoading=null;
  function renderStudy() {
    if (window.__ensureStudyData && !window.__LIUYAO_STUDY_READY) {
      if(!studyLoading)studyLoading=window.__ensureStudyData().then(function () {
        studyLoading=null;
        if (state.route === 'study' && !state.readerOpen && !state.lessonOpen) renderStudy();
      });
    }
    renderHero();
    renderBookFilters();
    renderShelfV5();
    renderNotesV5();
    window.CStudy?.renderStudyNoteEntry();
    renderMediaTabs();
    updateSharedPlayer();
    updateStudyCounts();
    if (state.mediaTab === 'audio') renderAudio();
    if (state.mediaTab === 'images') renderImages();
    if (state.mediaTab === 'video') renderVideos();
  }
  function heroReadingTarget() {
    var key = null;
    (state.reading.recent || []).some(function (k) { if (k !== 'demo') { key = k; return true; } return false; });
    var d = key ? describeReadingKey(key) : null;
    if (d) return d;
    var first = findBook('古筮真诠-朱辰彬') || BOOKS[0];
    return first ? { kind: 'book', id: first.id, name: first.title, short: first.title } : { kind: 'demo', id: 'demo', name: '周易 · 系辞上传', short: '系辞上传' };
  }
  function readingKeyOf(t) {
    if (!t) return 'demo';
    if (t.kind === 'demo') return 'demo';
    return t.kind + ':' + t.id;
  }
  function readingPctOf(t) {
    var key = readingKeyOf(t);
    if (key === 'demo') return (state.reading.demo && state.reading.demo.pct) || 0;
    var it = state.reading.items[key] || {};
    return clamp(Number(it.pct) || 0, 0, 100);
  }
  function renderHero() {
    var t = heroReadingTarget();
    var pct = Math.round(readingPctOf(t));
    var fill = $('#heroProgressFill');
    if (fill) fill.style.setProperty('--p', (pct / 100).toFixed(3));
    var bar = $('#heroProgress');
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    var label = $('#heroProgressLabel');
    if (label) label.textContent = pct + '%';
    var eye = $('#heroEyebrow'), title = $('#heroTitle'), quote = $('#heroQuote');
    var coverLabel = $('#heroCoverLabel'), coverSub = $('#heroCoverSub');
    var asidePct = $('#heroAsidePct'), asideTime = $('#heroAsideTime');
    var at = 0;
    var key = readingKeyOf(t);
    if (key === 'demo') at = state.reading.demo.at || 0;
    else at = (state.reading.items[key] || {}).at || 0;
    if (t.kind === 'demo') {
      if (eye) eye.textContent = '周易 · 系辞上传（公版引文演示）';
      if (title) title.textContent = '易与天地准';
      if (quote) quote.textContent = '仰以观于天文，俯以察于地理，是故知幽明之故。';
      if (coverLabel) coverLabel.textContent = '系辞上传';
      if (coverSub) coverSub.textContent = '周易 · 公版引文';
    } else if (t.kind === 'book') {
      var bk = findBook(t.id) || { title: t.short, author: '' };
      var lastChapter = (state.reading.items[key] || {}).chapter || '';
      if (eye) eye.textContent = '继续阅读';
      if (title) title.textContent = '《' + bk.title + '》';
      if (quote) quote.textContent = (bk.author || '') + (lastChapter ? ' · 上次读到' + lastChapter : '');
      if (coverLabel) coverLabel.textContent = bk.cover || bk.title;
      if (coverSub) coverSub.textContent = (bk.ext || 'pdf').toUpperCase() + ' · 文字层';
    } else {
      if (eye) eye.textContent = '笔记 · ' + t.short;
      if (title) title.textContent = t.short;
      if (quote) quote.textContent = '本机笔记 · 应用内排版阅读';
      if (coverLabel) coverLabel.textContent = t.short;
      if (coverSub) coverSub.textContent = '笔记 · 本机';
    }
    if (asidePct) asidePct.textContent = pct.toFixed(1) + ' %';
    if (asideTime) asideTime.textContent = at ? shortTimeOf(at) : '尚未开始';
    var meta = $('#heroMeta');
    if (meta) meta.textContent = at ? '上次打开 ' + shortTimeOf(at) : '';
    renderHomeReading();
  }

  /* ================= 阅读 ================= */
  function readerKey(r) {
    r = r || state.reader;
    return r.kind === 'demo' ? 'demo' : (r.kind + ':' + r.id);
  }
  function findBook(id) {
    for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].id === id) return BOOKS[i];
    return null;
  }
  function findNote(id) {
    for (var i = 0; i < NOTES.length; i++) if (NOTES[i].id === id) return NOTES[i];
    return null;
  }
  function describeReadingKey(key) {
    if (!key || key === 'demo') return null;
    var p = String(key).split(':');
    if (p[0] === 'book') {
      var b = findBook(p.slice(1).join(':'));
      return b ? { kind: 'book', id: b.id, name: '《' + b.title + '》', short: b.title } : null;
    }
    if (p[0] === 'note') {
      var n = findNote(p.slice(1).join(':'));
      return n ? { kind: 'note', id: n.id, name: n.title, short: n.title } : null;
    }
    return null;
  }
  function currentReaderItem() {
    var r = state.reader;
    if (r.kind === 'demo') {
      return { kind: 'demo', id: 'demo', name: '周易 · 系辞上传', text: DEMO_TEXT, rel: '', openHref: '', size: '' };
    }
    if (r.kind === 'note') {
      var note = findNote(r.id);
      if (!note) return null;
      return {
        kind: 'note', id: note.id, name: note.title,
        text: textOf('note:' + note.id),
        rel: note.html || note.file, openHref: note.html ? fileURL(note.html) : (note.file ? fileURL(note.file) : ''),
        size: note.mb ? note.mb.toFixed(1) + ' MB' : ''
      };
    }
    var book = findBook(r.id);
    if (!book) return null;
    return {
      kind: 'book', id: book.id, name: '《' + book.title + '》',
      text: (function () { var t = textOf(book.id) || textOf('book:' + book.id); return t.length > 200 ? t : ''; })(),
      rel: book.file, openHref: fileURL(book.file),
      size: book.size || ''
    };
  }
  /* ===== v5 重排连续流阅读器（双页 + 卷页 + 自动分页） ===== */
  var R5 = {
    item: null, text: '', pages: [], toc: [],
    page: 0, turning: false, pendingDir: null, built: false, lastKey: ''
  };
  function readerFontOf() {
    var map = { fang: 'var(--font-fang)', song: 'var(--font-song)', kai: 'var(--font-kai)', hei: 'var(--font-ui)' };
    return map[state.font.family] || 'var(--font-fang)';
  }
  function pageMetrics() { return CCore.metrics(state.font); }
  function isChapterHead(t) {
    if (!t) return false;
    t = t.trim();
    if (t.length > 26) return false;
    if (/[…·]{2,}/.test(t)) return false; /* 目录页的点线行不当标题 */
    if (/^例\s*\d+\s*[：:]/.test(t) && t.length <= 42) return true; /* 卦例集的「例N：…」当目录 */
    if (/^(序|自序|原序|序言|前言|目录|目錄|跋|后记|内容提要|内容简介)$/.test(t)) return false;
    t = t.replace(/^[·•\s]*\d+[·•\s]*/, '').replace(/\s+\d+$/, '');
    return /^第[一二三四五六七八九十百千零\d]+[章篇回节卷]/.test(t) ||
      /^实战\s*\d+[、.．]?/.test(t) ||
      /章第[一二三四五六七八九十百千零\d]+$/.test(t) ||
      /^[占论].{1,12}章第[一二三四五六七八九十百千零\d]+/.test(t) ||
      /^(附录|前言|序言|跋|后记|卷一|卷二|卷三|卷四|卷五|上卷|下卷)/.test(t) ||
      /^[一二三四五六七八九十]+[、.．]\S{2,16}$/.test(t);
  }

  function paginate(text) { return CCore.paginate(text, pageMetrics(), isChapterHead, NAME_TO_BITS); }
  /* ===== 按需秒载结构化书库（3KB 索引 + 单本 JSON + LRU 3 本内存缓存） ===== */
  var STRUCT_CACHE = {};
  var STRUCT_LRU = [];
  var STRUCT_PENDING = {};
  function putStructCache(fileKey, data) {
    STRUCT_CACHE[fileKey] = data;
    var i = STRUCT_LRU.indexOf(fileKey);
    if (i >= 0) STRUCT_LRU.splice(i, 1);
    STRUCT_LRU.push(fileKey);
    while (STRUCT_LRU.length > 3) {
      var evict = STRUCT_LRU.shift();
      delete STRUCT_CACHE[evict];
    }
  }
  function structEntryOf(id) {
    if (!id) return null;
    if (typeof window.BOOKS_STRUCT_INDEX === 'object' && window.BOOKS_STRUCT_INDEX && window.BOOKS_STRUCT_INDEX[id]) {
      return window.BOOKS_STRUCT_INDEX[id];
    }
    return null;
  }
  function structBookOf(item) {
    if (!item || !item.id) return null;
    var ent = structEntryOf(item.id);
    if (ent && STRUCT_CACHE[ent.f]) return STRUCT_CACHE[ent.f];
    if (typeof window.BOOKS_STRUCT === 'object' && window.BOOKS_STRUCT && window.BOOKS_STRUCT[item.id]) {
      return window.BOOKS_STRUCT[item.id];
    }
    return null;
  }
  function ensureStructLoaded(item) {
    var ent = item && item.id ? structEntryOf(item.id) : null;
    if (!ent || STRUCT_CACHE[ent.f] || STRUCT_PENDING[ent.f]) return false;
    var expectedId = item.id;
    STRUCT_PENDING[ent.f] = true;
    fetch('data/books-struct/' + ent.f).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      delete STRUCT_PENDING[ent.f];
      putStructCache(ent.f, data);
      if (state.readerOpen && R5.item && R5.item.id === expectedId) {
        buildR5Pages();
        renderPages();
        renderReaderToc();
        updateReaderMeta();
        var bs = $('#bookSpread'); if (bs) bs.hidden = false;
        var fbOk = $('#rv5Fallback'); if (fbOk) fbOk.hidden = true;
      }
    }).catch(function () {
      delete STRUCT_PENDING[ent.f];
    });
    return true;
  }
  function buildR5Pages() {
    var item = R5.item;
    var sb = structBookOf(item);
    var p;
    if (sb && window.CCore && typeof CCore.paginateStructured === 'function') {
      p = CCore.paginateStructured(sb, pageMetrics(), NAME_TO_BITS);
      R5.text = p.plainText || (item ? (item.text || '') : '');
      R5.isStructured = true;
    } else {
      ensureStructLoaded(item);
      R5.text = item ? (item.text || '') : '';
      p = paginate(R5.text);
      R5.isStructured = false;
    }
    R5.pages = p.pages;
    R5.toc = p.toc;
    if (item && item.id) {
      var edits = window.CBookEdits && window.CBookEdits.of(item.id);
      if (edits) {
        R5.pages.forEach(function (pg) {
          var ov = edits[pg.start];
          if (ov != null) {
            pg.flow = [{ t: 'text', s: ov }];
            pg.paras = String(ov).split(String.fromCharCode(10)).map(function (x) { return x.trim(); }).filter(Boolean);
          }
        });
      }
    }
    R5.built = true;
    window.CReaderTurn = turnPage;
    window.CReaderJumpPage = function (idx) { jumpToPage(Number(idx) || 0); };
    window.CReaderInfo = function () {
      var pg = R5.pages[R5.page] || {};
      var sb = structBookOf(R5.item);
      return {
        kind: R5.item ? R5.item.kind : '',
        id: R5.item ? R5.item.id : '',
        name: R5.item ? R5.item.name : '',
        page: R5.page,
        totalPages: R5.pages.length,
        pdfStart: pg.pdfStart || 0,
        pdfEnd: pg.pdfEnd || pg.pdfStart || 0,
        pdfPages: sb ? (sb.pdfPages || 0) : 0,
        isStructured: !!R5.isStructured,
        chapter: (function () {
          var ch = '';
          (R5.toc || []).forEach(function (t) { if (t.page <= R5.page) ch = t.label; });
          return ch;
        })()
      };
    };
    window.CReaderJumpPdf = function (pdfPage) {
      var target = Number(pdfPage) || 1;
      for (var idx = 0; idx < R5.pages.length; idx++) {
        var pg = R5.pages[idx];
        if (pg && pg.pdfStart && pg.pdfStart <= target && (pg.pdfEnd || pg.pdfStart) >= target) {
          jumpToPage(idx); return idx;
        }
        if (pg && pg.pdfStart && pg.pdfStart >= target) {
          jumpToPage(idx); return idx;
        }
      }
      return -1;
    };
    var saved = savedReaderPage(item);
    R5.focusAnchor=saved.anchor||null;
    R5.page = clamp(saved.page, 0, Math.max(0, R5.pages.length - 1));
    if (state.spreadSingle) R5.page = R5.page;
    else R5.page = Math.min(R5.page, Math.max(0, R5.pages.length - 2));
  }
  /* 分页时排盘引擎可能还没加载好：那样「64 卦八卦宫全图」会退回原文。引擎到位后补一次重排。 */
  Promise.resolve(window.__LIUYAO_ENGINE).then(function () {
    if (!R5.built || !R5.item || !R5.text) return;
    if (R5.text.indexOf('八卦宫全图') < 0) return;
    var hasPalace = R5.pages.some(function (p) {
      return (p.flow || []).some(function (f) { return f.t === 'palace'; });
    });
    if (hasPalace) return;
    var anchor = CCore.anchorOf(R5.pages, R5.page);
    buildR5Pages();
    R5.page = CCore.findAnchorPage(R5.pages, anchor);
    R5.focusAnchor = anchor;
    renderPages();
    saveReaderPos();
  }).catch(function () {});
  function savedReaderPage(item) {
    var key = readingKeyOf(item);
    var raw = (key === 'demo' ? state.reading.demo : state.reading.items[key]) || {};
    /* 书本文字重导过（页数会变）时，按存下的引文在新文本里重新定位，别把进度甩到别处 */
    var anchor = raw.anchor || null;
    if (anchor && anchor.quote && R5.text) {
      var at = R5.text.indexOf(anchor.quote);
      if (at >= 0 && Math.abs(at - (Number(anchor.offset) || 0)) > 200) {
        anchor = { offset: at, quote: anchor.quote, chart: !!anchor.chart };
      }
    }
    return {page:CCore.findAnchorPage(R5.pages, anchor, raw.page),pct:raw.pct||0,anchor:anchor};
  }
  function glyphHTML(html) {
    /* ▅ 在阅读字体里缺字会变黑块；换成 CSS 爻线 */
    return String(html)
      .replace(/▅▅▅▅▅/g, '<i class="hx-line hx-yang" aria-label="阳爻"></i>')
      .replace(/▅▅ ▅▅/g, '<i class="hx-line hx-yin" aria-label="阴爻"></i>')
      .replace(/▅/g, '<i class="hx-line hx-yang" aria-label="阳爻"></i>');
  }
  function pageParasHTML(paras, heads, page) {
    var hs = heads || [];
    function paraHTML(p) {
      var t = p.trim();
      if (hs.indexOf(t) >= 0) return '<div class="chap-h">' + esc(t) + '</div>';
      if ((t.match(/▅/g) || []).length >= 3) return '<p class="book-tbl">' + glyphHTML(esc(t)) + '</p>';
      return '<p>' + glyphHTML(esc(t)) + '</p>';
    }
    if (page && page.flow && page.flow.length && window.CCore && CCore.chartHTML) {
      return page.flow.map(function (f) {
        if (f.t === 'chart' && f.c) {
          return '<article class="book-chart inline" aria-label="书中本变卦"><div class="book-chart-pan">' + CCore.chartHTML(f.c) + '</div></article>';
        }
        if (f.t === 'palace' && f.p && CCore.palaceHTML) return CCore.palaceHTML(f.p);
        if (f.t === 'img' && f.src) {
          return '<figure class="rb-img"><img src="' + esc(f.src) + '" alt="原书第 ' + esc(f.p || '') + ' 页插图" loading="lazy"></figure>';
        }
        if (f.t === 'meta' && f.lines && f.lines.length) {
          return '<div class="rb-meta">' + f.lines.map(function (ln) { return '<div class="rb-meta-line">' + esc(ln) + '</div>'; }).join('') + '</div>';
        }
        if (f.t === 'h1' || f.t === 'h2') {
          var cls = 'rb-' + f.t + (f.al === 'c' ? ' is-center' : '');
          var sub = f.sub ? '<span class="rb-h-sub">' + esc(f.sub) + '</span>' : '';
          return '<div class="' + cls + '"><span class="rb-h-main">' + esc(f.s) + '</span>' + sub + '</div>';
        }
        if (f.t === 'tocline' && f.s) return '<div class="rb-tocline">' + esc(f.s) + '</div>';
        if (f.t === 'p' && f.s) {
          var pCls = 'rb-p' + (f.st ? ' rb-p-' + f.st : '') + (f.cont ? ' is-cont' : '');
          return '<p class="' + pCls + '">' + glyphHTML(esc(f.s)) + '</p>';
        }
        if (!f.s) return '';
        /* 表格式短行：卦画行单独成行、保留分栏空格，不再并进正文 */
        if (f.k === 'tbl') return '<p class="book-tbl">' + glyphHTML(esc(f.s)) + '</p>';
        if (f.k === 'line') return '<p class="book-line">' + esc(f.s) + '</p>';
        return paraHTML(f.s);
      }).join('');
    }
    return paras.map(paraHTML).join('');
  }
  function pageFooterHTML(pageIdx) {
    /* 页码落在书页页脚内；结构化原版 PDF 同步显示原书页码对照 */
    var pg = R5.pages[pageIdx];
    var pdfTag = '';
    if (pg && pg.pdfStart) {
      pdfTag = pg.pdfEnd && pg.pdfEnd !== pg.pdfStart
        ? ' <span class="pg-pdf-tag">· 原书 p.' + pg.pdfStart + '–' + pg.pdfEnd + '</span>'
        : ' <span class="pg-pdf-tag">· 原书 p.' + pg.pdfStart + '</span>';
    }
    return '<span class="pg-num" aria-label="第 ' + (pageIdx + 1) + ' 页">' + (pageIdx + 1) + pdfTag + '</span>';
  }
  function pageVarsCSS() {
    return '--read-font:' + readerFontOf() + ';--read-leading:' + (Number(state.font.leading) || 1.9) + ';--read-size:' + state.font.size + 'px;';
  }
  /* 单页 HTML：正文流 + 页脚页码，供整册渲染与卷页叶片共用 */
  function pageHTMLOf(idx) {
    var n = R5.pages.length;
    var i = Math.max(0, Math.min(idx, n - 1));
    var p = R5.pages[i] || { paras: [], heads: [] };
    var body = (p.paras && p.paras.length) || (p.flow && p.flow.length)
      ? pageParasHTML(p.paras, p.heads, p)
      : '<p class="txt-faint" style="color:var(--read-ink-3)">（本页留白）</p>';
    return '<div class="pg-body">' + body + '</div>' + pageFooterHTML(i);
  }
  function renderPages() {
    var left = $('#pageLeft'), right = $('#pageRight');
    if (!left || !right) return;
    var n = R5.pages.length;
    var single = state.spreadSingle;
    CCore.chartPage(R5.pages, R5.page, $('#bookSpread'));
    var style = pageVarsCSS();
    left.innerHTML = pageHTMLOf(R5.page);
    left.style.cssText = style;
    if (single) {
      right.innerHTML = '';
      right.hidden = true;
    } else {
      right.hidden = false;
      right.innerHTML = pageHTMLOf(R5.page + 1);
      right.style.cssText = style;
    }
    var spread = $('#bookSpread');
    if (spread) spread.classList.toggle('is-single', single);
    updateReaderProgress();
    renderReaderToc();
    if(window.CStudy)CStudy.afterReader();
  }
  var TURN_MS = 470;
  function afterTurn() {
    R5.turning = false;
    if (R5.pendingDir) { var d = R5.pendingDir; R5.pendingDir = null; turnPage(d); }
    else saveReaderPos();
  }
  /* 整页卦表：翻不出纸感，用一次短淡入淡出，避免硬跳 */
  function fadeTurn(next) {
    var spread = $('#bookSpread');
    if (!spread) { R5.page = next; renderPages(); R5.turning = false; saveReaderPos(); return; }
    R5.turning = true;
    spread.style.transition = 'opacity 140ms ease';
    spread.style.opacity = '0';
    setTimeout(function () {
      R5.page = next;
      renderPages();
      requestAnimationFrame(function () {
        spread.style.opacity = '1';
        setTimeout(function () { spread.style.transition = ''; spread.style.opacity = ''; afterTurn(); }, 160);
      });
    }, 140);
  }
  /* 卷页：叶片正面=当前页，背面=翻过去露出的那一页，底层右页同时换成下一页 */
  function curlTurn(next, dir) {
    var spread = $('#bookSpread');
    var left = $('#pageLeft'), right = $('#pageRight');
    if (!spread || !left || !right) { R5.page = next; renderPages(); R5.turning = false; saveReaderPos(); return; }
    var forward = dir > 0;
    var style = pageVarsCSS();
    var leaf = document.createElement('div');
    leaf.className = 'curl-leaf ' + (forward ? 'to-right' : 'to-left');
    leaf.setAttribute('aria-hidden', 'true');
    var front = document.createElement('div');
    front.className = 'spread-page curl-front ' + (forward ? 'right' : 'left');
    front.style.cssText = style;
    front.innerHTML = (forward ? right : left).innerHTML;
    leaf.appendChild(front);
    var back = document.createElement('div');
    back.className = 'curl-back';
    back.style.cssText = style;
    back.innerHTML = pageHTMLOf(forward ? next : Math.min(R5.pages.length - 1, next + 1));
    leaf.appendChild(back);
    var shade = document.createElement('span');
    shade.className = 'curl-shade';
    shade.setAttribute('aria-hidden', 'true');
    leaf.appendChild(shade);
    R5.turning = true;
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      if (leaf.parentNode) leaf.remove();
      R5.page = next;
      renderPages();
      afterTurn();
    }
    spread.appendChild(leaf);
    /* 底层先把翻完后要露出的右页换上，叶片转过 90° 后它就成了新的一页 */
    right.innerHTML = pageHTMLOf(Math.min(next + 1, R5.pages.length - 1));
    right.style.cssText = style;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { leaf.classList.add('is-turning'); });
    });
    leaf.addEventListener('animationend', finish);
    setTimeout(finish, TURN_MS + 160);
  }
  function turnPage(dir) {
    if (!R5.built || !R5.pages.length) return;
    if (R5.turning) { R5.pendingDir = dir; return; } /* 快速连翻：翻页中只记一次 */
    var next = CCore.nextPage(R5.pages, R5.page, dir, state.spreadSingle);
    if(next!==R5.page) R5.focusAnchor=null;
    if (next === R5.page) { toast(dir > 0 ? '已经是最后一页' : '已经是第一页'); return; }
    var spread = $('#bookSpread');
    var a = R5.pages[R5.page] || {}, b = R5.pages[next] || {};
    if (still() || state.spreadSingle || !spread || spread.classList.contains('is-chart') || a.chart || b.chart) {
      if (still() || state.spreadSingle || !spread) { R5.page = next; renderPages(); saveReaderPos(); return; }
      fadeTurn(next);
      return;
    }
    curlTurn(next, dir);
  }
  function jumpToPage(pageIdx) {
    if (!R5.built || !R5.pages.length) return;
    var limit = Math.max(0, R5.pages.length - (state.spreadSingle ? 1 : 2));
    var target = clamp(pageIdx, 0, limit);
    if (target === R5.page) { closeToc(); return; }
    if (still()) { R5.focusAnchor=null; R5.page = target; renderPages(); closeToc(); saveReaderPos(); return; }
    R5.focusAnchor=null; R5.page = target;
    renderPages();
    closeToc();
    saveReaderPos();
  }
  function saveReaderPos() {
    if (!R5.built || !R5.pages.length) return;
    var key = readingKeyOf(R5.item);
    var chapter = ''; R5.toc.forEach(function(t) { if(t.page<=R5.page) chapter=t.label; });
    var data = {pct:clamp(Math.round((R5.page+1)/R5.pages.length*100),0,100),at:Date.now(),page:R5.page,
      anchor:R5.focusAnchor||CCore.anchorOf(R5.pages,R5.page),chapter:chapter,kind:R5.item.kind,name:R5.item.name};
    if(key==='demo') state.reading.demo=data;
    else state.reading.items[key]=Object.assign({},state.reading.items[key]||{},data);
    shelfKey=null;
    persist(); renderHero(); renderHomeReading();
  }
  function updateReaderMeta() {
    var reader = state.reader;
    var bookEl = $('#readerBook');
    var chapterEl = $('#readerChapter');
    var item = R5.item || currentReaderItem();
    if (!bookEl) return;
    bookEl.textContent = item ? item.name : '—';
    var ch = '';
    if (R5.toc.length && R5.page < R5.pages.length) {
      var last = null;
      R5.toc.forEach(function (t) { if (t.page <= R5.page) last = t.label; });
      ch = last || '';
    }
    chapterEl.textContent = item ? ((item.size ? item.size + ' · ' : '') + (ch || '重排连续流 · 自动分页')) : '—';
  }
  function updateReaderModeLabels() { /* v5 已无 文本/PDF 模式切换，保留空实现以兼容旧调用 */ }
  function renderReaderToc() {
    var list = $('#tocList');
    if (!list) return;
    var tocTitle = $('#tocTitle');
    var docBox = $('#tocDoc');
    var tocNote = $('#tocNote');
    if (tocTitle) tocTitle.textContent = '目录 · ' + (R5.item ? R5.item.name : '');
    if (!R5.toc.length) {
      list.innerHTML = '<p class="drawer-note" style="margin-top:0">这本没有可识别的章节标题（第X章 / 第X节），目录不显示。</p>';
      if (docBox) docBox.hidden = true;
      if (tocNote) tocNote.textContent = '正文按当前字号自动分页，进度只存本机。';
      return;
    }
    if (docBox) docBox.hidden = false;
    var groups = [];
    R5.toc.forEach(function (t) {
      var major = /^第[一二三四五六七八九十百千零\d]+[章篇回卷]|^卷[一二三四五六七八九十\d]+|^(附录|前言|序言|跋|后记|实战)/.test(t.label);
      if (major || !groups.length) groups.push({ label:t.label, page:t.page, children:[] });
      else groups[groups.length - 1].children.push(t);
    });
    var active = 0;
    groups.forEach(function (g, i) { if (g.page <= R5.page) active = i; });
    list.innerHTML = groups.map(function (g, i) {
      return '<button type="button" class="toc-item" data-toc-group="' + i + '" aria-current="' + (i === active ? 'true' : 'false') + '" aria-expanded="' + (i === active ? 'true' : 'false') + '">' +
        '<svg aria-hidden="true"><use href="#i-reader"/></svg><span class="idx">' + pad2(i + 1) + '</span><span class="t">' + esc(g.label) + '</span><span class="s">⌄</span></button>';
    }).join('');
    function showGroup(index) {
      var g = groups[index];
      if (!g || !docBox) return;
      list.querySelectorAll('[data-toc-group]').forEach(function (b) {
        var on = Number(b.dataset.tocGroup) === index;
        b.dataset.active = String(on); b.setAttribute('aria-expanded', String(on));
      });
      docBox.innerHTML = '<div class="ui-toc-heading">' + esc(g.label) + '</div>' +
        '<button class="ui-toc-section" data-toc-page="' + g.page + '"><span>打开本章</span><span aria-hidden="true">→</span></button>' +
        g.children.map(function (t) { return '<button class="ui-toc-section" data-toc-page="' + t.page + '"><span>' + esc(t.label) + '</span><span aria-hidden="true">→</span></button>'; }).join('');
    }
    showGroup(active);
    list.onmouseover = function (e) { var b=e.target.closest('[data-toc-group]'); if(b) showGroup(Number(b.dataset.tocGroup)); };
    list.onfocusin = function (e) { var b=e.target.closest('[data-toc-group]'); if(b) showGroup(Number(b.dataset.tocGroup)); };
    list.onmouseleave = function () { showGroup(active); };
    list.onclick = function (e) { var b=e.target.closest('[data-toc-group]'); if(b) jumpToPage(groups[Number(b.dataset.tocGroup)].page); };
    if (tocNote) tocNote.textContent = '悬停查看本章小节，点击打开；键盘可用 Tab 选择。';
  }

  /* applyReaderFont 的 v5 版本在下方（含重新分页） */

  function setReaderFont(family) {
    if (!validFont(family)) return;
    state.font.family = family;
    applyReaderFont();
    persist();
  }

  function setReaderSize(size) {
    state.font.size = clamp(Math.round(Number(size) || 18), 15, 23);
    applyReaderFont();
    persist();
  }

  function rebuildReaderPages() {
    if (!R5.built || !R5.pages.length) return;
    var off = 0;
    try { off = (window.CCore && CCore.anchorOf) ? CCore.anchorOf(R5.pages, R5.page).offset : (R5.pages[R5.page] || {}).start || 0; } catch (e) {}
    buildR5Pages();
    if (window.CCore && CCore.findAnchorPage) {
      var pg = CCore.findAnchorPage(R5.pages, { offset: off });
      var limit = Math.max(0, R5.pages.length - (state.spreadSingle ? 1 : 2));
      R5.page = clamp(pg, 0, limit);
    }
    renderPages();
  }
  function setReaderLeading(leading) {
    leading = Number(leading);
    if ([1.5, 1.7, 1.9, 2.1].indexOf(leading) < 0) return;
    state.font.leading = leading;
    applyReaderFont();
    persist();
    rebuildReaderPages();
  }

  /* v5：划线/批注随旧公版引文阅读器退役；正文阅读器为重排连续流 */
  function refreshReadingFlags() {
    BOOKS.forEach(function (b) { b.reading = false; });
    var last = null;
    state.reading.recent.forEach(function (key) {
      if (last) return;
      var d = describeReadingKey(key);
      if (d && d.kind === 'book') last = d;
    });
    if (last) {
      var b = findBook(last.id);
      if (b) b.reading = true;
    }
    shelfKey=null;
  }
  function markReading(r) {
    var key = readerKey(r);
    if (key === 'demo') {
      state.reading.demo.at = Date.now();
    } else {
      state.reading.items[key] = Object.assign({}, state.reading.items[key] || {}, { at: Date.now() });
      state.reading.recent = [key].concat(state.reading.recent.filter(function (k) { return k !== key; })).slice(0, 6);
    }
    persist();
    refreshReadingFlags();
    renderHero();
  }
  var readerOriginEl = null;
  var readerFromHome = false;
  function ensureBookCorrectBtn() {
    if (!R5.item || R5.item.kind !== 'book') return;
    if ($('#bookCorrectBtn')) return;
    var host = $('#tocBtn') && $('#tocBtn').parentElement;
    if (!host) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'bookCorrectBtn'; b.className = 'icon-btn';
    b.setAttribute('aria-label', '校正本页文字'); b.title = '校正本页文字（OCR 错字）';
    b.textContent = '校正';
    b.style.cssText = 'width:auto;padding:0 8px;font-size:11px;letter-spacing:.06em';
    b.addEventListener('click', openPageCorrectDialog);
    host.appendChild(b);
  }
  function openPageCorrectDialog() {
    if (!R5.item || R5.item.kind !== 'book' || !R5.pages[R5.page]) return;
    var pg = R5.pages[R5.page];
    var current = (pg.paras || []).join(String.fromCharCode(10));
    var d = CUI.dialog('校正本页（第 ' + (R5.page + 1) + ' 页）', '<p class="c-muted" style="margin:0 0 6px;font-size:12px">只影响本机阅读显示，不改原文；留空保存可恢复原页。</p>' +
      '<textarea id="cBookPageText" rows="16" aria-label="校正本页文字">' + esc(current) + '</textarea>',
      [{ value: 'cancel', label: '取消' }, { value: 'reset', label: '恢复原页' }, { value: 'save', label: '保存', primary: true }]);
    d.result.then(async function (res) {
      if (res.value === 'cancel' || !res.form) return;
      var text = res.form.querySelector('#cBookPageText').value;
      if (res.value === 'reset') { window.CBookEdits && window.CBookEdits.save(R5.item.id, pg.start, null); }
      else { if (!text.trim()) { toast('内容为空，未保存'); return; } window.CBookEdits && window.CBookEdits.save(R5.item.id, pg.start, text); }
      var pageIdx = R5.page;
      buildR5Pages();
      R5.page = clamp(pageIdx, 0, Math.max(0, R5.pages.length - 1));
      renderPages();
      toast(res.value === 'reset' ? '已恢复原页' : '本页校正已保存');
    });
  }

  function openReader(kind, id, originEl) {
    try {
      var _it = null;
      if (kind === 'book') { for (var _b of BOOKS) { if (_b.id === id) { _it = _b; break; } } }
      var _txt = _it && _it.text ? _it.text.length : 0;
      if (_txt > 300000 && CUI && CUI.toast) CUI.toast('正在排版这本（' + Math.round(_txt / 10000) + ' 万字，约几秒）');
    } catch (e) {}
    if (kind === 'note') {
      var note = findNote(id) || NOTES[0];
      state.reader = { kind: 'note', id: note ? note.id : '' };
    } else if (kind === 'book') {
      var book = findBook(id) || BOOKS[0];
      state.reader = { kind: 'book', id: book ? book.id : '' };
    } else {
      state.reader = { kind: 'demo', id: 'demo' };
    }
    if (state.cRailBeforeReading == null) state.cRailBeforeReading = state.railMin;
    setRailMin(true);
    readerFromHome = state.route === 'home' && originEl?.id === 'homeReading';
    const back = $('#readerBack');
    const label = readerFromHome ? '返回首页' : '返回学习空间';
    back.setAttribute('aria-label', label);
    back.title = label + '（Esc）';
    var cover = originEl;
    readerOriginEl = originEl && originEl.nodeType === 1 ? originEl : null;
    /* 先亮出阅读视图再量页（pageMetrics 需要真实页宽高），然后分页渲染 */
    state.readerOpen = true;
    state.lessonOpen = false;
    state.spreadSingle = window.innerWidth<=900 || state.spreadSingle;
    document.documentElement.classList.add('c-reader-open');
    document.documentElement.classList.remove('c-lesson-open');
    navigate('study', {}, cover);
    R5.item = currentReaderItem();
    ensureBookCorrectBtn();
    const correction=$('#bookCorrectBtn');
    if(correction)correction.hidden=R5.item?.kind!=='book';
    R5.built = false;
    R5.page = 0;
    R5.turning = false;
    buildR5Pages();
    updateReaderMeta();
    renderPages();
    renderReaderToc();
    markReading(state.reader, {});
    if (R5.item && !R5.item.text && !R5.isStructured) {
      var expectedKind = R5.item.kind;
      var expectedId = R5.item.id;
      var hasStructPending = expectedKind === 'book' && !!structEntryOf(expectedId);
      if (expectedKind === 'note' && window.__ensureStudyData && !window.__LIUYAO_STUDY_READY) {
        window.__ensureStudyData().then(function () {
          if (!state.readerOpen || !R5.item || R5.item.kind !== 'note' || R5.item.id !== expectedId) return;
          var t = textOf('note:' + expectedId);
          if (t) {
            R5.item.text = t;
            buildR5Pages(); renderPages(); renderReaderToc(); updateReaderMeta();
            $('#bookSpread').hidden = false;
            var fbOk = $('#rv5Fallback'); if (fbOk) fbOk.hidden = true;
          }
        });
      } else if (expectedKind === 'book' && !hasStructPending && window.__ensureBookText) {
        window.__ensureBookText(expectedId).then(function (t) {
          if (!state.readerOpen || !R5.item || R5.item.kind !== 'book' || R5.item.id !== expectedId) return;
          if (t && t.length > 200) {
            R5.item.text = t;
            buildR5Pages(); renderPages(); renderReaderToc(); updateReaderMeta();
            $('#bookSpread').hidden = false;
            var fbOk = $('#rv5Fallback'); if (fbOk) fbOk.hidden = true;
          }
        });
      }
      /* 没有文字层：文本生成中 + 用系统打开 PDF 兜底 */
      $('#bookSpread').hidden = true;
      var fb = $('#rv5Fallback');
      if (fb) fb.hidden = false;
      var link = $('#rv5FallbackOpen');
      if (link) {
        var href = R5.item.openHref || '';
        if (href) { link.href = href; link.hidden = false; } else link.hidden = true;
      }
    } else {
      $('#bookSpread').hidden = false;
      var fb2 = $('#rv5Fallback');
      if (fb2) fb2.hidden = true;
    }
    $('#docSurface').hidden = true;
    updateReaderProgress();
    if (!still()) {
      var backBtn = $('#readerBack');
      if (backBtn) setTimeout(function () { backBtn.focus({ preventScroll: true }); }, 60);
    }
    if (R5.item && !R5.isStructured && !R5.item.text && !structEntryOf(R5.item.id)) toast('已打开 ' + R5.item.name);
  }
  function returnFromReader() {
    saveReaderPos();
    var origin = readerOriginEl;
    readerOriginEl=null;
    if (readerFromHome) {
      readerFromHome = false;
      state.readerOpen = false;
      setRoute('home');
      origin?.focus({preventScroll:true});
      return;
    }
    var originId = state.reader ? state.reader.id : '';
    state.readerOpen = false;
    setRoute('study', { noScroll: true });
    const selector='[data-book-open="'+CSS.escape(originId)+'"],[data-note-card="'+CSS.escape(originId)+'"]';
    const choices=$$(selector).filter(el=>el.getClientRects().length);
    const target=choices.find(el=>el.closest('#shelfOpen'))||choices[0]||origin||$('#continueReading');
    if(target)requestAnimationFrame(()=>{
      if(state.readerOpen||state.route!=='study'||$('dialog[open]')||palette.isOpen())return;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  }
  function updateReaderProgress() {
    var fill = $('#rbProgressFill'), pct = $('#rbPct'), bar = $('#rbProgress');
    var total = R5.pages.length || 1;
    var noText = !!(R5.item && !R5.item.text && !R5.isStructured);
    var p = R5.built && !noText && total ? clamp((R5.page + 1) / total, 0, 1) : 0;
    var pctText = noText ? '—' : Math.round(p * 100) + '%';
    if (fill) fill.style.setProperty('--p', p.toFixed(3));
    if (pct) pct.textContent = pctText;
    if (bar) bar.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    var pagerNo = $('#readerPageNo');
    if (pagerNo) {
      var spreadPages = state.spreadSingle ? 1 : 2;
      var first = Math.min(R5.page + 1, total);
      var last = Math.min(R5.page + spreadPages, total);
      pagerNo.textContent = '第 ' + first + (last > first ? '–' + last : '') + ' / ' + total + ' 页';
    }
    updateReaderMeta();
  }
  function applyReaderFont() {
    var rs = $('#readerSize'), rsv = $('#readerSizeVal');
    if (rs) rs.value = String(state.font.size);
    if (rsv) rsv.textContent = String(state.font.size);
    $$('.font-seg [data-font]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.font === state.font.family));
    });
    $$('[data-set-font]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.setFont === state.font.family));
    });
    $$('[data-leading]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.leading) === state.font.leading));
    });
    var ss = $('#setSize'), ssv = $('#setSizeVal');
    if (ss) ss.value = String(state.font.size);
    if (ssv) ssv.textContent = state.font.size + 'px';
    var sample = $('#fontSample');
    if (sample) {
      sample.dataset.font = state.font.family;
      sample.style.fontSize = state.font.size + 'px';
    }
    if (state.readerOpen && R5.built) {
      /* 换字号/字体 → 按当前字号重新分页（保持进度比例） */
      var anchor = R5.focusAnchor || CCore.anchorOf(R5.pages, R5.page);
      buildR5Pages();
      R5.page = CCore.findAnchorPage(R5.pages, anchor);
      R5.focusAnchor=anchor;
      renderPages(); saveReaderPos();
    }
  }

  var shellInertCount = 0;
  function setShellInert(on) {
    /* 引用计数式：双浮层（目录抽屉+命令面板 / 存卦例弹层）叠开时，关一层不释放另一层的隔离 */
    shellInertCount = Math.max(0, shellInertCount + (on ? 1 : -1));
    var app = document.querySelector('.app');
    if (!app) return;
    var locked = shellInertCount > 0;
    if (locked) {
      try {
        var active = document.activeElement;
        if (active && app.contains(active) && active !== document.body && typeof active.blur === 'function') active.blur();
      } catch (e) {}
    }
    if ('inert' in app) app.inert = locked;
    if (locked) app.setAttribute('aria-hidden', 'true');
    else app.removeAttribute('aria-hidden');
    ['#rail', '#shell'].forEach(function (sel) {
      var el = document.querySelector(sel);
      if (!el) return;
      if (locked) el.setAttribute('aria-hidden', 'true');
      else el.removeAttribute('aria-hidden');
    });
  }

  function trayFocusables(root) {
    return $$('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', root).filter(function (el) {
      return !el.disabled && el.tabIndex >= 0 && el.offsetParent !== null;
    });
  }

  function trapDrawerTab(e) {
    var drawer = $('#tocDrawer');
    if (!drawer) return;
    var f = trayFocusables(drawer);
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], active = document.activeElement;
    if (active === drawer && e.shiftKey) {
      e.preventDefault(); last.focus();
    } else if (e.shiftKey && (active === first || !drawer.contains(active))) {
      e.preventDefault(); last.focus();
    } else if (active === drawer) {
      e.preventDefault(); first.focus();
    } else if (!e.shiftKey && (active === last || !drawer.contains(active))) {
      e.preventDefault(); first.focus();
    }
  }

  function openToc() {
    var drawer = $('#tocDrawer');
    var scrim = $('#tocScrim');
    if (!drawer || !scrim) return;
    state.drawerOpen = true;
    drawer.classList.add('is-on');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.tabIndex = -1;
    scrim.classList.add('is-on');
    scrim.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('drawer-open');
    setShellInert(true);
    var tocBtn = $('#tocBtn');
    if (tocBtn) tocBtn.setAttribute('aria-expanded', 'true');
    setTimeout(function () { drawer.focus({ preventScroll: true }); }, 30);
  }

  function closeToc() {
    var drawer = $('#tocDrawer');
    var scrim = $('#tocScrim');
    if (!drawer || !scrim) return;
    var wasOpen = drawer.classList.contains('is-on') || state.drawerOpen;
    state.drawerOpen = false;
    drawer.classList.remove('is-on');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('is-on');
    scrim.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('drawer-open');
    setShellInert(false);
    var tocBtn = $('#tocBtn');
    if (tocBtn) {
      tocBtn.setAttribute('aria-expanded', 'false');
      if (wasOpen) tocBtn.focus({ preventScroll: true });
    }
  }

  /* ================= v3 交互层：壳 / 转场 / 命令面板 / 阅读 / 动效 ================= */
  var revealObserver = null;
  var vtBusy = false;
  var scrollTick = 0;

  function armReveals() {
    var items = $$('.reveal:not(.view[hidden] .reveal)');
    if (!items.length) return;
    var root = document.documentElement;
    if (still() || !('IntersectionObserver' in window)) {
      root.classList.remove('anim');
      items.forEach(function (el) { el.classList.add('is-in'); });
      if (state.route === 'home') state.scene.libSeen = true;
      return;
    }
    if (state.route === 'home' && state.scene.libSeen) {
      root.classList.add('anim', 'seen');
      if (revealObserver) revealObserver.disconnect();
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    root.classList.add('anim');
    root.classList.remove('seen');
    if (revealObserver) revealObserver.disconnect();
    items.forEach(function (el, i) {
      el.classList.remove('is-in');
      el.style.setProperty('--ri', String(i % 3));
    });
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          revealObserver.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
    items.forEach(function (el) { revealObserver.observe(el); });
    /* 等首屏动画（最长 delay 2×30 + 340ms）走完再锁定；二次进入才直接终态 */
    if (state.route === 'home') {
      clearTimeout(armReveals._seenTimer);
      armReveals._seenTimer = setTimeout(function () {
        state.scene.libSeen = true;
      }, still() ? 0 : 520);
    }
  }

  function updateScrollState() {
    var shell = $('#shell');
    if (shell) shell.classList.toggle('is-scrolled', window.scrollY > 6);
    updateReaderProgress();
  }

  function onScroll() {
    if (scrollTick) return;
    scrollTick = requestAnimationFrame(function () {
      scrollTick = 0;
      updateScrollState();
      if ($('#selbar') && $('#selbar').classList.contains('is-on')) hideSelbar(true);
    });
  }

  function updateCrumbCtx(route) {
    route = route || state.route;
    var el = $('#crumbCtx');
    if (!el) return;
    var text = '';
    if (route === 'home') text = '历法转盘 · 今日宜忌 · 待回访 · 参考卦例';
    else if (route === 'study') {
      text = state.readerOpen
        ? '应用内排版阅读 · 返回学习空间'
        : (BOOKS.length + ' 本书 · ' + NOTES.length + ' 份笔记 · 录音 / 讲解图 / 视频');
    }
    else if (route === 'cast') text = '纳甲排盘 · ' + (state.cast.ctx ? state.cast.ctx.day : '当前时间');
    else if (route === 'case') text = '共 ' + allCases().length + ' 条 · 待回访 ' + caseCounts().revisit;
    else text = '本机存储 · 版本 v0.8.3';
    el.textContent = text;
  }

  function clearMorphNames() {
    $$('[style*="view-transition-name"]').forEach(function (el) { el.style.viewTransitionName = ''; });
    var page = $('#pageLeft'); if (page) page.style.viewTransitionName = '';
    var cover = $('#heroCover'); if (cover) cover.style.viewTransitionName = '';
  }

  function pickMorphTarget(route) {
    if (route === 'study' && state.readerOpen) return $('#pageLeft');
    if (route === 'study' && state.reader.kind === 'demo') return $('#heroCover');
    return null;
  }

  function navigate(route, opts) { setRoute(route, opts || {}); }

  function setRailMin(min) {
    state.railMin = !!min;
    document.documentElement.classList.toggle('rail-min', state.railMin);
    var b = $('#railToggle');
    if (b) {
      b.setAttribute('aria-pressed', String(state.railMin));
      b.setAttribute('aria-label', state.railMin ? '展开侧栏' : '折叠侧栏');
      b.title = (state.railMin ? '展开' : '折叠') + '侧栏（Ctrl+B）';
    }
    persist();
  }
  function toggleRail() { setRailMin(!state.railMin); }

  function setMotion(reduced) {
    state.reduced = !!reduced;
    document.documentElement.classList.toggle('still', state.reduced);
    var b = $('#motionToggle');
    if (b) b.setAttribute('aria-pressed', String(state.reduced));
    try {
      var p = new URLSearchParams(location.search);
      if (state.reduced) p.set('still', '1'); else p.delete('still');
      history.replaceState(null, '', location.pathname + '?' + p.toString());
    } catch (err) { /* file:// 局部环境忽略 */ }
    persist();
    if (state.reduced) {
      $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    } else {
      document.documentElement.classList.remove('still');
      armReveals();
    }
    updateReaderProgress();
    toast(state.reduced ? '已减弱动效（等同系统设置）' : '已恢复动效');
  }

  /* ---------- 阅读：模式 / PDF / 进度 / 分页 ---------- */
  function docKindLabel(kind) {
    return { pdf: 'PDF', note: '笔记原文', image: '书页图', doc: 'DOC 文档', file: '文件', text: '' }[kind] || '文件';
  }
  function updateDocBar() {
    var name = $('#docName'), meta = $('#docMeta'), close = $('#docClose'), sys = $('#docSystem');
    if (!name) return;
    if (!state.doc.url && !state.doc.kind) {
      name.textContent = '未打开文件';
      if (meta) meta.textContent = 'PDF / 笔记原文';
      if (close) close.hidden = true;
      if (sys) sys.hidden = true;
      return;
    }
    name.textContent = state.doc.name || '原件';
    if (meta) meta.textContent = docKindLabel(state.doc.kind) + (state.doc.size ? ' · ' + state.doc.size : '');
    if (close) close.hidden = false;
    if (sys) {
      sys.hidden = !state.doc.openHref;
      if (state.doc.openHref) sys.href = state.doc.openHref;
      sys.textContent = state.doc.rel ? '用系统打开' : '新标签打开';
    }
  }
  function clearDocSurface() {
    if (state.doc && state.doc.url && state.doc.url.indexOf('blob:') === 0) {
      try { URL.revokeObjectURL(state.doc.url); } catch (err) { /* noop */ }
    }
    state.doc = { url: null, name: '', kind: '', size: 0, rel: '', openHref: '' };
    var host = $('#docFrameHost'); if (host) host.innerHTML = '';
  }
  function clearDoc(keepMode) {
    clearDocSurface();
    var empty = $('#docEmpty'); if (empty) empty.hidden = false;
    updateDocBar();
    if (!keepMode && state.reader.kind === 'demo') setReaderMode('text');
  }
  function showDocFallback(title, text, href) {
    var host = $('#docFrameHost');
    if (!host) return;
    host.innerHTML = '<div class="doc-fallback"><b>' + esc(title) + '</b><p>' + esc(text) + '</p>' +
      (href ? '<a class="btn btn-primary" href="' + esc(href) + '" target="_blank" rel="noopener">用系统打开</a>' : '') +
      '</div>';
    var empty = $('#docEmpty'); if (empty) empty.hidden = true;
  }
  function loadLocalDoc(spec) {
    clearDocSurface();
    var href = spec.rel ? fileURL(spec.rel) : (spec.href || '');
    state.doc = {
      url: href, name: spec.name || '原件', kind: spec.kind || 'pdf',
      size: spec.size || '', rel: spec.rel || '', openHref: href
    };
    var host = $('#docFrameHost');
    if (!host) return;
    host.innerHTML = '';
    if (!href) { showDocFallback('未找到文件', '这本书的文件不在预期位置，请用系统打开或重新选择文件。', ''); updateDocBar(); return; }
    if (spec.kind === 'doc') {
      showDocFallback('DOC 文档', '这个格式无法在应用内直接排版，用系统程序打开即可阅读。', href);
    } else if (spec.kind === 'image') {
      var img = document.createElement('img');
      img.className = 'doc-img';
      img.src = href;
      img.alt = spec.name || '书页图';
      host.appendChild(img);
      var emptyImg = $('#docEmpty'); if (emptyImg) emptyImg.hidden = true;
    } else {
      var frame = document.createElement('iframe');
      frame.className = 'doc-frame';
      frame.title = spec.name || '原件';
      frame.setAttribute('aria-label', (spec.name || '原件') + ' 内嵌阅读');
      if (spec.kind === 'note') { frame.style.background = '#FAF8F2'; frame.style.colorScheme = 'light'; }
      frame.src = spec.kind === 'pdf' ? (href + '#toolbar=0&navpanes=0&view=FitH') : href;
      frame.addEventListener('error', function () {
        showDocFallback('无法内嵌显示', '浏览器没有内嵌显示这个文件，可用系统打开同一文件。', href);
      });
      host.appendChild(frame);
      var note = document.createElement('div');
      note.className = 'doc-frame-note';
      note.innerHTML = '<span>文件只在本机读取，不会上传。</span><a class="doc-open-link" href="' + esc(href) + '" target="_blank" rel="noopener">用系统打开</a>';
      host.appendChild(note);
      var empty = $('#docEmpty'); if (empty) empty.hidden = true;
    }
    updateDocBar();
  }
  function loadReaderDocument() {
    var item = currentReaderItem();
    if (!item || !item.rel) return;
    loadLocalDoc({ rel: item.rel, name: item.name, kind: item.docKind, size: item.size });
  }
  function openPdfFile(file) {
    if (!file) return;
    var isPdf = /pdf/i.test(file.type) || /\.pdf$/i.test(file.name);
    var isImg = /^image\//.test(file.type);
    if (!isPdf && !isImg) { toast('请选择 PDF 或 PNG / JPG / WebP 书页图'); return; }
    clearDocSurface();
    var url = URL.createObjectURL(file);
    state.doc = { url: url, name: file.name, kind: isPdf ? 'pdf' : 'image', size: (file.size ? (file.size / 1048576).toFixed(1) + ' MB' : ''), rel: '', openHref: url };
    var host = $('#docFrameHost');
    if (!host) return;
    host.innerHTML = '';
    if (isPdf) {
      var frame = document.createElement('iframe');
      frame.className = 'doc-frame';
      frame.title = file.name;
      frame.setAttribute('aria-label', 'PDF 预览：' + file.name);
      frame.src = url + '#toolbar=0&navpanes=0&view=FitH';
      host.appendChild(frame);
      var note = document.createElement('div');
      note.className = 'doc-frame-note';
      note.innerHTML = '<span>本机文件 · 未上传。</span><a class="doc-open-link" href="' + esc(url) + '" target="_blank" rel="noopener">新标签打开</a>';
      host.appendChild(note);
    } else {
      var img = document.createElement('img');
      img.className = 'doc-img';
      img.src = url;
      img.alt = '书页预览：' + file.name;
      host.appendChild(img);
    }
    var empty = $('#docEmpty'); if (empty) empty.hidden = true;
    updateDocBar();
    setReaderMode('pdf');
    toast(isPdf ? 'PDF 已内嵌打开 · 仅本机' : '书页图已打开 · 仅本机');
  }

  function setReaderMode(mode) {
    /* v5：无 文本/PDF 双模式；本地 PDF 走 doc-surface，正文走重排阅读器 */
    state.readerMode = mode === 'pdf' ? 'pdf' : 'text';
    var surface = $('#docSurface');
    if (surface) surface.hidden = state.readerMode !== 'pdf';
    updateDocBar();
  }

  function readerGoPara(dir) {
    /* v5：翻页（dir ±1） */
    turnPage(dir);
  }

  function openFontPop() {
    var pop = $('#fontPop'), btn = $('#fontBtn');
    if (!pop || !btn) return;
    pop.classList.add('is-on');
    btn.setAttribute('aria-expanded', 'true');
    state.fontPopOpen = true;
    var first = pop.querySelector('button');
    if (first && !still()) first.focus({ preventScroll: true });
  }
  function closeFontPop(silent) {
    var pop = $('#fontPop'), btn = $('#fontBtn');
    if (!pop || !pop.classList.contains('is-on')) return;
    pop.classList.remove('is-on');
    if (btn) {
      btn.setAttribute('aria-expanded', 'false');
      if (!silent) btn.focus({ preventScroll: true });
    }
    state.fontPopOpen = false;
  }
  function toggleFontPop() { if (state.fontPopOpen) closeFontPop(false); else openFontPop(); }

  /* ---------- 选中文字工具条 ---------- */
  function hideSelbar(silent) {
    var bar = $('#selbar');
    if (!bar || !bar.classList.contains('is-on')) return;
    bar.classList.remove('is-on');
    bar.setAttribute('aria-hidden', 'true');
    if (!silent) {
      try { window.getSelection().removeAllRanges(); } catch (err) { /* noop */ }
    }
  }
  function showSelbar() {
    var bar = $('#selbar'), body = $('#leafBody');
    if (!bar || !body) return;
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || !sel.rangeCount) { hideSelbar(true); return; }
    var text = String(sel.toString() || '').trim();
    if (!text) { hideSelbar(true); return; }
    var node = sel.anchorNode;
    var host = node && node.nodeType === 3 ? node.parentNode : node;
    if (!host || !body.contains(host)) { hideSelbar(true); return; }
    var rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect || (!rect.width && !rect.height)) { hideSelbar(true); return; }
    state.selText = text;
    bar.classList.add('is-on');
    bar.setAttribute('aria-hidden', 'false');
    var bw = bar.offsetWidth || 240, bh = bar.offsetHeight || 44;
    var left = clamp(rect.left + rect.width / 2 - bw / 2, 8, Math.max(8, window.innerWidth - bw - 8));
    var top = rect.top - bh - 10;
    if (top < 8) top = rect.bottom + 10;
    bar.style.left = Math.round(left) + 'px';
    bar.style.top = Math.round(top) + 'px';
  }
  function copyText(text) {
    var done = function () { toast('已复制 ' + String(text).length + ' 字'); };
    var fail = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy');
        ta.remove(); done();
      } catch (err) { toast('复制失败：浏览器未授权剪贴板'); }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fail);
    } else fail();
  }
  function selParaOfSelection() {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || !sel.rangeCount) return null;
    var node = sel.anchorNode;
    var host = node && node.nodeType === 3 ? node.parentNode : node;
    return host ? host.closest('.para') : null;
  }

  /* ---------- 命令面板（cmdk 交互模型） ---------- */
  function cmdkItems(query) {
    const q=query.toLowerCase();
    var items = [];
    function add(group, label, hint, icon, key, run) {
      items.push({ group: group, label: label, hint: hint || '', icon: icon || '', key: key || '', run: run });
    }
    add('导航', '首页', '历法转盘 · 今日宜忌 · 起卦入口 · 待回访', 'i-home', 'Alt 1', function () { navigate('home'); });
    add('导航', '学习空间', '书架 · 笔记 · 录音 · 讲解图 · 视频', 'i-study', 'Alt 2', function () { navigate('study'); });
    add('导航', '排盘', '程序摇卦 · 逐爻录入 · 直接选卦 · 十三星煞', 'i-cast', 'Alt 3', function () { navigate('cast'); });
    add('导航', '卦例', '12 分类 · 时间线与回访', 'i-case', 'Alt 4', function () { navigate('case'); });
    add('导航', '设置', '主题 · 背景 · 字体 · 同步', 'i-settings', 'Alt 5', function () { navigate('settings'); });
    add('动作', '摇卦起盘', '六次铜钱 · 本机随机 · 两段式落爻', 'i-cast', '', function () {
      navigate('cast');
      setTimeout(function () { var b = $('#tossBtn'); if (b && !b.disabled) b.focus({ preventScroll: false }); }, still() ? 0 : 380);
    });
    add('动作', '继续阅读', '最近在读 · 双页卷页阅读器', 'i-reader', '', function () {
      var t = heroReadingTarget();
      openReader(t.kind, t.id);
    });
    add('动作', '打开本地 PDF', '应用内嵌 · 仅本机', 'i-file', '', function () {
      navigate('study');
      setTimeout(function () { var pf = $('#pdfFile'); if (pf) pf.click(); }, still() ? 0 : 300);
    });
    add('动作', '打开目录', '阅读器目录抽屉', 'i-toc', '', function () {
      navigate('study');
      if (state.readerOpen) openToc();
      else { var t = heroReadingTarget(); openReader(t.kind, t.id); setTimeout(openToc, still() ? 0 : 260); }
    });
    add('动作', (state.railMin ? '展开' : '折叠') + '侧栏', '248 ↔ 72 · 折叠态点图标先展开', 'i-panel', 'Ctrl B', function () { toggleRail(); });
    if(window.innerWidth>900) add('动作', '单双页切换', state.spreadSingle ? '当前单页 → 切双页' : '当前双页 → 切单页', 'i-double', '', function () {
      if (!state.readerOpen) { var t2 = heroReadingTarget(); openReader(t2.kind, t2.id); }
      state.spreadSingle = !state.spreadSingle;
      $$('[data-spread-mode]').forEach(function (b) {
        b.setAttribute('aria-pressed', String((b.dataset.spreadMode === 'single') === state.spreadSingle));
      });
      if (R5.built) { R5.page = state.spreadSingle ? R5.page : Math.min(R5.page, Math.max(0, R5.pages.length - 2)); renderPages(); }
    });
    THEMES.forEach(function (theme) {
      add('外观', '主题：' + THEME_LABEL[theme], THEME_MOTTO[theme], '', '', function () { setTheme(theme); });
    });
    add('外观', state.bg.on ? '关闭背景层' : '开启背景层', state.bg.on ? '当前：开' : '当前：关', 'i-image', '', function () { setBgEnabled(!state.bg.on); });
    add('外观', state.reduced ? '恢复动效' : '减弱动效', '等同系统 prefers-reduced-motion', 'i-gauge', '', function () { setMotion(!state.reduced); });
    add('阅读字体', '仿宋', '默认正文 · 朱雀仿宋（未就绪用系统仿宋）', '', '', function () { setReaderFont('fang'); });
    add('阅读字体', '宋体', '标题与正文', '', '', function () { setReaderFont('song'); });
    add('阅读字体', '楷体', '题跋与批注', '', '', function () { setReaderFont('kai'); });
    add('阅读字体', '黑体', '屏幕阅读', '', '', function () { setReaderFont('hei'); });
    (q?BOOKS:BOOKS.slice(0,8)).forEach(function (b) {
      add('书库', '《' + b.title + '》', (b.size || '') + ' · ' + String(b.ext || 'pdf').toUpperCase() + ' · ' + (b.author || ''), 'i-reader', '', function () { openReader('book', b.id); });
    });
    NOTES.forEach(function (n) {
      add('笔记', n.name, n.meta, 'i-pen', '', function () { openReader('note', n.id); });
    });
    const results=q?items.filter(it=>[it.group,it.label,it.hint].join(' ').toLowerCase().includes(q)):items;
    const caseQuery=q==='卦例'?'':query;
    const matches=caseIndex.filtered(caseQuery.toLowerCase());
    // 未输入时展示近期记录。搜索时在全库匹配，再限制下拉框的条数。
    const limit=q?10:6;
    for(const c of matches.slice(0,limit)){
      results.push({group:'卦例',label:c.q,icon:'i-case',
        hint:shortDate(c.date)+' · '+c.hex+(c.change?' 之 '+c.change:''),
        run:()=>{showCaseResults(caseQuery);openCase(c.id)}});
    }
    if(q&&matches.length>limit)results.push({group:'卦例',label:'查看全部 '+matches.length+' 条匹配卦例',
      icon:'i-case',run:()=>{showCaseResults(caseQuery);navigate('case');$('#caseQuery')?.focus()}});
    return results.concat(q&&window.CStudy?CStudy.commandMatches(query):[]);
  }
  function showCaseResults(query){
    clearCaseFilters();
    state.caseQuery=query;
    $('#caseQuery').value=query;
  }
  const palette=createCommandPalette({getItems:cmdkItems,setShellInert,esc,toast,
    onClose:()=>{if(!state.caseQuery)caseIndex.releaseSearch()}
  });

  /* ---------- 键盘 ---------- */
  function onKeydown(e) {
    if(e.defaultPrevented||e.isComposing||e.keyCode===229||$('dialog[open]'))return;
    if(state.saveModalOpen||state.drawerOpen){
      if(e.key==='Tab')return state.saveModalOpen?trapSaveModalTab(e):trapDrawerTab(e);
      if(e.key!=='Escape')return;
    }
    const mod=e.ctrlKey||e.metaKey;
    if(mod&&e.key.toLowerCase()==='k'){
      e.preventDefault();
      if(!e.repeat)palette.toggle();
      return;
    }
    if(palette.isOpen())return palette.keydown(e);
    if(state.route==='case'&&CCases.handleKey(e))return;
    if(mod&&e.key.toLowerCase()==='f'&&!state.saveModalOpen&&!state.drawerOpen){
      const input=state.route==='case'?$('#caseQuery'):state.route==='study'?$('#bookQuery'):null;
      if(input?.getClientRects().length){
        e.preventDefault();input.focus();input.select();return;
      }
    }
    if (mod && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); toggleRail(); return; }
    if (e.altKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); navigate(ROUTES[Number(e.key) - 1]); return; }
    if (e.key === 'Escape') {
      if (state.fontPopOpen) { closeFontPop(false); e.preventDefault(); return; }
      if (state.saveModalOpen) { closeSaveModal(false); e.preventDefault(); return; }
      var drawer = $('#tocDrawer');
      if (drawer && drawer.classList.contains('is-on')) { closeToc(); e.preventDefault(); return; }
      if (state.readerOpen) { returnFromReader(); e.preventDefault(); return; }
      if (state.lessonOpen) { closeLesson(); e.preventDefault(); return; }
      if (state.route === 'case' && state.caseOpenId) { backToCaseList(); e.preventDefault(); return; }
      return;
    }
    var typing = e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable]');
    if (!typing && e.key === '/' && (state.route === 'study' || state.route === 'home')) { e.preventDefault(); palette.open(); return; }
    if (state.readerOpen && !typing && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      turnPage(e.key === 'ArrowRight' ? 1 : -1);
      return;
    }
  }

  /* ---------- 主题快切 ---------- */
  function cycleTheme() {
    var i = THEMES.indexOf(state.theme);
    setTheme(THEMES[(i + 1) % THEMES.length]);
  }

  /* ---------- 审计自检（?audit=1） ---------- */
  function parseColor(str) {
    if (!str) return null;
    str = String(str).trim();
    var h = /^#([0-9a-f]{3,8})$/i.exec(str);
    if (h) {
      var hex = h[1];
      if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      return { r: parseInt(hex.slice(0, 2), 16), g: parseInt(hex.slice(2, 4), 16), b: parseInt(hex.slice(4, 6), 16), a: 1 };
    }
    var m = /^rgba?\(([^)]+)\)$/i.exec(str);
    if (m) {
      var p = m[1].split(',').map(function (s) { return parseFloat(s); });
      return { r: p[0] || 0, g: p[1] || 0, b: p[2] || 0, a: p.length > 3 ? p[3] : 1 };
    }
    return null;
  }
  function over(fg, bg) {
    if (!fg) return bg;
    if (fg.a == null || fg.a >= 1) return fg;
    return {
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a),
      a: 1
    };
  }
  function lum(c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  }
  function contrast(a, b) {
    var l1 = lum(a), l2 = lum(b);
    if (l1 < l2) { var t = l1; l1 = l2; l2 = t; }
    return (l1 + 0.05) / (l2 + 0.05);
  }
  function styleVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }
  function runAudit() {
    var out = [];
    var failures = [];
    var themes = THEMES;
    var auditSavedReduced = state.reduced;
    var auditSavedStill = document.documentElement.classList.contains('still');
    document.documentElement.classList.remove('still');
    state.reduced = false;
    state.reader = { kind: 'demo', id: 'demo' };
    state.readerOpen = true;
    state.spreadSingle = false;
    R5.item = currentReaderItem();
    buildR5Pages();
    setRoute('study', { noScroll: true });
    renderPages();
    renderReaderToc();
    clearDoc(true);
    var savedTheme = state.theme;
    themes.forEach(function (theme) {
      applyTheme(theme, { silent: true });
      var bg = parseColor(styleVar('--bg')) || { r: 244, g: 247, b: 246, a: 1 };
      var surface = over(parseColor(styleVar('--surface')), bg) || bg;
      [
        ['正文 ink/bg', styleVar('--ink'), bg],
        ['次文 ink-2/bg', styleVar('--ink-2'), bg],
        ['正文 ink/surface', styleVar('--ink'), surface],
        ['次文 ink-2/surface', styleVar('--ink-2'), surface]
      ].forEach(function (p) {
        var r = contrast(over(parseColor(p[1]), bg), p[2]);
        out.push(theme + ' · ' + p[0] + ' = ' + r.toFixed(2) + ':1');
        if (r < 4.5) failures.push(theme + ' 对比度不足：' + p[0] + ' ' + r.toFixed(2) + ':1');
      });
    });
    applyTheme(savedTheme, { silent: true });
    ROUTES.forEach(function (route) {
      setRoute(route, { noScroll: true, instant: true });
      var docW = document.documentElement.clientWidth;
      var overX = [];
      $$('body *').forEach(function (el) {
        if (el.closest('.bg') || el.closest('.sr-only') || el.closest('.cmdk') || el.closest('.drawer') ||
            el.closest('.veil') || el.closest('.selftest') || el.closest('.selbar') || el.closest('.v090-ambient')) return;
        var s = getComputedStyle(el);
        if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') return;
        var r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > docW + 1.5 || r.left < -1.5)) {
          overX.push(el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '') + ':' + Math.round(r.right));
        }
      });
      if (overX.length) failures.push(route + ' 横向溢出：' + overX.slice(0, 6).join(', '));
      else out.push('route ' + route + ' 无横向溢出');
    });
    var ready = document.documentElement.dataset.ready === '1';
    if (!ready) failures.push('页面未完成初始化（data-ready）');
    var jsErr = document.documentElement.dataset.jsError;
    if (jsErr) failures.push('脚本错误：' + jsErr);
    var consoleErr = document.documentElement.getAttribute('data-console-error');
    if (consoleErr) failures.push('控制台错误：' + consoleErr);
    if (auditSavedStill || auditSavedReduced) {
      document.documentElement.classList.add('still');
      state.reduced = !!auditSavedReduced;
    }
    if (typeof closeReader === 'function') closeReader();
    setRoute('home', { noScroll: true });
    var report = (failures.length ? 'AUDIT FAIL' : 'AUDIT PASS') + ' · ' + out.length + ' 项检查 / ' + failures.length + ' 项问题\n' +
      failures.map(function (f) { return 'FAIL · ' + f; }).join('\n') + '\n' + out.join('\n');
    document.documentElement.setAttribute('data-audit', failures.length ? 'fail' : 'pass');
    document.documentElement.setAttribute('data-audit-failures', String(failures.length));
    var box = $('#selftest');
    if (box) box.textContent = report;
    return report;
  }

  function renderQr() {
    var host = $('#qrHost');
    if (!host) return;
    var n = 25, u = 4, q = 2;
    var size = (n + q * 2) * u;
    var seed = 20261123;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    function isFinder(x, y) { return (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7); }
    function finderDark(x, y) {
      var ox = x >= n - 7 ? n - 7 : 0;
      var oy = y >= n - 7 ? n - 7 : 0;
      var lx = x - ox, ly = y - oy;
      return lx === 0 || lx === 6 || ly === 0 || ly === 6 || (lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4);
    }
    var rects = '';
    for (var y = 0; y < n; y++) {
      for (var x = 0; x < n; x++) {
        var dark;
        if (isFinder(x, y)) dark = finderDark(x, y);
        else if (x === 6 || y === 6) dark = (x + y) % 2 === 0;
        else dark = rnd() > 0.53;
        if (dark) {
          rects += '<rect x="' + ((x + q) * u) + '" y="' + ((y + q) * u) + '" width="' + u + '" height="' + u + '"/>';
        }
      }
    }
    host.innerHTML = '<svg viewBox="0 0 ' + size + ' ' + size + '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="' + size + '" height="' + size + '" fill="#FAF8F2"/>' +
      '<g fill="#1F1E1B">' + rects + '</g></svg>';
  }
  /* ================= 排盘（真实引擎） ================= */
  var SIX_GODS_ORDER = ['青龙', '朱雀', '勾陈', '螣蛇', '白虎', '玄武'];
  var STEM_GOD_START = { '甲': 0, '乙': 0, '丙': 1, '丁': 1, '戊': 2, '己': 3, '庚': 4, '辛': 4, '壬': 5, '癸': 5 };
  var MANUAL_OPTIONS = [
    ['old_yin', '老阴', '6 · 动'],
    ['young_yin', '少阴', '8'],
    ['young_yang', '少阳', '7'],
    ['old_yang', '老阳', '9 · 动']
  ];

  function beastsFor(dayStem) {
    var st = STEM_GOD_START[dayStem] || 0;
    var out = [];
    for (var i = 0; i < 6; i++) out.push(SIX_GODS_ORDER[(st + i) % 6]);
    return out;
  }
  function valueOfYao(yao) {
    var hit = 7;
    Object.keys(VALUE_YAO).forEach(function (k) { if (VALUE_YAO[k] === yao) hit = Number(k); });
    return hit;
  }
  function yaoObj(value) {
    var yao = VALUE_YAO[value] || 'young_yang';
    return {
      value: value, yao: yao, faces: (YAO_FACES[value] || YAO_FACES[7]).slice(),
      yang: yao === 'young_yang' || yao === 'old_yang',
      moving: yao === 'old_yang' || yao === 'old_yin',
      label: LINE_TEXT[yao], text: LINE_HINT[yao]
    };
  }
  function randomToss() {
    var rnd = new Uint8Array(3);
    var c = window.crypto || window.msCrypto;
    if (c && c.getRandomValues) c.getRandomValues(rnd);
    else for (var i = 0; i < 3; i++) rnd[i] = Math.floor(Math.random() * 256);
    var backs = 0;
    for (var i = 0; i < 3; i++) if (rnd[i] % 2 === 1) backs++;
    return yaoObj(6 + backs);
  }

  function setCoinFace(el, face, instant) {
    if (!el) return;
    var wrap = el.closest('.coin-wrap');
    var prev = Number(el.dataset.turns || 0);
    var turns = prev + 2;
    var isBack = face === 'back';
    var deg = turns * 180 + (isBack ? 180 : 0);
    if (instant) el.style.transition = 'none';
    el.style.transform = 'rotateY(' + deg + 'deg)';
    if (instant) { void el.offsetWidth; el.style.transition = ''; }
    el.dataset.turns = String(turns);
    el.dataset.face = isBack ? 'back' : 'front';
    el.classList.remove('is-blank');
    el.setAttribute('aria-label', isBack ? '铜钱背面' : '铜钱字面');
    if (wrap) {
      var label = wrap.querySelector('.coin-label');
      if (label) label.textContent = isBack ? '背' : '字';
    }
  }
  function blankCoins() {
    $$('#coins .coin').forEach(function (el) {
      el.style.transition = 'none';
      el.dataset.turns = '0';
      el.style.transform = 'rotateY(0deg)';
      void el.offsetWidth;
      el.style.transition = '';
      el.classList.add('is-blank');
      el.dataset.face = 'front';
      var wrap = el.closest('.coin-wrap');
      if (wrap) {
        wrap.classList.remove('is-tossing');
        wrap.style.animationDelay = '';
        var label = wrap.querySelector('.coin-label');
        if (label) label.textContent = '待掷';
      }
    });
  }

  function toLocalInput(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + 'T' + hhmm(d);
  }
  function castDate() {
    var d = state.cast.when;
    return d instanceof Date && !isNaN(d.getTime()) ? d : new Date();
  }
  function bookSourceLabel(spec){
    const source=[spec.month?spec.month+'月':'',spec.day?spec.day+'日':''].filter(Boolean).join(' ');
    return (source||'未提供月日')+'，未载明的干支按排盘时间补算';
  }
  function castContext() {
    var date = castDate();
    var auto = computeAstro(date, state.astroOptions);
    var month = auto.monthJian, day = auto.dayPlain, xk = auto.xunkong;
    var monthManual = false, dayManual = false;
    if (state.cast.manualDate) {
      var mm = String(state.cast.manualMonth || '').trim();
      var dd = String(state.cast.manualDay || '').trim();
      if (validGanzhi(mm)) { month = mm; monthManual = true; }
      if (validGanzhi(dd)) { day = dd; xk = xunkongOfDay(dd); dayManual = true; }
    }
    var hourPillar = auto.hour, hourZhi = String(auto.hour || '').charAt(1);
    if (dayManual && hourZhi) {
      var hg = expectedHourGanzhi(day, hourZhi);
      if (hg) hourPillar = hg + '时';
    }
    var effectiveAstro = {
      year: auto.year,
      month: monthManual ? (month + '月') : auto.month,
      day: dayManual ? (day + '日') : auto.day,
      hour: hourPillar,
      monthJian: month,
      xunkong: xk,
      dayPlain: day,
      solarDate: auto.solarDate || '',
      lunarDate: auto.lunarDate || '',
      trueSolar: auto.trueSolar || null,
      ziMode: auto.ziMode || '23'
    };
    return {
      date: date, astro: auto, effectiveAstro: effectiveAstro, hourPillar: hourPillar,
      month: month, monthZhi: month.charAt(1),
      day: day, dayStem: day.charAt(0), xunkong: xk,
      manual: monthManual || dayManual, monthManual: monthManual, dayManual: dayManual
    };
  }
  function astroPillars(ctx) {
    var e = ctx.effectiveAstro || ctx.astro || {};
    return [e.year, e.month, e.day, e.hour].filter(function (x) { return x && x !== '—'; }).join(' ');
  }

  /* 手动月建/日辰校验：非法六十甲子或年干不符五虎遁都硬拦 */
  function validateManual() {
    var res = { ok: true, month: '', day: '' };
    var mi = $('#castMonth'), di = $('#castDay');
    function mark(el, bad, msg) {
      if (!el) return;
      if (bad) { el.classList.add('is-invalid'); el.setAttribute('aria-invalid', 'true'); if (msg && !el.title) el.title = msg; }
      else { el.classList.remove('is-invalid'); el.removeAttribute('aria-invalid'); el.removeAttribute('title'); }
    }
    if (!state.cast.manualDate) { mark(mi, false); mark(di, false); setManualHint(''); return res; }
    var mm = String(state.cast.manualMonth || '').trim();
    var dd = String(state.cast.manualDay || '').trim();
    if (mm && !validGanzhi(mm)) res.month = '月建「' + mm + '」不是合法六十甲子';
    else if (mm) {
      var exp = expectedMonthGanzhi((computeAstro(castDate()) || {}).year, mm);
      if (exp && exp !== mm && state.cast.bookInput?.month !== mm) res.month = '年干与月建不符五虎遁：应为 ' + exp;
    }
    if (dd && !validGanzhi(dd)) res.day = '日辰「' + dd + '」不是合法六十甲子';
    res.ok = !res.month && !res.day;
    mark(mi, !!res.month, res.month);
    mark(di, !!res.day, res.day);
    setManualHint(res.ok ? '' : [res.month, res.day].filter(Boolean).join('；'));
    return res;
  }

  function setManualHint(msg) {
    var box = $('#castManualBox');
    if (!box) return;
    var el = $('#castManualHint');
    if (!el) {
      el = document.createElement('p');
      el.id = 'castManualHint';
      el.className = 'cast-manual-hint';
      el.setAttribute('role', 'alert');
      el.style.cssText = 'margin:8px 0 0;font:12px/1.7 var(--font-song,serif);color:var(--accent-strong,#8B2F24);letter-spacing:.02em';
      box.appendChild(el);
    }
    el.textContent = msg || '';
    el.hidden = !msg;
    box.classList.toggle('is-invalid', !!msg);
  }

  function updateCastTimeUI(opts) {
    opts = opts || {};
    var ctx = castContext();
    state.cast.ctx = ctx;
    var astroEl = $('#castAstro');
    if (astroEl) astroEl.textContent = '四柱 ' + astroPillars(ctx) + ' · 月建 ' + ctx.month + (ctx.monthManual ? '（手动）' : '') + ' · 日辰 ' + ctx.day + (ctx.dayManual ? '（手动）' : '') + ' · 旬空 ' + ctx.xunkong + (ctx.astro && ctx.astro.trueSolar ? ' · 真太阳时校正 ' + ctx.astro.trueSolar.offset + ' 分' : '') + (ctx.astro && ctx.astro.ziMode === '00' ? ' · 00:00 换日' : '');
    validateManual();
    var dl = $('#castDayline');
    if (dl) dl.textContent = (ctx.astro.solarDate || '—') + ' · 农历 ' + (ctx.astro.lunarDate || '—');
    var when = $('#castWhen');
    if (when && opts.setValue) when.value = toLocalInput(ctx.date);
    var foot = $('#castFoot');
    var ziLabel = (ctx.astro && ctx.astro.ziMode === '00') ? '00:00' : '23:00';
    if (foot) foot.textContent = '起卦时间 ' + nowDateTime(ctx.date) + ' · ' + (ctx.manual ? '手动月建 / 日辰' : (ziLabel + ' 子时换日自动校准'));
    if(foot&&state.cast.bookInput)foot.textContent+=' · 原书'+bookSourceLabel(state.cast.bookInput);
    var mEl = $('#plateMonth'), dEl = $('#plateDay'), xEl = $('#plateXun');
    if (mEl) mEl.textContent = ctx.month;
    if (dEl) dEl.textContent = ctx.day;
    if (xEl) xEl.textContent = ctx.xunkong;
    var box = $('#castManualBox');
    if (box) box.hidden = !state.cast.manualDate;
    var toggle = $('#castManualToggle');
    if (toggle) toggle.setAttribute('aria-pressed', String(state.cast.manualDate));
    var mi = $('#castMonth'), di = $('#castDay');
    if (mi && document.activeElement !== mi) mi.value = state.cast.manualDate ? (state.cast.manualMonth || ctx.month) : ctx.month;
    if (di && document.activeElement !== di) di.value = state.cast.manualDate ? (state.cast.manualDay || ctx.day) : ctx.day;
    var note = $('#plateNote');
    if (note) {
      var pil = astroPillars(ctx);
      note.textContent = (state.cast.built ? (castSourceLabel(state.cast.built) + ' · ') : '尚未起卦 · ') + (pil ? pil + ' · ' : '') + '只呈现要素，不作吉凶结论。';
    }
  }

  function castSourceLabel(built) {
    if (built && built.source === 'demo') return '演示盘';
    if (state.cast.method && state.cast.method.label) return state.cast.method.label;
    var mode = (built && built.source) || state.cast.mode;
    if (mode === 'manual') return '逐爻录入';
    if (mode === 'pick') return '直接选卦';
    return '程序起卦';
  }

  function buildFullChart(lines, opts) {
    opts = opts || {};
    if (!ENGINE) throw new Error('排盘引擎未加载');
    var ctx = opts.ctx || castContext();
    var info = ENGINE.getHexagramInfo(lines);
    var chart = ENGINE.getNaJiaData({ lines: lines }, ctx.date, ctx.dayStem);
    var move = movingOfLines(lines);
    var bianLines = ENGINE.getTransformedHexagram({ lines: lines }).lines;
    var bianChart = move.length ? ENGINE.getNaJiaData({ lines: bianLines }, ctx.date, ctx.dayStem, info.palaceElement) : null;
    /* 计算本卦所属卦宫首卦（八纯卦）的完整 6 爻伏卦 */
    var PURE_MAP = {
      qian: '111111', dui: '110110', li: '101101', zhen: '100100',
      xun: '011011', kan: '010010', gen: '001001', kun: '000000',
      '乾': '111111', '兑': '110110', '离': '101101', '震': '100100',
      '巽': '011011', '坎': '010010', '艮': '001001', '坤': '000000'
    };
    var pureChart = null;
    var fuHexName = '';
    var pBits = '';
    try {
      pBits = PURE_MAP[info.palaceName] || PURE_MAP[PALACE_CN[info.palaceName]] || '';
      var palaceCnKey = PALACE_CN[info.palaceName] || info.palaceName;
      if (PALACES[palaceCnKey]) fuHexName = PALACES[palaceCnKey][0] || '';
      if (pBits) pureChart = ENGINE.getNaJiaData({ lines: hexLines(pBits) }, ctx.date, ctx.dayStem, info.palaceElement);
    } catch (e) { pureChart = null; }
    var rows = {}, caseRows = [];
    for (var i = 0; i < 6; i++) {
      var pos = i + 1;
      var raw = chart[i];
      var yang = lines[i] === 'young_yang' || lines[i] === 'old_yang';
      var moving = isMovingYao(lines[i]);
      var fu = raw.fuShen ? (raw.fuShen.liuQin + ' ' + raw.fuShen.stem + raw.fuShen.branch + raw.fuShen.fiveElement) : '';
      var pc = pureChart && pureChart[i] ? pureChart[i] : null;
      var fullFu = pc ? (pc.liuQin + ' ' + pc.stem + pc.branch + pc.fiveElement) : fu;
      var fuYin = pBits ? (pBits.charAt(i) === '0') : false;
      var change = (moving && bianChart) ? (bianChart[i].liuQin + ' ' + bianChart[i].stem + bianChart[i].branch + bianChart[i].fiveElement) : '';
      var row = {
        pos: pos, beast: String(raw.sixGod || '').replace('腾蛇', '螣蛇'), yin: !yang, moving: moving,
        shi: raw.shiYing || '', fu: fu, fullFu: fullFu,
        fuYin: fuYin, fuKin: pc ? pc.liuQin : (raw.fuShen ? raw.fuShen.liuQin : ''),
        fuGz: pc ? (pc.stem + pc.branch) : (raw.fuShen ? (raw.fuShen.stem + raw.fuShen.branch) : ''),
        fuEl: pc ? pc.fiveElement : (raw.fuShen ? raw.fuShen.fiveElement : ''),
        change: change,
        kong: String(ctx.xunkong).indexOf(raw.branch) >= 0,
        displayKin: raw.liuQin + ' ' + raw.stem + raw.branch + raw.fiveElement,
        kin: raw.liuQin, stem: raw.stem, branch: raw.branch, el: raw.fiveElement
      };
      rows[pos] = row;
      caseRows.push(row);
    }
    var bianCaseRows = null;
    if (bianChart && move.length) {
      var bianShiIdx = -1;
      try { bianShiIdx = ENGINE.getHexagramInfo(bianLines).shiIndex; } catch (err) { /* noop */ }
      bianCaseRows = [];
      for (var j = 0; j < 6; j++) {
        var braw = bianChart[j];
        var byang = bianLines[j] === 'young_yang';
        bianCaseRows.push({
          pos: j + 1, beast: String(braw.sixGod || '').replace('腾蛇', '螣蛇'), yin: !byang, moving: false,
          shi: j === bianShiIdx ? '世' : (j === ((bianShiIdx + 3) % 6) ? '应' : ''), fu: '', change: '',
          kong: String(ctx.xunkong).indexOf(braw.branch) >= 0,
          displayKin: braw.liuQin + ' ' + braw.stem + braw.branch + braw.fiveElement,
          kin: braw.liuQin, stem: braw.stem, branch: braw.branch, el: braw.fiveElement
        });
      }
    }
    var binary = bitsOfLines(lines).split('').map(Number);
    var changed = move.length ? bitsOfLines(bianLines).split('').map(Number) : null;
    var palaceCn = PALACE_CN[info.palaceName] || '—';
    var palace = palaceCn + '宫 · ' + shiLabel(info);
    return {
      full: true, source: opts.source || 'program',
      hexName: BITS_TO_NAME[bitsOfLines(lines)] || '—',
      fuHexName: fuHexName,
      changeName: move.length ? (BITS_TO_NAME[bitsOfLines(bianLines)] || '—') : '',
      move: move,
      moveText: move.length ? (move.map(function (n) { return CN[n] + '爻'; }).join('、') + '动') : '无动爻',
      palace: palace, palaceName: info.palaceName, palaceElement: info.palaceElement,
      shi: info.shiIndex + 1, ying: ((info.shiIndex + 3) % 6) + 1,
      shiText: '世' + CN[info.shiIndex + 1] + '应' + CN[((info.shiIndex + 3) % 6) + 1],
      primary: binary, changed: changed,
      lines: lines.slice(), changedLines: move.length ? bianLines.slice() : [],
      rows: rows, caseRows: caseRows, bianRows: bianCaseRows,
      stars: starCalc(ctx, caseRows, bianCaseRows),
      astro: ctx.effectiveAstro || ctx.astro, when: ctx.date,
      learn: learnOf(ctx, rows, bianCaseRows),
      ctx: { month: ctx.month, day: ctx.day, dayStem: ctx.dayStem, monthZhi: ctx.month.charAt(1), dayZhi: ctx.day.charAt(1), xunkong: ctx.xunkong, manual: ctx.manual, monthManual: ctx.monthManual, dayManual: ctx.dayManual, hourPillar: ctx.hourPillar, effectiveAstro: ctx.effectiveAstro }
    };
  }

  /* ===== v5 十三星煞（表已核对，照抄勿改） ===== */
  var STAR_GUIREN = { '甲': ['丑', '未'], '戊': ['丑', '未'], '庚': ['午', '寅'], '乙': ['子', '申'], '己': ['子', '申'], '丙': ['亥', '酉'], '丁': ['亥', '酉'], '壬': ['卯', '巳'], '癸': ['卯', '巳'], '辛': ['午', '寅'] };
  var STAR_LU = { '甲': '寅', '乙': '卯', '丙': '巳', '丁': '午', '戊': '巳', '己': '午', '庚': '申', '辛': '酉', '壬': '亥', '癸': '子' };
  var STAR_YANGREN = { '甲': '卯', '乙': '寅', '丙': '午', '丁': '巳', '戊': '午', '己': '巳', '庚': '酉', '辛': '申', '壬': '子', '癸': '亥' };
  var STAR_WENCHANG = { '甲': '巳', '乙': '午', '丙': '申', '丁': '酉', '戊': '申', '己': '酉', '庚': '亥', '辛': '子', '壬': '寅', '癸': '卯' };
  var STAR_SANHE = {
    '申子辰': { '驿马': '寅', '桃花': '酉', '将星': '子', '华盖': '辰', '谋星': '戌', '劫煞': '巳', '灾煞': '午' },
    '寅午戌': { '驿马': '申', '桃花': '卯', '将星': '午', '华盖': '戌', '谋星': '辰', '劫煞': '亥', '灾煞': '子' },
    '巳酉丑': { '驿马': '亥', '桃花': '午', '将星': '酉', '华盖': '丑', '谋星': '未', '劫煞': '寅', '灾煞': '卯' },
    '亥卯未': { '驿马': '巳', '桃花': '子', '将星': '卯', '华盖': '未', '谋星': '丑', '劫煞': '申', '灾煞': '酉' }
  };
  var STAR_TIANXI = { '寅': '戌', '卯': '戌', '辰': '戌', '巳': '丑', '午': '丑', '未': '丑', '申': '辰', '酉': '辰', '戌': '辰', '亥': '未', '子': '未', '丑': '未' };
  /* 天医（师承口径，六爻笔记基础）：以月支为标尺，占卦之月的推上一位就是天医（子→亥，卯月→寅，戌月→酉） */
  function tianyiOf(monthZhi) {
    var ZHI = '子丑寅卯辰巳午未申酉戌亥';
    var i = ZHI.indexOf(monthZhi);
    if (i < 0) return [];
    return [ZHI[(i + 11) % 12]];
  }
  function sanheGroupOf(dayZhi) {
    if ('申子辰'.indexOf(dayZhi) >= 0) return '申子辰';
    if ('寅午戌'.indexOf(dayZhi) >= 0) return '寅午戌';
    if ('巳酉丑'.indexOf(dayZhi) >= 0) return '巳酉丑';
    if ('亥卯未'.indexOf(dayZhi) >= 0) return '亥卯未';
    return '申子辰';
  }
  function starHits(branches, rows) {
    /* 星煞落爻 = 该爻纳甲地支等于星煞地支（贵人双支都算） */
    var set = {};
    branches.forEach(function (b) { set[b] = true; });
    return (rows || []).filter(function (r) { return r && set[r.branch]; }).map(function (r) { return r.pos; });
  }
  function starCalc(ctx, rows, bianRows) {
    var dayStem = (ctx.dayStem || ctx.day || '甲').charAt(0);
    var dayZhi = (ctx.dayZhi || ctx.day || '子').charAt(1) || (ctx.dayZhi || '子');
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(dayZhi)) dayZhi = '子';
    var monthZhi = ctx.monthZhi || (ctx.month || '子').charAt(1) || '子';
    if (!/^[子丑寅卯辰巳午未申酉戌亥]$/.test(monthZhi)) monthZhi = '子';
    var grp = sanheGroupOf(dayZhi);
    var sanhe = STAR_SANHE[grp] || {};
    var defs = [
      { name: '贵人', branches: (STAR_GUIREN[dayStem] || []).slice() },
      { name: '禄神', branches: [STAR_LU[dayStem] || ''] },
      { name: '羊刃', branches: [STAR_YANGREN[dayStem] || ''] },
      { name: '文昌', branches: [STAR_WENCHANG[dayStem] || ''] },
      { name: '驿马', branches: [sanhe['驿马'] || ''] },
      { name: '桃花', branches: [sanhe['桃花'] || ''] },
      { name: '将星', branches: [sanhe['将星'] || ''] },
      { name: '华盖', branches: [sanhe['华盖'] || ''] },
      { name: '谋星', branches: [sanhe['谋星'] || ''] },
      { name: '劫煞', branches: [sanhe['劫煞'] || ''] },
      { name: '灾煞', branches: [sanhe['灾煞'] || ''] },
      { name: '天医', branches: tianyiOf(monthZhi) },
      { name: '天喜', branches: [STAR_TIANXI[monthZhi] || ''] }
    ];
    return defs.map(function (d) {
      var branches = d.branches.filter(function (b) { return !!b; });
      var item = { name: d.name, branches: branches, hits: starHits(branches, rows) };
      if (Array.isArray(bianRows) && bianRows.length) item.bianHits = starHits(branches, bianRows);
      return item;
    });
  }
  /* ===== 学习模式：客观标注（不判吉凶） ===== */
  var LEARN_LIUHE = [['子','丑'],['寅','亥'],['卯','戌'],['辰','酉'],['巳','申'],['午','未']];
  var LEARN_LIUCHONG = [['子','午'],['丑','未'],['寅','申'],['卯','酉'],['辰','戌'],['巳','亥']];
  var LEARN_BRANCH_EL = { '子':'水','丑':'土','寅':'木','卯':'木','辰':'土','巳':'火','午':'火','未':'土','申':'金','酉':'金','戌':'土','亥':'水' };
  var LEARN_SHENG = { '木':'火','火':'土','土':'金','金':'水','水':'木' };
  var LEARN_KE = { '木':'土','土':'水','水':'火','火':'金','金':'木' };
  var LEARN_JIN = { '亥':'子','寅':'卯','巳':'午','申':'酉','丑':'辰','辰':'未','未':'戌','戌':'丑' };
  var LEARN_NAYIN_RAW = '甲子乙丑海中金,丙寅丁卯炉中火,戊辰己巳大林木,庚午辛未路旁土,壬申癸酉剑锋金,甲戌乙亥山头火,丙子丁丑涧下水,戊寅己卯城头土,庚辰辛巳白蜡金,壬午癸未杨柳木,甲申乙酉泉中水,丙戌丁亥屋上土,戊子己丑霹雳火,庚寅辛卯松柏木,壬辰癸巳长流水,甲午乙未沙中金,丙申丁酉山下火,戊戌己亥平地木,庚子辛丑壁上土,壬寅癸卯金箔金,甲辰乙巳覆灯火,丙午丁未天河水,戊申己酉大驿土,庚戌辛亥钗钏金,壬子癸丑桑柘木,甲寅乙卯大溪水,丙辰丁巳沙中土,戊午己未天上火,庚申辛酉石榴木,壬戌癸亥大海水';
  var LEARN_NAYIN = (function () {
    var out = {}, S = '甲乙丙丁戊己庚辛壬癸', B = '子丑寅卯辰巳午未申酉戌亥', i = 0;
    LEARN_NAYIN_RAW.split(',').forEach(function (item) {
      var a = S.charAt(i % 10) + B.charAt(i % 12);
      var b = S.charAt((i + 1) % 10) + B.charAt((i + 1) % 12);
      var el = item.slice(4);
      out[a] = el; out[b] = el; i += 2;
    });
    return out;
  })();
  var LEARN_CHANGSHENG = { '甲':'亥','乙':'午','丙':'寅','丁':'酉','戊':'寅','己':'酉','庚':'巳','辛':'子','壬':'申','癸':'卯' };
  var LEARN_STAGES = ['长生','沐浴','冠带','临官','帝旺','衰','病','死','墓','绝','胎','养'];
  function learnPair(a, b, pairs) {
    return pairs.some(function (p) { return (p[0] === a && p[1] === b) || (p[1] === a && p[0] === b); });
  }
  function learnStage(dayStem, branch) {
    var start = LEARN_CHANGSHENG[dayStem]; if (!start) return '';
    var si = '子丑寅卯辰巳午未申酉戌亥'.indexOf(start), bi = '子丑寅卯辰巳午未申酉戌亥'.indexOf(branch);
    if (si < 0 || bi < 0) return '';
    var yang = '甲丙戊庚壬'.indexOf(dayStem) >= 0;
    var step = yang ? ((bi - si) + 12) % 12 : ((si - bi) + 12) % 12;
    return LEARN_STAGES[step];
  }
  function learnOf(ctx, rows, bianRows) {
    var monthZhi = String((ctx && ctx.month) || '').charAt(1);
    var dayZhi = String((ctx && ctx.day) || '').charAt(1);
    var dayStem = String((ctx && ctx.day) || '').charAt(0);
    var out = { flags: {}, lines: {}, sanhe: [], sanxing: [] };
    var bs = [], branches = [];
    for (var pos = 1; pos <= 6; pos++) {
      var r = rows && rows[pos];
      var br = r ? r.branch : '';
      branches.push(br);
      if (r) bs.push({ pos: pos, branch: br, stem: r.stem || '', moving: !!r.moving, kin: r.kin, el: r.el });
    }
    if (branches.length === 6) {
      out.flags.liuhe = learnPair(branches[0], branches[3], LEARN_LIUHE) && learnPair(branches[1], branches[4], LEARN_LIUHE) && learnPair(branches[2], branches[5], LEARN_LIUHE);
      out.flags.liuchong = learnPair(branches[0], branches[3], LEARN_LIUCHONG) && learnPair(branches[1], branches[4], LEARN_LIUCHONG) && learnPair(branches[2], branches[5], LEARN_LIUCHONG);
    }
    bs.forEach(function (line) {
      var notes = [];
      var el = LEARN_BRANCH_EL[line.branch] || '';
      var monthEl = LEARN_BRANCH_EL[monthZhi] || '', dayEl = LEARN_BRANCH_EL[dayZhi] || '';
      var monthBroken = !!(monthZhi && learnPair(line.branch, monthZhi, LEARN_LIUCHONG));
      if (monthBroken) notes.push('月破');
      if (monthEl && !monthBroken) {
        /* 旺相休囚死：临月建 / 月建比和 / 月生(相) / 爻生月(休) / 月克(死) / 爻克月(囚) */
        if (monthZhi === line.branch) notes.push('临月建（旺）');
        else if (monthEl === el) notes.push('月建比和');
        else if (LEARN_SHENG[monthEl] === el) notes.push('月生（相）');
        else if (LEARN_SHENG[el] === monthEl) notes.push('月泄（休）');
        else if (LEARN_KE[monthEl] === el) notes.push('月克（死）');
        else notes.push('月耗（囚）');
      }
      var dayChong = dayZhi && learnPair(line.branch, dayZhi, LEARN_LIUCHONG);
      if (dayChong) {
        if (line.moving) notes.push('日冲（动）');
        else {
          var strong = (monthEl === el) || (monthEl && LEARN_SHENG[monthEl] === el) || (dayEl === el) || (dayEl && LEARN_SHENG[dayEl] === el);
          notes.push(strong ? '暗动' : '日破');
        }
      }
      if (line.stem && LEARN_NAYIN[line.stem + line.branch]) notes.push('纳音' + LEARN_NAYIN[line.stem + line.branch]);
      var stage = dayStem ? learnStage(dayStem, line.branch) : '';
      if (stage) notes.push('日干' + stage);
      if (line.moving && Array.isArray(bianRows)) {
        var br2 = bianRows[line.pos - 1];
        var bb = br2 ? (br2.branch || '') : '';
        if (bb) {
          if (LEARN_JIN[line.branch] === bb) notes.push('化进神');
          else if (LEARN_JIN[bb] === line.branch) notes.push('化退神');
          if (learnPair(line.branch, bb, LEARN_LIUCHONG)) notes.push('动爻反吟');
        }
      }
      out.lines[line.pos] = notes;
    });
    var set = branches.join('');
    [['申','子','辰'],['亥','卯','未'],['寅','午','戌'],['巳','酉','丑']].forEach(function (trio) {
      if (trio.every(function (b) { return branches.indexOf(b) >= 0; })) out.sanhe.push(trio.join(''));
    });
    [['寅','巳','申'],['丑','戌','未']].forEach(function (trio) {
      if (trio.every(function (b) { return branches.indexOf(b) >= 0; })) out.sanxing.push(trio.join(''));
    });
    if (branches.indexOf('子') >= 0 && branches.indexOf('卯') >= 0) out.sanxing.push('子卯');
    ['辰','午','酉','亥'].forEach(function (b) {
      if (branches.filter(function (x) { return x === b; }).length >= 2) out.sanxing.push(b + b + '自刑');
    });
    return out;
  }

  var STAR_GROUPS = [
    { label: '按日干', names: ['贵人', '禄神', '羊刃', '文昌'] },
    { label: '按日支三合', names: ['驿马', '桃花', '将星', '华盖', '谋星', '劫煞', '灾煞'] },
    { label: '按月支', names: ['天医', '天喜'] }
  ];
  function starHitCount(stars) {
    return (stars || []).reduce(function (a, s) { return a + ((s.hits && s.hits.length) || 0); }, 0);
  }
  /* ===== 规则集 / 师承：神煞集合切换（默认《古筮真诠》十三神煞） ===== */
  var RULESET_KEY = 'liuyao.ruleset.v1';
  var STAR_ALL = ['贵人', '禄神', '羊刃', '文昌', '驿马', '桃花', '将星', '华盖', '谋星', '劫煞', '灾煞', '天医', '天喜'];
  var RULESET_PRESETS = {
    gushi: { label: '古筮真诠 · 十三神煞', stars: STAR_ALL.slice(), source: '《古筮真诠》神煞篇：以日干起贵人、禄神、羊刃、文昌，以日支起驿马、桃花、将星、华盖、谋星、劫煞、灾煞，月支定天医、天喜。贵人见第 110 页（庚辛日午寅）；其余按神煞篇。' },
    jian: { label: '精简 · 八神煞', stars: ['贵人', '禄神', '羊刃', '文昌', '驿马', '桃花', '将星', '华盖'], source: '只保留最常用的八项，便于初学者抓重点；其余五项仍可在自定义里打开。' },
    custom: { label: '自定义', stars: STAR_ALL.slice(), source: '逐项勾选；勾选结果随卦例记录，便于日后对照不同口径。' }
  };
  function rulesetGet() {
    var def = { preset: 'gushi', enabled: STAR_ALL.slice() };
    try {
      var raw = JSON.parse(localStorage.getItem(RULESET_KEY) || 'null');
      if (raw && raw.preset && RULESET_PRESETS[raw.preset]) {
        def.preset = raw.preset;
        if (Array.isArray(raw.enabled)) def.enabled = raw.enabled.filter(function (x) { return STAR_ALL.indexOf(x) >= 0; });
        if (!def.enabled.length) def.enabled = STAR_ALL.slice();
      }
    } catch (e) {}
    return def;
  }
  function rulesetSet(preset, enabled) {
    var next = { preset: RULESET_PRESETS[preset] ? preset : 'custom', enabled: (enabled || []).filter(function (x) { return STAR_ALL.indexOf(x) >= 0; }) };
    if (!next.enabled.length) next.enabled = STAR_ALL.slice();
    try { localStorage.setItem(RULESET_KEY, JSON.stringify(next)); } catch (e) {}
    if (state.cast.built) { try { renderPlate(); } catch (e) {} }
    if (state.caseOpenId) {
      var cur = allCases().filter(function (c) { return c.id === state.caseOpenId; })[0];
      if (cur) renderCaseDetail(cur);
    }
    return next;
  }
  function rulesetActive(name) { return rulesetGet().enabled.indexOf(name) >= 0; }
  function filterStars(stars) {
    var enabled = rulesetGet().enabled;
    return (stars || []).filter(function (s) { return enabled.indexOf(s.name) >= 0; });
  }
  window.CRuleSet = { all: STAR_ALL.slice(), presets: RULESET_PRESETS, get: rulesetGet, set: rulesetSet, filter: filterStars };

  function mountRulesetCard() {
    var view = document.querySelector('#view-settings'); if (!view || document.querySelector('#cRulesetCard')) return;
    var cur = rulesetGet();
    var card = document.createElement('section');
    card.id = 'cRulesetCard'; card.className = 'panel set-block';
    card.innerHTML = '<div class="set-head"><h2>规则集与出处</h2><p>神煞按哪一套算、为什么这么算</p></div>' +
      '<label for="rulesetPreset">规则集</label><select id="rulesetPreset">' +
      Object.keys(RULESET_PRESETS).map(function (k) { return '<option value="' + k + '"' + (cur.preset === k ? ' selected' : '') + '>' + RULESET_PRESETS[k].label + '</option>'; }).join('') +
      '</select>' +
      '<div class="ruleset-stars" id="rulesetStars">' + STAR_ALL.map(function (n) {
        return '<label class="c-check ruleset-item"><input type="checkbox" value="' + n + '"' + (cur.enabled.indexOf(n) >= 0 ? ' checked' : '') + '> ' + n + '</label>';
      }).join('') + '</div>' +
      '<p class="ruleset-source" id="rulesetSource">' + (RULESET_PRESETS[cur.preset] || RULESET_PRESETS.gushi).source + '</p>' +
      '<p class="c-muted" style="font-size:12px">切换只影响盘面与卦例的显示；已存卦例的数据不改写，详情里记录当时的规则集。</p>';
    view.appendChild(card);
    var sel = card.querySelector('#rulesetPreset');
    var box = card.querySelector('#rulesetStars');
    sel.addEventListener('change', function () {
      var preset = RULESET_PRESETS[sel.value] || RULESET_PRESETS.gushi;
      rulesetSet(sel.value, preset.stars);
      box.querySelectorAll('input').forEach(function (i) { i.checked = preset.stars.indexOf(i.value) >= 0; });
      var src = card.querySelector('#rulesetSource'); if (src) src.textContent = preset.source;
      toast('规则集已切换：' + preset.label);
    });
    box.addEventListener('change', function () {
      var enabled = [...box.querySelectorAll('input:checked')].map(function (i) { return i.value; });
      rulesetSet('custom', enabled);
      sel.value = 'custom';
      var src = card.querySelector('#rulesetSource'); if (src) src.textContent = RULESET_PRESETS.custom.source;
      toast('神煞已自定义');
    });
  }

  function starRowsHTML(stars) {
    stars = filterStars(stars);
    if (!stars || !stars.length) return '';
    var buckets = [
      { title: '贵禄文昌', names: ['贵人', '禄神', '文昌', '天医'], items: [] },
      { title: '驿马喜吉', names: ['驿马', '桃花', '将星', '天喜', '华盖'], items: [] },
      { title: '灾煞羊刃', names: ['羊刃', '劫煞', '灾煞', '谋星'], items: [] }
    ];
    var other = [];
    stars.forEach(function (s) {
      var b = buckets.find(function (g) { return g.names.indexOf(s.name) >= 0; });
      if (b) b.items.push(s); else other.push(s);
    });
    if (other.length) buckets[2].items = buckets[2].items.concat(other);
    function oneStar(s) {
      var hit = s.hits && s.hits.length;
      var brAttr = esc((s.branches || []).join(','));
      return '<li class="star-c' + (hit ? ' is-hit' : '') + '" data-star="' + esc(s.name) + '" data-star-branches="' + brAttr + '" role="listitem" title="点击高亮卦中对应地支"><b>' + esc(s.name) + '</b> <i class="star-b">' + esc(s.branches.join('、')) + '</i></li>';
    }
    return '<div class="star-groups">' + buckets.filter(function (g) { return g.items.length; }).map(function (g) {
      return '<div class="star-cat"><span class="star-cat-k">' + esc(g.title) + '：</span><ul class="star-list6" role="list" aria-label="' + esc(g.title) + '">' + g.items.map(oneStar).join('') + '</ul></div>';
    }).join('') + '</div>';
  }

  var astroRebuildTimer = null;
  function rebuildAstroNow() {
    clearTimeout(astroRebuildTimer);
    astroRebuildTimer = null;
    updateCastTimeUI();
    if (!state.cast.built) return;
    if(!validateManual().ok){startNewCastIfBuilt();return}
    try {
      state.cast.built = buildFullChart(state.cast.built.lines, { source: state.cast.built.source });
      renderCastUI();
    } catch (err) {
      startNewCastIfBuilt();toast('排盘更新失败，请重新确认起卦');
    }
  }
  function scheduleAstroRebuild() {
    clearTimeout(astroRebuildTimer);
    astroRebuildTimer = setTimeout(rebuildAstroNow, 160);
  }
  function applyCastWhen() {
    var input = $('#castWhen');
    if (!input) return;
    var d = new Date(input.value);
    if (!input.value || !input.checkValidity() || isNaN(d.getTime())) {
      input.value=toLocalInput(state.cast.when);toast('时间无效，已保留原起卦时间');return;
    }
    startNewCastIfBuilt();
    state.cast.method=null;state.cast.bookInput=null;
    state.cast.when = d;
    state.cast.whenManual = true;
    rebuildAstroNow();
  }
  function toggleManualDate() {
    state.cast.manualDate = !state.cast.manualDate;
    if (state.cast.manualDate) {
      var ctx = castContext();
      state.cast.manualMonth = ctx.month === '—' ? '' : ctx.month;
      state.cast.manualDay = ctx.day === '—' ? '' : ctx.day;
    } else {
      state.cast.manualMonth = '';
      state.cast.manualDay = '';
    }
    rebuildAstroNow();
    toast(state.cast.manualDate ? '已改为手动月建 / 日辰' : '已恢复自动月建 / 日辰');
  }

  function hexPairHTML(primary, changed, knownCount, moveSet) {
    knownCount = typeof knownCount === 'number' ? knownCount : 6;
    moveSet = moveSet || [];
    function linesOf(arr, markMoves) {
      var out = '';
      for (var i = 0; i < 6; i++) {
        var pos = i + 1;
        if (!arr || i >= knownCount) {
          out += '<i class="unknown" style="opacity:.18;height:var(--yao-h)"></i>';
        } else {
          var yin = arr[i] === 0;
          var mv = markMoves && moveSet.indexOf(pos) >= 0;
          out += '<i class="' + (yin ? 'yin' : '') + (mv ? ' move' : '') + '"></i>';
        }
      }
      return out;
    }
    return '<div class="hexpair">' + linesOf(primary, true) + '<span class="hexpair-cap">本卦</span></div>' +
      '<span class="hex-arrow" aria-hidden="true">→</span>' +
      '<div class="hexpair">' + linesOf(changed, true) + '<span class="hexpair-cap">变卦</span></div>';
  }

  function plateRowHTML(pos, line, revealed, animate) {
    var kin = line && line.displayKin ? line.displayKin : '—';
    var yin = !!(line && line.yin);
    var moving = !!(line && line.moving);
    var anim = revealed && animate ? ' is-drawn' : '';
    var rowIdx = Math.max(0, 6 - pos);
    return '<div class="plate-row' + (revealed ? '' : ' is-ghost') + (revealed && moving ? ' is-moving' : '') + '" data-pos="' + pos + '" style="--i:' + rowIdx + '" role="row">' +
      '<span class="pr-beast" role="cell">' + esc(line && line.beast ? line.beast : BEASTS[pos]) + '</span>' +
      '<span class="pr-fu' + (revealed && line && line.fu ? ' has' : ' is-empty') + '" role="cell">' + (revealed && line && line.fu ? esc(line.fu) : '') + '</span>' +
      '<div class="pr-main" role="cell">' +
      '<i class="yao ' + (yin ? 'yin' : 'yang') + anim + '" aria-hidden="true"></i>' +
      (revealed
        ? '<span class="pr-kin">' + esc(kin) + '</span>' +
          (line && line.shi ? '<em class="pr-shi ' + (line.shi === '世' ? 'shi' : 'ying') + '">' + esc(line.shi) + '</em>' : '') +
          (line && line.kong ? '<em class="pr-kong">空</em>' : '') +
          (moving ? '<em class="pr-moving">动</em>' : '')
        : '<span class="pr-kin txt-faint">待摇</span>') +
      '</div>' +
      '<span class="pr-move' + (revealed && moving ? ' on' : '') + '" role="cell">' + (revealed ? (moving ? '动' : '静') : '·') + '</span>' +
      '<span class="pr-change' + (revealed && line && line.change ? '' : ' is-empty') + '" role="cell">' + (revealed && line && line.change ? esc(line.change) : '') + '</span>' +
      '</div>';
  }

  function tossDotData(pos) {
    var t = state.cast.tossed[pos - 1];
    if (t) return t;
    return null;
  }
  function renderTossDots() {
    var dots = $('#tossDots');
    if (!dots) return;
    var html = '';
    for (var pos = 1; pos <= 6; pos++) {
      var t = tossDotData(pos);
      var done = !!t;
      html += '<span class="toss-dot' + (done ? ' is-done' : '') + (done && t.moving ? ' is-move' : '') +
        (done && !t.yang ? ' is-yin' : '') +
        '" title="' + CN[pos] + '爻 · ' + (t ? t.text : '待摇') + '"><span class="td-l">' + CN[pos] + '</span></span>';
    }
    dots.innerHTML = html;
  }

  function plateColRowHTML(pos, line, isBen, animate) {
    /* v5 两列卦体行：六神 + 主行（爻+六亲+世应/空/动）+ 伏神/变出副行；--i 恢复逐行 stagger */
    var yin = !!(line && line.yin);
    var moving = !!(line && line.moving);
    var anim = animate ? ' is-drawn' : '';
    var rowIdx = Math.max(0, 6 - pos);
    return '<div class="plate-row' + (line && line.moving ? ' is-moving' : '') + '" data-pos="' + pos + '" style="--i:' + rowIdx + '" role="row">' +
      '<span class="pr-beast" role="cell">' + esc(line && line.beast ? line.beast : BEASTS[pos]) + '</span>' +
      '<div class="pr-main" role="cell">' +
      '<i class="yao ' + (yin ? 'yin' : 'yang') + anim + '" aria-hidden="true"></i>' +
      '<span class="pr-kin">' + esc(line && line.displayKin ? line.displayKin : '—') + '</span>' +
      (line && line.shi ? '<em class="pr-shi ' + (line.shi === '世' ? 'shi' : 'ying') + '">' + esc(line.shi) + '</em>' : '') +
      (line && line.kong ? '<em class="pr-kong">空</em>' : '') +
      (moving ? '<em class="pr-moving">动</em>' : '') +
      '</div>' +
      '<span class="pr-move' + (moving ? ' on' : '') + '" role="cell">' + (moving ? '动' : '静') + '</span>' +
      '<span class="pr-fu' + (line && line.fu ? ' has' : ' is-empty') + '" role="cell">' + (line && line.fu ? esc(line.fu) : (isBen ? '' : '')) + '</span>' +
      '</div>';
  }

  function ensureLearnToggle() {
    var host = document.querySelector('#plate .plate-head') || document.querySelector('#plate');
    if (!host || document.querySelector('#learnToggle')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'learnToggle'; b.className = 'btn btn-sm learn-toggle';
    b.setAttribute('aria-pressed', String(!!state.learnMode));
    b.textContent = state.learnMode ? '关闭学习标注' : '学习标注';
    b.addEventListener('click', function () {
      state.learnMode = !state.learnMode;
      b.setAttribute('aria-pressed', String(!!state.learnMode));
      b.textContent = state.learnMode ? '关闭学习标注' : '学习标注';
      renderPlate();
    });
    host.appendChild(b);
  }
  function renderLearnPanel(built) {
    var old = document.querySelector('#learnPanel'); if (old) old.remove();
    if (!built || !built.learn || !state.learnMode) return;
    var host = document.querySelector('#plate');
    if (!host) return;
    var L = built.learn, parts = [];
    if (L.flags.liuhe) parts.push('六合卦');
    if (L.flags.liuchong) parts.push('六冲卦');
    if (L.sanhe.length) parts.push('三合：' + L.sanhe.join('、'));
    if (L.sanxing.length) parts.push('三刑：' + L.sanxing.join('、'));
    var head = parts.length ? '<p class="learn-flags">' + esc(parts.join(' · ')) + '</p>' : '';
    var rows = '';
    for (var pos = 6; pos >= 1; pos--) {
      var r = built.rows[pos]; if (!r) continue;
      var notes = (L.lines[pos] || []).slice();
      var yong = (state.cast.yongShen && state.cast.yongShen.pos === pos) ? state.cast.yongShen.role : '';
      rows += '<li><b>' + ['', '初', '二', '三', '四', '五', '上'][pos] + '爻</b> ' +
        esc((r.kin || '') + (r.stem || '') + (r.branch || '')) +
        (yong ? ' <em class="learn-yong">' + esc(yong) + '</em>' : '') +
        (notes.length ? ' · ' + esc(notes.join(' / ')) : '') + '</li>';
    }
    if (!rows && !head) rows = '<li>本卦暂无可客观标注的关系</li>';
    var box = document.createElement('div');
    box.id = 'learnPanel'; box.className = 'learn-panel';
    box.innerHTML = '<div class="learn-head"><span>学习标注</span><span class="learn-hint">点爻设用神（用/原/忌/仇）</span></div>' + head + '<ul>' + rows + '</ul>' +
      '<p class="learn-note">只标客观关系，不判吉凶；暗动/进退等有师承分歧的项请以你的体系为准。</p>';
    host.appendChild(box);
  }
  var YONG_ROLES = ['用神', '原神', '忌神', '仇神'];
  function cycleYongShen(pos) {
    var cur = state.cast.yongShen;
    if (!cur || cur.pos !== pos) { state.cast.yongShen = { pos: pos, role: YONG_ROLES[0] }; }
    else {
      var idx = YONG_ROLES.indexOf(cur.role);
      if (idx < 0 || idx === YONG_ROLES.length - 1) state.cast.yongShen = null;
      else state.cast.yongShen.role = YONG_ROLES[idx + 1];
    }
    renderPlate();
  }

  function renderStarList(built) {
    var wrap = $('#starListWrap'), rows = $('#starRows');
    if (!wrap || !rows) return;
    if (built && built.stars && built.stars.length) {
      wrap.hidden = false;
      rows.innerHTML = starRowsHTML(built.stars);
    } else {
      wrap.hidden = true;
      rows.innerHTML = '';
    }
  }
  /* ===== v6 图二盘体：无表格线、留白排版；本卦｜变卦并排六行对齐 ===== */
  var CHONG6 = ['乾为天', '坤为地', '震为雷', '巽为风', '坎为水', '离为火', '艮为山', '兑为泽', '雷天大壮', '天雷无妄'];
  var BEAST_EL = { '白虎': '金', '玄武': '水', '青龙': '木', '朱雀': '火', '勾陈': '土', '螣蛇': '土' };
  function beastElClass(beast) { return 'b-' + (BEAST_EL[beast] || ''); }
  function hexFlagsOf(hexName, palaceText) {
    var flags = [];
    if (CHONG6.indexOf(hexName) >= 0) flags.push('六冲');
    if (String(palaceText || '').indexOf('游魂') >= 0) flags.push('游魂');
    if (String(palaceText || '').indexOf('归魂') >= 0) flags.push('归魂');
    return flags;
  }
  function hexHeadLabel(palaceCn, hexName, flags) {
    return '<span class="c-palace">' + esc(palaceCn) + '</span><span class="c-hex-name">' + esc(hexName) + '</span>' +
      '<span class="c-hex-flags">' + flags.map(function(f){return '<em>'+esc(f)+'</em>';}).join('') + '</span>';
  }
  function yaoTitleOf(pos, yin) {
    var num = yin ? '六' : '九';
    if (pos === 1) return '初' + num;
    if (pos === 6) return '上' + num;
    return ['', '初', '二', '三', '四', '五', '上'][pos] + '';
  }
  function yaoFullNameOf(pos, yin) {
    var n = yin ? '六' : '九';
    if (pos === 1) return '初' + n;
    if (pos === 6) return '上' + n;
    return n + ['', '初', '二', '三', '四', '五', '上'][pos];
  }
  function yaoBrushSVG(yin, mini) {
    if (!yin) {
      return '<svg class="yao-brush-svg' + (mini ? ' is-mini' : '') + '" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true">' +
        '<path d="M2.5 5.4 C6 3.9 14 3.4 26 3.7 C46 4.1 76 3.5 99 3.8 C108 3.9 114.5 3.6 117.5 4.9 C119 5.8 118.2 7.5 115.6 8.3 C106 9.3 84 8.7 58 8.9 C34 9.1 14 9.3 4.2 8.4 C1.6 8.1 1.1 6.2 2.5 5.4 Z" fill="currentColor"/>' +
        '<path d="M12 5.2 C38 4.9 78 5.4 108 5.0" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.9" fill="none"/>' +
      '</svg>';
    }
    return '<svg class="yao-brush-svg is-yin' + (mini ? ' is-mini' : '') + '" viewBox="0 0 120 12" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="M2.2 5.4 C6 3.8 16 3.6 31 3.9 C41 4.1 46 3.8 48.2 4.7 C49.5 5.6 48.8 7.6 46.2 8.3 C36 9.1 15 9.1 4.1 8.4 C1.5 8.1 1.0 6.2 2.2 5.4 Z" fill="currentColor"/>' +
      '<path d="M71.5 5.1 C75 3.8 87 3.7 104 3.9 C112 4.0 116.5 3.7 118.0 5.0 C119.2 6.0 118.2 7.8 115.2 8.4 C104 9.2 85 9.0 74.0 8.5 C70.8 8.2 69.8 6.1 71.5 5.1 Z" fill="currentColor"/>' +
    '</svg>';
  }
  function plate6RowHTML(pos, row, bianRow) {
    var posLabels = ['', '初', '二', '三', '四', '五', '上'];
    var moving = !!(row && row.moving);
    var benKin = row ? row.kin : '';
    var benEl = row ? row.el : '';
    var benYin = row ? row.yin : false;
    var benBranch = row ? (row.branch || '') : '';
    var bianBranch = bianRow ? (bianRow.branch || '') : '';
    var mark = '';
    if (row) {
      if (row.shi) mark += '<em class="p6-shi' + (row.shi === '世' ? '' : ' p6-ying') + '">' + esc(row.shi) + '</em>';
      if (row.kong) mark += '<em class="p6-kong">空</em>';
      if (moving) mark += '<em class="p6-move-sym" aria-label="' + (benYin ? '老阴动' : '老阳动') + '">' + (benYin ? '×' : '○') + '</em><em class="p6-move">动</em>';
      if (row.yongRole) mark += '<em class="p6-yong" title="' + esc(row.yongRole) + '">' + esc(row.yongRole.charAt(0)) + '</em>';
    }
    var hasMissingFu = !!(row && row.fu);
    var fuText = (row && row.fullFu) ? row.fullFu : ((row && row.fu) ? row.fu : '');
    var fuKinText = (row && row.fuKin) ? row.fuKin : (fuText ? fuText.split(/\s+/)[0] : '');
    var fuGzElText = (row && (row.fuGz || row.fuEl)) ? ((row.fuGz || '') + (row.fuEl || '')) : (fuText ? fuText.split(/\s+/).slice(1).join('') : '');
    var fuColHTML = '<span class="p6-fu-col' + (hasMissingFu ? ' is-missing' : (fuText ? ' is-ref' : ' is-empty')) + '" role="cell">' +
      (fuText ? '<span class="p6-fu-badge">' + (hasMissingFu ? '伏' : '宫') + '</span>' +
        '<span class="p6-yao-mini' + (row && row.fuYin ? ' is-yin' : '') + '" aria-hidden="true">' + yaoBrushSVG(!!(row && row.fuYin), true) + '</span>' +
        '<span class="p6-fu-txt"><b>' + esc(fuKinText) + '</b><em>' + esc(fuGzElText) + '</em></span>' : '') +
      '</span>';
    var benHTML = '<span class="p6-yao' + (benYin ? ' is-yin' : '') + (moving ? ' is-move' : '') + '" aria-hidden="true">' + yaoBrushSVG(benYin, false) + '</span>' +
      '<span class="p6-kin k-' + esc(benKin || '—') + '">' + esc(benKin || '—') + '</span>' +
      '<span class="p6-gz el-' + esc(benEl || '') + '">' + esc(row ? ((row.stem || '') + (row.branch || '')) : '—') + '</span>' +
      '<span class="p6-wx el-' + esc(benEl || '') + '">' + esc(benEl || '—') + '</span>' +
      '<span class="p6-mark">' + mark + '</span>';
    var bianHTML;
    if (bianRow) {
      var bMark = bianRow.kong ? '<em class="p6-kong">空</em>' : '';
      bianHTML = '<span class="p6-yao' + (bianRow.yin ? ' is-yin' : '') + (moving ? ' is-changed-line' : '') + '" aria-hidden="true">' + yaoBrushSVG(!!bianRow.yin, false) + '</span>' +
        '<span class="p6-kin k-' + esc(bianRow.kin || '—') + '">' + esc(bianRow.kin || '—') + '</span>' +
        '<span class="p6-gz el-' + esc(bianRow.el || '') + '">' + esc((bianRow.stem || '') + (bianRow.branch || '')) + '</span>' +
        '<span class="p6-wx el-' + esc(bianRow.el || '') + '">' + esc(bianRow.el || '—') + '</span>' +
        '<span class="p6-mark">' + bMark + '</span>';
    } else {
      bianHTML = '';
    }
    return '<div class="plate6-row' + (moving ? ' is-moving' : '') + '" data-pos="' + pos + '" data-ben-branch="' + esc(benBranch) + '" data-bian-branch="' + esc(bianBranch) + '" role="row">' +
      '<span class="p6-pos" role="cell">' + esc(posLabels[pos] || '') + '</span>' +
      fuColHTML +
      '<span class="p6-beast ' + beastElClass(row && row.beast ? row.beast : '') + '" role="cell">' + esc(row && row.beast ? lineBeastText(row.beast) : BEASTS[pos]) + '</span>' +
      '<span class="p6-ben" role="cell">' + benHTML + '</span>' +
      '<span class="p6-arrow' + (moving ? ' on' : '') + '" role="cell"' + (moving ? ' aria-label="动爻 ' + (benYin ? '×→' : '○→') + '（本卦变出）"' : '') + '>' + (moving ? '→' : '·') + '</span>' +
      '<span class="p6-bian" role="cell">' + bianHTML + '</span>' +
      '</div>';
  }
  function lineBeastText(s) { return String(s || '').replace('腾蛇', '螣蛇'); }
  function renderPlate(animatePos) {
    var c = state.cast;
    var built = c.built;
    var plateEl = $('#plate');
    if (!plateEl) return;
    var nameEl = $('#plateName');
    var subEl = $('#plateSub');
    if (built) {
      plateEl.hidden = false;
      plateEl.classList.add('is-built');
      if (nameEl) nameEl.textContent = built.changeName ? built.hexName + ' → ' + built.changeName : built.hexName + '（静卦）';
      if (subEl) subEl.textContent = built.moveText + ' · ' + built.palace + ' · ' + built.shiText;
      /* 盘头三行：时间行（男/女测 + 公历 + 干支历 + 卦宫世应）/ 四柱月建日辰旬空行 / 十三星煞紧凑行 */
      var timeEl = $('#plateTime');
      if (timeEl) {
        timeEl.innerHTML = (c.gender ? '<b class="ph6-gender">' + esc(c.gender) + '测</b>' : '') +
          '公历 <b>' + esc(built.astro.solarDate || '—') + '</b> · 农历 <b>' + esc(built.astro.lunarDate || '—') + '</b>' +
          '<span class="ph6-palace">卦宫 <b id="platePalace">' + esc(built.palace) + '</b></span>' +
          '<span>世应 <b id="plateShiYing">' + esc(built.shiText) + '</b></span>';
      }
      var pillarsEl = $('#platePillars');
      var pillarParts = astroPillars(built).trim().split(/\s+/);
      if (pillarsEl) pillarsEl.innerHTML = pillarParts.map(function (part) { return '<span>' + esc(part) + '</span>'; }).join('');
      var pNames = ['年柱', '月柱', '日柱', '时柱'];
      var pGrid = $('#platePillarsGrid');
      if (pGrid) {
        pGrid.innerHTML = pNames.map(function (lbl, idx) {
          var gz = (pillarParts[idx] || '—').replace(/[年月日时]$/, '');
          return '<div class="pillar-card"><span class="pc-k">' + lbl + '</span><b class="pc-v">' + esc(gz || '—') + '</b></div>';
        }).join('');
      }
      var mEl = $('#plateMonth'), dEl = $('#plateDay'), xEl = $('#plateXun');
      if (mEl) mEl.textContent = built.ctx.month;
      if (dEl) dEl.textContent = built.ctx.day;
      if (xEl) xEl.textContent = built.ctx.xunkong;
      var xunBox = $('#plateXunHighlight');
      if (xunBox) xunBox.innerHTML = '<span class="pc-k">旬空</span><b class="pc-v">' + esc(String(built.ctx.xunkong || '—').split('').join(' ')) + '</b>';
      var summaryEl = $('#plateSummaryTag');
      if (summaryEl) summaryEl.textContent = built.moveText + ' · ' + built.shiText + ' · ' + built.palace;
      /* 卦名列：X宫：卦名 + 六冲/游魂/归魂 */
      var benName = $('#plateBenName');
      var bianName = $('#plateBianName');
      var benPalaceCn = (PALACE_CN[built.palaceName] || '—') + '宫';
      if (benName) benName.innerHTML = hexHeadLabel(benPalaceCn, built.hexName, hexFlagsOf(built.hexName, built.palace));
      var solarSubEl = $('#v090PlateSolarSub');
      if (solarSubEl) solarSubEl.textContent = '北京时间 ' + (built.astro.solarDate || '—') + ' · 农历 ' + (built.astro.lunarDate || '—');
      plateEl.classList.toggle('is-static-hex', !(built.bianRows && built.changeName));
      var vFuT = $('#v090FuTitle'), vFuS = $('#v090FuSub'), fuHeadEl = $('#plateFuHead');
      var fuNameDisplay = built.fuHexName || (benPalaceCn + '首卦');
      if (vFuT) vFuT.textContent = fuNameDisplay;
      if (vFuS) vFuS.textContent = '伏卦 · ' + benPalaceCn;
      if (fuHeadEl) fuHeadEl.textContent = '伏卦 · ' + benPalaceCn;
      var vBenT = $('#v090BenTitle'), vBenS = $('#v090BenSub'), vBianT = $('#v090BianTitle'), vBianS = $('#v090BianSub');
      if (vBenT) vBenT.textContent = built.hexName || '—';
      if (vBenS) vBenS.textContent = '本卦 · ' + benPalaceCn;
      if (bianName) {
        if (built.bianRows && built.changeName) {
          var bianPalaceCn = '—宫';
          var bianFlags = [];
          try {
            var bi = ENGINE.getHexagramInfo(built.changedLines);
            bianPalaceCn = (PALACE_CN[bi.palaceName] || '—') + '宫';
            var bianPalaceText = (PALACE_CN[bi.palaceName] || '—') + '宫 · ' + shiLabel(bi) +
              (bi.isYouHun ? ' · 游魂' : '') + (bi.isGuiHun ? ' · 归魂' : '');
            bianFlags = hexFlagsOf(built.changeName, bianPalaceText);
          } catch (err) { /* noop */ }
          bianName.innerHTML = hexHeadLabel(bianPalaceCn, built.changeName, bianFlags);
          if (vBianT) vBianT.textContent = built.changeName;
          if (vBianS) vBianS.textContent = '变卦 · ' + bianPalaceCn;
        } else {
          bianName.textContent = '无变卦';
          if (vBianT) vBianT.textContent = built.hexName || '静卦';
          if (vBianS) vBianS.textContent = '静卦无变';
        }
      }
      var fuList = [];
      var posCn = ['', '初爻', '二爻', '三爻', '四爻', '五爻', '上爻'];
      for (var fp = 1; fp <= 6; fp++) {
        if (built.rows[fp] && built.rows[fp].fu) fuList.push(posCn[fp] + '伏神 ' + built.rows[fp].fu);
      }
      var fuHintEl = $('#v090FuShenHint');
      if (fuHintEl) fuHintEl.textContent = fuList.length ? fuList.join('；') : (built.moveText + ' · ' + built.shiText);
      /* 用神角色：来自 state.cast.yongShen */
      for (var yp = 1; yp <= 6; yp++) {
        if (built.rows[yp]) built.rows[yp].yongRole = (state.cast.yongShen && state.cast.yongShen.pos === yp) ? state.cast.yongShen.role : '';
      }
      var rowsHTML = '';
      for (var pos = 6; pos >= 1; pos--) {
        rowsHTML += plate6RowHTML(pos, built.rows[pos], built.bianRows ? built.bianRows[pos - 1] : null);
      }
      var rowsEl = $('#plateTableRows');
      if (rowsEl) rowsEl.innerHTML = rowsHTML;
      renderStarList(built);
      renderLearnPanel(built);
      ensureLearnToggle();
      var note = $('#plateNote');
      if (note) {
        note.textContent = castSourceLabel(built) + ' · ' +
          astroPillars(c.ctx || { astro: built.astro }) + ' · 只呈现要素，不作吉凶结论。';
      }
      return;
    }
    plateEl.hidden = true;
    plateEl.classList.remove('is-built');
  }

  /* ===== v5 两段式：右侧先落爻，确定起卦后才成完整卦体 ===== */
  function castStageLines() {
    /* 返回当前模式下 6 爻（自下而上），未定的位置为 null */
    var c = state.cast;
    var out = [null, null, null, null, null, null];
    if (c.mode === 'program') {
      for (var i = 0; i < 6; i++) out[i] = c.tossed[i] ? c.tossed[i].yao : null;
    } else if (c.mode === 'manual') {
      out = c.manual.lines.slice();
    } else if (c.mode === 'pick') {
      var bits = NAME_TO_BITS[c.pick.name] || NAME_TO_BITS['水火既济'];
      var base = hexLines(bits);
      out = base.map(function (y, i) {
        var mv = c.pick.moving.indexOf(i + 1) >= 0;
        if (!mv) return y;
        return y === 'young_yang' ? 'old_yang' : 'old_yin';
      });
    }
    return out;
  }
  function renderCastStage(animatePos) {
    var list = $('#castYaoList');
    var confirmBtn = $('#castConfirm');
    var note = $('#csNote');
    var stage = $('#castStage');
    if (!list) return;
    var lines = castStageLines();
    var ready = lines.every(function (y) { return !!y; });
    var html = '';
    for (var pos = 1; pos <= 6; pos++) {
      var y = lines[pos - 1];
      var set = !!y;
      var yang = set && (y === 'young_yang' || y === 'old_yang');
      var moving = set && isMovingYao(y);
      html += '<div class="cast-yao' + (set ? ' is-set' : ' is-ghost') + (set && !yang ? ' is-yin' : '') +
        (set && moving ? ' is-move' : '') + (set && animatePos === pos ? ' is-drawn' : '') + '">' +
        '<span class="cy-pos">' + CN[pos] + '</span>' +
        '<span class="cy-bar" aria-hidden="true"></span>' +
        '<span class="cy-lab' + (moving ? ' is-move' : '') + '">' + (set ? LINE_TEXT[y] + (moving ? ' · 动' : '') : '待落定') + '</span>' +
        '</div>';
    }
    list.innerHTML = html;
    if (confirmBtn) confirmBtn.hidden = !ready || !!state.cast.built;
    if (stage) {
      stage.classList.toggle('is-done', ready && !state.cast.built);
      stage.classList.toggle('is-built', !!state.cast.built);
    }
    if (note) {
      note.textContent = state.cast.built
        ? '已确定起卦 · 下方为完整卦体。'
        : (ready ? '六爻已全部落定 · 点「确定起卦」生成完整卦体。' : '六爻自下而上依次落定；全部落定后可确定起卦。');
    }
  }
  function confirmCast(silent) {
    var c = state.cast;
    if (c.built) { toast('盘面已成 · 需要重摇请先「再摇一卦」'); return; }
    var v = validateManual();
    if (!v.ok) { toast(v.month || v.day); var bad = $('#castMonth.is-invalid, #castDay.is-invalid'); if (bad) bad.focus(); return; }
    var lines = castStageLines();
    if (!lines.every(function (y) { return !!y; })) { toast('六爻尚未全部落定'); return; }
    try {
      c.built = buildFullChart(lines, { source: c.mode });
      c.confirmed = true;
      onPlateBuilt(silent);
      var plateEl = $('#plate');
      if (plateEl && !silent) {
        plateEl.classList.remove('is-flash', 'is-ink-reveal');
        void plateEl.offsetWidth;
        plateEl.classList.add('is-flash', 'is-ink-reveal');
        if (!still()) plateEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        clearTimeout(confirmCast._t);
        confirmCast._t = setTimeout(function () { plateEl.classList.remove('is-flash', 'is-ink-reveal'); }, 1200);
      }
      document.documentElement.classList.add('plate-is-full');
      if (!silent) toast('完整卦体已生成 · 只呈现要素');
      var pn = $('#plateName');
      if (pn && !silent && !still()) setTimeout(function () { pn.focus({ preventScroll: true }); }, 60);
    } catch (err) {
      c.built = null;
      toast('排盘失败：' + (err && err.message ? err.message : '引擎异常'));
      renderCastUI();
    }
  }
  window.CImportBookChartToPlate = function (spec) {
    if (!spec || !Array.isArray(spec.rows) || spec.rows.length !== 6) {
      toast('此卦例六爻不完整，暂无法导入排盘');
      return false;
    }
    const rawMonth=String(spec.month||'').trim(),day=String(spec.day||'').trim();
    const branchOnly=rawMonth.length===1 && ZHI12.includes(rawMonth);
    const month=branchOnly?expectedMonthGanzhi(computeAstro(castDate()).year,rawMonth):rawMonth;
    if((rawMonth&&!validGanzhi(month))||(day&&!validGanzhi(day))||spec.rows.some(r=>!r||typeof r.yin!=='boolean')){
      toast('书中干支或爻象不完整，请核对原文后手动录入');return false;
    }
    /* 书中卦盘从上爻到初爻，排盘引擎从初爻到上爻，需倒序转换 */
    var lines = spec.rows.slice().reverse().map(function (r) {
      if (r.moving) return r.yin ? 'old_yin' : 'old_yang';
      return r.yin ? 'young_yin' : 'young_yang';
    });
    state.readerOpen = false;
    setRoute('cast');
    var c = state.cast;
    c.mode = 'manual';
    if (!c.manual || typeof c.manual !== 'object' || Array.isArray(c.manual)) c.manual = { lines: [] };
    c.manual.lines = lines.slice();
    c.built = null;
    c.confirmed = false;
    c.method=null;c.yongShen=null;
    c.bookInput={month:rawMonth,day,source:String(spec.sourceNote||'')};
    c.manualDate=!!(month||day);c.manualMonth=month;c.manualDay=day;
    renderManual();switchCastMode('manual');updateCastTimeUI();
    try {
      c.built = buildFullChart(lines, { source: 'manual' });
      c.confirmed = true;
      onPlateBuilt(false);
      document.documentElement.classList.add('plate-is-full');
      var draft = $('#plateNoteDraft');
      if (draft && spec.sourceNote) queueMicrotask(()=>{
        if(c.bookInput?.source!==spec.sourceNote)return;
        if(!draft.value){draft.value=spec.sourceNote;draft.dispatchEvent(new Event('input',{bubbles:true}))}
      });
      toast('已带入书中卦象，未载明的干支按当前排盘时间补算');
      return true;
    } catch (e) {
      toast('导入排盘失败：' + (e && e.message ? e.message : '引擎异常'));
      return false;
    }
  };
  function updateSaveStrip() {
    var strip = $('#saveStrip');
    if (!strip) return;
    strip.hidden = !state.cast.built;
    if (state.cast.built) {
      var note = strip.querySelector('.ss-note');
      if (note) note.textContent = '已确定：' + state.cast.built.hexName + (state.cast.built.changeName ? ' 之 ' + state.cast.built.changeName : '') + ' · 占问事由与分类在弹层填写';
    }
  }
  function openSaveModal() {
    if (!state.cast.built) { toast('请先确定起卦生成盘面'); return; }
    var v = validateManual();
    if (!v.ok) { toast('手动月建/日辰不合法，请先修正：' + (v.month || v.day)); return; }
    if (window.CDraftMatches) window.CDraftMatches();
    state.saveModalOpen = true;
    var box = $('#saveModal');
    if (!box) return;
    box.classList.add('is-on');
    box.setAttribute('aria-hidden', 'false');
    setShellInert(true);
    document.documentElement.classList.add('cmdk-open');
    renderCatHistory();
    var snap = $('#saveModalSnap');
    if (snap) snap.textContent = '盘面：' + state.cast.built.hexName + (state.cast.built.changeName ? ' 之 ' + state.cast.built.changeName : '（静卦）') +
      ' · 起卦时间 ' + nowDateTime(state.cast.built.when);
    var q = $('#castQuestion');
    if (q) {
      var cat = $('#castCategory');
      if (cat) cat.value = '其他' === cat.value ? '其他' : cat.value;
      syncCatOther();
      if (!still()) setTimeout(function () { q.focus({ preventScroll: true }); }, 30);
    }
  }
  function closeSaveModal(silent) {
    var box = $('#saveModal');
    if (!box || !state.saveModalOpen) return;
    state.saveModalOpen = false;
    box.classList.remove('is-on');
    box.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('cmdk-open');
    setShellInert(false); /* 引用计数：目录/面板仍开时保持整壳隔离 */
    var h = $('#saveHint');
    if (h) { h.classList.remove('is-error'); h.textContent = '填写占问事由后可存入卦例。'; h.removeAttribute('role'); }
    if (!silent) {
      var btn = $('#saveCase');
      if (btn && btn.offsetParent !== null) btn.focus({ preventScroll: true });
    }
  }
  function trapSaveModalTab(e) {
    var modal = $('#saveModal');
    if (!modal) return;
    var f = trayFocusables(modal);
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], active = document.activeElement;
    if (e.shiftKey && (active === first || !modal.contains(active))) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && (active === last || !modal.contains(active))) {
      e.preventDefault(); first.focus();
    }
  }
  function renderCatHistory() {
    var dl = $('#catHistory');
    if (!dl) return;
    var arr = catHistory();
    dl.innerHTML = arr.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('');
  }
  function syncCatOther() {
    var cat = $('#castCategory');
    var box = $('#catOtherBox');
    if (!cat || !box) return;
    box.hidden = cat.value !== '其他';
  }
  function effectiveCategory() {
    var cat = $('#castCategory');
    var c = cat ? cat.value : '';
    if (!c) return '';
    if (c === '其他') {
      var other = $('#castCatOther');
      var t = other ? other.value.trim() : '';
      return t || '其他';
    }
    return c;
  }

  function renderCastUI(animatePos) {
    var c = state.cast;
    var tossSeq = $('#tossSeq');
    var tossCount = $('#tossCount');
    var tossBtn = $('#tossBtn');
    var resetBtn = $('#resetBtn');
    if (tossCount) tossCount.textContent = c.step + ' / 6';
    if (tossSeq) {
      if (c.built) tossSeq.innerHTML = '已确定起卦 · 盘面已生成';
      else if (c.step === 0) tossSeq.textContent = '初爻待摇';
      else if (c.tossed[c.step - 1]) {
        var last = c.tossed[c.step - 1];
        tossSeq.innerHTML = '第 ' + CN[c.step] + ' 爻已落定 · <b>' + last.text + '</b>';
      } else tossSeq.textContent = '第 ' + CN[Math.min(6, c.step)] + ' 爻已落定';
    }
    if (tossBtn) {
      tossBtn.textContent = c.built ? '盘面已成' : (c.step === 0 ? '摇第一爻' : (c.step >= 6 ? '已摇满六爻' : '摇第' + CN[c.step + 1] + '爻'));
      /* 忙时不禁用：disabled 不派发 click，连点排队会失效 */
      tossBtn.disabled = !!c.built || c.step >= 6;
      tossBtn.setAttribute('aria-busy', c.busy ? 'true' : 'false');
    }
    if (resetBtn) resetBtn.disabled = c.step === 0 && !c.built;
    var panel = $('#castPanel');
    if (panel) panel.classList.toggle('is-complete', !!c.built);
    var doneCount = $('#castDoneCount');
    if (doneCount) doneCount.textContent = c.step + ' / 6';
    var doneMove = $('#castDoneMove');
    if (doneMove && c.built) doneMove.textContent = c.built.moveText || '无动爻';
    /* 完成态：左栏「确定起卦」换成「已确定」禁用态 */
    var ctp = $('#castToPlate');
    if (ctp) {
      if (c.built) {
        ctp.textContent = '已确定';
        ctp.disabled = true;
        ctp.setAttribute('aria-disabled', 'true');
      } else {
        ctp.textContent = '确定起卦';
        ctp.disabled = false;
        ctp.removeAttribute('aria-disabled');
      }
    }
    if (c.built) c.queue = 0;
    renderDoneCoins();
    renderTossDots();
    renderCastStage(animatePos);
    renderPlate(animatePos);
    updateSaveStrip();
    if (window.CCastChanged) window.CCastChanged();
  }

  function clearCastTimer() {
    var c = state.cast;
    var wasBusy = c.busy;
    if (c.timer) { clearTimeout(c.timer); c.timer = null; }
    c.token++;
    c.busy = false;
    c.pending = false;
    c.queue = 0;
    if (wasBusy) blankCoins();
  }

  function renderDoneCoins() {
    var box = $('#castDoneCoins');
    if (!box) return;
    var c = state.cast;
    var last = c.built ? c.tossed[c.tossed.length - 1] : null;
    if (!last || !last.faces) { box.innerHTML = ''; return; }
    box.innerHTML = last.faces.map(function (f) {
      return '<span class="mini-coin' + (f === '背' ? ' is-back' : '') + '" aria-hidden="true">' + f + '</span>';
    }).join('');
  }

  function castFocusAfterToss(instant) {
    if (instant || still()) return;
    var c = state.cast;
    if (!c.built && c.step >= 6) {
      var cf = $('#castConfirm');
      if (cf && !cf.hidden) { cf.focus({ preventScroll: true }); return; }
    }
    var btn = $('#tossBtn');
    if (btn && !btn.disabled) btn.focus({ preventScroll: true });
  }

  function stampSeal() {
    var seal = $('#plateSeal');
    if (!seal || still()) return;
    if (state.theme !== 'night') return;
    seal.classList.remove('is-stamped');
    void seal.offsetWidth;
    seal.classList.add('is-stamped');
  }

  function onPlateBuilt(silent) {
    renderCastUI(6);
    var plate = $('#plate');
    if (plate) {
      plate.classList.remove('is-built');
      void plate.offsetWidth;
      plate.classList.add('is-built');
    }
    stampSeal();
    if (!silent) toast('盘面已成 · 只呈现要素');
  }

  function tossOnce(instant) {
    var c = state.cast;
    if (c.built) { toast('盘面已成 · 需要重摇请先「再摇一卦」'); return false; }
    if (c.step >= 6) return false;
    if (!ENGINE) { toast('排盘引擎未加载：请检查 vendor/liuyao.js'); return false; }
    var mv = validateManual();
    if (!mv.ok) { toast(mv.month || mv.day); var badInput = $('#castMonth.is-invalid, #castDay.is-invalid'); if (badInput) badInput.focus(); return false; }
    if (c.busy) {
      c.queue = Math.min((c.queue || 0) + 1, 5);
      var qseq = $('#tossSeq');
      if (qseq) qseq.innerHTML = '铜钱落定中…' + (c.queue ? '<span class="num"> 排队 ' + c.queue + '</span>' : '');
      return false;
    }
    if (c.step === 0 && !c.whenManual) {
      c.when = new Date();
      var whenInput = $('#castWhen');
      if (whenInput) whenInput.value = toLocalInput(c.when);
      updateCastTimeUI();
    }
    var t = randomToss();
    var coins = $$('#coins .coin');
    c.busy = true;
    var tossBtn = $('#tossBtn');
    if (tossBtn) tossBtn.setAttribute('aria-busy', 'true');
    var seqEl = $('#tossSeq');
    if (seqEl && !instant && !still()) seqEl.textContent = '铜钱落定中…';
    var animated = !(instant || still());
    if (animated) {
      coins.forEach(function (el, i) {
        el.style.transitionDelay = (i * 55) + 'ms';
        var wrap = el.closest('.coin-wrap');
        if (wrap) {
          wrap.classList.remove('is-tossing');
          void wrap.offsetWidth;
          wrap.style.animationDelay = (i * 45) + 'ms';
          wrap.classList.add('is-tossing');
        }
      });
    }
    coins.forEach(function (el, i) {
      setCoinFace(el, t.faces[i] === '背' ? 'back' : 'front', !animated);
    });
    var token = ++c.token;
    var finish = function () {
      if (token !== c.token) return;
      c.timer = null;
      coins.forEach(function (el) {
        el.style.transitionDelay = '';
        var wrap = el.closest('.coin-wrap');
        if (wrap) { wrap.classList.remove('is-tossing'); wrap.style.animationDelay = ''; }
      });
      c.step++;
      c.tossed.push(t);
      c.busy = false;
      if (c.step >= 6) {
        /* v5 两段式：摇满六爻只落定，不自动装卦；点「确定起卦」才成完整卦体 */
        renderCastUI(6);
      } else {
        renderCastUI(c.step);
      }
      castFocusAfterToss(instant);
      if (c.queue > 0 && c.step < 6 && !c.built) {
        c.queue--;
        setTimeout(function () { tossOnce(instant); }, 0);
      }
    };
    if (animated) { c.timer = setTimeout(finish, 740); }
    else finish();
    return true;
  }

  function clearPlateStale() {
    var plate = $('#plate');
    if (!plate) return;
    plate.classList.remove('is-stale');
    var note = plate.querySelector('.plate-stale-note');
    if (note) note.parentNode.removeChild(note);
  }
  /* 已有盘面时改选/切模式 = 开始新一卦：收起旧盘面，否则「确定起卦」会被拦成“盘面已成” */
  function startNewCastIfBuilt() {
    var c = state.cast;
    if (!c || (!c.built && !c.confirmed)) return false;
    c.built = null;
    c.confirmed = false;
    c.busy = false;
    if (typeof blankCoins === 'function') blankCoins();
    var plate = $('#plate');
    if (plate) plate.hidden = true;
    clearPlateStale();
    document.documentElement.classList.remove('plate-is-full');
    var seal = $('#plateSeal');
    if (seal) seal.classList.remove('is-stamped');
    var strip = $('#saveStrip');
    if (strip) strip.hidden = true;
    var sub = $('#plateSub');
    if (sub) sub.textContent = '确定起卦后生成完整卦体';
    var ctp = $('#castToPlate');
    if (ctp) { ctp.textContent = '确定起卦'; ctp.disabled = false; }
    var cc = $('#castConfirm');
    if (cc) cc.hidden = true;
    return true;
  }

  function resetCast(showToast) {
    var c = state.cast;
    if (window.CFlushDraft) window.CFlushDraft();
    clearCastTimer();
    c.manualDate = false;
    c.yongShen = null;
    c.method = null;c.bookInput=null;
    c.manualMonth = '';
    c.manualDay = '';
    c.whenManual = false;
    c.when = new Date();
    var mt = $('#castManualToggle');
    if (mt) mt.setAttribute('aria-pressed', 'false');
    var mb = $('#castManualBox');
    if (mb) mb.hidden = true;
    setManualHint('');
    c.step = 0;
    c.built = null;
    c.confirmed = false;
    c.busy = false;
    c.tossed = [];
    blankCoins();
    var seal = $('#plateSeal');
    if (seal) seal.classList.remove('is-stamped');
    var hint = $('#saveHint');
    if (hint) { hint.classList.remove('is-error'); hint.removeAttribute('role'); hint.textContent = '填写占问事由后可存入卦例。'; }
    var q = $('#castQuestion');
    if (q) { q.classList.remove('is-invalid'); q.removeAttribute('aria-invalid'); q.value = ''; }
    var strip = $('#saveStrip');
    if (strip) strip.hidden = true;
    var plate = $('#plate');
    if (plate) plate.hidden = true;
    clearPlateStale();
    document.documentElement.classList.remove('plate-is-full');
    updateCastTimeUI({ setValue: true });
    renderCastUI();
    if (showToast !== false) toast('已重来 · 重新起卦 · 六爻落定后确定起卦');
  }

  function runDemoCast() {
    var c = state.cast;
    if (window.CClearDraft) window.CClearDraft();
    clearCastTimer();
    c.step = 0;
    c.built = null;
    c.confirmed = false;
    c.busy = false;
    c.tossed = [];
    c.when = new Date(DEMO_WHEN.getTime());
    blankCoins();
    updateCastTimeUI({ setValue: true });
    DEMO_LINES.forEach(function (yao) {
      c.tossed.push(yaoObj(valueOfYao(yao)));
    });
    c.step = 6;
    try {
      confirmCast();
      if (c.built) c.built.source = 'demo';
    } catch (err) {
      c.built = null;
      toast('排盘引擎未加载：请检查 vendor/liuyao.js');
    }
    renderCastUI();
  }

  function switchCastMode(mode) {
    if (['program', 'manual', 'pick'].indexOf(mode) < 0) mode = 'program';
    var modeChanged = state.cast.mode !== mode;
    state.cast.mode = mode;
    if (modeChanged) {
      startNewCastIfBuilt();state.cast.method=null;state.cast.bookInput=null;state.cast.yongShen=null;
    }
    $$('.modes button').forEach(function (b) {
      var on = b.dataset.mode === mode;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $$('.mode-pane').forEach(function (p) {
      var on = p.dataset.pane === mode;
      p.hidden = !on;
      if (on) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden', 'true');
    });
    renderCastUI();
  }

  function renderManual() {
    var box = $('#manualList');
    if (!box) return;
    var lines = state.cast.manual.lines;
    var html = '';
    for (var pos = 6; pos >= 1; pos--) {
      var cur = lines[pos - 1] || 'young_yang';
      html += '<div class="manual-row" data-pos="' + pos + '">' +
        '<span class="mlabel">' + CN[pos] + '爻</span>' +
        '<span class="mini-seg" role="group" aria-label="' + CN[pos] + '爻四象">' +
        MANUAL_OPTIONS.map(function (opt) {
          return '<button data-manual-yao="' + opt[0] + '" data-manual-pos="' + pos + '" aria-pressed="' + (cur === opt[0]) + '">' +
            '<span>' + opt[1] + '</span><span class="mv-n">' + opt[2] + '</span></button>';
        }).join('') +
        '</span></div>';
    }
    box.innerHTML = html;
  }
  function updateManualUI() {
    var lines = state.cast.manual.lines;
    $$('#manualList [data-manual-yao]').forEach(function (b) {
      var pos = Number(b.dataset.manualPos);
      b.setAttribute('aria-pressed', String(lines[pos - 1] === b.dataset.manualYao));
    });
    renderCastStage();
  }
  function setManualLine(pos, yao) {
    startNewCastIfBuilt();

    if (pos < 1 || pos > 6 || !LINE_TEXT[yao]) return;
    state.cast.manual.lines[pos - 1] = yao;
    updateManualUI();
  }
  function resetManual() {
    state.cast.manual.lines = DEMO_LINES.slice();
    renderManual();
    toast('逐爻录入已恢复为「水火既济」一例');
  }
  function buildFromManual() {
    var lines = state.cast.manual.lines.slice();
    if (!lines.every(function (y) { return !!y; })) { toast('请先为每一爻选择四象'); return; }
    /* v5 两段式：录入已在右侧逐爻落定，此处引导点「确定起卦」 */
    renderCastStage();
    var cf = $('#castConfirm');
    if (cf) {
      cf.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
      if (!still()) cf.focus({ preventScroll: true });
    }
    toast('六爻已录入 · 点右侧「确定起卦」生成完整卦体');
  }

  /* ===== 其它起卦法：时间 / 数字 / 报数 / 外应 ===== */
  var BAGUA_NUM = [
    { n: 1, name: '乾', bits: '111' }, { n: 2, name: '兑', bits: '110' },
    { n: 3, name: '离', bits: '101' }, { n: 4, name: '震', bits: '100' },
    { n: 5, name: '巽', bits: '011' }, { n: 6, name: '坎', bits: '010' },
    { n: 7, name: '艮', bits: '001' }, { n: 8, name: '坤', bits: '000' }
  ];
  function baguaOf(n) { return BAGUA_NUM[((Number(n) - 1) % 8 + 8) % 8]; }
  function hexBitsOf(upperN, lowerN) {
    var up = baguaOf(upperN), lo = baguaOf(lowerN);
    return lo.bits + up.bits;
  }
  function movingOfNumber(n) { return ((Number(n) - 1) % 6 + 6) % 6 + 1; }
  var ZHI12 = '子丑寅卯辰巳午未申酉戌亥';
  function lunarNumbers(date, opts) {
    var effective = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
    const lunar = beijingSolar(solarClock(effective,opts).date).getLunar();
    var yearZhi = String(beijingSolar(effective).getLunar().getYearInGanZhiExact()).charAt(1);
    const lunarMonth=Number(lunar.getMonth());
    var month = Math.abs(lunarMonth) || 1;
    var day = Number(lunar.getDay()) || 1;
    var hourZhi = String(lunar.getTimeZhi()).charAt(0);
    return {
      year: Math.max(1, ZHI12.indexOf(yearZhi) + 1), month: month, day: day,
      hour: Math.max(1, ZHI12.indexOf(hourZhi) + 1),
      yearZhi: yearZhi, leap:lunarMonth<0, monthCn: month, dayCn: day, hourZhi: hourZhi
    };
  }
  function castByTime(date) {
    var t = lunarNumbers(date || castDate(), state.astroOptions);
    var upperSum = t.year + t.month + t.day;
    var lowerSum = upperSum + t.hour;
    var upper = ((upperSum - 1) % 8) + 1;
    var lower = ((lowerSum - 1) % 8) + 1;
    var moving = movingOfNumber(lowerSum);
    return {
      type: 'time', label: '时间起卦',
      detail: '农历' + (t.leap?'闰':'') + t.month + '月' + t.day + '日 ' + t.hourZhi + '时（年支' + t.yearZhi + '）：上卦' + baguaOf(upper).name + '、下卦' + baguaOf(lower).name + '、动' + CN[moving] + '爻',
      upper: upper, lower: lower, moving: moving, bits: hexBitsOf(upper, lower)
    };
  }
  function castByNumbers(a, b, c) {
    var rawA = String(a == null ? '' : a).trim();
    var rawB = String(b == null ? '' : b).trim();
    var rawC = String(c == null ? '' : c).trim();
    var x = Number(rawA);
    if (!rawA || [rawA,rawB,rawC].some(v => v && (!Number.isSafeInteger(Number(v)) || Number(v)<=0)))
      throw new Error('数字需为可精确表示的正整数');
    if (!rawB && rawC) throw new Error('请先填写第二个数字');
    var y, z, detailNum;
    if (!rawB) {
      var digits = String(Math.floor(x));
      if (digits.length >= 2) {
        var half = Math.floor(digits.length / 2);
        var p1 = Math.max(1, Number(digits.slice(0, half)) || 1);
        var p2 = Math.max(1, Number(digits.slice(half)) || 1);
        x = p1; y = p2; z = Number(rawC || 0);
        detailNum = '单数拆卦 ' + digits + '（上' + p1 + ' / 下' + p2 + '）';
      } else {
        var t = lunarNumbers(castDate(), state.astroOptions);
        y = t.hour; z = Number(rawC || 0);
        detailNum = '单数配时 ' + Math.floor(x) + ' / ' + t.hourZhi + '时(' + y + ')';
      }
    } else {
      y = Number(rawB); z = Number(rawC || 0);
      detailNum = '数字 ' + Math.floor(x) + ' / ' + Math.floor(y) + (z ? ' / ' + Math.floor(z) : '');
    }
    var upper = ((Math.floor(x) - 1) % 8) + 1;
    var lower = ((Math.floor(y) - 1) % 8) + 1;
    var moving = movingOfNumber(x % 6 + y % 6 + z % 6);
    return {
      type: 'number', label: '数字起卦',
      detail: detailNum + '：上卦' + baguaOf(upper).name + '、下卦' + baguaOf(lower).name + '、动' + CN[moving] + '爻',
      upper: upper, lower: lower, moving: moving, bits: hexBitsOf(upper, lower)
    };
  }
  function castByReport(a, b, c) { var r = castByNumbers(a, b, c); r.type = 'report'; r.label = '报数起卦'; r.detail = r.detail.replace('数字', '报数'); return r; }
  function castByExternal(text) {
    var raw = String(text || '').replace(/[\s，。、；：,.!?！？；：'"“”‘’()（）\-—]/g, '');
    var len = Array.from(raw).length;
    if (!len) throw new Error('请填写外应内容');
    var upper = ((Math.ceil(len / 2) - 1) % 8) + 1;
    var lower = ((Math.max(1, len - Math.ceil(len / 2)) - 1) % 8) + 1;
    var moving = movingOfNumber(len);
    return {
      type: 'external', label: '外应起卦',
      detail: '外应「' + raw.slice(0, 12) + '」（' + len + ' 字）：上卦' + baguaOf(upper).name + '、下卦' + baguaOf(lower).name + '、动' + CN[moving] + '爻',
      upper: upper, lower: lower, moving: moving, bits: hexBitsOf(upper, lower)
    };
  }
  function applyCastMethod(meta) {
    var name = BITS_TO_NAME[meta.bits];
    if (!name) throw new Error('卦名映射失败');
    startNewCastIfBuilt();
    if(state.cast.bookInput){
      state.cast.manualDate=false;state.cast.manualMonth='';state.cast.manualDay='';
    }
    switchCastMode('pick');
    state.cast.bookInput=null;state.cast.yongShen=null;
    state.cast.pick = { name: name, moving: [meta.moving] };
    state.cast.method = { type: meta.type, label: meta.label, detail: meta.detail, bits: meta.bits, moving: meta.moving };
    updatePickUI();
    renderCastStage();
    confirmCast();
    toast(meta.label + ' · ' + name + ' · ' + CN[meta.moving] + '爻动');
  }
  window.CCastMethods = { time: castByTime, numbers: castByNumbers, report: castByReport, external: castByExternal, apply: applyCastMethod, bagua: baguaOf, hexBits: hexBitsOf };
  function openOtherCastDialog() {
    var d = CUI.dialog('其它起卦法',
      '<label for="ocMethod">起卦方法</label><select id="ocMethod">' +
      '<option value="time">时间起卦（农历年月日时）</option>' +
      '<option value="number">数字起卦（1–3 个数）</option>' +
      '<option value="report">报数起卦（随口报数）</option>' +
      '<option value="external">外应起卦（字数）</option></select>' +
      '<div id="ocNumber" style="display:none"><label>数字（正整数）</label><div style="display:flex;gap:8px"><input id="ocA" type="number" min="1" placeholder="数一" style="flex:1"><input id="ocB" type="number" min="1" placeholder="数二" style="flex:1"><input id="ocC" type="number" min="1" placeholder="数三（可空）" style="flex:1"></div></div>' +
      '<div id="ocText" style="display:none"><label for="ocTextVal">听到/看到的外应</label><input id="ocTextVal" placeholder="如：窗外三声鸟叫"></div>' +
      '<p class="c-muted" style="margin-top:8px;font-size:12px">仅生成卦体与动爻，月建日辰仍按打卦时间与历法设置计算。</p>',
      [{ value: 'cancel', label: '取消' }, { value: 'ok', label: '起卦', primary: true }]);
    var sel = d.el.querySelector('#ocMethod');
    var numBox = d.el.querySelector('#ocNumber');
    var txtBox = d.el.querySelector('#ocText');
    var syncOcBoxes = function () {
      var m = sel ? sel.value : 'time';
      if (numBox) numBox.style.display = (m === 'number' || m === 'report') ? 'block' : 'none';
      if (txtBox) txtBox.style.display = m === 'external' ? 'block' : 'none';
      numBox.querySelectorAll('input').forEach(input=>input.disabled=m!=='number'&&m!=='report');
      txtBox.querySelector('input').disabled=m!=='external';
    };
    if (sel) sel.addEventListener('change', syncOcBoxes);
    syncOcBoxes();
    const form=d.el.querySelector('form');
    const field=id=>form.querySelector('#'+id);
    form.addEventListener('input',e=>e.target.removeAttribute('aria-invalid'));
    form.addEventListener('submit',e=>{
      if(e.submitter?.value!=='ok')return;
      e.preventDefault();
      const method=sel.value;
      const a=field('ocA').value,b=field('ocB').value,c=field('ocC').value;
      try{
        let meta;
        if(method==='time')meta=castByTime(castDate());
        else if(method==='external')meta=castByExternal(field('ocTextVal').value);
        else{
          if(!a)throw new Error('请至少填写第一个正整数');
          meta=method==='report'?castByReport(a,b,c):castByNumbers(a,b,c);
        }
        d.el.close('ok');applyCastMethod(meta);
      }catch(err){
        const invalid=method==='external'?field('ocTextVal'):
          ['ocA','ocB','ocC'].map(field).find(x=>x.value&&!Number.isSafeInteger(Number(x.value)))||
          field(a&&!b&&c?'ocB':'ocA');
        invalid.setAttribute('aria-invalid','true');invalid.focus();
        toast(err.message||'起卦失败');
      }
    });
  }

  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#otherCastBtn')) { e.preventDefault(); openOtherCastDialog(); }
  }, true);
  function renderPick() {
    var box = $('#pickGrid');
    if (!box) return;
    box.innerHTML = HEX_LIST.map(function (name) {
      return '<button class="pick-btn" data-pick-name="' + esc(name) + '" aria-pressed="' + (state.cast.pick.name === name) + '">' + esc(name) + '</button>';
    }).join('');
    var moves = $('#pickMoves');
    if (moves) {
      var html = '';
      for (var pos = 1; pos <= 6; pos++) {
        var on = state.cast.pick.moving.indexOf(pos) >= 0;
        html += '<button data-pick-move="' + pos + '" aria-pressed="' + on + '">' + CN[pos] + '爻' + (on ? '动' : '') + '</button>';
      }
      moves.innerHTML = html;
    }
  }
  function updatePickUI() {
    $$('#pickGrid [data-pick-name]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.pickName === state.cast.pick.name));
    });
    $$('#pickMoves [data-pick-move]').forEach(function (b) {
      var on = state.cast.pick.moving.indexOf(Number(b.dataset.pickMove)) >= 0;
      b.setAttribute('aria-pressed', String(on));
      b.textContent = CN[Number(b.dataset.pickMove)] + '爻' + (on ? '动' : '');
    });
    renderCastStage();
  }
  function setPickName(name) {
    startNewCastIfBuilt();
    state.cast.method = null;

    if (!NAME_TO_BITS[name]) return;
    state.cast.pick.name = name;
    updatePickUI();
  }
  function togglePickMove(pos) {
    startNewCastIfBuilt();
    state.cast.method = null;

    var arr = state.cast.pick.moving;
    var i = arr.indexOf(pos);
    if (i >= 0) arr.splice(i, 1); else arr.push(pos);
    arr.sort(function (a, b) { return a - b; });
    updatePickUI();
  }
  function buildFromPick() {
    var name = state.cast.pick.name;
    var bits = NAME_TO_BITS[name];
    if (!bits) bits = NAME_TO_BITS['水火既济'];
    /* v5 两段式：所选卦与动爻已在右侧落定，此处引导点「确定起卦」 */
    renderCastStage();
    var cf = $('#castConfirm');
    if (cf) {
      cf.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
      if (!still()) cf.focus({ preventScroll: true });
    }
    toast('已选「' + name + '」· 点右侧「确定起卦」生成完整卦体');
  }

  function buildCaseFromBuilt(built, q, cat) {
    var now = built.when instanceof Date ? built.when : new Date();
    return {
      id: 'cy' + Date.now().toString(36),
      q: q, cat: cat,
      date: nowDateTime(now),
      castAt: now.toISOString(),
      astro: built.ctx.effectiveAstro || built.astro,
      monthJian: built.ctx.month, dayPillar: built.ctx.day, xunkong: built.ctx.xunkong,
      manualDate: !!built.ctx.manual, manualMonth: built.ctx.monthManual ? built.ctx.month : '',
      manualDay: built.ctx.dayManual ? built.ctx.day : '', ctxHour: built.ctx.hourPillar || '',
      castMode: built.source || 'program', astroRule: ASTRO_RULE,
      bookInput: state.cast.bookInput ? {...state.cast.bookInput} : null,
      castMethod: state.cast.method ? Object.assign({}, state.cast.method) : null,
      ruleset: rulesetGet(),
      yongShen: state.cast.yongShen ? Object.assign({}, state.cast.yongShen) : null,
      hex: built.hexName, change: built.changeName || '',
      moveText: built.moveText, movePos: built.move.slice(),
      palace: built.palace, shiText: built.shiText,
      shi: built.shi, ying: built.ying,
      primary: built.primary.slice(), changed: built.changed ? built.changed.slice() : null,
      lines: built.lines.slice(), changedLines: built.changedLines.slice(),
      chartRows: built.caseRows.map(function (r) { return Object.assign({}, r); }),
      bianRows: built.bianRows ? built.bianRows.map(function (r) { return Object.assign({}, r); }) : null,
      stars: built.stars || null,
      ctxMonth: built.ctx.month, ctxDay: built.ctx.day, ctxDayStem: built.ctx.dayStem,
      jingguo: '由排盘页存入 · ' + built.hexName + (built.changeName ? ' 之 ' + built.changeName : '') + ' · ' + (built.ctx.day || ''),
      result: '',
      revisit: true, source: '排盘存入', isNew: true, createdAt: now.getTime()
    };
  }

  async function handleSaveCase() {
    var mv = validateManual();
    if (!mv.ok) { toast('手动月建/日辰不合法，请先修正：' + (mv.month || mv.day)); return; }
    var input = $('#castQuestion');
    var hint = $('#saveHint');
    var q = input ? input.value.trim() : '';
    if (!q) {
      if (input) {
        input.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        input.focus({ preventScroll: false });
      }
      if (hint) {
        hint.textContent = '请先填写占问事由（必填）';
        hint.classList.add('is-error');
        hint.setAttribute('role', 'alert');
      }
      toast('占问事由必填');
      return;
    }
    if (!state.cast.built) { toast('请先确定起卦生成盘面'); return; }
    var cat = effectiveCategory();
    if (!cat) {
      var catSel = $('#castCategory');
      if (catSel) { catSel.classList.add('is-invalid'); catSel.setAttribute('aria-invalid', 'true'); catSel.focus(); }
      if (hint) { hint.textContent = '请先选择卦例分类'; hint.classList.add('is-error'); hint.setAttribute('role', 'alert'); }
      toast('请选择卦例分类');
      return;
    }
    rememberCat(cat);
    var gender = document.querySelector('#cSaveGender input:checked');
    if(window.CDraftMatches && !window.CDraftMatches()) { $('#saveHint').textContent='盘面已经改变，请确认当前笔记后再存入'; return; }
    if(astroRebuildTimer!==null)rebuildAstroNow();
    if(!state.cast.built){toast('请重新确认盘面');return}
    var caseObj = buildCaseFromBuilt(state.cast.built, q, cat);
    caseObj.gender = gender ? gender.value : '';
    var bgEl = $('#v100SmBackground');
    caseObj.background = bgEl ? bgEl.value.trim() : '';
    if (window.__plateDraw && typeof window.__plateDraw.exportData === 'function') {
      var drawData = window.__plateDraw.exportData();
      if (drawData && drawData.length) caseObj.drawings = drawData;
    }
    caseObj.note = ($('#cCastNotes') && $('#cCastNotes').value) || '';
    caseObj.jingguo = caseObj.note || caseObj.jingguo;
    const saveButton=$('#saveModalConfirm');
    if(saveButton?.disabled)return;
    if(saveButton)saveButton.disabled=true;
    try{if(!await addCase(caseObj))return}
    finally{if(saveButton)saveButton.disabled=false}
    state.lastSavedCaseId = caseObj.id;
    clearCaseFilters();
    var revisitBtn = $('#revisitOnly');
    if (revisitBtn) revisitBtn.setAttribute('aria-pressed', 'false');
    if (input) {
      input.value = '';
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
    }
    if (hint) { hint.textContent = '填写占问事由后可存入卦例。'; hint.classList.remove('is-error'); hint.removeAttribute('role'); }
    updateCaseTotals();
    renderHomePanels();
    renderCaseList();
    closeSaveModal(true);
    window.CSavedPendingQuestion?.();
    if (window.CClearDraft) window.CClearDraft();
    if (typeof window.__resetPlateMeta === 'function') window.__resetPlateMeta();
    toast('已存入卦例，可在卦例档案中查看');
    var scBtn = $('#saveCase');
    if (scBtn) setTimeout(function () { scBtn.focus({ preventScroll: true }); }, 60);
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('[data-case-edit]') && state.caseOpenId) {
      var ec = allCases().find(function (x) { return x.id === state.caseOpenId; });
      if (ec) editCaseDialog(ec);
      return;
    }
    if (e.target.closest('[data-case-export]') && state.caseOpenId) {
      var xc = allCases().find(function (x) { return x.id === state.caseOpenId; });
      if (xc) exportCaseFile(xc);
      return;
    }
    if (e.target.closest('[data-case-structured]') && state.caseOpenId) {
      var sc = allCases().find(function (x) { return x.id === state.caseOpenId; });
      if (sc) editCaseStructured(sc);
      return;
    }
    if (e.target.closest('[data-case-json]') && state.caseOpenId) {
      var jc = allCases().find(function (x) { return x.id === state.caseOpenId; });
      if (jc) exportCaseJson(jc);
      return;
    }
    if (e.target.closest('[data-case-recast]') && state.caseOpenId) {
      var rc = allCases().find(function (x) { return x.id === state.caseOpenId; });
      if (rc) reoccupyCase(rc);
      return;
    }
  });
  // 原生搜索框可能先后发出 input、search，中文组词结束后只应用一次。
  function bindSearch(input,apply){
    if(!input||input.dataset.bound)return;
    input.dataset.bound='1';
    let composing=false;
    const update=e=>{if(!composing&&!e.isComposing)apply(input.value)};
    input.addEventListener('compositionstart',()=>{composing=true});
    input.addEventListener('compositionend',e=>{composing=false;update(e)});
    input.addEventListener('input',update);
    input.addEventListener('search',update);
    input.addEventListener('keydown',e=>{
      if(composing||e.isComposing||e.keyCode===229)return;
      if(e.key==='Escape'&&input.value){
        e.preventDefault();input.value='';apply('');
      }
      if(e.key==='Enter'&&input.id==='caseQuery'){
        e.preventDefault();
        const first=$('#caseGroups [data-case]');
        if(first){first.click();if(window.innerWidth>980)first.focus()}
        else $('#resetCaseFilters')?.focus();
      }
    });
  }
  function bindCaseQuery() {
    const cq=$('#caseQuery');
    if(cq)cq.value=state.caseQuery||'';
    bindSearch(cq,value=>{state.caseQuery=value;renderCaseList()});
    bindSearch($('#bookQuery'),()=>renderShelfV5());
  }

  document.addEventListener('click', function (e) {
    if (!state.learnMode) return;
    var row = e.target.closest && e.target.closest('#plateTableRows .plate6-row');
    if (!row || !state.cast.built) return;
    cycleYongShen(Number(row.dataset.pos));
  });

  function loadAstroOptions() {
    var def = { trueSolar: false, longitude: 120, ziMode: '23' };
    try {
      var raw = JSON.parse(localStorage.getItem('liuyao.astroOpts') || 'null');
      if (raw && typeof raw === 'object') def = Object.assign(def, raw);
    } catch (e) {}
    if (!(Number(def.longitude)>=70 && Number(def.longitude)<=140)) { def.longitude=120; def.trueSolar=false; }
    state.astroOptions = def;
    return def;
  }
  function saveAstroOptions() {
    try { localStorage.setItem('liuyao.astroOpts', JSON.stringify(state.astroOptions)); } catch (e) {}
  }
  function syncAstroOptionUI() {
    var o = state.astroOptions || {};
    var cb = $('#castTrueSolar'), lon = $('#castLon'), zi = $('#castZiMode'), wrap = $('#castLonWrap');
    if (cb) cb.checked = !!o.trueSolar;
    if (lon) lon.value = o.longitude;
    if (zi) zi.value = o.ziMode || '23';
    if (wrap) wrap.hidden = !o.trueSolar;
  }

  window.CResetCast = function () {
    resetCast(false); resetManual();
    state.cast.pick.name = '水火既济'; state.cast.pick.moving = [];
    updatePickUI();
    if (window.CClearDraft) window.CClearDraft();
  };
  window.CRefreshHomeReading = renderHomeReading;
  window.CGetCastSnapshot = function () {
    var c=state.cast;
    return {version:2,when:c.when.toISOString(),mode:c.mode,lines:castStageLines(),
      tossed:c.tossed.map(function(y){return y.yao;}),manual:c.manual.lines.slice(),
      pick:{name:c.pick.name,moving:c.pick.moving.slice()},manualDate:c.manualDate,
      manualMonth:c.manualMonth,manualDay:c.manualDay,confirmed:!!c.built,
      method:c.method,bookInput:c.bookInput,whenManual:c.whenManual};
  };
  window.CRestoreCastSnapshot = function (saved) {
    if(!saved || !parseDate(String(saved.when).replace('T',' '))) return false;
    var valid=function(y){return ['young_yang','young_yin','old_yang','old_yin'].indexOf(y)>=0;};
    var c=state.cast;clearCastTimer();c.when=new Date(saved.when);c.built=null;c.busy=false;c.confirmed=false;
    c.tossed=(saved.tossed||[]).filter(valid).slice(0,6).map(function(y){return yaoObj(valueOfYao(y));});c.step=c.tossed.length;
    if(saved.manual && saved.manual.length===6 && saved.manual.every(valid))c.manual.lines=saved.manual.slice();
    if(saved.pick && NAME_TO_BITS[saved.pick.name])c.pick={name:saved.pick.name,moving:(saved.pick.moving||[]).filter(function(n){return n>=1&&n<=6;})};
    c.manualDate=!!saved.manualDate;c.manualMonth=saved.manualMonth||'';c.manualDay=saved.manualDay||'';
    renderManual();renderPick();switchCastMode(saved.mode);updateCastTimeUI({setValue:true});
    c.method=saved.method||null;c.bookInput=saved.bookInput||null;c.whenManual=!!saved.whenManual;
    updateCastTimeUI();
    if(saved.confirmed && castStageLines().every(valid))confirmCast(true);else renderCastUI();
    return true;
  };
  window.CApp = {
    toast:toast,cases:allCases,lessons:lessonsData,openLesson:openLesson,openReader:openReader,turn:turnPage,
    route:navigate,showMedia:switchMediaTab,playAudio:playSharedAudio,caseStatus:caseStatus,isSampleCase:isSampleCase,
    jumpToPage:function(i){if(Number.isFinite(i)&&i>=0&&i<R5.pages.length)jumpToPage(i);},
    findPageByText:function(q){var s=String(q||'').trim();if(s.length<2)return -1;for(var i=0;i<R5.pages.length;i++){var p=R5.pages[i]||{};var t=(p.paras||[]).join('')+' '+((p.flow||[]).map(function(f){return f.t==='chart'?((f.c&&f.c.title||'')+' '+(f.c&&f.c.meta||'')):'';}).join(''));if(t.indexOf(s)>=0)return i;}return -1;},
    flush:function(){
      if(!state.casesLoaded || writingCases || window.CRestoringData) throw new Error('请等待卦例读写完成');
      localStorage.setItem(STORAGE_KEY,JSON.stringify(persistPayload()));
    },
    updateCase:updateCaseRecord,recoverCase,
    saveDrawings:async function(id,drawings){
      const current = state.cases.find(c=>c.id===id);
      if (!current) return false;
      const next = state.cases.map(c=>c===current ? {...c,drawings} : c);
      if (!await commitCases(next)) return false;
      // 已打开的详情与复盘编辑器仍引用原记录。写入成功后才同步。
      current.drawings = drawings;
      return true;
    },
    catalog:function(){return BOOKS.map(function(b){var t=textOf(b.id)||textOf('book:'+b.id)||'';return {kind:'book',id:b.id,name:'《'+b.title+'》',text:t.length>200?t:''};}).concat(NOTES.map(function(n){return {kind:'note',id:n.id,name:n.title||n.name,text:textOf('note:'+n.id)||''};}));},
    reading:function(){
      var p=R5.pages[R5.page]||{},item=R5.item||{},anchor=CCore.anchorOf(R5.pages,R5.page),s=getSelection();
      if(s&&s.rangeCount){var range=s.getRangeAt(0),node=range.startContainer.nodeType===3?range.startContainer.parentElement:range.startContainer,body=node&&node.closest?node.closest('.pg-body'):null;
        if(body&&$('#bookSpread').contains(body)){var index=R5.page+(body.closest('#pageRight')?1:0),prefix=document.createRange();prefix.selectNodeContents(body);prefix.setEnd(range.startContainer,range.startOffset);anchor={offset:(R5.pages[index].start||0)+prefix.toString().length,quote:s.toString().slice(0,36),chart:false};}}
      return {item:{kind:item.kind,id:item.id,name:item.name},page:R5.page,anchor:anchor,chart:p.chart||(p.continuation?R5.pages[R5.page-1].chart:null)};
    },
    readerMatches:function(q){
      var matches=[];if(!q)return matches;
      R5.pages.forEach(function(p,i){if(p.continuation||p.indexOnly)return;var text=p.chart?[p.chart.title,p.chart.meta].concat(p.chart.rows.map(function(r){return r.raw||r.ben+r.bian;})).join(''):(p.paras||[]).join('');
        var at=text.indexOf(q);if(at>=0)matches.push({page:i,offset:(p.start||0)+at,snippet:text.slice(Math.max(0,at-25),at+q.length+65)});});return matches;
    },
    pageOfOffset:function(offset){return CCore.findAnchorPage(R5.pages,{offset:offset});},
    jumpAnchor:function(offset){jumpToPage(CCore.findAnchorPage(R5.pages,{offset:offset}));R5.focusAnchor={offset:offset,quote:'',chart:!!(R5.pages[R5.page]&&R5.pages[R5.page].chart)};saveReaderPos();},
    showLesson:function(item){if(!state.lessonOpen)window.CLessonListScroll=window.scrollY;state.lessonId=null;state.lessonOpen=true;state.readerOpen=false;setRoute('study',{noScroll:true});renderLesson(item);window.scrollTo(0,0);}
  };
  function bindCastControls() {
    loadAstroOptions();
    (function bindAstroOpts() {
      var cb = $('#castTrueSolar'), lon = $('#castLon'), zi = $('#castZiMode');
      function onChange() {
        if (!state.astroOptions) state.astroOptions = { trueSolar: false, longitude: 120, ziMode: '23' };
        if (cb?.checked && (!lon?.value || !lon.checkValidity())) {
          toast('经度需在东经 70 至 140 度之间，保留一位小数');
          syncAstroOptionUI(); return;
        }
        state.astroOptions.trueSolar = !!(cb && cb.checked);
        state.astroOptions.longitude = Number((lon && lon.value) || 120);
        state.astroOptions.ziMode = (zi && zi.value) || '23';
        saveAstroOptions();syncAstroOptionUI();
        if(state.cast.built && state.cast.method?.type==='time'){
          startNewCastIfBuilt();state.cast.method=null;
          updateCastTimeUI();toast('时间口径已更新，请重新使用时间起卦');return;
        }
        rebuildAstroNow();
        if(state.cast.built)toast('已按新时间口径更新盘面');
      }
      cb && cb.addEventListener('change', onChange);
      lon && lon.addEventListener('change', onChange);
      zi && zi.addEventListener('change', onChange);
      syncAstroOptionUI();
    })();
    var when = $('#castWhen');
    if (when) {
      when.value = toLocalInput(state.cast.when);
      when.addEventListener('change', applyCastWhen);
    }
    var manualToggle = $('#castManualToggle');
    if (manualToggle) manualToggle.addEventListener('click', toggleManualDate);
    ['castMonth', 'castDay'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('input', function () {
        state.cast.manualMonth = ($('#castMonth') && $('#castMonth').value ? $('#castMonth').value : '').trim();
        state.cast.manualDay = ($('#castDay') && $('#castDay').value ? $('#castDay').value : '').trim();
        startNewCastIfBuilt();
        updateCastTimeUI();
        scheduleAstroRebuild();
      });
    });
    var autoBtn = $('#castManualReset');
    if (autoBtn) autoBtn.addEventListener('click', function () {
      state.cast.manualDate = false;
      state.cast.manualMonth = '';
      state.cast.manualDay = '';
      rebuildAstroNow();
      toast('已恢复自动月建 / 日辰');
    });
    var manualList = $('#manualList');
    if (manualList) manualList.addEventListener('click', function (e) {
      var b = e.target.closest('[data-manual-yao]');
      if (!b) return;
      setManualLine(Number(b.dataset.manualPos), b.dataset.manualYao);
    });
    var pickGrid = $('#pickGrid');
    if (pickGrid) pickGrid.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick-name]');
      if (!b) return;
      setPickName(b.dataset.pickName);
    });
    var pickMoves = $('#pickMoves');
    if (pickMoves) pickMoves.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pick-move]');
      if (!b) return;
      togglePickMove(Number(b.dataset.pickMove));
    });
    updateCastTimeUI({ setValue: true });
    if (state.cast.built) renderCastUI();
  }

  /* ================= 卦例（IndexedDB，兼容旧版 localStorage） ================= */
  function loadCasesRaw() {
    try {
      var raw = JSON.parse(localStorage.getItem(CASE_KEY) || 'null');
      return Array.isArray(raw) ? raw : null;
    } catch (err) { return null; }
  }
  function saveCases() {
    if(window.CRestoringData)return true;
    try { window.CSaveCasesNow(state.cases);return true; }
    catch(e){toast('卦例尚未写入本机，请导出数据后释放空间');return false;}
  }
  function loadCasesFromStore(cb) {
    if (!window.CCaseStore) { cb(null); return; }
    CCaseStore.loadAll().then(function (rows) {
      CCaseStore.markReady();
      cb(Array.isArray(rows) ? rows : []);
    }).catch(function () { CCaseStore.markFailed(); cb(null); });
  }

  function ctxFromDate(d,options) {
    var a = computeAstro(d,options);
    return {
      date: d, astro: a, month: a.monthJian, day: a.dayPlain,
      hourPillar:a.hour,monthZhi:a.monthJian.charAt(1),dayZhi:a.dayPlain.charAt(1),
      dayStem: String(a.dayPlain || '甲').charAt(0), xunkong: a.xunkong, manual: false
    };
  }
  function linesFromCase(base) {
    var bits = (base.primary || []).join('');
    if (bits.length !== 6) bits = '101010';
    var lines = hexLines(bits);
    (base.movePos || []).forEach(function (pos) {
      if (pos >= 1 && pos <= 6) lines[pos - 1] = lines[pos - 1] === 'young_yang' ? 'old_yang' : 'old_yin';
    });
    return lines;
  }
  function enrichCase(base) {
    if (base && Array.isArray(base.chartRows) && base.astro) return base;
    if (!ENGINE) return base;
    try {
      var d = parseDate(base.date) || new Date();
      var lines = base.lines && base.lines.length === 6 ? base.lines.slice() : linesFromCase(base);
      var built = buildFullChart(lines, { source: base.source || 'seed', ctx: ctxFromDate(d) });
      return Object.assign({}, base, {
        astro: built.astro, lines: lines, changedLines: built.changedLines,
        chartRows: built.caseRows.map(function (r) { return Object.assign({}, r); }),
        bianRows: built.bianRows ? built.bianRows.map(function (r) { return Object.assign({}, r); }) : null,
        stars: built.stars || null,
        ctxMonth: built.ctx.month, ctxDay: built.ctx.day, ctxDayStem: built.ctx.dayStem,
        moveText: built.moveText, movePos: built.move.slice(), palace: built.palace,
        shiText: built.shiText, primary: built.primary, changed: built.changed,
        castAt: d.toISOString(), createdAt: d.getTime()
      });
    } catch (err) {
      return base;
    }
  }
  function initCases() {
    var list = loadCasesRaw();
    var oldSaved = Array.isArray(stored.savedCases) ? stored.savedCases : [];
    var oldEdits = stored.caseEdits && typeof stored.caseEdits === 'object' ? stored.caseEdits : {};
    var migrated = oldSaved.map(function (c) { return enrichCase(Object.assign({}, oldEdits[c.id] || {}, c)); });
    if (list) {
      var ids = {};
      list.forEach(function (c) { ids[c.id] = true; });
      state.cases = list.concat(migrated.filter(function (c) { return !ids[c.id]; }));
    } else {
      state.cases = BASE_CASES.map(function (c) {
        return enrichCase(Object.assign({}, c, oldEdits[c.id] || {}, { isSample: true }));
      }).concat(migrated);
    }
    loadCasesFromStore(async function (rows) {
      if (!rows) {
        toast('无法读取卦例库，已暂停写入。请重新打开书房');
        return;
      }
      const initialized = localStorage.getItem(CASE_KEY + '.initialized') === '1';
      if (rows.length || initialized) {
        state.cases = rows;
      } else {
        try {
          await CCaseStore.saveAll(state.cases);
          localStorage.removeItem(CASE_KEY);
        } catch (e) { toast('卦例初始化失败，已保留原始记录'); return; }
      }
      state.casesLoaded = true;
      updateCaseTotals(); renderCaseList(); renderHomePanels();
      if (state.caseOpenId) {
        const cur = state.cases.find(c => c.id === state.caseOpenId);
        if (cur) renderCaseDetail(cur);
      }
    });
  }
  async function commitCases(next) {
    if (writingCases) { toast('记录正在写入，请稍后重试'); return false; }
    writingCases = true;
    try {
      await window.CSaveCasesNow(next);
      state.cases = next;
      updateCaseTotals();
      return true;
    } catch (e) { toast('卦例未保存，请稍后重试'); return false; }
    finally { writingCases = false; }
  }
  function addCase(caseObj) { return commitCases([caseObj].concat(state.cases)); }

  const caseIndex=createCaseIndex(()=>state.cases,CATS12,parseDate);
  function allCases(){return caseIndex.all()}
  function caseCounts(){return caseIndex.counts()}

  let publishedCases;
  function updateCaseTotals() {
    var counts = caseCounts();
    var total = $('#caseTotal');
    var visit = $('#caseVisitTotal');
    if (state.casesLoaded && publishedCases!==state.cases) {
      publishedCases=state.cases;
      lastPage=null;
      renderStorageUsage();
      window.CCases?.refreshDrafts();
      document.dispatchEvent(new CustomEvent('liuyao:counts', { detail: counts.all }));
    }
    if (total) total.textContent = String(counts.all);
    if (visit) visit.textContent = String(counts.revisit);
  }

  let filterCounts;
  function renderCaseFilters() {
    var box = $('#caseFilters');
    if (!box) return;
    var counts = caseCounts();
    if(filterCounts===counts){
      for(const btn of box.querySelectorAll('[data-cat]')){
        btn.setAttribute('aria-pressed',String(btn.dataset.cat===state.caseFilter));
      }
    }else{
      filterCounts=counts;
      var items = [{ key: '全部', label: '全部', n: counts.all }];
      CATS12.forEach(function (cat) {
        items.push({ key: cat, label: cat, n: counts.cats[cat] || 0 });
      });
      /* 历史手填分类（非 12 类）也放筛选 */
      Object.keys(counts.cats).forEach(function (cat) {
        if (CATS12.indexOf(cat) >= 0) return;
        items.push({ key: cat, label: cat, n: counts.cats[cat] });
      });
      box.innerHTML = items.map(function (f) {
        return '<button class="filter" data-cat="' + esc(f.key) + '" aria-pressed="' +
          (state.caseFilter === f.key) + '">' + esc(f.label) + '<span class="n">' + f.n + '</span></button>';
      }).join('');
    }
    var revisitBtn = $('#revisitOnly');
    if (revisitBtn) revisitBtn.setAttribute('aria-pressed', String(state.revisitOnly));
  }

  function groupLabel(dateStr) {
    var d = parseDate(dateStr);
    if (!d) return '更早';
    var now = new Date();
    var diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
    if (diff <= 7) return '近七日';
    if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) return '本月';
    return '更早';
  }

  function miniHexHTML(binary, move) {
    if (!binary) return '';
    var out = '';
    for (var i = binary.length - 1; i >= 0; i--) {
      var pos = i + 1;
      var yin = binary[i] === 0;
      var mv = move && move.indexOf(pos) >= 0;
      out += '<i class="' + (yin ? 'yin' : '') + (mv ? ' move' : '') + '"></i>';
    }
    return '<span class="case-card-hexmini" aria-hidden="true">' + out + '</span>';
  }

  var CASE_OUTCOMES = ['待验证', '应验', '部分应验', '未应验'];
  function structuredBlockHTML(c) {
    if (!c) return '';
    var has = c.background || c.judgment || c.verifyPlan || c.outcome || (c.tags && c.tags.length);
    if (!has) return '';
    var parts = ['<section class="case-structured">'];
    parts.push('<h3>结构化记录</h3>');
    if (c.outcome) parts.push('<p><b>结果：</b>' + esc(c.outcome) + '</p>');
    if (c.background) parts.push('<p><b>背景：</b>' + esc(c.background) + '</p>');
    if (c.judgment) parts.push('<p><b>当时判断：</b>' + esc(c.judgment) + '</p>');
    if (c.verifyPlan) parts.push('<p><b>验证点：</b>' + esc(c.verifyPlan) + '</p>');
    if (c.tags && c.tags.length) parts.push('<p><b>标签：</b>' + c.tags.map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join(' ') + '</p>');
    parts.push('</section>');
    return parts.join('');
  }
  function editCaseStructured(c) {
    var outcomes = CASE_OUTCOMES.map(function (o) { return '<option' + (o === (c.outcome || '待验证') ? ' selected' : '') + '>' + o + '</option>'; }).join('');
    var html = '<label for="csBackground">占事背景</label><textarea id="csBackground" rows="2">' + esc(c.background || '') + '</textarea>' +
      '<label for="csJudgment">当时判断（先写判断再验）</label><textarea id="csJudgment" rows="3">' + esc(c.judgment || '') + '</textarea>' +
      '<label for="csVerify">验证点（怎么算应/不应）</label><textarea id="csVerify" rows="2">' + esc(c.verifyPlan || '') + '</textarea>' +
      '<label for="csOutcome">结果</label><select id="csOutcome">' + outcomes + '</select>' +
      '<label for="csTags">标签（逗号分隔）</label><input id="csTags" value="' + esc((c.tags || []).join('，')) + '">';
    var d = CUI.dialog('结构化记录', html, [{ value: 'cancel', label: '取消' }, { value: 'save', label: '保存', primary: true }]);
    d.result.then(async function (res) {
      if (res.value !== 'save' || !res.form) return;
      const latest=state.cases.find(row=>row.id===c.id);
      if(!latest){toast('卦例已不存在');return}
      var next = Object.assign({}, latest, {
        background: res.form.querySelector('#csBackground').value.trim(),
        judgment: res.form.querySelector('#csJudgment').value.trim(),
        verifyPlan: res.form.querySelector('#csVerify').value.trim(),
        outcome: res.form.querySelector('#csOutcome').value,
        tags: res.form.querySelector('#csTags').value.split(/[,，]/).map(function (x) { return x.trim(); }).filter(Boolean)
      });
      if (await updateCaseRecord(next)) toast('结构化记录已保存');
    });
  }
  function exportCaseJson(c) {
    /* A case export must retain every recorded calculation input and result. */
    var data = Object.assign({ exportFormat: 'liuyao-case', exportVersion: 2 }, c);
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = '卦例-' + (c.date || '').replace(/[^0-9]/g, '').slice(0, 12) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出结构化 JSON');
  }

  async function updateCaseRecord(next) {
    if (!state.cases.some(c => c.id === next.id)) return false;
    const rows = state.cases.map(c => c.id === next.id ? next : c);
    if (!await commitCases(rows)) return false;
    renderCaseList(); renderHomePanels();
    if (state.caseOpenId === next.id) renderCaseDetail(next);
    return true;
  }
  function casePlainText(c) {
    var lines = [];
    lines.push('《六爻书房》卦例');
    lines.push('事由：' + (c.q || ''));
    lines.push('分类：' + (c.cat || '') + (c.gender ? ' · ' + c.gender + '测' : ''));
    lines.push('起卦时间：' + (c.date || ''));
    lines.push('起卦方式：' + (c.castMode || '') + (c.castMethod && c.castMethod.method ? ' · ' + c.castMethod.method : ''));
    var a = c.astro || {};
    lines.push('四柱：' + [a.year, a.month, a.day, a.hour].filter(Boolean).join(' '));
    lines.push('月建：' + (c.monthJian || '') + ' · 日辰：' + (c.dayPillar || '') + ' · 旬空：' + (c.xunkong || ''));
    if (c.manualDate || c.manualMonth || c.manualDay) lines.push('手动调整：' + [c.manualMonth ? '月建 '+c.manualMonth : '',c.manualDay ? '日辰 '+c.manualDay : ''].filter(Boolean).join(' · '));
    if (c.yongShen) lines.push('用神：' + c.yongShen.role + ' · ' + ['', '初', '二', '三', '四', '五', '上'][c.yongShen.pos] + '爻');
    lines.push('卦：' + (c.hex || '') + (c.change ? ' 之 ' + c.change : '（静卦）') + ' · ' + (c.palace || '') + ' · ' + (c.shiText || '') + ' · ' + (c.moveText || ''));
    lines.push('');
    lines.push('本卦：');
    (c.chartRows || []).forEach(function (r, i) {
      lines.push((['初', '二', '三', '四', '五', '上'][i] || '') + '爻 ' + [r.beast, r.kin, (r.stem || '') + (r.branch || ''), r.el, r.shi ? r.shi : '', r.kong ? '空' : '', r.moving ? '动' : '', r.fu ? '伏' + r.fu : ''].filter(Boolean).join(' '));
    });
    if (c.bianRows && c.bianRows.length) {
      lines.push('');
      lines.push('变卦：');
      c.bianRows.forEach(function (r, i) {
        lines.push((['初', '二', '三', '四', '五', '上'][i] || '') + '爻 ' + [r.kin, (r.stem || '') + (r.branch || ''), r.el, r.kong ? '空' : ''].filter(Boolean).join(' '));
      });
    }
    if (c.stars && c.stars.length) {
      lines.push(''); lines.push('神煞：');
      c.stars.forEach(function (s) { lines.push(s.name + '：' + (s.branches || []).join('、') + (s.hits && s.hits.length ? ' · 本卦命中 ' + s.hits.join('、') : '') + (s.bianHits && s.bianHits.length ? ' · 变卦命中 ' + s.bianHits.join('、') : '')); });
    }
    if (c.jingguo) { lines.push(''); lines.push('当时记录：' + c.jingguo); }
    if(c.bookInput)lines.push('原书记载：'+bookSourceLabel(c.bookInput));
    if(c.castMethod?.detail)lines.push('起卦方法：'+c.castMethod.detail);
    lines.push('回访状态：'+caseStatus(c));
    if(c.followUpAt)lines.push('计划回访：'+c.followUpAt);
    for(const item of CCases.history(c)){
      const date=Number.isFinite(item.at)?new Date(item.at).toLocaleString('zh-CN'):'既有记录';
      lines.push('反馈（'+date+'）：'+item.text);
    }
    if (c.reviewNote) { lines.push(''); lines.push('复盘：' + c.reviewNote); }
    if (c.background) { lines.push(''); lines.push('背景：' + c.background); }
    if (c.judgment) { lines.push('当时判断：' + c.judgment); }
    if (c.verifyPlan) { lines.push('验证点：' + c.verifyPlan); }
    if (c.outcome) { lines.push('结果：' + c.outcome); }
    if (c.tags && c.tags.length) { lines.push('标签：' + c.tags.join('、')); }
    return lines.join('\n');
  }
  function exportCaseFile(c) {
    var text = casePlainText(c);
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '卦例-' + (c.date || '').replace(/[^0-9]/g, '').slice(0, 12) + '-' + (c.hex || '') + '.txt';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('已导出单条卦例');
  }
  function editCaseDialog(c) {
    var cats = [...new Set([...CATS12,c.cat].filter(Boolean))].map(function (x) { return '<option' + (x === c.cat ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
    var d = CUI.dialog('编辑卦例', '<label for="ecQ">占问事由</label><input id="ecQ" value="' + esc(c.q || '') + '">' +
      '<label for="ecCat">分类</label><select id="ecCat">' + cats + '</select>' +
      '<label for="ecGender">性别</label><select id="ecGender"><option value="">未记录</option><option value="男"' + (c.gender === '男' ? ' selected' : '') + '>男测</option><option value="女"' + (c.gender === '女' ? ' selected' : '') + '>女测</option></select>' +
      '<label for="ecBg">占问背景</label><textarea id="ecBg" rows="3" placeholder="记录事情缘由、当下处境或起卦背景">' + esc(c.background || '') + '</textarea>',
      [{ value: 'cancel', label: '取消' }, { value: 'save', label: '保存', primary: true }]);
    const form=d.el.querySelector('form'),q=form.querySelector('#ecQ');
    const save=form.querySelector('[value=save]');
    q.focus();q.select();
    q.addEventListener('input',()=>q.removeAttribute('aria-invalid'));
    form.addEventListener('submit',async e=>{
      if(e.submitter?.value!=='save')return;
      e.preventDefault();
      if(save.disabled)return;
      if(!q.value.trim()){
        q.setAttribute('aria-invalid','true');q.focus();toast('占问事由不能为空');return;
      }
      const current=state.cases.find(row=>row.id===c.id);
      if(!current||['q','cat','gender','background'].some(key=>current[key]!==c[key])){
        toast('这条卦例已经变化，请核对后再编辑');return;
      }
      save.disabled=true;
      try{
        const next={...current,q:q.value.trim(),cat:form.querySelector('#ecCat').value,
          gender:form.querySelector('#ecGender').value,background:form.querySelector('#ecBg').value.trim()};
        if(await updateCaseRecord(next)){
          d.el.close('save');toast('卦例已更新');$('#caseDetail [data-case-edit]')?.focus({preventScroll:true});
        }
      }finally{save.disabled=false}
    });
  }
  function reoccupyCase(c) {
    navigate('cast');
    setTimeout(function () {
      var q = $('#castQuestion');
      if (q) { q.value = c.q || ''; q.dispatchEvent(new Event('input', { bubbles: true })); }
      var cat = $('#castCategory');
      if (cat && c.cat) cat.value = c.cat;
      toast('已带入原问题与分类，摇完可对照旧卦');
    }, 180);
  }

  const CASE_PAGE_SIZE=80;
  let visibleCases=CASE_PAGE_SIZE,lastFilters,lastPage;
  function syncCaseSelection(box){
    const prev=box.querySelector('[data-case].is-selected');
    if(prev?.dataset.case===state.caseOpenId)return;
    prev?.classList.remove('is-selected');
    prev?.setAttribute('aria-current','false');
    if(state.caseOpenId){
      const next=box.querySelector('[data-case="'+CSS.escape(String(state.caseOpenId))+'"]');
      next?.classList.add('is-selected');
      next?.setAttribute('aria-current','true');
    }
  }
  function renderCaseList({routing=false}={}) {
    if(state.route!=='case')return;
    var box = $('#caseGroups');
    if (!box) return [];
    const names=state.revisitOnly?['已逾期','今日回访','后续回访','未定日期']:['近七日','本月','更早'];
    const groups=Object.fromEntries(names.map(name=>[name,[]]));
    const today=followUpToday();
    const qq = String(state.caseQuery || '').trim().toLowerCase();
    const filters=JSON.stringify([qq,state.caseFilter,state.revisitOnly]);
    if(lastFilters!==filters){visibleCases=CASE_PAGE_SIZE;lastFilters=filters}
    if(!qq&&lastPage?.query)caseIndex.releaseSearch();
    const matches=caseIndex.filtered(qq,state.caseFilter,state.revisitOnly);
    if(state.caseOpenId&&!matches.some(row=>row.id===state.caseOpenId))closeCaseDetail();
    const day=new Date().toDateString();
    if(lastPage?.rows===state.cases && lastPage.filters===filters && lastPage.day===day &&
       lastPage.limit===visibleCases){
      syncCaseSelection(box);
      return matches;
    }
    renderCaseFilters();
    $('#caseMatchCount').textContent='找到 '+matches.length+' 条卦例，已显示 '+Math.min(matches.length,visibleCases)+' 条';
    if(lastPage?.filters!==filters)box.scrollTop=0;
    lastPage={rows:state.cases,filters,query:qq,day,limit:visibleCases};
    matches.slice(0,visibleCases).forEach(function(c){
      const g=state.revisitOnly?followUpGroup(c,today):groupLabel(c.date);
      groups[g].push(c);
    });
    var html = '';
    names.forEach(function (key) {
      var list = groups[key];
      if (!list.length) return;
      html += '<div class="case-group">' +
        '<div class="case-group-head"><span>' + key + '</span><span class="num">' + list.length + '</span></div>' +
        list.map(function (c, ci) {
          var isCur = state.caseOpenId === c.id;
          const badgeText=caseStatus(c,today);
          return '<button class="case-card reveal' + (isCur ? ' is-selected' : '') + '" data-case="' + esc(c.id) + '" data-cast-date="'+esc(c.date||'')+'" data-follow-up="'+esc(c.followUpAt||'')+'" aria-current="' + (isCur ? 'true' : 'false') + '" style="--ri:' + (ci % 3) + '">' +
            '<span class="case-card-date"><span class="d num">' + shortDate(c.date) + '</span><span class="w">' + weekdayCN(c.date) + '</span></span>' +
            '<span class="case-card-main"><span class="case-card-q">' + (c.fav ? '<i class="case-fav-dot" title="已收藏">藏</i>' : '') + (isSampleCase(c) ? '<small class="case-sample">示例</small>' : '') + esc(c.q) + '</span><span class="case-card-hex">' +
              esc(c.hex) + (c.change ? ' 之 ' + esc(c.change) : '') + ' · ' + esc(c.moveText || '静卦') +
              (c.isNew ? ' · 新存入' : '') + '</span></span>' +
            miniHexHTML(c.primary, c.movePos) +
            '<span class="case-card-side"><span class="cat">' + esc(c.cat) + '</span><span class="visit' +
              (c.revisit ? '' : ' done') + '">' + esc(badgeText) + '</span></span>' +
            '</button>';
        }).join('') +
        '</div>';
    });
    if (!html) {
      html = state.cases.length
        ? '<div class="case-empty"><b>没有符合条件的卦例</b><button type="button" class="btn btn-sm" id="resetCaseFilters">清空搜索和筛选</button></div>'
        : '<div class="case-empty"><b>还没有卦例</b>可在排盘页保存新卦例，或到设置中找回最近删除的记录。</div>';
    }
    if(matches.length>visibleCases)html+='<button class="btn btn-sm" id="moreCases" type="button">继续显示（剩余 '+(matches.length-visibleCases)+' 条）</button>';
    box.innerHTML = html;
    $('#resetCaseFilters')?.addEventListener('click',()=>{
      clearCaseFilters();renderCaseList();$('#caseQuery')?.focus();
    });
    $('#moreCases')?.addEventListener('click',()=>{
      const first=visibleCases;
      visibleCases+=CASE_PAGE_SIZE;renderCaseList();
      box.querySelectorAll('[data-case]')[first]?.focus();
    });
    if(!routing)armReveals();
    return matches;
  }

  function hexBigHTML(binary, move) {
    if (!binary) return '';
    var out = '';
    for (var i = binary.length - 1; i >= 0; i--) {
      var pos = i + 1;
      var yin = binary[i] === 0;
      var mv = move && move.indexOf(pos) >= 0;
      out += '<i class="' + (yin ? 'yin' : '') + (mv ? ' move' : '') + '"></i>';
    }
    return '<div class="hex-big">' + out + '</div>';
  }

  function caseLinesHTML(caseObj) {
    var rows = caseObj.chartRows || [];
    if (!rows.length) return '';
    var html = '<div class="detail-hex-lines"><div class="dhl-head"><span>六爻</span><span class="num">' + esc(caseObj.moveText || '静卦') + '</span></div>';
    for (var i = 5; i >= 0; i--) {
      var r = rows[i];
      if (!r) continue;
      var tags = '';
      if (r.shi) tags += '<span class="dl-tag is-shi">' + esc(r.shi) + '</span>';
      if (r.moving) tags += '<span class="dl-tag is-move">动</span>';
      if (r.kong) tags += '<span class="dl-tag">空</span>';
      html += '<div class="detail-line-row">' +
        '<span class="dl-god">' + esc(r.beast || '') + '</span>' +
        '<div class="dl-main"><b>' + esc(r.kin || '') + ' ' + esc((r.stem || '') + (r.branch || '') + (r.el || '')) + '</b>' +
        (tags ? '<span class="dl-tags">' + tags + '</span>' : '') +
        (r.fu ? '<span class="dl-sub">伏 ' + esc(r.fu) + '</span>' : '') +
        (r.change ? '<span class="dl-sub">变 ' + esc(r.change) + '</span>' : '') +
        '</div></div>';
    }
    return html + '</div>';
  }

  function openCase(id) {
    var found = state.cases.find(c=>c.id===id);
    if (!found) return;
    state.lastCaseFocusId = id;
    if (state.route !== 'case') {
      setRoute('case', { keepDetail: true });
    }
    renderCaseDetail(found);
    renderCaseList();
    if(window.innerWidth<=980)$('#caseDetail [data-case-back]')?.focus({preventScroll:true});
  }

  /* ===== v5 卦例详情：左侧缩放完整卦盘（本+变全 6 爻 + 星煞） ===== */
  function caseBianRows(caseObj) {
    if (caseObj.bianRows && caseObj.bianRows.length) return caseObj.bianRows;
    if (!ENGINE) return null;
    var lines = (caseObj.lines && caseObj.lines.length === 6) ? caseObj.lines.slice() : linesFromCase(caseObj);
    var move = caseObj.movePos || [];
    if (!move.length) return null;
    try {
      var info = ENGINE.getHexagramInfo(lines);
      var bianLines = ENGINE.getTransformedHexagram({ lines: lines }).lines;
      var bianShiIdx = -1;
      try { bianShiIdx = ENGINE.getHexagramInfo(bianLines).shiIndex; } catch (err) { /* noop */ }
      var day = (caseObj.dayPillar || '甲子').charAt(0);
      var bianChart = ENGINE.getNaJiaData({ lines: bianLines }, parseDate(caseObj.date) || new Date(), day, info.palaceElement);
      var xk = caseObj.xunkong || '';
      return bianChart.map(function (braw, j) {
        return {
          pos: j + 1, beast: String(braw.sixGod || '').replace('腾蛇', '螣蛇'), yin: bianLines[j] !== 'young_yang',
          moving: false, shi: j === bianShiIdx ? '世' : (j === ((bianShiIdx + 3) % 6) ? '应' : ''), fu: '', change: '',
          kong: String(xk).indexOf(braw.branch) >= 0,
          displayKin: braw.liuQin + ' ' + braw.stem + braw.branch + braw.fiveElement,
          kin: braw.liuQin, stem: braw.stem, branch: braw.branch, el: braw.fiveElement
        };
      });
    } catch (err) { return null; }
  }
  function caseStars(caseObj) {
    if (caseObj.stars && caseObj.stars.length) return caseObj.stars;
    var rows = caseObj.chartRows || [];
    if (!rows.length) return null;
    var day = caseObj.dayPillar || caseObj.ctxDay || '甲子';
    var month = caseObj.monthJian || caseObj.ctxMonth || '甲子';
    try {
      return starCalc({ dayStem: day.charAt(0), dayZhi: day.charAt(1), monthZhi: month.charAt(1) }, rows, caseBianRows(caseObj));
    } catch (err) { return null; }
  }
  function miniPlateHTML(caseObj, bianRows, stars) {
    var astro = caseObj.astro || {};
    var pillarList = [astro.year, astro.month, astro.day, astro.hour].filter(Boolean);
    var pLabels = ['年柱', '月柱', '日柱', '时柱'];
    var pillars = pillarList.join(' ');
    var pillarsCardsHTML = pLabels.map(function (lb, idx) {
      var val = (pillarList[idx] || '—').replace(/[年月日时]$/, '');
      return '<div class="pillar-card"><span class="pc-k">' + lb + '</span><b class="pc-v">' + esc(val || '—') + '</b></div>';
    }).join('');
    /* 旧种子卦例缺月建/日辰/旬空：按起卦时间回填 */
    var mj = caseObj.monthJian, dp = caseObj.dayPillar, xk = caseObj.xunkong;
    if (!mj || !dp || !xk) {
      var fd = parseDate(caseObj.date) || new Date();
      var fa = computeAstro(fd);
      if (!mj) mj = fa.monthJian;
      if (!dp) dp = fa.dayPlain;
      if (!xk) xk = fa.xunkong;
    }
    var benPalaceCn = ((caseObj.palace || '').split('宫')[0] || '—') + '宫';
    var palacePureKey = (caseObj.palace || '').split('宫')[0] || '';
    var pureBitsMap = { '乾': '111111', '兑': '110110', '离': '101101', '震': '100100', '巽': '011011', '坎': '010010', '艮': '001001', '坤': '000000' };
    var pureChartFallback = null;
    var pureBitsFallback = pureBitsMap[palacePureKey] || '';
    if (pureBitsFallback && ENGINE) {
      try {
        var elMap = { '乾': '金', '兑': '金', '离': '火', '震': '木', '巽': '木', '坎': '水', '艮': '土', '坤': '土' };
        pureChartFallback = ENGINE.getNaJiaData({ lines: hexLines(pureBitsFallback) }, parseDate(caseObj.date) || new Date(), caseObj.ctxDayStem || (dp ? dp.charAt(0) : '甲'), elMap[palacePureKey] || '金');
      } catch (e) { pureChartFallback = null; }
    }
    var rowsH = '';
    for (var p = 6; p >= 1; p--) {
      var r = (caseObj.chartRows && caseObj.chartRows[p - 1]) ? Object.assign({}, caseObj.chartRows[p - 1]) : null;
      if (r && !r.fullFu && pureChartFallback && pureChartFallback[p - 1]) {
        var pcf = pureChartFallback[p - 1];
        r.fullFu = pcf.liuQin + ' ' + pcf.stem + pcf.branch + pcf.fiveElement;
        r.fuYin = pureBitsFallback.charAt(p - 1) === '0';
        r.fuKin = pcf.liuQin;
        r.fuGz = pcf.stem + pcf.branch;
        r.fuEl = pcf.fiveElement;
      }
      rowsH += plate6RowHTML(p, r, bianRows ? bianRows[p - 1] : null);
    }
    var benFlags = hexFlagsOf(caseObj.hex, caseObj.palace);
    var bianHead = '无变卦';
    if (bianRows && caseObj.change) {
      var bianPalaceCn = '—宫', bianFlags = [];
      try {
        var bi = ENGINE.getHexagramInfo(caseObj.lines && caseObj.lines.length === 6 ? caseObj.lines : linesFromCase(caseObj));
        var bl = ENGINE.getTransformedHexagram({ lines: (caseObj.lines && caseObj.lines.length === 6 ? caseObj.lines : linesFromCase(caseObj)) }).lines;
        var bi2 = ENGINE.getHexagramInfo(bl);
        bianPalaceCn = (PALACE_CN[bi2.palaceName] || '—') + '宫';
        bianFlags = hexFlagsOf(caseObj.change, (PALACE_CN[bi2.palaceName] || '—') + '宫 · ' + shiLabel(bi2) +
          (bi2.isYouHun ? ' · 游魂' : '') + (bi2.isGuiHun ? ' · 归魂' : ''));
      } catch (err) { /* noop */ }
      bianHead = hexHeadLabel(bianPalaceCn, caseObj.change, bianFlags);
    }
    return '<aside class="mini-plate" aria-label="当时完整卦盘">' +
      '<div class="mp-head"><div><div class="mp-name">' + esc(caseObj.hex) + (caseObj.change ? ' → ' + esc(caseObj.change) : '') + '</div>' +
      '<div class="mp-sub">' + esc(caseObj.moveText || '静卦') + ' · ' + esc(caseObj.palace || '') + ' · ' + esc(caseObj.shiText || '') + '</div></div></div>' +
      '<div class="ph6-time mp-time">公历 <b>' + esc(caseObj.date || '—') + '</b></div>' +
      '<div class="case-pillars-row"><div class="plate-pillars-grid mini-pillars">' + pillarsCardsHTML + '</div><div class="xunkong-badge"><span class="xk-k">旬空</span><b class="xk-v">' + esc(String(xk || '—').split('').join(' ')) + '</b></div></div>' +
      '<div class="ph6-pillars mp-pillars sr-only"><span>四柱 <b>' + esc(pillars || '—') + '</b></span>' +
      '<span>月建 <b>' + esc(mj || '—') + '</b></span>' +
      '<span>日辰 <b>' + esc(dp || '—') + '</b></span>' +
      '<span>旬空 <b>' + esc(xk || '—') + '</b></span></div>' +
      (stars && stars.length ? '<div class="ph6-stars mp-stars"><span class="ph6-stars-k">神煞</span><span class="ph6-stars-v">' + starRowsHTML(stars) + '</span></div>' : '') +
      '<div class="plate6-scroll" tabindex="0" aria-label="六爻卦盘滚动区"><div class="plate6 mini" role="table" aria-label="本卦与变卦六爻">' +
      '<div class="plate6-head" role="row"><span class="p6-pos-h p6-pos" role="columnheader">爻位</span><span class="p6-fu-col" role="columnheader">伏卦 · ' + esc(benPalaceCn) + '</span><span class="p6-beast" role="columnheader">六神</span>' +
      '<span class="p6-col" role="columnheader"><b>' + hexHeadLabel(benPalaceCn, caseObj.hex, benFlags) + '</b></span>' +
      '<span class="p6-beast p6-movecol" role="columnheader" aria-label="动爻">动</span>' +
      '<span class="p6-col" role="columnheader"><b>' + bianHead + '</b></span></div>' +
      '<div class="plate6-rows" role="rowgroup">' + rowsH + '</div>' +
      '</div></div>' +
      '<div class="reader-annot-note" style="margin-top:10px">只呈现要素，不作吉凶结论</div>' +
      '</aside>';
  }

  function renderCaseDetail(caseObj) {
    var detail = $('#caseDetail');
    var list = $('#caseListWrap');
    if (!detail || !caseObj) return;
    state.caseOpenId = caseObj.id;
    var wideSplit = window.innerWidth > 980;
    if (list) list.hidden = !wideSplit;
    detail.hidden = false;
    var hasResult = !!(caseObj.result && caseObj.result.trim());
    var bianRows = caseBianRows(caseObj);
    var stars = caseStars(caseObj);
    detail.innerHTML =
      '<div class="detail-top">' +
        '<button class="btn btn-ghost btn-sm detail-back-mobile" data-case-back>← 返回列表</button>' +
        '<div class="detail-top-right">' +
          '<button type="button" class="case-seal-btn' + (caseObj.fav ? ' is-fav' : '') + '" data-case-fav data-id="' + esc(caseObj.id) + '" aria-pressed="' + (caseObj.fav ? 'true' : 'false') + '" title="' + (caseObj.fav ? '已盖「藏」印 · 点击取消收藏' : '点击收藏此卦（落朱砂「藏」印）') + '">' +
            '<span class="cs-stamp" aria-hidden="true">藏</span>' +
            '<span class="cs-txt">' + (caseObj.fav ? '已藏' : '收藏') + '</span>' +
          '</button>' +
          '<button class="btn btn-ghost btn-sm" data-case-edit>编辑</button>' +
          '<button class="btn btn-ghost btn-sm" data-case-export>导出</button>' +
          '<button class="btn btn-ghost btn-sm" data-case-recast>再占</button>' +
          '<button class="btn btn-ghost btn-sm" data-case-structured>结构化</button>' +
          '<button class="btn btn-ghost btn-sm" data-case-json>JSON</button>' +
        '</div>' +
      '</div>' +
      '<header class="detail-head">' +
        '<div class="detail-head-row">' +
          '<div>' +
            '<span class="detail-cat">' + esc(caseObj.cat) + ' · ' + esc(caseObj.date) + (' · ' + esc(caseStatus(caseObj))) + '</span>' +
            '<h1 class="detail-title" tabindex="-1">' + esc(caseObj.q) + '</h1>' +
          '</div>' +
          '<button class="btn btn-sm" data-edit-result>' + (hasResult ? '补充反馈' : '补记结果') + '</button>' +
        '</div>' +
        '<div class="detail-meta">' +
          '<span>卦象 <b>' + esc(caseObj.hex) + (caseObj.change ? ' 之 ' + esc(caseObj.change) : '') + '</b></span>' +
          '<span>动爻 <b>' + esc(caseObj.moveText || '静卦') + '</b></span>' +
        '</div>' +
      '</header>' +
      structuredBlockHTML(caseObj) +
      '<div class="result-editor" id="resultEditor" hidden>' +
        '<label class="field-label" for="resultText">反馈内容（可仅调整回访安排）</label>' +
        '<textarea id="resultText" placeholder="记录实际结果与回访结论；只写事实，不写吉凶判断。">' + esc(caseObj.result || '') + '</textarea>' +
        '<div class="result-editor-row">' +
          '<label class="switch"><input type="checkbox" id="keepRevisit"' + (caseObj.revisit ? ' checked' : '') + '> <span>仍标记待回访</span></label>' +
          '<div class="result-editor-actions">' +
            '<button class="btn btn-ghost btn-sm" data-cancel-result>取消</button>' +
            '<button class="btn btn-primary btn-sm" data-save-result data-id="' + esc(caseObj.id) + '">保存</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="case-detail-v5">' +
        miniPlateHTML(caseObj, bianRows, stars) +
        '<div class="case-record">' +
          (caseObj.background ? '<div class="detail-section"><h3>占问背景</h3><p>' + esc(caseObj.background) + '</p></div>' : '') +
          '<div class="detail-section"><h3>当时记录</h3><p' + (caseObj.jingguo ? '' : ' class="is-empty"') + '>' + esc(caseObj.jingguo || '待补记。') + '</p></div>' +
          '<div class="detail-timeline" aria-label="时间线">' +
            '<div class="tl-item is-done"><span class="tl-dot" aria-hidden="true"></span>' +
              '<div class="tl-k">起卦 <span class="num">' + esc(caseObj.date) + '</span></div>' +
              '<div class="tl-v">' + esc(caseObj.q) + '</div></div>' +
            '<div class="tl-item ' + (hasResult ? 'is-done' : 'is-now') + '"><span class="tl-dot" aria-hidden="true"></span>' +
              '<div class="tl-k">结果' + (hasResult ? '' : ' · 待补记') + '</div>' +
              '<div class="tl-v' + (hasResult ? '' : ' is-empty') + '">' + (hasResult ? esc(caseObj.result) : '还没有结果记录') + '</div></div>' +
            '<div class="tl-item ' + (caseObj.revisit ? 'is-now' : 'is-done') + '"><span class="tl-dot" aria-hidden="true"></span>' +
              '<div class="tl-k">回访</div>' +
              '<div class="tl-v' + (caseObj.revisit ? '' : ' is-empty') + '">' +
                (caseObj.revisit ? '待回访 · 可随时补记反馈' : esc(caseStatus(caseObj))) + '</div></div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="detail-actions">' +
        '<button class="btn btn-seal-close' + (!caseObj.revisit ? ' is-verified' : '') + '" data-case-stamp-close data-id="' + esc(caseObj.id) + '" aria-pressed="' + (!caseObj.revisit ? 'true' : 'false') + '">' +
          '<span class="seal-mini" aria-hidden="true">记</span><span>' + (caseObj.revisit ? '补记反馈并结案' : '重新开启回访') + '</span>' +
        '</button>' +
        '<button class="btn btn-ghost btn-sm" data-toggle-revisit data-id="' + esc(caseObj.id) + '" hidden>' +
          (caseObj.revisit ? '标记为已回访' : '重新标记待回访') + '</button>' +
        '<button class="btn btn-ghost btn-sm" data-delete-case data-id="' + esc(caseObj.id) + '">删除卦例</button>' +
      '</div>';
    if(window.CCases) CCases.decorate(caseObj);
    if(caseObj.bookInput){
      const note=document.createElement('p');
      note.textContent='原书'+bookSourceLabel(caseObj.bookInput);
      $('#caseDetail .c-original')?.prepend(note);
    }
    if (!wideSplit) window.scrollTo(0, 0);
  }

  function backToCaseList() {
    var id = state.caseOpenId || state.lastCaseFocusId;
    closeCaseDetail();
    renderCaseList();
    if (id) {
      var card = document.querySelector('.case-card[data-case="'+CSS.escape(String(id))+'"]');
      if(card){
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'nearest',behavior:'instant'});
      }else $('#caseQuery')?.focus();
    }
  }

  function saveCaseResult(id) { CCases.saveFeedback(id); }

  function isSampleCase(c) {
    return c.isSample || BASE_CASES.some(function (example) { return c.id === example.id && c.q === example.q; });
  }
  function followUpToday(){
    const date=new Date();
    return date.getFullYear()+'-'+pad2(date.getMonth()+1)+'-'+pad2(date.getDate());
  }
  function followUpGroup(c,today){
    const date=caseIndex.schedule(c);
    return !date?'未定日期':date<today?'已逾期':date===today?'今日回访':'后续回访';
  }
  function caseStatus(c,today=followUpToday()) {
    if(c.revisit){
      const group=followUpGroup(c,today);
      if(group==='未定日期')return '待回访';
      if(group==='今日回访')return group;
      return (group==='已逾期'?'已逾期 ':'回访 ')+c.followUpAt.slice(5);
    }
    if (c.outcomeStatus === 'unverifiable') return '无法核实';
    return hasCaseFeedback(c) ? '已反馈' : '已归档';
  }
  function hasCaseFeedback(c) {
    return Boolean(String(c.result || '').trim() || (Array.isArray(c.resultHistory) && c.resultHistory.some(function (f) { return String(f.text || '').trim(); })));
  }
  async function toggleCaseRevisit(id) {
    var c=allCases().find(function(c){return c.id===id;});
    if (!c) return;
    if (c.revisit) {
      CCases.openEditor();
      toast('请选择回访状态，反馈可稍后补记');
      return;
    }
    if (await CApp.updateCase(Object.assign({},c,{revisit:true,outcomeStatus:'pending'}))) toast('已重新标记待回访');
  }

  function clearCaseFilters(){
    state.caseFilter='全部';state.revisitOnly=false;state.caseQuery='';
    caseIndex.releaseSearch();
    const query=$('#caseQuery');if(query)query.value='';
  }
  async function recoverCase(row){
    if(state.cases.some(c=>c.id===row.id)){
      toast('已有相同编号的卦例，未覆盖现有内容');return false;
    }
    if(!await addCase(row))return false;
    clearCaseFilters();renderHomePanels();openCase(row.id);
    return true;
  }
  async function deleteCase(id){
    const row=state.cases.find(c=>c.id===id);
    if(!row)return;
    const original=state.cases;
    const message='「'+row.q+'」和反馈将移入本机最近删除，保留最近 20 条。可到设置中的「最近删除」找回。';
    if(!await CUI.confirm('删除这条卦例？',message,'移入最近删除'))return;
    if(state.cases!==original||CCasesBusy()||window.CRestoringData){toast('卦例有变化，请重新确认');return}
    let key;
    try{key=await CCaseTrash.remember(row)}
    catch{toast('无法保存找回记录，卦例未删除');return}
    if(state.cases!==original||!await commitCases(original.filter(c=>c.id!==id))){
      try{await CCaseTrash.remove(key)}catch{}
      toast('删除未完成，请检查当前卦例');return;
    }
    CCases.clearDrafts(id);
    closeCaseDetail();renderCaseList();renderHomePanels();
    toast('已移入最近删除，可在设置中找回');
    CCaseTrash.trim().catch(()=>toast('已保留找回记录，旧记录清理失败'));
  }

  /* ================= 设置 / 同步 / 更新 ================= */
  function updateSyncTime() {
    var chip = $('#syncTime');
    var last = $('#lastSync');
    if (chip) chip.textContent = state.syncTime;
    if (last) last.textContent = state.syncTime;
  }

  function renderBackups() { return CStorage.render(); }

  function addBackup() {
    var d = new Date();
    state.backups.unshift({
      date: pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + hhmm(d),
      size: '1.9 MB'
    });
    state.backups = state.backups.slice(0, 3);
    renderBackups();
  }

  function runSync() {
    CStorage.create().then(function(){toast('卦例和学习数据已备份');}).catch(function(e){toast(e.message);});
  }

  function runCheckUpdate() {
    var status = $('#updateStatus');
    if (status) status.textContent = '请在桌面应用内检查更新';
  }

  function pairNew() { CStorage.exportFile(); }

  /* ================= 事件绑定 ================= */
  function showResultEditor() { CCases.openEditor(); }
  /* v6：全站共享单 audio（录音列表与课卡共用） + 男测/女测 */
  function playSharedAudio(item, options) {
    var src = item.dataset.audioSrc;
    var title = item.dataset.audioTitle || '';
    var player = $('#mediaAudio');
    if (!src || !player) return;
    var resolved = mediaPath(src);
    var sameSource = player.getAttribute('src') === resolved && !player.error;
    if (sameSource && !player.paused && !options?.forcePlay) {
      player.pause();
      return;
    }

    if(!sameSource && player.src)player.dispatchEvent(new Event('liuyao:track-switch'));
    var ap = $('#apTitle');
    if (ap) ap.textContent = title;
    if (!sameSource) {
      player.dataset.trackId = src;
      const position=Number(options?.resumeAt??window.CAudioResume?.(src));
      player.src = resolved;
      let rate;try{rate=Number(localStorage.getItem('liuyao.v083.audioRate'))}catch{}
      if([.75,1,1.25,1.5,2].includes(rate))player.playbackRate=rate;
      if (position > 0) player.addEventListener('loadedmetadata', function () {
        if (player.getAttribute('src') === resolved && Number.isFinite(player.duration)) {
          player.currentTime = Math.min(position, Math.max(0, player.duration - 1));
        }
      }, { once: true });
    }
    player.play().catch(function (error) {
      if(error.name!=='AbortError'&&player.getAttribute('src')===resolved)toast('录音暂时无法播放，请检查本机媒体目录');
    });
  }
  function toggleGender(g) {
    state.cast.gender = (state.cast.gender === g) ? '' : g;
    $$('[data-gender]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.gender === state.cast.gender));
    });
    if (state.cast.built) renderPlate();
  }

  async function handleClicks(e) {
    var t = e.target;
    if (state.fontPopOpen && !t.closest('.font-pop-wrap')) closeFontPop(true);
    var el;
    /* 收回态：点侧栏任一图标 → 先展开整个侧栏，再执行原动作 */
    if (state.railMin && t.closest('#rail') && !t.closest('#railToggle')) {
      setRailMin(false);
    }
    /* 命令面板 */
    if (t.closest('#paletteBtn') || t.closest('#paletteBtn2')) { palette.open(); return; }
    /* 壳层 */
    if (t.closest('#railToggle')) { toggleRail(); return; }
    if (t.closest('#railBg')) { setBgEnabled(!state.bg.on); return; }
    if (t.closest('#fontBtn')) { toggleFontPop(); return; }
    if (t.closest('#motionToggle')) { setMotion(!state.reduced); return; }
    /* 存入卦例弹层 */
    if (t.closest('#saveModalScrim') || t.closest('#saveModalClose') || t.closest('#saveModalCancel')) { closeSaveModal(false); return; }
    if (t.closest('#saveModalConfirm')) { handleSaveCase(); return; }
    /* 阅读：PDF / 卷页 / 版式 / 目录 */
    if (t.closest('#settingsOpenReader')) {
      var recentBook = heroReadingTarget();
      openReader(recentBook.kind, recentBook.id, t.closest('#settingsOpenReader'));
      return;
    }
    if (t.closest('#settingsOpenPdf')) {
      navigate('study');
      setTimeout(function () {
        var pf = $('#pdfFile');
        if (pf) pf.click();
        else { var dp = $('#docPick'); if (dp) dp.focus({ preventScroll: true }); }
      }, still() ? 0 : 260);
      return;
    }
    if (t.closest('#readerOriginalPdf, #rv5FallbackOpen')) {
      e.preventDefault();
      var href = (R5.item && R5.item.openHref) || '';
      if (!href) { toast('这本书没有可用的 PDF 路径'); return; }
      if (R5.item && !/\.pdf$/i.test(R5.item.rel || '') && window.desktop && typeof window.desktop.openSource === 'function') window.desktop.openSource(href);
      else if (window.desktop && typeof window.desktop.openPdfInApp === 'function') window.desktop.openPdfInApp(href);
      else if (window.desktop && typeof window.desktop.openPdf === 'function') window.desktop.openPdf(href);
      else window.open(href, '_blank');
      return;
    }
    if (t.closest('#pdfOpenBtn') || t.closest('#docOpen') || t.closest('#docPick')) {
      var pf = $('#pdfFile');
      if (pf) pf.click();
      return;
    }
    if (t.closest('#docClose')) { clearDoc(false); return; }
    if (t.closest('#readerPrev') || t.closest('#pcPrev') || t.closest('#rv5Prev')) { turnPage(-1); return; }
    if (t.closest('#readerNext') || t.closest('#pcNext') || t.closest('#rv5Next')) { turnPage(1); return; }
    if ((el = t.closest('[data-spread-mode]'))) {
      state.spreadSingle = window.innerWidth<=900 || el.dataset.spreadMode === 'single';
      $$('[data-spread-mode]').forEach(function (b) {
        b.setAttribute('aria-pressed', String((b.dataset.spreadMode === 'single') === state.spreadSingle));
      });
      if (R5.built) {
        requestAnimationFrame(function () {
          rebuildReaderPages();
        });
      }
      return;
    }
    if ((el = t.closest('[data-toc-page]'))) { jumpToPage(Number(el.dataset.tocPage)); return; }
    if (t.closest('#tocBtn')) { openToc(); return; }
    if (t.closest('#tocClose') || t.closest('#tocScrim')) { closeToc(); return; }
    /* 首页 */
    if (t.closest('#homeCastCta')) { navigate('cast'); return; }
    if (t.closest('#homeRevisit, #homeArchive')) {
      closeCaseDetail();
      clearCaseFilters();
      state.revisitOnly = !!t.closest('#homeRevisit');
      var rv2 = $('#revisitOnly');
      if (rv2) rv2.setAttribute('aria-pressed', String(state.revisitOnly));
      navigate('case');
      return;
    }
    if (t.closest('#homeCases')) {
      var latestCase = allCases()[0];
      if (latestCase) { clearCaseFilters(); openCase(latestCase.id); }
      else navigate('case');
      return;
    }
    if (t.closest('#homeReading') || t.closest('#continueReading')) {
      var ht = heroReadingTarget();
      openReader(ht.kind, ht.id, t.closest('#heroCover') || t.closest('#homeReading') || t);
      return;
    }
    if (t.closest('#heroCover')) {
      var hc = heroReadingTarget();
      openReader(hc.kind, hc.id, t.closest('#heroCover'));
      return;
    }
    /* 学习空间 */
    if ((el = t.closest('[data-media-tab]'))) { switchMediaTab(el.dataset.mediaTab); return; }
    if ((el = t.closest('[data-filter]'))) {
      state.bookFilter = el.dataset.filter;
      renderBookFilters();
      renderShelfV5();
      armReveals();
      return;
    }
    if ((el = t.closest('[data-book-open]'))) { openReader('book', el.dataset.bookOpen, el); return; }
    if ((el = t.closest('[data-note-card]'))) { openReader('note', el.dataset.noteCard, el); return; }
    if (t.closest('#readerBack')) { returnFromReader(); return; }
    /* v6 课页 + 共享录音 + 男测/女测 */
    if ((el = t.closest('[data-lesson-more]'))) {
      state.lessonsShown += 24;
      renderImages();
      return;
    }
    if ((el = t.closest('[data-lesson]'))) { openLesson(Number(el.dataset.lesson)); return; }
    if (t.closest('#lessonBack')) { closeLesson(); return; }
    if ((el = t.closest('[data-audio-src]'))) { playSharedAudio(el); return; }
    if ((el = t.closest('[data-gender]'))) { toggleGender(el.dataset.gender); return; }
    /* 卦例：收藏落印 / 结案落印 / 回访 / 删除 */
    if ((el = t.closest('[data-case-fav]'))) {
      var fc = allCases().find(function (c) { return c.id === el.dataset.id; });
      if (fc) {
        var nextFav = !fc.fav;
        if (await CApp.updateCase(Object.assign({}, fc, { fav: nextFav }))) {
          var sealBtn = $('#caseDetail [data-case-fav]');
          if (sealBtn && nextFav && !still()) {
            sealBtn.classList.remove('is-stamping'); void sealBtn.offsetWidth; sealBtn.classList.add('is-stamping');
          }
          toast(nextFav ? '已收藏并落朱砂「藏」印' : '已取消收藏');
        }
      }
      return;
    }
    if ((el = t.closest('[data-case-stamp-close]'))) {
      toggleCaseRevisit(el.dataset.id);
      return;
    }
    if (t.closest('#plateReturnCast')) {
      resetCast(false);
      return;
    }
    if ((el = t.closest('[data-copy-code]'))) {
      var codeStr = el.dataset.copyCode || '6mnh';
      try { navigator.clipboard && navigator.clipboard.writeText(codeStr); } catch (e2) {}
      el.textContent = '已复制 ' + codeStr;
      setTimeout(function () { if (el) el.textContent = '一键复制提取码'; }, 1600);
      toast('已复制提取码 ' + codeStr);
      return;
    }
    if ((el = t.closest('[data-toggle-revisit]'))) { toggleCaseRevisit(el.dataset.id); return; }
    if ((el = t.closest('[data-delete-case]'))) { deleteCase(el.dataset.id); return; }
    if (t.closest('#newCaseBtn')) {
      navigate('cast');
      setTimeout(function () {
        var st = $('#castStage');
        if (st) st.scrollIntoView({ block: 'center', behavior: still() ? 'auto' : 'smooth' });
      }, still() ? 0 : 380);
      return;
    }
    if (t.closest('#resumeCaseDraft')) {
      const id=CCases.latestDraft();
      if(id){
        clearCaseFilters();
        openCase(id);
        CCases.resumeDraft();
      }
      return;
    }
    if ((el = t.closest('[data-case]'))) { openCase(el.dataset.case); return; }
    if ((el = t.closest('[data-cat]'))) {
      state.caseFilter = el.dataset.cat;
      renderCaseList();
      return;
    }
    if (t.closest('#revisitOnly')) {
      state.revisitOnly = !state.revisitOnly;
      var revisitBtn = $('#revisitOnly');
      if (revisitBtn) revisitBtn.setAttribute('aria-pressed', String(state.revisitOnly));
      renderCaseList();
      return;
    }
    if (t.closest('[data-case-back]')) { backToCaseList(); return; }
    if (t.closest('[data-edit-result]')) { showResultEditor(); return; }
    if (t.closest('[data-cancel-result]')) { CCases.cancelFeedback(); return; }
    if ((el = t.closest('[data-save-result]'))) { saveCaseResult(el.dataset.id); return; }
    /* 排盘：三入口 + 两段式 */
    if ((el = t.closest('[data-mode]'))) { switchCastMode(el.dataset.mode); return; }
    if (t.closest('#castAgain')) {
      resetCast(true);
      var tb = $('#tossBtn');
      if (tb) setTimeout(function () { tb.focus({ preventScroll: true }); }, 30);
      return;
    }
    if (t.closest('#castToPlate') || t.closest('#castConfirm')) { clearPlateStale(); confirmCast(); return; }
    if (t.closest('#tossBtn')) { tossOnce(false); return; }
    if (t.closest('#resetBtn')) { resetCast(true); return; }
    if (t.closest('[data-manual-yao]') || t.closest('#pickGrid button')) { startNewCastIfBuilt(); }
    if (t.closest('#manualBuild')) { buildFromManual(); return; }
    if (t.closest('#manualReset')) { resetManual(); return; }
    if (t.closest('#pickBuild')) { buildFromPick(); return; }
    if (t.closest('#saveCase')) { openSaveModal(); return; }
    if (t.closest('#saveStripToggle')) {
      var strip = $('#saveStrip');
      var body = $('#ssBody');
      var btn = $('#saveStripToggle');
      if (strip && body && btn) {
        var collapsed = !body.classList.contains('is-collapsed');
        strip.classList.toggle('is-collapsed', collapsed);
        btn.setAttribute('aria-expanded', String(!collapsed));
      }
      return;
    }
    /* 既有交互 */
    if ((el = t.closest('[data-theme-opt]'))) { setTheme(el.dataset.themeOpt); return; }
    if ((el = t.closest('[data-font]'))) { setReaderFont(el.dataset.font); return; }
    if ((el = t.closest('[data-leading]'))) { setReaderLeading(el.dataset.leading); return; }
    if ((el = t.closest('[data-set-font]'))) { setReaderFont(el.dataset.setFont); return; }
    if ((el = t.closest('[data-preset]'))) { setBgPreset(el.dataset.preset); return; }
    if (t.closest('#bgFileClear')) { clearBgFile(false); applyBg(); persist(); toast('已移除自定义背景'); return; }
    if (t.closest('#rainToggle')) { setRain(!state.rain); return; }
    if (t.closest('#bgToggle')) { setBgEnabled(!state.bg.on); return; }
    if (t.closest('#bgQuick')) { setBgEnabled(!state.bg.on); return; }
    if ((el = t.closest('[data-restore]'))) { toast('已恢复 ' + el.dataset.restore + ' 的本机备份'); return; }
    if (t.closest('#themeQuick')) { cycleTheme(); return; }
    if (t.closest('#syncNow')) { runSync(); return; }
    if (t.closest('#pairNew')) { pairNew(); return; }
    if (t.closest('#checkUpdate')) { runCheckUpdate(); return; }
    if (t.closest('#ghReleases')) { toast('将在系统浏览器打开 GitHub Releases'); return; }
    if ((el = t.closest('[data-route]'))) {
      if (el === document.documentElement) return; /* <html data-route> 是路由状态载体，不是可点目标 */
      navigate(canonRoute(el.dataset.route), {}, el); return;
    }
  }

  function bindAll() {
    document.addEventListener('click', handleClicks);
    document.addEventListener('keydown', onKeydown);
    window.addEventListener('scroll', onScroll, { passive: true });
    bindCastControls();
    bindWheel();

    /* v5 侧栏修复：#railToggle 直接元素级 click/pointerdown 绑定（不只靠委托） */
    var railToggle = $('#railToggle');
    if (railToggle) {
      railToggle.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleRail();
      });
      railToggle.addEventListener('pointerdown', function (e) {
        /* 命中即响应：确保热区 ≥44px 内任何位置都可达（CSS 已给 min 44×44 + z-index） */
      });
    }
    var catSel = $('#castCategory');
    if (catSel) catSel.addEventListener('change', syncCatOther);
    /* 罗盘：tab 隐藏时暂停自转，回来恢复（时钟重算无漂移） */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) wheelAnimStop();
      else if (state.route === 'home' && state.wheel.built) wheelAnimStart();
    });
    /* 媒体四分类：roving tabindex */
    var mediaTabsEl = $('#mediaTabs');
    if (mediaTabsEl) {
      mediaTabsEl.addEventListener('keydown', function (e) {
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(e.key) < 0) return;
        e.preventDefault();
        var tabs = $$('#mediaTabs [data-media-tab]');
        var cur = tabs.indexOf(document.activeElement);
        if (cur < 0) cur = 0;
        var next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
          : (cur + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        switchMediaTab(tabs[next].dataset.mediaTab);
        tabs[next].focus();
      });
    }

    var readerSize = $('#readerSize');
    if (readerSize) readerSize.addEventListener('input', function (e) { setReaderSize(e.target.value); });
    var setSize = $('#setSize');
    if (setSize) setSize.addEventListener('input', function (e) { setReaderSize(e.target.value); });
    var bgOpacity = $('#bgOpacity');
    if (bgOpacity) bgOpacity.addEventListener('input', function (e) { setBgOpacity(e.target.value); });
    var bgFile = $('#bgFile');
    if (bgFile) bgFile.addEventListener('change', function (e) {
      handleBgFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    var pdfFile = $('#pdfFile');
    if (pdfFile) pdfFile.addEventListener('change', function (e) {
      openPdfFile(e.target.files && e.target.files[0]);
      e.target.value = '';
    });
    var drop = $('#bgDrop');
    if (drop) {
      drop.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var f = $('#bgFile');
          if (f) f.click();
        }
      });
      ['dragenter', 'dragover'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('is-drag'); });
      });
      ['dragleave', 'dragend', 'drop'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.remove('is-drag'); });
      });
      drop.addEventListener('drop', function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) handleBgFile(f);
      });
    }
    var question = $('#castQuestion');
    if (question) {
      question.addEventListener('input', function () {
        question.classList.remove('is-invalid');
        question.removeAttribute('aria-invalid');
        var hint = $('#saveHint');
        if (hint) { hint.classList.remove('is-error'); hint.removeAttribute('role'); hint.textContent = '填写占问事由后可存入卦例。'; }
      });
      question.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.isComposing && e.keyCode!==229) { e.preventDefault(); handleSaveCase(); }
      });
    }
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'resultText') {
        e.target.classList.remove('is-invalid');
        e.target.removeAttribute('aria-invalid');
      }
    });
    var cResizeTimer;
    window.addEventListener('resize', function () {
      if (state.route === 'case' && state.caseOpenId) {
        $('#caseListWrap').hidden = window.innerWidth <= 980;
      }
      clearTimeout(cResizeTimer);
      cResizeTimer = setTimeout(function () {
      /* ≤900 强制单页（移动/窄窗默认单页）；放大不强制回双页 */
      if (window.innerWidth <= 900 && !state.spreadSingle) {
        state.spreadSingle = true;
        $$('[data-spread-mode]').forEach(function (b) {
          b.setAttribute('aria-pressed', String((b.dataset.spreadMode === 'single') === state.spreadSingle));
        });
      }
      if (state.readerOpen && R5.built) {
        var anchor = R5.focusAnchor || CCore.anchorOf(R5.pages, R5.page);
        buildR5Pages();
        R5.page = CCore.findAnchorPage(R5.pages, anchor);
        R5.focusAnchor=anchor;
        renderPages(); saveReaderPos();
      }
      updateReaderProgress();
      },140);
    });

    /* 起卦方式：roving tabindex + 方向键 */
    var modes = document.querySelector('.modes');
    if (modes) {
      modes.addEventListener('keydown', function (e) {
        var key = e.key;
        if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].indexOf(key) < 0) return;
        e.preventDefault();
        var tabs = $$('.modes button');
        var cur = tabs.indexOf(document.activeElement);
        if (cur < 0) cur = 0;
        var next = key === 'Home' ? 0 : key === 'End' ? tabs.length - 1
          : (cur + (key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        switchCastMode(tabs[next].dataset.mode);
        tabs[next].focus();
      });
    }

    /* 页面隐藏时暂停背景装饰动画（省电/避免后台合成） */
    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('is-hidden', document.hidden);
    });
  }

  /* ================= v3.2 验收探针（仅 ?probe= 生效） ================= */
  function probeStagger() {
    var books = $$('#shelfOpen .book-open');
    var anims = [];
    try {
      anims = document.getAnimations().filter(function (a) {
        try {
          return a.effect && a.effect.target && a.effect.target.classList &&
            a.effect.target.classList.contains('book');
        } catch (e) { return false; }
      });
    } catch (e) { anims = []; }
    var rec = {
      running: anims.length,
      props: anims.map(function (a) { try { return a.transitionProperty; } catch (e) { return ''; } }),
      durations: anims.map(function (a) { try { return a.effect.getTiming().duration; } catch (e) { return 0; } }),
      delays: books.map(function (b) { return getComputedStyle(b).transitionDelay; }),
      opacity: books.map(function (b) { return getComputedStyle(b).opacity; }),
      styles: books.slice(0, 3).map(function (b) {
        var cs = getComputedStyle(b);
        return {
          prop: cs.transitionProperty,
          dur: cs.transitionDuration,
          delay: cs.transitionDelay,
          running: b.classList.contains('is-in')
        };
      }),
      animTimes: anims.slice(0, 6).map(function (a) { try { return Math.round(a.currentTime || 0); } catch (e) { return -1; } }),
      html: document.documentElement.className,
      libSeen: state.scene.libSeen
    };
    document.documentElement.dataset.probeStagger = JSON.stringify(rec).slice(0, 1800);
    setTimeout(function () {
      try {
        document.getAnimations().forEach(function (a) { try { a.finish(); } catch (e) { /* loop */ } });
      } catch (e) { /* noop */ }
      document.documentElement.dataset.probeStagger2 = JSON.stringify({
        opacity: books.map(function (b) { return getComputedStyle(b).opacity; }),
        html: document.documentElement.className,
        libSeen: state.scene.libSeen
      }).slice(0, 900);
    }, 450);
  }

  function probeToss() {
    setRoute('cast', { noScroll: true });
    resetCast(false);
    var btn = $('#tossBtn');
    for (var i = 0; i < 6; i++) {
      (function (idx) {
        setTimeout(function () { if (btn) btn.click(); }, 120 + idx * 120);
      })(i);
    }
    setTimeout(function () {
      document.documentElement.dataset.probeTossBusy = JSON.stringify({
        seq: ($('#tossSeq') || {}).textContent || '',
        count: ($('#tossCount') || {}).textContent || ''
      });
    }, 420);
    setTimeout(function () {
      document.documentElement.dataset.probeToss = JSON.stringify({
        count: ($('#tossCount') || {}).textContent || '',
        step: state.cast.step,
        done: document.querySelectorAll('.toss-dot.is-done').length,
        queue: state.cast.queue,
        seq: ($('#tossSeq') || {}).textContent || ''
      });
    }, 5200);
    setTimeout(function () { var r = $('#resetBtn'); if (r) r.click(); }, 5400);
    setTimeout(function () {
      document.documentElement.dataset.probeTossReset = JSON.stringify({
        count: ($('#tossCount') || {}).textContent || '',
        step: state.cast.step,
        done: document.querySelectorAll('.toss-dot.is-done').length
      });
    }, 6000);
  }

  /* ================= 初始化 / 自检 ================= */
  function initAstroTopbar() {
    var a = computeAstro(new Date());
    var gz = [a.year, a.month, a.day].join(' ');
    var tb = $('#tbGanzhi');
    if (tb) tb.textContent = gz;
    var xk = $('#tbXunkong');
    if (xk) xk.textContent = a.xunkong;
  }

  function storageBytes() {
    var total = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i), v = localStorage.getItem(k) || '';
        total += (k.length + v.length) * 2; /* UTF-16 估算 */
      }
    } catch (e) {}
    return total;
  }
  function renderStorageUsage() {
    var view = $('#view-settings'); if (!view) return;
    var card = $('#cStorageCard');
    if (!card) {
      card = document.createElement('section');
      card.id = 'cStorageCard'; card.className = 'panel set-block';
      card.innerHTML = '<div class="set-head"><h2>本机存储</h2><p>当前档案保存在这台设备上，建议定期导出备份</p></div><p class="c-storage-text" id="cStorageText"></p>';
      (view.querySelectorAll('.set-col')[1] || view).appendChild(card);
    }
    var bytes = storageBytes();
    var mb = bytes / 1048576;
    var quota = 5 * 1048576;
    var pct = Math.min(100, Math.round(bytes / quota * 100));
    function paint(cases) {
      var el = $('#cStorageText'); if (!el) return;
      var text = '当前卦例 ' + cases + ' 条 · 设置约 ' + mb.toFixed(2) + ' MB。';
      if (pct >= 70) text += ' 配置接近上限，建议导出加密备份后清理旧数据。';
      else text += ' 备份可在「数据与备份」里导出（支持密码加密）。';
      el.textContent = text;
      card.classList.toggle('is-warn', pct >= 70);
    }
    paint(state.cases.length);
  }

  window.CRenderStorageUsage = function () { try { renderStorageUsage(); } catch (e) {} };

  /* ===== P1 学习闭环：测验 / 错题 / 复述 ===== */
  var PR_KEY = 'liuyao-c-practice-v1';
  function practiceLoad() {
    try { return JSON.parse(localStorage.getItem(PR_KEY) || 'null') || { stats: {}, wrong: {}, recites: [] }; }
    catch (e) { return { stats: {}, wrong: {}, recites: [] }; }
  }
  function practiceSave(data) { try { localStorage.setItem(PR_KEY, JSON.stringify(data)); } catch (e) {} }
  function practiceHexes() {
    var out = [];
    (typeof HEX_LIST !== 'undefined' ? HEX_LIST : []).forEach(function (name) {
      var bits = NAME_TO_BITS[name]; if (!bits) return;
      var info;
      try { info = ENGINE.getHexagramInfo(hexLines(bits)); } catch (e) { return; }
      out.push({ name: name, bits: bits, palace: PALACE_CN[info.palaceName] || info.palaceName, shi: info.shiIndex + 1 });
    });
    return out;
  }
  function practiceNajia(h) {
    var d = new Date(2026, 0, 1, 10, 0);
    var a = computeAstro(d, { ziMode: '23', trueSolar: false });
    try { return ENGINE.getNaJiaData({ lines: hexLines(h.bits) }, d, String(a.dayPlain || '').charAt(0)); } catch (e) { return []; }
  }
  function practiceWrongId(q) { return q.type + ':' + q.prompt; }
  function practiceMakeQuiz(n) {
    var hexes = practiceHexes();
    if (hexes.length < 8) return [];
    var pools = { palace: [], shi: [], liuqin: [], liuchong: [] };
    hexes.forEach(function (h) { pools.palace.push(h.palace); pools.shi.push(h.shi); });
    var kinAll = ['父母', '兄弟', '子孙', '妻财', '官鬼'];
    var qs = [];
    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
    function options(correct, pool, count) {
      var set = [correct];
      var guard = 0;
      while (set.length < count && guard++ < 80) { var v = pick(pool); if (set.indexOf(v) < 0) set.push(v); }
      for (var i = set.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = set[i]; set[i] = set[j]; set[j] = t; }
      return set;
    }
    var used = {};
    for (var i = 0; i < n * 4 && qs.length < n; i++) {
      var h = pick(hexes);
      var type = pick(['palace', 'shi', 'liuqin', 'liuchong']);
      var key = type + h.name;
      if (used[key]) continue;
      used[key] = 1;
      if (type === 'palace') {
        var opts = options(h.palace, pools.palace.length >= 5 ? pools.palace : ['乾宫', '兑宫', '离宫', '震宫', '坎宫', '艮宫', '坤宫', '巽宫'], 4);
        qs.push({ type: type, prompt: '「' + h.name + '」属于哪一宫？', options: opts, answer: opts.indexOf(h.palace), explain: h.name + ' 属 ' + h.palace + '（世在' + CN[h.shi] + '爻）。' });
      } else if (type === 'shi') {
        var optS = options(h.shi, [1, 2, 3, 4, 5, 6], 4).map(function (x) { return CN[x] + '爻'; });
        qs.push({ type: type, prompt: '「' + h.name + '」的世爻在第几爻？', options: optS, answer: optS.indexOf(CN[h.shi] + '爻'), explain: h.name + ' 世在' + CN[h.shi] + '爻（' + h.palace + '）。' });
      } else if (type === 'liuqin') {
        var najia = practiceNajia(h);
        if (!najia.length) continue;
        var pos = 1 + Math.floor(Math.random() * 6);
        var row = najia[pos - 1];
        if (!row || !row.liuQin) continue;
        var optK = options(row.liuQin, kinAll, 4);
        qs.push({ type: type, prompt: '「' + h.name + '」' + CN[pos] + '爻的六亲是？', options: optK, answer: optK.indexOf(row.liuQin), explain: CN[pos] + '爻 ' + row.liuQin + ' ' + row.stem + row.branch + '。' });
      } else {
        var nj = practiceNajia(h);
        if (!nj.length) continue;
        var branches = nj.map(function (r) { return r.branch; });
        var chong = branches.length === 6 && learnPair(branches[0], branches[3], LEARN_LIUCHONG) && learnPair(branches[1], branches[4], LEARN_LIUCHONG) && learnPair(branches[2], branches[5], LEARN_LIUCHONG);
        var he = branches.length === 6 && learnPair(branches[0], branches[3], LEARN_LIUHE) && learnPair(branches[1], branches[4], LEARN_LIUHE) && learnPair(branches[2], branches[5], LEARN_LIUHE);
        var ans = chong ? '六冲卦' : (he ? '六合卦' : '既非六冲也非六合');
        var optL = options(ans, ['六冲卦', '六合卦', '既非六冲也非六合'], 3);
        qs.push({ type: 'liuchong', prompt: '「' + h.name + '」的卦体关系是？', options: optL, answer: optL.indexOf(ans), explain: h.name + '：' + branches.join('、') + ' → ' + ans + '。' });
      }
    }
    return qs.slice(0, n);
  }
  var practiceState = { quiz: [], idx: 0, correct: 0, mode: 'quiz', wrongSingle: null };
  function practiceBody() { var d = document.querySelector('dialog[open]'); return d && d.querySelector('.c-dialog-body'); }
  function practiceHubHTML() {
    var data = practiceLoad();
    var wrongN = Object.keys(data.wrong || {}).length;
    var stats = data.stats || {};
    return '<div class="practice-hub">' +
      '<p class="c-muted">已答 ' + (stats.answered || 0) + ' 题 · 正确 ' + (stats.correct || 0) + ' · 错题 ' + wrongN + ' 条</p>' +
      '<div class="practice-actions">' +
      '<button type="button" class="btn btn-primary" data-pr="quiz">开始测验（10 题）</button>' +
      '<button type="button" class="btn" data-pr="wrong">错题本（' + wrongN + '）</button>' +
      '<button type="button" class="btn" data-pr="recite">复述练习</button>' +
      '</div>' +
      '<p class="c-muted" style="margin-top:10px;font-size:12px">题目由本卦盘自动生成：宫位、世爻、纳甲六亲、六合六冲；错题会记住，复述按关键词覆盖给分。</p>' +
      '</div>';
  }
  function practiceShowHub() {
    practiceState.mode = 'hub';
    var body = practiceBody(); if (!body) return;
    body.innerHTML = practiceHubHTML();
  }
  function practiceStartQuiz(items) {
    practiceState.quiz = items || practiceMakeQuiz(10);
    practiceState.idx = 0; practiceState.correct = 0; practiceState.mode = 'quiz';
    practiceRenderQuestion();
  }
  function practiceRenderQuestion() {
    var body = practiceBody(); if (!body) return;
    var q = practiceState.quiz[practiceState.idx];
    if (!q) { practiceFinish(); return; }
    body.innerHTML = '<div class="practice-quiz"><p class="practice-progress">第 ' + (practiceState.idx + 1) + ' / ' + practiceState.quiz.length + ' 题</p>' +
      '<h3 class="practice-q">' + esc(q.prompt) + '</h3>' +
      '<div class="practice-options">' + q.options.map(function (o, i) {
        return '<button type="button" class="practice-opt" data-pr-opt="' + i + '">' + esc(o) + '</button>';
      }).join('') + '</div><div class="practice-feedback" id="practiceFeedback"></div></div>';
  }
  function practiceAnswer(i) {
    var body = practiceBody(); if (!body) return;
    var q = practiceState.quiz[practiceState.idx]; if (!q || body.dataset.answered) return;
    body.dataset.answered = '1';
    var data = practiceLoad();
    data.stats = data.stats || { answered: 0, correct: 0 };
    data.stats.answered = (data.stats.answered || 0) + 1;
    var ok = i === q.answer;
    if (ok) { practiceState.correct++; data.stats.correct = (data.stats.correct || 0) + 1; delete (data.wrong || {})[practiceWrongId(q)]; }
    else {
      data.wrong = data.wrong || {};
      data.wrong[practiceWrongId(q)] = Object.assign({ at: Date.now() }, q);
    }
    practiceSave(data);
    body.querySelectorAll('.practice-opt').forEach(function (b, idx) {
      b.classList.toggle('is-correct', idx === q.answer);
      b.classList.toggle('is-wrong', idx === i && !ok);
      b.disabled = true;
    });
    var fb = document.getElementById('practiceFeedback');
    if (fb) {
      fb.innerHTML = '<p class="' + (ok ? 'ok' : 'bad') + '">' + (ok ? '正确。' : '不对。正确答案：' + esc(q.options[q.answer])) + '</p>' +
        '<p class="c-muted">' + esc(q.explain || '') + '</p>' +
        '<button type="button" class="btn btn-primary btn-sm" data-pr-next>下一题</button>';
    }
  }
  function practiceFinish() {
    var body = practiceBody(); if (!body) return;
    var total = practiceState.quiz.length;
    body.innerHTML = '<div class="practice-quiz"><h3 class="practice-q">本组完成</h3>' +
      '<p>答对 ' + practiceState.correct + ' / ' + total + '。</p>' +
      '<p class="c-muted">错题已存入错题本' + (practiceState.mode === 'wrong' ? '；答对的会从错题本移除。' : '。') + '</p>' +
      '<div class="practice-actions"><button type="button" class="btn btn-primary" data-pr="quiz">再来一组</button>' +
      '<button type="button" class="btn" data-pr="wrong">看错题本</button>' +
      '<button type="button" class="btn" data-pr="hub">返回</button></div></div>';
  }
  function practiceShowWrong() {
    var body = practiceBody(); if (!body) return;
    var data = practiceLoad();
    var items = Object.keys(data.wrong || {}).map(function (k) { return data.wrong[k]; });
    practiceState.mode = 'wrong';
    body.innerHTML = '<div class="practice-wrong"><h3 class="practice-q">错题本</h3>' +
      (items.length ? '<div class="practice-wrong-list">' + items.map(function (q, i) {
        return '<div class="practice-wrong-item"><p>' + esc(q.prompt) + '</p><p class="c-muted">答案：' + esc(q.options[q.answer]) + '</p></div>';
      }).join('') + '</div><div class="practice-actions"><button type="button" class="btn btn-primary" data-pr="redoWrong">重做全部错题</button>' +
        '<button type="button" class="btn" data-pr="clearWrong">清空错题本</button><button type="button" class="btn" data-pr="hub">返回</button></div>'
        : '<p class="c-muted">还没有错题。</p><div class="practice-actions"><button type="button" class="btn btn-primary" data-pr="quiz">先做一组</button><button type="button" class="btn" data-pr="hub">返回</button></div>') +
      '</div>';
  }
  function practiceReciteSource() {
    var books = booksText(); var keys = Object.keys(books);
    if (keys.length) {
      var best = keys[0];
      keys.forEach(function (k) { if (String(books[k] || '').length > String(books[best] || '').length) best = k; });
      var text = String(books[best] || '');
      var chunks = text.split(/\n+/).filter(function (x) {
        var t = x.trim();
        if (t.length < 60 || t.length > 300) return false;
        if ((t.match(/[\u4e00-\u9fa5]\s/g) || []).length > 5) return false; /* 排除索引式单字间隔 */
        return /[，。；：]/.test(t);
      });
      var chunk = chunks.length ? chunks[Math.floor(Math.random() * chunks.length)] : text.slice(0, 240);
      return { book: best, text: chunk.slice(0, 260) };
    }
    return { book: '示例', text: '易与天地准，故能弥纶天地之道。仰以观于天文，俯以察于地理，是故知幽明之故。' };
  }
  function practiceReciteScore(original, user) {
    var terms = {};
    var clean = String(original).replace(/[，。、；：！？,.;:!?\s]/g, '');
    var userClean = String(user).replace(/[，。、；：！？,.;:!?\s]/g, '');
    for (var i = 0; i + 1 < clean.length; i++) { var t = clean.slice(i, i + 2); terms[t] = 1; }
    var keys = Object.keys(terms);
    var hit = keys.filter(function (t) { return userClean.indexOf(t) >= 0; }).length;
    return { coverage: keys.length ? Math.round(hit / keys.length * 100) : 0, hit: hit, total: keys.length };
  }
  function practiceShowRecite() {
    var body = practiceBody(); if (!body) return;
    var src = practiceReciteSource();
    practiceState.mode = 'recite'; practiceState.recite = src;
    body.innerHTML = '<div class="practice-recite"><h3 class="practice-q">复述练习 · ' + esc(src.book) + '</h3>' +
      '<p class="c-muted">先读一遍原文，然后合上默写；按两字词覆盖给分。</p>' +
      '<blockquote class="practice-origin">' + esc(src.text) + '</blockquote>' +
      '<label for="practiceReciteInput">你的复述</label><textarea id="practiceReciteInput" rows="5"></textarea>' +
      '<div class="practice-actions"><button type="button" class="btn btn-primary" data-pr="reciteCheck">提交比对</button>' +
      '<button type="button" class="btn" data-pr="recite">换一段</button><button type="button" class="btn" data-pr="hub">返回</button></div>' +
      '<div id="practiceReciteResult"></div></div>';
  }
  function practiceReciteCheck() {
    var src = practiceState.recite || practiceReciteSource();
    var user = (document.querySelector('#practiceReciteInput') || {}).value || '';
    if (!user.trim()) { toast('先写一段再提交'); return; }
    var score = practiceReciteScore(src.text, user);
    var data = practiceLoad();
    data.recites = (data.recites || []).concat([{ at: Date.now(), book: src.book, coverage: score.coverage, hit: score.hit, total: score.total }]).slice(-50);
    practiceSave(data);
    var box = document.querySelector('#practiceReciteResult');
    if (box) box.innerHTML = '<p class="practice-score">覆盖 ' + score.coverage + '%（' + score.hit + ' / ' + score.total + ' 个两字词）</p>' +
      '<p class="c-muted">原文：' + esc(src.text) + '</p>';
  }
  window.CPractice = {
    makeQuiz: practiceMakeQuiz, load: practiceLoad, save: practiceSave,
    current: function () { return { q: practiceState.quiz[practiceState.idx] || null, idx: practiceState.idx, mode: practiceState.mode }; },
    start: function (n) { practiceStartQuiz(null); },
    hub: function () {
      CUI.dialog('练习与错题', practiceHubHTML(), [{ value: 'close', label: '关闭' }]);
      var dlg = document.querySelector('dialog[open]');
      if (!dlg) return;
      dlg.addEventListener('click', function (e) {
        var opt = e.target.closest('[data-pr-opt]');
        if (opt) { practiceAnswer(Number(opt.dataset.prOpt)); return; }
        if (e.target.closest('[data-pr-next]')) {
          practiceState.idx++;
          var body = practiceBody(); if (body) delete body.dataset.answered;
          if (practiceState.idx >= practiceState.quiz.length) practiceFinish(); else practiceRenderQuestion();
          return;
        }
        var btn = e.target.closest('[data-pr]');
        if (!btn) return;
        var act = btn.dataset.pr;
        if (act === 'quiz') practiceStartQuiz(null);
        else if (act === 'wrong') practiceShowWrong();
        else if (act === 'recite') practiceShowRecite();
        else if (act === 'hub') practiceShowHub();
        else if (act === 'reciteCheck') practiceReciteCheck();
        else if (act === 'redoWrong') { var w = Object.keys(practiceLoad().wrong || {}).map(function (k) { return practiceLoad().wrong[k]; }); if (w.length) practiceStartQuiz(w); }
        else if (act === 'clearWrong') { var dd = practiceLoad(); dd.wrong = {}; practiceSave(dd); practiceShowWrong(); }
      });
    }
  };
  function setupPractice() {
    var view = $('#view-study'); if (!view || document.querySelector('#practiceOpen')) return;
    var host = view.querySelector('.view-head-side') || view.querySelector('.view-head');
    if (!host) return;
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'practiceOpen'; b.className = 'btn btn-sm';
    b.textContent = '练习'; b.title = '测验 / 错题 / 复述';
    b.addEventListener('click', function () { window.CPractice.hub(); });
    host.appendChild(b);
  }
  window.CPracticeSetup = setupPractice;

  function init() {
    bindAll();
    applyTheme(state.theme, { silent: true });
    applyReaderFont();
    applyBg();
    restoreBgMedia();
    updateSyncTime();
    renderBackups();
    initAstroTopbar();
    initCases();
    bindCaseQuery();
    try { mountRulesetCard(); } catch (e) {}
    try { setupPractice(); } catch (e) {}
    refreshReadingFlags();
    blankCoins();
    setRailMin(state.railMin);
    var prefersReduce = false;
    try { prefersReduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (err) { prefersReduce = false; }
    state.reduced = !!state.reduced || prefersReduce;
    document.documentElement.classList.toggle('still', state.reduced || params.get('still') === '1');
    var mt = $('#motionToggle');
    if (mt) mt.setAttribute('aria-pressed', String(state.reduced));
    var plateNameEl = $('#plateName');
    if (plateNameEl) plateNameEl.tabIndex = -1;
    var drawerEl = $('#tocDrawer');
    if (drawerEl) drawerEl.tabIndex = -1;
    var castDoneEl = $('#castDone');
    if (castDoneEl) { castDoneEl.setAttribute('role', 'status'); castDoneEl.setAttribute('aria-live', 'polite'); }
    /* 展开态下双页切换按钮初始态；≤900 默认单页 */
    if (window.innerWidth <= 900) state.spreadSingle = true;
    $$('[data-spread-mode]').forEach(function (b) {
      b.setAttribute('aria-pressed', String((b.dataset.spreadMode === 'single') === state.spreadSingle));
    });
    try { renderStorageUsage(); } catch (e) {}
    setRoute(state.route, { initial: true, noScroll: true });
    updateScrollState();
    /* 截图辅助：?demo=cast 直接摆出固定既济盘（走同一条真实装卦链路） */
    var demo = params.get('demo');
    if (demo === 'cast' && state.route === 'cast') runDemoCast();
    if (demo === 'cmdk') palette.open(params.get('q') || '');
    if (demo === 'case') {
      var firstCase = allCases()[0];
      if (firstCase) { setRoute('case', { noScroll: true }); openCase(firstCase.id); }
    }
    if (demo === 'toc') { openReader('demo', 'demo'); setTimeout(openToc, 260); }
    if (demo === 'reader' || demo === 'note') { openReader('note', (NOTES[0] || {}).id, null); }
    document.documentElement.dataset.ready = '1';
    document.dispatchEvent(new Event('liuyao:ready'));
    if (params.get('probe') === 'stagger') setTimeout(probeStagger, 120);
    if (params.get('probe') === 'toss') setTimeout(probeToss, 120);
    if (SELFTEST) {
      Promise.resolve(window.__LIUYAO_DEPS).then(function () { setTimeout(runSelfTest, 80); });
    }
    if (params.get('audit') === '1') {
      Promise.resolve(window.__LIUYAO_DEPS).then(function () { setTimeout(function () { runAudit(); }, SELFTEST ? 450 : 220); });
    }
    mountAstroMigrateCard();
    if (window.__whenData) {
      window.__whenData(function () {
        setTimeout(function () {
          try { runAstroMigration('start'); } catch (e) {}
        }, 1200);
      });
    } else {
      setTimeout(function () { try { runAstroMigration('start'); } catch (e) {} }, 1500);
    }
  }

  async function runSelfTest() {
    await window.__ensureStudyData();
    const waitUntil = async fn => {
      for (let i = 0; i < 150 && !fn(); i++) await new Promise(r => setTimeout(r, 50));
    };
    await waitUntil(() => state.casesLoaded);
    var results = [], pass = 0, fail = 0;
    function st(name, cond, extra) {
      if (cond) pass++; else fail++;
      results.push((cond ? 'PASS' : 'FAIL') + ' · ' + name + (extra ? ' :: ' + extra : ''));
      return !!cond;
    }
    function qs(sel) { return document.querySelectorAll(sel); }
    try {
      /* 1. 基础数据与路由 */
      st('排盘引擎已加载', !!ENGINE);
      st('结构化书籍索引至少 13 本', Object.keys(window.BOOKS_STRUCT_INDEX || {}).filter(function (k) { return k.indexOf('note:') !== 0; }).length >= 13);
      st('笔记文本在位', Object.values(window.__NOTE_TEXT || {}).join('').length > 1000);
      ['home', 'study', 'cast', 'case', 'settings'].forEach(function (r) {
        setRoute(r, { noScroll: true });
        st('路由 ' + r, document.documentElement.dataset.route === r);
      });
      setRoute('study', { noScroll: true });
      switchMediaTab('books');
      st('书架全库 152 本可见', qs('#shelfOpen .bv6-cover').length >= 152, String(qs('#shelfOpen .bv6-cover').length));
      st('笔记分区 4 份', qs('#notesGrid .note-card').length === 4);
      st('媒体四分类 tab', qs('#mediaTabs [data-media-tab]').length === 4);

      /* 2. 历法与校验（0.5.3 口径） */
      var a1 = computeAstro(new Date(2026, 1, 4, 12, 0));
      st('立春后年柱丙午/月柱庚寅', a1.year === '丙午年' && a1.month === '庚寅月', a1.year + ' ' + a1.month);
      var a2 = computeAstro(new Date(2026, 10, 23, 23, 0), { ziMode: '23', trueSolar: false });
      var a3 = computeAstro(new Date(2026, 10, 23, 22, 59), { ziMode: '23', trueSolar: false });
      st('23:00 子时换日', a3.day === '辛丑日' && a2.day === '壬寅日', a3.day + ' → ' + a2.day);
      st('非法干支被拒', !validGanzhi('甲丑') && validGanzhi('庚寅'));
      st('五虎遁推导', expectedMonthGanzhi('丙午年', '寅') === '庚寅', String(expectedMonthGanzhi ? expectedMonthGanzhi('丙午年', '寅') : 'no-fn'));

      /* 3. 排盘三模式 */
      setRoute('cast', { noScroll: true });
      switchCastMode('program');
      resetCast(false);
      for (var i = 0; i < 6; i++) tossOnce(true);
      st('摇卦六次未装卦', !state.cast.built && state.cast.step === 6);
      confirmCast();
      st('确定起卦成盘', !!state.cast.built && qs('#plateTableRows .plate6-row').length === 6);
      st('盘头四柱与公历/黄历', ($('#plateTime').textContent || '').indexOf('公历') >= 0 &&
        ($('#platePillars').textContent || '').match(/[\u4e00-\u9fa5]{2}年/) !== null, $('#platePillars').textContent);
      st('星煞 13 项', qs('#starRows .star-c').length === 13, String(qs('#starRows .star-c').length));
      st('学习标注面板', (function () {
        state.learnMode = true; renderPlate();
        var panel = $('#learnPanel');
        var ok = !!panel && /月|纳音/.test(panel.textContent);
        state.learnMode = false; renderPlate();
        return ok;
      })());
      st('学习标注月建语义', (function () {
        state.learnMode = true; renderPlate();
        var t = $('#learnPanel') ? $('#learnPanel').textContent : '';
        state.learnMode = false; renderPlate();
        return /临月建|月建比和|月生（相）|月泄（休）|月克（死）|月耗（囚）/.test(t);
      })());
      resetCast(false);
      switchCastMode('manual');
      confirmCast();
      st('逐爻录入成盘', ($('#plateName').textContent || '').indexOf('水火既济') >= 0);
      st('老阴动爻符 ×→', (function () {
        var rows = qs('#plateTableRows .plate6-row');
        return Array.from(rows).some(r => r.querySelector('.p6-move-sym')?.textContent==='×' &&
          r.querySelector('.p6-arrow')?.textContent==='→');
      })());
      resetCast(false);
      switchCastMode('pick');
      state.cast.pick = { name: '地天泰', moving: [3] };
      updatePickUI();
      confirmCast();
      st('直接选卦成盘', ($('#plateName').textContent || '').indexOf('地天泰') >= 0);
      st('选卦动爻写入', state.cast.built.move.join(',') === '3');
      st('用神点选存盘', (function () {
        state.cast.yongShen = { pos: 2, role: '用神' };
        renderPlate();
        var ok = !!$('#plateTableRows .plate6-row[data-pos="2"] .p6-yong');
        state.cast.yongShen = null; renderPlate();
        return ok;
      })());

      /* 4. 存卦例（分类必选） */
      setRoute('cast', { noScroll: true });
      switchCastMode('program');
      resetCast(false);
      runDemoCast();
      function drawTestArrow(selector) {
        const svg = $(selector), r = svg.getBoundingClientRect();
        for (const [type,x,y] of [['pointerdown',0.18,0.31],['pointermove',0.62,0.49],['pointerup',0.62,0.49]]) {
          svg.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:7,clientX:r.left+x*r.width,clientY:r.top+y*r.height}));
        }
      }
      $('#v100DrawToggle').click();
      drawTestArrow('#plateDrawStage .pdraw-svg');
      st('主盘画线', window.__plateDraw.exportData().length === 1);
      $('#v100DrawToggle').click();
      st('分类默认请选择', !!document.querySelector('#castCategory option[value=""]'));
      $('#saveCase').click();
      st('存入弹层打开', !!$('#saveModal') && $('#saveModal').classList.contains('is-on'));
      $('#v100SmBackground').value = '隔离背景测试';
      $('#castQuestion').value = '隔离自检卦例';
      $('#castCategory').value = '学业';
      if (typeof syncCatOther === 'function') syncCatOther();
      var genderRadio = document.querySelector('#cSaveGender input');
      if (genderRadio) { genderRadio.checked = true; genderRadio.dispatchEvent(new Event('change', { bubbles: true })); }
      $('#saveModalConfirm').click();
      await waitUntil(() => !writingCases);
      var savedId = state.lastSavedCaseId;
      var savedCase = allCases().filter(function (c) { return c.id === savedId; })[0];
      st('存卦例写入', !!savedCase && savedCase.q === '隔离自检卦例');
      st('占问背景和画线存卦', savedCase?.background==='隔离背景测试' && savedCase?.drawings?.length===1);
      st('存卦例四柱/盘/星煞', !!savedCase && savedCase.astro && savedCase.astro.solarDate &&
        savedCase.chartRows && savedCase.chartRows.length === 6 && savedCase.stars && savedCase.stars.length === 13);
      st('新卦例带版本与来源', !!savedCase && savedCase.astroRule === 'exact-2026-11' && !!savedCase.castMode);
      st('弹层保存后关闭', !state.saveModalOpen);
      setRoute('case', { noScroll: true });
      st('卦例列表可见', ($('#caseGroups').textContent || '').indexOf('隔离自检卦例') >= 0);
      st('卦例搜索框存在', !!$('#caseQuery'));
      openCase(savedId);
      st('详情含编辑/导出/再占', qs('#caseDetail [data-case-edit]').length === 1 &&
        qs('#caseDetail [data-case-export]').length === 1 && qs('#caseDetail [data-case-recast]').length === 1);
      st('详情显示四柱', ($('#caseDetail').textContent || '').indexOf('四柱') >= 0);

      await waitUntil(()=>$('#caseDetail .pdraw-case-btn'));
      const toggle = $('#caseDetail .pdraw-case-btn');
      st('详情恢复标注', toggle?.textContent.includes('1') && toggle.getClientRects().length && !!$('#caseDetail .pdraw-layer line'));
      toggle?.click();
      $('#caseDetail [data-pdraw-act="undo"]')?.click();
      await window.CWaitForCases();
      const afterUndo = (await CCaseStore.loadAll()).find(c=>c.id===savedId);
      st('详情撤销写回卦例库', afterUndo?.drawings?.length===0 && afterUndo.background==='隔离背景测试');

      /* 5. 阅读器与目录 */
      setRoute('study', { noScroll: true });
      openReader('book', '增删卜易-野鹤老人着古吴版简体重排');
      await waitUntil(() => R5.pages && R5.pages.length && R5.isStructured);
      st('阅读器分页', R5.pages && R5.pages.length > 0, String(R5.pages ? R5.pages.length : 0));
      st('目录已过滤裸「目录」', !R5.toc.some(function (t) { return /^目\s*[录錄]$/.test(t.label); }) && R5.toc.length > 3, String(R5.toc.length));
      if (typeof closeReader === 'function') closeReader();

      /* 6. 设置与工程项 */
      setRoute('settings', { noScroll: true });
      st('本机存储卡', !!$('#cStorageCard') && !!$('#cStorageText'));
      st('历法重算卡', !!$('#cAstroMigrateCard'));
      st('版本号显示', /v\d+\.\d+\.\d+/.test(document.body.textContent || ''), (String(document.body.textContent).match(/v\d+\.\d+\.\d+/) || [''])[0]);

      /* 清理自检卦例 */
      try {
        state.cases = state.cases.filter(function (c) { return c.id !== savedId; });
        saveCases(); renderCaseList();
      } catch (e) {}
    } catch (err) {
      st('自检异常', false, String(err));
    }
    st('练习入口与题库', !!document.querySelector('#practiceOpen') && typeof CPractice === 'object' && (function () {
      var qs = CPractice.makeQuiz(3);
      return qs.length >= 1 && qs.every(function (q) { return q.answer >= 0 && q.answer < q.options.length; });
    })());
    st('手机轻写入接口', typeof CMobileMerge === 'function' && typeof CCaseSummaries === 'function');
    st('规则集与出处', typeof CRuleSet === 'object' && (function () {
      var all = CRuleSet.get().enabled.length;
      CRuleSet.set('jian', CRuleSet.presets.jian.stars);
      var jian = CRuleSet.get().enabled.length;
      CRuleSet.set('gushi', CRuleSet.all.slice());
      return all === 13 && jian === 8;
    })());
    try {
      var bfCount = 0;
      document.querySelectorAll('.app *').forEach(function (el) {
        if (!el.getClientRects().length) return;
        var bf = getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter;
        if (bf && bf !== 'none') bfCount++;
      });
      st('玻璃层预算 ≤5', bfCount <= 5, String(bfCount));
      st('页面体积预算', document.documentElement.outerHTML.length < 1.6 * 1024 * 1024, Math.round(document.documentElement.outerHTML.length / 1024) + ' KB');
    } catch (e) { st('性能审计异常', false, String(e)); }

    /* P1：起卦方式 / 历法口径 / 结构化 */
    try {
      st('其它起卦法按钮', !!document.querySelector('#otherCastBtn'));
      var p1t = CCastMethods ? CCastMethods.time(new Date(2026, 10, 27, 12, 0)) : null;
      var p1n = CCastMethods ? CCastMethods.numbers(1, 2, 3) : null;
      var p1e = CCastMethods ? CCastMethods.external('窗外三声鸟叫') : null;
      st('时间/数字/外应生成六位卦', !!p1t && p1t.bits.length === 6 && p1n.bits.length === 6 && p1e.bits.length === 6 && p1t.moving >= 1 && p1e.moving <= 6);
      const spring = CCastMethods.time(new Date('2026-02-17T12:00:00+08:00'));
      st('正月初一午时，乾上坤下四爻动', spring.bits === '000111' && spring.moving === 4);
      const reportCast = CCastMethods.report(8,8,2);
      st('数字与报数整除取末位', p1n.bits === '110111' && p1n.moving === 6 && reportCast.bits === '000000' && reportCast.moving === 6);
      st('外应按六字起卦', p1e.bits === '101101' && p1e.moving === 6);
      st('拒绝非正整数与隔位输入', [[1.5],[2,0],[1,2,-1],[1,2,0],[1,'',3],[1,2,'xx']].every(args=>{
        try { CCastMethods.numbers(...args);return false; } catch (_) {return true;}
      }));
      var z23 = computeAstro(new Date(2026, 10, 27, 23, 30), { ziMode: '23', trueSolar: false });
      var z00 = computeAstro(new Date(2026, 10, 27, 23, 30), { ziMode: '00', trueSolar: false });
      var ts = computeAstro(new Date(2026, 10, 27, 12, 0), { trueSolar: true, longitude: 105, ziMode: '23' });
      st('早晚子时与真太阳时', z23.day !== z00.day && !!ts.trueSolar && Math.abs(ts.trueSolar.offset + 60) < 20, z23.day + ' / ' + z00.day + ' / ' + (ts.trueSolar ? ts.trueSolar.offset : 'x'));
      st('历法口径控件', !!document.querySelector('#castTrueSolar') && !!document.querySelector('#castLon') && !!document.querySelector('#castZiMode'));
      st('结构化卦例入口', typeof editCaseStructured === 'function' && typeof exportCaseJson === 'function');
    } catch (e) { st('P1 自检异常', false, String(e)); }

    var summary = 'SELFTEST ' + (fail ? 'FAIL' : 'PASS') + ' · ' + pass + ' pass / ' + fail + ' fail';
    var box = $('#selftest');
    if (box) box.textContent = summary + '\n' + results.join('\n');
    console.log(summary);
    console.log(results.join('\n'));
  }
  function astroRuleOfCase(c) { return c && c.astroRule ? c.astroRule : ''; }
  function astroNeedsRecalc(c) {
    if (!c || !c.id) return false;
    if (astroRuleOfCase(c) === ASTRO_RULE) return false;
    return !!(c.castAt || c.date) && Array.isArray(c.lines) && c.lines.length === 6;
  }

  function rebuildCasePatch(c) {
    var when = null;
    if (c.castAt) {
      var iso = new Date(c.castAt);
      if (!isNaN(iso.getTime())) when = iso;
    }
    if (!when) when = parseDate(String(c.castAt || '').replace('T', ' ')) || parseDate(String(c.date || ''));
    if (!when) throw new Error('卦例时间缺失');
    // 旧记录缺少时间选项时按原默认值处理，隔离当前正在编辑的盘面。
    const saved=c.astro||{};
    const ctx=ctxFromDate(when,{trueSolar:!!saved.trueSolar,longitude:saved.trueSolar?.longitude??120,
      ziMode:saved.ziMode==='00'?'00':'23'});
    var built = buildFullChart(c.lines.slice(), { ctx: ctx, source: c.castMode || c.source || 'program' });
    var full = buildCaseFromBuilt(built, c.q || '', c.cat || '其他');
    var history = Array.isArray(c.astroHistory) ? c.astroHistory.slice(-4) : [];
    history.push({
      at: Date.now(), rule: astroRuleOfCase(c) || 'legacy',
      astro: c.astro || null, monthJian: c.monthJian || '', dayPillar: c.dayPillar || '', xunkong: c.xunkong || '',
    });
    // 只回写重算产物，保留起卦方法、用神、来源、手动记录及用户内容。
    const patch={};
    for(const key of ['astro','monthJian','dayPillar','xunkong','ctxHour','ctxMonth','ctxDay','ctxDayStem',
      'hex','change','moveText','movePos','palace','shiText','shi','ying','primary','changed','changedLines',
      'chartRows','bianRows','stars'])patch[key]=full[key];
    patch.astroRule = ASTRO_RULE;
    patch.astroHistory = history;
    return patch;
  }

  function cleanLegacyDrafts() {
    var key = 'liuyao-c-cast-drafts-v2';
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return 0; }
    if (!raw) return 0;
    var data = null;
    try { data = JSON.parse(raw); } catch (e) { return 0; }
    if (!data || !data.drafts) return 0;
    var changed = 0;
    Object.keys(data.drafts).forEach(function (id) {
      var rec = data.drafts[id];
      var sn = rec && rec.snapshot;
      if (!sn) return;
      if (sn.manualDate) {
        var mm = String(sn.manualMonth || '').trim();
        var dd = String(sn.manualDay || '').trim();
        if (mm && !validGanzhi(mm)) { sn.manualMonth = ''; changed++; }
        if (dd && !validGanzhi(dd)) { sn.manualDay = ''; changed++; }
      }
    });
    if (changed) { try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) {} }
    return changed;
  }

  function astroMigrateStatusEl() { return $('#cAstroMigrateState'); }

  function setAstroMigrateStatus(text) {
    var el = astroMigrateStatusEl();
    if (el) el.textContent = text;
    var btn = $('#cAstroRecalc');
    if (btn) btn.disabled = !!astroMigrateState.running;
  }

  async function runAstroMigration(reason) {
    if (astroMigrateState.running || window.CCasesBusy() || window.CRestoringData) return;
    if (reason === 'start') {
      try {
        if (localStorage.getItem('liuyao.astroRulePaused') === '1') return;
        if (localStorage.getItem('liuyao.astroRule') === ASTRO_RULE) return;
      } catch (e) {}
    } else {
      try { localStorage.removeItem('liuyao.astroRulePaused'); } catch (e) {}
    }
    astroMigrateState.running = true;
    astroMigrateState.failed = false;
    setAstroMigrateStatus('历法重算中…');
    try {
      var cleaned = cleanLegacyDrafts();
      const originalRows = state.cases;
      var list = allCases().map(c => ({...c}));
      var legacy = [], preserved = 0, noLines = 0;
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (astroRuleOfCase(c) === ASTRO_RULE) continue;
        if (!Array.isArray(c.lines) || c.lines.length !== 6) { c.astroRule = 'no-lines'; noLines++; continue; }
        if (c.manualDate || c.manualMonth || c.manualDay) { c.astroRule = 'manual-preserved'; preserved++; continue; }
        legacy.push(c);
      }
      if (!legacy.length) {
        astroMigrateState.done = true;
        try { localStorage.setItem('liuyao.astroRule', ASTRO_RULE); } catch (e) {}
        setAstroMigrateStatus(cleaned ? ('已清理 ' + cleaned + ' 处旧版非法手动值') : '全部卦例已是新历法口径');
        return;
      }
      if (reason !== 'start' && legacy.length) {
        var preview = legacy.slice(0, 10).map(function (c) { return (c.date || '') + ' ' + (c.q || c.hex || c.id || ''); }).join('\n');
        var more = legacy.length > 10 ? '\n… 还有 ' + (legacy.length - 10) + ' 条' : '';
        var ok = window.confirm('将按新历法重算 ' + legacy.length + ' 条卦例：\n' + preview + more + '\n\n重算前会自动快照，可回滚。继续？');
        if (!ok) { setAstroMigrateStatus('已取消重算；未改动任何卦例。'); return; }
      }
      /* 先全部算完，任何一条失败就整批不写 */
      var prepared = [];
      for (var j = 0; j < legacy.length; j++) {
        prepared.push({ id: legacy[j].id, patch: rebuildCasePatch(legacy[j]) });
      }
      try { await window.CStorage.create('astro-rule'); }
      catch (e) { throw new Error('快照备份失败，已中止重算'); }
      if (state.cases !== originalRows) throw new Error('卦例已变化，请重新重算');
      var patchById = {};
      for (var m = 0; m < prepared.length; m++) patchById[prepared[m].id] = prepared[m].patch;
      var next = list.map(function (item) {
        if (!patchById[item.id]) return item;
        var copy = Object.assign({}, item);
        var pt = patchById[item.id];
        for (var key in pt) if (Object.prototype.hasOwnProperty.call(pt, key)) copy[key] = pt[key];
        return copy;
      });
      if (!await commitCases(next)) throw new Error('更新卦例失败');
      try { localStorage.removeItem(CASE_KEY); } catch (e) {}
      updateCaseTotals();
      renderCaseList();
      try { localStorage.setItem('liuyao.astroRule', ASTRO_RULE); } catch (e) {}
      astroMigrateState.done = true;
      astroMigrateState.lastCount = prepared.length;
      var extra = (preserved ? '；' + preserved + ' 条手动卦例已保留原值' : '') + (noLines ? '；' + noLines + ' 条无起卦数据的旧例已跳过' : '');
      setAstroMigrateStatus('已按新历法重算 ' + prepared.length + ' 条卦例（重算前已自动快照，可回滚）' + extra);
      toast('已按新历法重算 ' + prepared.length + ' 条卦例');
    } catch (err) {
      astroMigrateState.failed = true;
      astroMigrateState.lastError = (err && err.message) || String(err);
      setAstroMigrateStatus('历法重算失败，已保留原数据：' + astroMigrateState.lastError);
      if (reason !== 'start') toast('历法重算失败，已保留原数据，可在设置里重试');
    } finally {
      astroMigrateState.running = false;
      var b = $('#cAstroRecalc');
      if (b) b.disabled = false;
    }
  }

  async function rollbackAstroSnapshot() {
    try {
      var rows = await window.CStorage.list();
      if (!rows.length) { toast('没有可恢复的快照'); return; }
      var target = rows.find(function (r) { return r.reason === 'astro-rule'; });
      if (!target) { toast('没有可恢复的历法重算快照'); return; }
      if (!await window.CStorage.restore(target, {reload:false})) return;
      /* 快照不包含历法标记键：回滚后清掉并暂停自动重算，避免下次启动又改回去 */
      try {
        localStorage.removeItem('liuyao.astroRule');
        localStorage.setItem('liuyao.astroRulePaused', '1');
      } catch (e) {}
      location.reload();
    } catch (err) {
      toast('恢复失败：' + ((err && err.message) || String(err)));
    }
  }

  function mountAstroMigrateCard() {
    var view = $('#view-settings');
    if (!view || $('#cAstroMigrateCard')) return;
    var card = document.createElement('section');
    card.id = 'cAstroMigrateCard';
    card.className = 'set-block c-astro-migrate';
    card.innerHTML = '<h2>历法重算</h2>' +
      '<p class="set-note" id="cAstroMigrateState">旧卦例会按新的精确交节口径自动重算；重算前先列出受影响的卦例，确认后自动快照再执行。</p>' +
      '<div class="set-actions"><button type="button" class="btn" id="cAstroRecalc">重新按新历法重算</button>' +
      '<button type="button" class="btn btn-ghost" id="cAstroRollback">恢复重算前数据</button></div>';
    view.appendChild(card);
    $('#cAstroRecalc')?.addEventListener('click', function () { runAstroMigration('manual'); });
    $('#cAstroRollback')?.addEventListener('click', function () { rollbackAstroSnapshot(); });
    if (astroMigrateState.done) setAstroMigrateStatus('已按新历法重算 ' + astroMigrateState.lastCount + ' 条卦例');
  }

  window.CAstroMigrate = {
    run: runAstroMigration,
    rollback: rollbackAstroSnapshot,
    status: function () { return astroMigrateState; },
    rule: ASTRO_RULE,
  };

  function boot() {
    /* v6.1 惰性依赖：排盘引擎在 load 后注入完成时重新解析；一切引擎/书库使用点都在 init 之后 */
    ENGINE = window.LiuYaoNS || window.LiuYao || null;
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
  function waitEngine(cb) {
    if (window.__LIUYAO_ENGINE) { window.__LIUYAO_ENGINE.then(cb); return; }
    if (document.readyState === 'complete') { setTimeout(function () { waitEngine(cb); }, 20); return; }
    window.addEventListener('load', function () { setTimeout(function () { waitEngine(cb); }, 0); }, { once: true });
  }
  waitEngine(boot);
})();
