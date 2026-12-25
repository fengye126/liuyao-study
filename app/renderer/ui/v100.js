/* ==========================================================================
   六爻书房 v1.0 · 第 1 段：侧栏点击自动收回 + 学习空间 Hero 主角聚焦重排
   ========================================================================== */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* 1. 左侧目录点击切换任意板块后立刻失焦并收回，绝不赖着不收 */
  function bindRailAutoCollapse() {
    var nav = $('.rail-nav');
    if (!nav || nav.dataset.v100Bound) return;
    nav.dataset.v100Bound = '1';
    nav.addEventListener('click', function (e) {
      var btn = e.target.closest('button, a');
      if (!btn) return;
      if (e.detail > 0) nav.classList.add('v100-collapse-lock');
    });
    nav.addEventListener('keydown', function (e) {
      nav.classList.remove('v100-collapse-lock');
      const buttons = $$('button', nav);
      const index = buttons.indexOf(e.target);
      if (index < 0 || !['ArrowDown','ArrowUp','Home','End'].includes(e.key)) return;
      e.preventDefault();
      let next = index + (e.key === 'ArrowDown' ? 1 : -1);
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = buttons.length - 1;
      buttons[(next + buttons.length) % buttons.length].focus();
    });
    nav.addEventListener('mouseleave', function () {
      nav.classList.remove('v100-collapse-lock');
    });
  }

  /* 2. 学习空间阅读软件级重排：左侧「继续阅读」主角大卡 + 右侧精选案头 */
  function mountStudyHero() {
    var pane = $('#paneBooks');
    var desk = pane && $('.study-desk-showcase', pane);
    if (!pane || !desk) return;
    var hero = $('#v100StudyHero');
    if (!hero) {
      hero = document.createElement('div');
      hero.id = 'v100StudyHero';
      hero.className = 'v100-study-hero';
      hero.innerHTML =
        '<div class="v100-hero-current" id="v100HeroCurrent" role="button" tabindex="0" aria-label="继续上次阅读">' +
          '<div class="v100-hc-cover"><span class="v100-hc-spine" id="v100HcSpine">古筮真诠</span></div>' +
          '<div class="v100-hc-body">' +
            '<span class="v100-hc-eyebrow">● 最近在读</span>' +
            '<h2 class="v100-hc-title" id="v100HcTitle">《古筮真诠》</h2>' +
            '<div class="v100-hc-sub" id="v100HcSub">点击继续上次阅读进度</div>' +
            '<div class="v100-hc-prog"><span class="v100-hc-bar"><i id="v100HcFill" style="width:4%"></i></span><span class="v100-hc-pct num" id="v100HcPct">0%</span></div>' +
            '<div class="v100-hc-actions"><span class="btn-ink-solid btn-sm">继续阅读 ›</span></div>' +
          '</div>' +
        '</div>';
      desk.parentNode.insertBefore(hero, desk);
      hero.appendChild(desk);

      var hc = $('#v100HeroCurrent');
      hc.addEventListener('click', function () {
        var hr = $('#homeReading');
        if (hr) hr.click();
      });
      hc.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hc.click(); }
      });
    }
    syncStudyHeroData();
  }

  function syncStudyHeroData() {
    var titleEl = $('#v100HcTitle');
    if (!titleEl) return;
    var homeBook = ($('#homeReadingBook') && $('#homeReadingBook').textContent || '《古筮真诠》').trim();
    var homeMeta = ($('#homeReadingMeta') && $('#homeReadingMeta').textContent || '点击继续上次阅读').trim();
    var homePct = ($('#homeReadingPct') && $('#homeReadingPct').textContent || '0%').trim();
    var pctNum = Math.max(0, Math.min(100, parseInt(homePct, 10) || 0));
    titleEl.textContent = homeBook;
    var spine = $('#v100HcSpine');
    if (spine) spine.textContent = homeBook.replace(/[《》]/g, '').slice(0, 6);
    var sub = $('#v100HcSub');
    if (sub) sub.textContent = homeMeta || '书架藏书';
    var fill = $('#v100HcFill');
    if (fill) fill.style.width = Math.max(pctNum, 2) + '%';
    var pct = $('#v100HcPct');
    if (pct) pct.textContent = pctNum + '%';
  }

  window.__v100 = {
    bindRailAutoCollapse: bindRailAutoCollapse,
    mountStudyHero: mountStudyHero,
    syncStudyHeroData: syncStudyHeroData
  };
})();


/* ==========================================================================
   第 2 段：全幅卦象信息弹窗 + 完整伏卦切换 + 点击星煞高亮地支 + 存入卦例双栏联动
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var plateMeta = { question: '', category: '', gender: '', background: '', verdict: '待定', yqMode: 'rough', yqRough: '', yqStart: '', yqEnd: '' };

  // 手机待占问需同时显示在盘头、信息编辑框和保存预览。
  window.CSetMobileQuestion = function (text) {
    plateMeta.question = text;
    var title = $('#v100PlateQuestion'), preview = $('#v100SmQuestionText');
    if (title) title.textContent = text;
    if (preview) preview.textContent = text;
  };
  function syncPlateInfoUI() {
    var qEl = $('#v100PlateQuestion');
    var cEl = $('#v100PlateCat');
    var gEl = $('#v100PlateGender');
    if (qEl) qEl.textContent = plateMeta.question || '未填写';
    if (cEl) cEl.textContent = plateMeta.category || '未分类';
    if (gEl) {
      gEl.hidden = !plateMeta.gender;
      gEl.textContent = plateMeta.gender ? (plateMeta.gender + '测') : '';
    }
    var smQ = $('#v100SmQuestionText');
    var smC = $('#v100SmCatText');
    var smBg = $('#v100SmBackground');
    if (smQ) smQ.textContent = plateMeta.question || '未填写占问事项';
    if (smC) smC.textContent = plateMeta.category || '未分类';
    if (smBg && document.activeElement !== smBg) smBg.value = plateMeta.background || '';
    // 同步回隐藏原生表单控件，确保原存卦核心逻辑无缝生效
    var cq = $('#castQuestion');
    if (cq && plateMeta.question) cq.value = plateMeta.question;
    var cc = $('#castCategory');
    if (cc && plateMeta.category) cc.value = plateMeta.category;
    $$('input[name="c-gender"]').forEach(function (r) { r.checked = (r.value === plateMeta.gender); });
    // 同步隐藏起卦页男女测按钮（让 state.cast.gender 联动）
    var gBtn = plateMeta.gender ? $('.cast-gender button[data-gender="' + plateMeta.gender + '"]') : null;
    if (gBtn && gBtn.getAttribute('aria-pressed') !== 'true') gBtn.click();
  }

  function openPlateInfoDialog() {
    var dlg = $('#v100InfoDlg');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'v100InfoDlg';
      dlg.className = 'c-dlg';
      dlg.innerHTML =
        '<form method="dialog" class="c-dlg-form">' +
          '<header class="c-dlg-head"><h3>填写卦象信息</h3><button type="submit" value="cancel" class="c-dlg-x" aria-label="关闭">×</button></header>' +
          '<div class="c-dlg-body">' +
            '<label class="field-label" for="v100InfQ">占问事项</label>' +
            '<input type="text" id="v100InfQ" placeholder="如：问合作签约是否顺利" autocomplete="off">' +
            '<label class="field-label" for="v100InfCat">占问分类</label>' +
            '<select id="v100InfCat"><option value="">未分类</option><option>财运</option><option>事业</option><option>健康</option><option>学业</option><option>感情</option><option>出行</option><option>合作</option><option>诉讼</option><option>失物</option><option>天气</option><option>求医</option><option>择日</option><option>其他</option></select>' +
            '<label class="field-label" for="v100InfBg">占问背景</label>' +
            '<textarea id="v100InfBg" rows="3" placeholder="记录事情缘由、当下处境或起卦背景（选填）…"></textarea>' +
            '<label class="field-label">测事人</label>' +
            '<div class="v100-verdict-group" id="v100InfGender">' +
              '<button type="button" class="v100-pill is-on" data-ig="">不填</button>' +
              '<button type="button" class="v100-pill" data-ig="男">男测</button>' +
              '<button type="button" class="v100-pill" data-ig="女">女测</button>' +
            '</div>' +
          '</div>' +
          '<footer class="c-dlg-foot">' +
            '<button type="submit" value="cancel" class="btn btn-ghost">取消</button>' +
            '<button type="button" id="v100InfSave" class="btn btn-primary">确定</button>' +
          '</footer>' +
        '</form>';
      document.body.appendChild(dlg);
      $('#v100InfGender', dlg).addEventListener('click', function (e) {
        var b = e.target.closest('button[data-ig]');
        if (!b) return;
        $$('button[data-ig]', dlg).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      });
      $('#v100InfSave', dlg).addEventListener('click', function () {
        plateMeta.question = ($('#v100InfQ', dlg).value || '').trim();
        plateMeta.category = $('#v100InfCat', dlg).value || '';
        plateMeta.background = ($('#v100InfBg', dlg).value || '').trim();
        var gOn = $('#v100InfGender button.is-on', dlg);
        plateMeta.gender = gOn ? gOn.getAttribute('data-ig') : '';
        syncPlateInfoUI();
        dlg.close();
      });
    }
    $('#v100InfQ', dlg).value = plateMeta.question;
    $('#v100InfCat', dlg).value = plateMeta.category;
    if ($('#v100InfBg', dlg)) $('#v100InfBg', dlg).value = plateMeta.background || '';
    $$('#v100InfGender button[data-ig]', dlg).forEach(function (x) {
      x.classList.toggle('is-on', x.getAttribute('data-ig') === plateMeta.gender);
    });
    dlg.showModal();
  }

  /* 点击星煞高亮卦象对应地支爻行（再点取消） */
  function bindStarClickHighlight() {
    document.addEventListener('click', function (e) {
      var star = e.target.closest('#plate #starRows .star-c');
      if (!star) return;
      var wasActive = star.classList.contains('v100-star-active');
      $$('#plate #starRows .star-c.v100-star-active').forEach(function (x) { x.classList.remove('v100-star-active'); });
      $$('#plate #plateTableRows .plate6-row.v100-branch-hl').forEach(function (r) { r.classList.remove('v100-branch-hl'); });
      if (wasActive) return;
      star.classList.add('v100-star-active');
      var branches = (star.getAttribute('data-star-branches') || '').split(',').filter(Boolean);
      if (!branches.length) return;
      $$('#plate #plateTableRows .plate6-row').forEach(function (row) {
        var b1 = row.getAttribute('data-ben-branch') || '';
        var b2 = row.getAttribute('data-bian-branch') || '';
        if (branches.indexOf(b1) >= 0 || branches.indexOf(b2) >= 0) {
          row.classList.add('v100-branch-hl');
        }
      });
    });
  }

  /* 存入卦例弹层：镜像左侧完整卦象（含四柱 + 星煞 + 伏卦/本卦/变卦） + 同步背景/吉凶/应期/断卦过程 */
  function syncSaveModalPreview() {
    var box = $('#v100SavePlatePreview');
    var plate = $('#plate');
    if (!box || !plate) return;
    var pil = $('.ph6-pillars-card', plate);
    var stars = $('#starListWrap', plate);
    var hex = $('#v090PlateHexPair', plate);
    var tbl = $('.plate-table-scroll', plate);
    var isStatic = plate.classList.contains('is-static-hex');
    var showFu = plate.classList.contains('show-full-fu');
    var starsHTML = (stars && !stars.hidden) ? stars.outerHTML.replace(/\sid="[^"]+"/g, '') : '';
    box.innerHTML =
      '<div class="v100-sm-plate-clone' + (isStatic ? ' is-static-hex' : '') + (showFu ? ' show-full-fu' : '') + '">' +
        (pil ? pil.outerHTML : '') +
        starsHTML +
        (hex ? hex.outerHTML : '') +
        (tbl ? tbl.outerHTML : '') +
      '</div>';
    // 同步断卦过程初值
    var proc = $('#v100SmProcess');
    var draft = $('#plateNoteDraft');
    if (proc && draft && !proc.value && draft.value) proc.value = draft.value;
    syncPlateInfoUI();
  }

  function composeSaveNotes() {
    var parts = [];
    if (plateMeta.verdict) parts.push('【吉凶判断】' + plateMeta.verdict);
    var yq = '';
    if (plateMeta.yqMode === 'range') {
      var s = ($('#v100YqStart') && $('#v100YqStart').value) || '';
      var e = ($('#v100YqEnd') && $('#v100YqEnd').value) || '';
      if (s || e) yq = (s || '起') + ' 至 ' + (e || '止');
    } else {
      yq = ($('#v100YqRough') && $('#v100YqRough').value || '').trim();
    }
    if (yq) parts.push('【应期】' + yq);
    var proc = ($('#v100SmProcess') && $('#v100SmProcess').value || '').trim();
    if (proc) parts.push('【断卦过程】\n' + proc);
    var cn = $('#cCastNotes');
    if (cn) cn.value = parts.join('\n');
    // 若用户未提前填事项，自动给默认“未填写”，不卡存卦流程
    var cq = $('#castQuestion');
    if (cq && !cq.value.trim()) cq.value = plateMeta.question || '未填写';
  }

  function bindPlateAndSaveControls() {
    var editBtn = $('#v100EditPlateInfo');
    if (editBtn) editBtn.addEventListener('click', openPlateInfoDialog);
    var qEdit = $('#v100SmQuickEdit');
    if (qEdit) qEdit.addEventListener('click', openPlateInfoDialog);

    var smBg = $('#v100SmBackground');
    if (smBg) {
      smBg.addEventListener('input', function () {
        plateMeta.background = smBg.value;
      });
    }
    var fuBtn = $('#v100ToggleFullFu');
    if (fuBtn) {
      fuBtn.addEventListener('click', function () {
        var plate = $('#plate');
        if (!plate) return;
        var on = plate.classList.toggle('show-full-fu');
        fuBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        fuBtn.textContent = on ? '仅显缺失伏神' : '显示完整伏卦';
      });
    }
    window.__resetPlateMeta = function () {
      plateMeta.question = '';
      plateMeta.category = '';
      plateMeta.gender = '';
      plateMeta.background = '';
      var bgEl = $('#v100SmBackground');
      if (bgEl) bgEl.value = '';
      var prEl = $('#v100SmProcess');
      if (prEl) prEl.value = '';
      syncPlateInfoUI();
    };

    var vg = $('#v100VerdictGroup');
    if (vg) {
      vg.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-verdict]');
        if (!b) return;
        plateMeta.verdict = b.getAttribute('data-verdict');
        $$('button[data-verdict]', vg).forEach(function (x) { x.classList.toggle('is-on', x === b); });
      });
    }
    var yqt = $('#v100YqTabs');
    if (yqt) {
      yqt.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-yqm]');
        if (!b) return;
        plateMeta.yqMode = b.getAttribute('data-yqm');
        $$('button[data-yqm]', yqt).forEach(function (x) { x.classList.toggle('is-on', x === b); });
        var rb = $('#v100YqRoughBox'), rng = $('#v100YqRangeBox');
        if (rb) rb.hidden = plateMeta.yqMode !== 'rough';
        if (rng) rng.hidden = plateMeta.yqMode !== 'range';
      });
    }
    // 拦截打开存入卦例与点击「存入档案」前同步新字段
    var openBtn = $('#saveCase');
    if (openBtn) openBtn.addEventListener('click', function () { setTimeout(syncSaveModalPreview, 40); });
    var confirmBtn = $('#saveModalConfirm');
    if (confirmBtn) confirmBtn.addEventListener('click', composeSaveNotes, true);
  }

  window.__v100Plate = {
    bindStarClickHighlight: bindStarClickHighlight,
    bindPlateAndSaveControls: bindPlateAndSaveControls
  };
})();


/* ==========================================================================
   第 3 段：设置页三大合并（存储+资料+媒体库 / 历法+规则出处）+ 均衡紧凑排布 + 全局启动
   ========================================================================== */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function mergeCards(targetCard, sourceCards, newTitle) {
    if (!targetCard || !sourceCards.length) return;
    if (newTitle) {
      var h2 = targetCard.querySelector('h2');
      if (h2) h2.textContent = newTitle;
    }
    sourceCards.forEach(function (src) {
      if (!src || src === targetCard || src.dataset.v100Merged) return;
      src.dataset.v100Merged = '1';
      var sep = document.createElement('div');
      sep.className = 'v100-set-divider';
      targetCard.appendChild(sep);
      var subWrap = document.createElement('div');
      subWrap.className = 'v100-set-subblock';
      while (src.firstChild) subWrap.appendChild(src.firstChild);
      targetCard.appendChild(subWrap);
      src.remove();
    });
  }

  function organizeSettingsPage() {
    var grid = $('#view-settings .settings-grid');
    if (!grid||grid.contains(document.activeElement)) return;
    var cards = $$('.set-block, .panel', grid).filter(function (el) {
      return el.parentElement && el.parentElement.classList.contains('set-col');
    });
    var findByTitle = function (re) {
      return cards.find(function (c) {
        var h = c.querySelector('h2, h3');
        return h && re.test((h.textContent || '').trim());
      });
    };
    // 合并 1：本机存储 + 资料 + 媒体库
    var cStorage = $('#cStorageCard') || findByTitle(/^本机存储/);
    var cData = findByTitle(/^资料$/);
    var cMedia = findByTitle(/^媒体库/);
    var hostData = cStorage || cData || cMedia;
    if (hostData) {
      mergeCards(hostData, [cStorage, cData, cMedia].filter(function (x) { return x && x !== hostData; }), '存储、资料与媒体库');
    }
    // 合并 2：历法重算 + 规则与出处
    var cAstro = $('#cAstroMigrateCard') || findByTitle(/^历法重算/);
    var cRules = findByTitle(/规则与出处/);
    if (cAstro && cRules) {
      mergeCards(cAstro, [cRules], '历法重算与规则出处');
    }
    // 固定设置顺序，异步加载资料或切换主题时保持位置。
    const columns = $$('.set-col', grid);
    const first = ['setThemeTitle','setFontTitle','setKeyTitle'];
    const second = ['setSyncTitle','setUpdateTitle'];
    [first, second].forEach((titles, index) => {
      const column = columns[index];
      if (!column) return;
      titles.forEach((id, position) => {
        const card = document.getElementById(id)?.closest('.set-block');
        if (card && column.children[position] !== card) column.insertBefore(card, column.children[position] || null);
      });
    });
  }

  function bootV100() {
    if (window.__v100) {
      window.__v100.bindRailAutoCollapse();
      window.__v100.mountStudyHero();
    }
    if (window.__v100Plate) {
      window.__v100Plate.bindStarClickHighlight();
      window.__v100Plate.bindPlateAndSaveControls();
    }
    // 仅进入设置或学习空间时执行。普通点击不移动卡片，避免焦点丢失。
    document.addEventListener('liuyao:view',({detail:view})=>{
      if(view==='settings')organizeSettingsPage();
      if(view==='study'&&window.__v100){
        window.__v100.mountStudyHero();
        window.__v100.syncStudyHeroData();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootV100);
  else bootV100();
})();
